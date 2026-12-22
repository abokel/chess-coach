#!/usr/bin/env python3
"""Chess Coach: analyze your chess games with native Stockfish.

Run it with:   python chess_coach.py        (or double-click the launcher for your system)

It opens the app in your browser at http://127.0.0.1:8765. Keep this window open while
you use it; close the window (or press Ctrl+C) to quit.

  * Your saved data lives outside this folder, in your user data folder (on Windows
    %LOCALAPPDATA%\\Chess Coach): chess_coach.db (SQLite) holds your games, every analysis
    and your training progress, and engine/ holds Stockfish 18, downloaded once from the
    official GitHub releases. Replacing or deleting this program folder never touches it.
  * Updates: put a newer "Chess Coach ... .zip" in your Downloads folder (or pick one in the
    app) and click Install. The program swaps in the new files and restarts itself.

Options:  --port 8765   --engines N   --no-browser   --data DIR
Uses only the Python standard library (Python 3.8 or newer).
"""
import argparse
import hmac
import io
import ipaddress
import json
import os
import platform
import queue
import re
import secrets
import shutil
import signal
import socket
import sqlite3
import ssl
import gzip
import zlib
import subprocess
import sys
import tarfile
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import webbrowser
import zipfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

VERSION = "dev"  # build.py stamps the build date and time here; updates compare these
UPDATE_REPO = ""  # "owner/name" of the GitHub repository whose releases carry updates; build.py stamps it
ROOT = os.path.dirname(os.path.abspath(__file__))
WEB_DIR = os.path.join(ROOT, "web")
DATA_DIR = ENGINE_DIR = DB_PATH = ""  # set by set_data_dir()
RESTART_CODE = 3  # the program exits with this after installing an update; the supervisor starts it again
SF_TAG = "sf_18"
SF_BASE = "https://github.com/official-stockfish/Stockfish/releases/download/" + SF_TAG + "/"
FETCH_HOSTS = {"api.chess.com", "lichess.org"}
USER_AGENT = "ChessCoach/" + VERSION + " (personal game analysis tool)"
KV_NAMESPACES = {"pos", "games", "meta"}


def log(*parts):
    print(*parts, flush=True)


def ssl_context():
    ctx = ssl.create_default_context()
    try:  # use certifi's certificates when available (helps on some Macs)
        import certifi  # type: ignore
        ctx.load_verify_locations(certifi.where())
    except Exception:
        pass
    return ctx


SSL_CTX = ssl_context()


# ---------------------------------------------------------------- engine setup
def release_candidates():
    """Official Stockfish 18 builds to try on this computer, fastest first."""
    system, machine = platform.system(), platform.machine().lower()
    if system == "Windows":
        if "arm" in machine or "aarch64" in machine:
            return ["stockfish-windows-armv8.zip"]
        return ["stockfish-windows-x86-64-avx2.zip", "stockfish-windows-x86-64-sse41-popcnt.zip",
                "stockfish-windows-x86-64.zip"]
    if system == "Darwin":
        if machine in ("arm64", "aarch64"):
            return ["stockfish-macos-m1-apple-silicon.tar"]
        return ["stockfish-macos-x86-64-avx2.tar", "stockfish-macos-x86-64.tar"]
    if system == "Linux" and machine in ("x86_64", "amd64"):
        return ["stockfish-ubuntu-x86-64-avx2.tar", "stockfish-ubuntu-x86-64-sse41-popcnt.tar",
                "stockfish-ubuntu-x86-64.tar"]
    return []


def engine_works(path):
    """True if the binary starts and speaks UCI (an unsupported CPU build crashes instead)."""
    try:
        flags = subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0
        out = subprocess.run([path], input="uci\nquit\n", capture_output=True, text=True,
                             timeout=30, creationflags=flags)
        return "uciok" in out.stdout
    except Exception:
        return False


def download(url, dest):
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, context=SSL_CTX, timeout=60) as resp, open(dest + ".part", "wb") as f:
        total = int(resp.headers.get("Content-Length") or 0)
        got, shown = 0, 0.0
        while True:
            chunk = resp.read(1 << 16)
            if not chunk:
                break
            f.write(chunk)
            got += len(chunk)
            if time.time() - shown > 0.5:
                shown = time.time()
                pct = " (%d%%)" % (got * 100 // total) if total else ""
                sys.stdout.write("\r  downloaded %.0f MB%s   " % (got / 1e6, pct))
                sys.stdout.flush()
    sys.stdout.write("\n")
    os.replace(dest + ".part", dest)


def extract_binary(archive):
    """Pull the Stockfish executable out of a release archive into ENGINE_DIR."""
    is_win = archive.endswith(".zip")

    def wanted(name):
        base = os.path.basename(name)
        return base.startswith("stockfish") and (base.endswith(".exe") if is_win else "." not in base)

    if is_win:
        with zipfile.ZipFile(archive) as z:
            members = [m for m in z.infolist() if not m.is_dir() and wanted(m.filename)]
            if not members:
                return None
            m = max(members, key=lambda x: x.file_size)
            target = os.path.join(ENGINE_DIR, os.path.basename(m.filename))
            with z.open(m) as src, open(target, "wb") as dst:
                shutil.copyfileobj(src, dst)
    else:
        with tarfile.open(archive) as t:
            members = [m for m in t.getmembers() if m.isfile() and wanted(m.name)]
            if not members:
                return None
            m = max(members, key=lambda x: x.size)
            target = os.path.join(ENGINE_DIR, os.path.basename(m.name))
            src = t.extractfile(m)
            with open(target, "wb") as dst:
                shutil.copyfileobj(src, dst)
    os.chmod(target, 0o755)
    return target


# ---------------------------------------------------------------- saved data
def default_data_dir():
    if os.name == "nt":
        base = os.environ.get("LOCALAPPDATA") or os.path.join(os.path.expanduser("~"), "AppData", "Local")
        return os.path.join(base, "Chess Coach")
    if sys.platform == "darwin":
        return os.path.join(os.path.expanduser("~"), "Library", "Application Support", "Chess Coach")
    return os.path.join(os.environ.get("XDG_DATA_HOME") or os.path.join(os.path.expanduser("~"), ".local", "share"), "chess-coach")


def set_data_dir(path):
    global DATA_DIR, ENGINE_DIR, DB_PATH
    DATA_DIR = os.path.abspath(path)
    ENGINE_DIR = os.path.join(DATA_DIR, "engine")
    DB_PATH = os.path.join(DATA_DIR, "chess_coach.db")
    os.makedirs(ENGINE_DIR, exist_ok=True)


def db_mtime(p):
    return max(os.path.getmtime(x) for x in (p, p + "-wal") if os.path.exists(x))


def find_old_db():
    """The newest chess_coach.db from an older copy of the program in Downloads, Desktop or Documents."""
    home, best, seen = os.path.expanduser("~"), None, 0
    for d in ("Downloads", "Desktop", "Documents", os.path.join("OneDrive", "Desktop"), os.path.join("OneDrive", "Documents")):
        top = os.path.join(home, d)
        if not os.path.isdir(top):
            continue
        depth0 = top.rstrip(os.sep).count(os.sep)
        for dp, dn, fn in os.walk(top):
            seen += 1
            if seen > 20000:
                return best
            dn[:] = [x for x in dn if not x.startswith(".") and x not in ("node_modules", "AppData")]
            if dp.count(os.sep) - depth0 >= 4:
                dn[:] = []
            if "chess_coach.db" in fn:
                p = os.path.join(dp, "chess_coach.db")
                try:
                    if os.path.getsize(p) > 0 and (best is None or db_mtime(p) > db_mtime(best)):
                        best = p
                except OSError:
                    pass
    return best


def copy_db(src, dest):
    """Copy a SQLite database safely (including anything still in its write-ahead log)."""
    a = sqlite3.connect(src)
    b = sqlite3.connect(dest + ".part")
    try:
        a.backup(b)
    finally:
        b.close()
        a.close()
    os.replace(dest + ".part", dest)


def has_engine(folder):
    try:
        return any(n.startswith("stockfish") and not n.endswith((".zip", ".tar", ".part")) for n in os.listdir(folder))
    except OSError:
        return False


def migrate_data(search):
    """Older versions kept chess_coach.db and engine/ next to the program. Move them into DATA_DIR, so a
    reinstall or update can never lose them. On the first run of a fresh copy (search=True), also look for
    an older copy's data in Downloads, Desktop and Documents."""
    local_db, local_eng = os.path.join(ROOT, "chess_coach.db"), os.path.join(ROOT, "engine")
    src = None
    if not os.path.exists(DB_PATH):
        if os.path.isfile(local_db):
            src = local_db
        elif search:
            src = find_old_db()
        if src:
            log("Moving your saved data into " + DATA_DIR)
            log("  from " + src)
            try:
                copy_db(src, DB_PATH)
                if src == local_db:  # moved, not copied: rename the old file so it can't be mistaken for current data
                    for ext in ("-wal", "-shm"):
                        if os.path.exists(local_db + ext):
                            os.remove(local_db + ext)
                    os.replace(local_db, local_db + ".moved")
            except Exception as e:
                log("  couldn't move it (%s); starting with an empty database" % e)
    if not has_engine(ENGINE_DIR):
        for eng in [local_eng] + ([os.path.join(os.path.dirname(src), "engine")] if src else []):
            if has_engine(eng):
                for n in os.listdir(eng):
                    if n.startswith("stockfish") and not n.endswith((".zip", ".tar", ".part")):
                        (shutil.move if eng == local_eng else shutil.copy2)(os.path.join(eng, n), os.path.join(ENGINE_DIR, n))
                log("Stockfish moved into " + ENGINE_DIR)
                break


# ---------------------------------------------------------------- updates
UPDATE_NAME_RE = re.compile(r"^chess.?coach.*\.zip$", re.I)
LAUNCHERS = ("Start Chess Coach (Windows).bat", "Start Chess Coach (Mac).command")


def version_key(v):
    return tuple(int(x) for x in re.findall(r"\d+", v or ""))


def read_update(zf):
    """(prefix, version) of a Chess Coach program zip, or ValueError."""
    names = set(zf.namelist())
    for c in sorted(names):
        if c.endswith("chess_coach.py") and c.count("/") <= 1:
            prefix = c[:-len("chess_coach.py")]
            if prefix + "web/index.html" not in names:
                continue
            src = zf.read(c).decode("utf-8", "replace")
            m = re.search(r'^VERSION = "([^"]+)"', src, re.M)
            if m and "def main" in src:
                return prefix, m.group(1)
    raise ValueError("That zip isn't a Chess Coach download.")


# Online updates: a GitHub release with two assets, version.json ({version, tag, zip, sha256, notes}) and
# the zip it names. Only github.com and GitHub's download hosts are contacted (redirects included), and
# the zip must match the sha256 in version.json before anything is installed.
GH_HOSTS = ("github.com", "objects.githubusercontent.com", "release-assets.githubusercontent.com")
FEED = {"t": 0.0, "info": None}
VERSION_RE = re.compile(r"^\d{4}\.\d{2}\.\d{2}\.\d{4}$")


class _GhRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        u = urllib.parse.urlsplit(newurl)
        if u.scheme != "https" or u.hostname not in GH_HOSTS:
            raise urllib.error.URLError("redirect to an unexpected host")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def gh_get(url, limit, timeout=60):
    u = urllib.parse.urlsplit(url)
    if u.scheme != "https" or u.hostname not in GH_HOSTS:
        raise ValueError("not a GitHub address")
    opener = urllib.request.build_opener(urllib.request.HTTPSHandler(context=SSL_CTX), _GhRedirect)
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with opener.open(req, timeout=timeout) as r:
        data = r.read(limit + 1)
    if len(data) > limit:
        raise ValueError("download too large")
    return data


def repo_ok(repo):
    return bool(re.match(r"^[A-Za-z0-9-]{1,39}/[A-Za-z0-9_.-]{1,100}$", repo or "")) and ".." not in repo


def check_online(force=False):
    """The newest release on UPDATE_REPO if it is newer than this version, else None. Cached for an hour."""
    if not repo_ok(UPDATE_REPO):
        return None
    if not force and time.time() - FEED["t"] < 3600:
        return FEED["info"]
    FEED["t"], FEED["info"] = time.time(), None
    try:
        j = json.loads(gh_get("https://github.com/%s/releases/latest/download/version.json" % UPDATE_REPO, 64 * 1024, 10))
        info = {"version": str(j["version"]), "tag": str(j["tag"]), "zip": str(j["zip"]),
                "sha256": str(j["sha256"]).lower(), "notes": str(j.get("notes") or "")[:600]}
    except Exception as e:
        log("Couldn't check for updates online: %s" % e)
        FEED["t"] = time.time() - 3000  # try again in 10 minutes
        return None
    if not (VERSION_RE.match(info["version"]) and re.match(r"^[\w.-]{1,64}$", info["tag"])
            and re.match(r"^[\w.-]{1,100}\.zip$", info["zip"]) and re.match(r"^[0-9a-f]{64}$", info["sha256"])):
        log("The online update information is malformed; ignoring it.")
        return None
    if version_key(info["version"]) <= version_key(VERSION):
        return None
    FEED["info"] = info
    return info


def download_online(info):
    """Download and verify the release zip. Returns its bytes (a copy is kept in DATA_DIR/updates)."""
    import hashlib
    data = gh_get("https://github.com/%s/releases/download/%s/%s" % (UPDATE_REPO, info["tag"], info["zip"]), 64 * 1024 * 1024)
    if hashlib.sha256(data).hexdigest() != info["sha256"]:
        raise ValueError("The download didn't match its checksum, so it wasn't installed. Try again later.")
    folder = os.path.join(DATA_DIR, "updates")
    os.makedirs(folder, exist_ok=True)
    for n in os.listdir(folder):
        try:
            os.remove(os.path.join(folder, n))
        except OSError:
            pass
    with open(os.path.join(folder, "chess-coach-%s.zip" % info["version"]), "wb") as f:
        f.write(data)
    return data


def find_update():
    """The newest Chess Coach zip in Downloads or Desktop that is newer than this version: (path, version)."""
    best = None
    for d in ("Downloads", "Desktop"):
        folder = os.path.join(os.path.expanduser("~"), d)
        try:
            names = os.listdir(folder)
        except OSError:
            continue
        for n in names:
            p = os.path.join(folder, n)
            if not UPDATE_NAME_RE.match(n):
                continue
            try:
                if os.path.getsize(p) > 64 * 1024 * 1024:
                    continue
                with zipfile.ZipFile(p) as zf:
                    _, v = read_update(zf)
            except Exception:
                continue
            if version_key(v) > version_key(VERSION) and (best is None or version_key(v) > version_key(best[1])):
                best = (p, v)
    return best


def apply_update(source):
    """Install a newer version from a zip (a path or bytes) over this folder. Saved data lives in DATA_DIR, so
    it isn't touched. The files replaced are backed up in DATA_DIR/backups first. Returns the new version."""
    with zipfile.ZipFile(io.BytesIO(source) if isinstance(source, bytes) else source) as zf:
        prefix, ver = read_update(zf)
        if version_key(ver) <= version_key(VERSION):
            raise ValueError("That zip is version %s, which isn't newer than this one (%s)." % (ver, VERSION))
        files = {}
        for info in zf.infolist():
            n = info.filename
            if info.is_dir() or not n.startswith(prefix):
                continue
            rel = n[len(prefix):]
            parts = rel.split("/")
            if not rel or rel.startswith("/") or "\\" in rel or ":" in rel or ".." in parts or parts[0] == "engine" \
                    or parts[-1].startswith("chess_coach.db"):
                continue
            files[rel] = zf.read(info)
    changed = {}
    for rel, data in files.items():
        dest = os.path.join(ROOT, *rel.split("/"))
        try:
            with open(dest, "rb") as f:
                if f.read() == data:
                    continue
        except OSError:
            pass
        changed[rel] = data
    # The launcher that started us is still running, and cmd.exe and bash both read a script as they go,
    # so overwriting it now could make it run garbage when we quit. A changed launcher is saved next to it
    # as "<name>.new" instead (they rarely change).
    for rel in [r for r in changed if r in LAUNCHERS]:
        with open(os.path.join(ROOT, rel + ".new"), "wb") as f:
            f.write(changed.pop(rel))
        log("A new launcher was saved as '%s.new'. Rename it to '%s' after you close Chess Coach." % (rel, rel))
    backup = os.path.join(DATA_DIR, "backups", "version-" + re.sub(r"[^\w.-]", "_", VERSION))
    for rel in changed:
        old = os.path.join(ROOT, *rel.split("/"))
        if os.path.isfile(old):
            dest = os.path.join(backup, *rel.split("/"))
            os.makedirs(os.path.dirname(dest), exist_ok=True)
            shutil.copy2(old, dest)
    try:  # keep the three newest backups
        olds = sorted(os.listdir(os.path.dirname(backup)), key=lambda n: os.path.getmtime(os.path.join(os.path.dirname(backup), n)))
        for n in olds[:-3]:
            shutil.rmtree(os.path.join(os.path.dirname(backup), n), ignore_errors=True)
    except OSError:
        pass
    for rel, data in changed.items():
        dest = os.path.join(ROOT, *rel.split("/"))
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        with open(dest + ".new", "wb") as f:
            f.write(data)
        if rel.endswith((".command", ".py")) and os.name != "nt":
            os.chmod(dest + ".new", 0o755)
        os.replace(dest + ".new", dest)
    log("Installed version %s (%d file%s changed). Restarting..." % (ver, len(changed), "" if len(changed) == 1 else "s"))
    return ver


def find_engine():
    """Find a working Stockfish: STOCKFISH env var, a previous download, PATH, or download one."""
    saved = os.path.join(ENGINE_DIR, "engine.json")
    tried = []
    env = os.environ.get("STOCKFISH")
    if env:
        tried.append(env)
    if os.path.exists(saved):
        try:
            tried.append(json.load(open(saved))["path"])
        except Exception:
            pass
    for name in sorted(os.listdir(ENGINE_DIR)):
        p = os.path.join(ENGINE_DIR, name)
        if name.startswith("stockfish") and os.path.isfile(p) and not name.endswith((".zip", ".tar", ".part")):
            tried.append(p)
    on_path = shutil.which("stockfish")
    if on_path:
        tried.append(on_path)
    for p in tried:
        if p and os.path.isfile(p) and engine_works(p):
            json.dump({"path": p}, open(saved, "w"))
            return p

    cands = release_candidates()
    if not cands:
        log("No ready-made Stockfish build for this computer (%s %s)." % (platform.system(), platform.machine()))
        log("Install Stockfish yourself (for example with your package manager), then run this again.")
        return None
    for asset in cands:
        archive = os.path.join(ENGINE_DIR, asset)
        log("Downloading Stockfish 18 (%s), about 110 MB, one time only..." % asset)
        try:
            download(SF_BASE + asset, archive)
        except Exception as e:
            log("  download failed: %s" % e)
            if "CERTIFICATE_VERIFY_FAILED" in str(e):
                log("  Your Python can't verify HTTPS certificates. On a Mac, open your Python folder in")
                log("  Applications and run 'Install Certificates.command', then start Chess Coach again.")
            log("  You can also download Stockfish from https://stockfishchess.org/download/ and put the")
            log("  program file in this folder: " + ENGINE_DIR)
            log("  (put it there and start Chess Coach again)")
            return None
        path = extract_binary(archive)
        try:
            os.remove(archive)
        except OSError:
            pass
        if path and engine_works(path):
            json.dump({"path": path}, open(saved, "w"))
            log("Stockfish ready: " + path)
            return path
        log("  that build doesn't run on this CPU, trying a more compatible one...")
        if path:
            try:
                os.remove(path)
            except OSError:
                pass
    log("None of the Stockfish builds would run on this computer.")
    return None


# ---------------------------------------------------------------- engine pool
FEN_RE = re.compile(r"^[1-8pnbrqkPNBRQK/]{15,92} [wb] (?:-|[KQkq]{1,4}) (?:-|[a-h][36]) \d{1,4} \d{1,4}$")
MOVE_RE = re.compile(r"^[a-h][1-8][a-h][1-8][qrbn]?$")


def parse_info(line):
    if not line.startswith("info ") or " pv " not in line or " score " not in line:
        return None
    t = line.split()
    if "lowerbound" in t or "upperbound" in t:
        return None
    o = {"multipv": 1, "depth": 0, "pv": []}
    i = 1
    while i < len(t):
        k = t[i]
        if k == "depth" and i + 1 < len(t):
            o["depth"] = int(t[i + 1]); i += 2
        elif k == "multipv" and i + 1 < len(t):
            o["multipv"] = int(t[i + 1]); i += 2
        elif k == "score" and i + 2 < len(t):
            v = int(t[i + 2])
            o["ev"] = {"mate": v} if t[i + 1] == "mate" else {"cp": v}
            i += 3
        elif k == "pv":
            o["pv"] = t[i + 1:]
            break
        else:
            i += 1
    return o if "ev" in o else None


class Engine:
    def __init__(self, path, hash_mb):
        self.path, self.hash_mb = path, hash_mb
        self.write_lock = threading.Lock()
        self.busy = False
        self.proc = None
        self.lines = None
        self.start()

    def start(self):
        flags = subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0
        self.proc = subprocess.Popen([self.path], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                     stderr=subprocess.DEVNULL, text=True, bufsize=1, creationflags=flags)
        self.lines = queue.Queue()
        threading.Thread(target=self._reader, args=(self.proc, self.lines), daemon=True).start()
        self.send("uci"); self.wait_for("uciok")
        self.send("setoption name Threads value 1")
        self.send("setoption name Hash value %d" % self.hash_mb)
        self.send("setoption name MultiPV value 2")
        self.send("isready"); self.wait_for("readyok")

    @staticmethod
    def _reader(proc, q):
        for line in proc.stdout:
            q.put(line.strip())
        q.put(None)  # process ended

    def send(self, cmd):
        with self.write_lock:
            self.proc.stdin.write(cmd + "\n")
            self.proc.stdin.flush()

    def wait_for(self, token, timeout=60):
        end = time.time() + timeout
        while True:
            line = self.lines.get(timeout=max(0.1, end - time.time()))
            if line is None:
                raise RuntimeError("engine stopped")
            if line.startswith(token):
                return line

    def analyse(self, fen, moves, depth, multipv=2):
        if self.proc.poll() is not None:
            self.start()
        try:
            if multipv != 2:
                self.send("setoption name MultiPV value %d" % multipv)
            self.send("position fen " + fen + (" moves " + " ".join(moves) if moves else ""))
            self.send("go depth %d" % depth)
            found = {}
            end = time.time() + 900
            while True:
                line = self.lines.get(timeout=max(0.1, end - time.time()))
                if line is None:
                    raise RuntimeError("engine stopped")
                if line.startswith("bestmove"):
                    parts = line.split()
                    if multipv != 2:
                        self.send("setoption name MultiPV value 2")
                    return {"bestmove": parts[1] if len(parts) > 1 else "(none)", "lines": found}
                info = parse_info(line)
                if info and info["multipv"] <= multipv:
                    found[info["multipv"]] = info
        except Exception:
            try:
                self.proc.kill()
            except Exception:
                pass
            self.start()  # fresh engine for the next request
            raise

    def quit(self):
        try:
            self.send("quit")
            self.proc.wait(timeout=3)
        except Exception:
            try:
                self.proc.kill()
            except Exception:
                pass


class Pool:
    def __init__(self, path, n):
        self.name = "Stockfish 18"
        self.engines = []
        for _ in range(n):
            self.engines.append(Engine(path, 32))
        self.free = queue.Queue()
        for e in self.engines:
            self.free.put(e)

    def analyse(self, fen, moves, depth, multipv=2):
        e = self.free.get()
        e.busy = True
        try:
            return e.analyse(fen, moves, depth, multipv)
        finally:
            e.busy = False
            self.free.put(e)

    def stop(self):
        with JOBS_LOCK:
            for job in JOBS:
                job.cancelled = True
        for e in self.engines:
            if e.busy:
                try:
                    e.send("stop")
                except Exception:
                    pass

    def quit(self):
        for e in self.engines:
            e.quit()


JOBS = set()
JOBS_LOCK = threading.Lock()


class BatchJob:
    """Analyses many positions of one game across the whole pool, yielding results as they finish.

    The page sends one request per game instead of one per position, because browsers allow only
    6 open connections to one host: per-position requests could never keep more than 6 engines busy.
    """

    def __init__(self, fen, items, depth):
        """items: (key, moves) pairs; each analyses the position after `moves` from `fen`."""
        self.fen, self.depth = fen, depth
        self.todo = list(items)
        self.next = 0
        self.lock = threading.Lock()
        self.results = queue.Queue()
        self.cancelled = False

    def _worker(self):
        while not self.cancelled:
            with self.lock:
                if self.next >= len(self.todo):
                    return
                i, moves = self.todo[self.next]
                self.next += 1
            try:
                r = POOL.analyse(self.fen, moves, self.depth)
                self.results.put({"i": i, "r": r})
            except Exception as e:
                self.results.put({"i": i, "error": str(e)})

    def run(self):
        """Yields one result dict per position until done or cancelled."""
        with JOBS_LOCK:
            JOBS.add(self)
        try:
            n = min(len(self.todo), len(POOL.engines))
            threads = [threading.Thread(target=self._worker, daemon=True) for _ in range(n)]
            for t in threads:
                t.start()
            for _ in range(len(self.todo)):
                while True:
                    try:
                        item = self.results.get(timeout=0.5)
                        break
                    except queue.Empty:
                        if self.cancelled or not any(t.is_alive() for t in threads):
                            item = None
                            break
                if item is None:
                    return
                yield item
        finally:
            self.cancelled = True
            with JOBS_LOCK:
                JOBS.discard(self)


# ---------------------------------------------------------------- storage
class KV:
    def __init__(self, path):
        self.db = sqlite3.connect(path, check_same_thread=False)
        self.lock = threading.Lock()
        with self.lock:
            self.db.execute("PRAGMA journal_mode=WAL")
            self.db.execute("CREATE TABLE IF NOT EXISTS kv (ns TEXT NOT NULL, k TEXT NOT NULL, v TEXT NOT NULL, "
                            "updated REAL NOT NULL, PRIMARY KEY (ns, k))")
            self.db.commit()

    def get(self, ns, k):
        with self.lock:
            row = self.db.execute("SELECT v FROM kv WHERE ns=? AND k=?", (ns, k)).fetchone()
        return row[0] if row else None

    def put(self, ns, k, v):
        with self.lock:
            self.db.execute("INSERT OR REPLACE INTO kv (ns, k, v, updated) VALUES (?, ?, ?, ?)", (ns, k, v, time.time()))
            self.db.commit()

    def keys(self, ns):
        with self.lock:
            return [r[0] for r in self.db.execute("SELECT k FROM kv WHERE ns=?", (ns,)).fetchall()]

    def counts(self):
        with self.lock:
            return dict(self.db.execute("SELECT ns, COUNT(*) FROM kv GROUP BY ns").fetchall())

    def rows(self):
        with self.lock:
            return self.db.execute("SELECT ns, k, v FROM kv ORDER BY ns, k").fetchall()

    def copy_to(self, path):
        """A consistent copy of the whole database (SQLite's backup API, safe while in use)."""
        with self.lock:
            dst = sqlite3.connect(path)
            try:
                self.db.backup(dst)
            finally:
                dst.close()

    def replace_all(self, rows):
        with self.lock:
            try:
                self.db.execute("DELETE FROM kv")
                now = time.time()
                self.db.executemany("INSERT OR REPLACE INTO kv (ns, k, v, updated) VALUES (?, ?, ?, ?)",
                                    ((ns, k, v, now) for ns, k, v in rows))
                self.db.commit()
            except Exception:
                self.db.rollback()
                raise


# ---------------------------------------------------------------- backup and restore
# A backup is gzipped JSON: {app: "chess-coach", format: 1, version, created, rows: [[ns, key, value as JSON text]]}.
# The page's browser mode writes the same format from IndexedDB, so a backup moves between the two.
BACKUP_NS = ("pos", "games", "meta")


def make_backup():
    rows = [[ns, k, v] for ns, k, v in KVS.rows() if ns in BACKUP_NS]
    doc = {"app": "chess-coach", "format": 1, "version": VERSION,
           "created": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "rows": rows}
    return gzip.compress(json.dumps(doc, separators=(",", ":")).encode("utf-8"), 6)


def read_backup(data):
    """Check an uploaded backup; returns (rows, summary). Raises ValueError with a message for the page."""
    try:
        if data[:2] == b"\x1f\x8b":
            d = zlib.decompressobj(16 + zlib.MAX_WBITS)
            data = d.decompress(data, 2 << 30)  # 2 GB at most, so a tiny "zip bomb" can't fill the memory
            if d.unconsumed_tail:
                raise ValueError("That backup is too big.")
        doc = json.loads(data.decode("utf-8"))
    except ValueError as e:
        if "too big" in str(e):
            raise
        raise ValueError("That file isn't a Chess Coach backup.")
    if not isinstance(doc, dict) or doc.get("app") != "chess-coach" or doc.get("format") != 1 or not isinstance(doc.get("rows"), list):
        raise ValueError("That file isn't a Chess Coach backup.")
    rows, counts = [], {}
    for r in doc["rows"]:
        if not (isinstance(r, list) and len(r) == 3 and r[0] in BACKUP_NS and isinstance(r[1], str) and isinstance(r[2], str)
                and 0 < len(r[1]) <= 500):
            raise ValueError("That backup is damaged (a bad entry).")
        try:
            json.loads(r[2])
        except ValueError:
            raise ValueError("That backup is damaged (a bad value).")
        rows.append((r[0], r[1], r[2]))
        counts[r[0]] = counts.get(r[0], 0) + 1
    games = sum(1 for ns, k, _ in rows if ns == "pos")
    accounts = sorted({k for ns, k, _ in rows if ns == "games"})
    return rows, {"created": str(doc.get("created", ""))[:30], "version": str(doc.get("version", ""))[:30],
                  "counts": counts, "analyses": games, "accounts": len(accounts)}


def restore_backup(rows):
    """Replace everything saved with the backup's rows, after keeping a copy of the current database."""
    bdir = os.path.join(DATA_DIR, "backups")
    os.makedirs(bdir, exist_ok=True)
    KVS.copy_to(os.path.join(bdir, "before-restore-%s.db" % time.strftime("%Y%m%d-%H%M%S")))
    old = sorted(f for f in os.listdir(bdir) if f.startswith("before-restore-"))
    for f in old[:-3]:  # keep the three newest
        try:
            os.remove(os.path.join(bdir, f))
        except OSError:
            pass
    KVS.replace_all(rows)


# ---------------------------------------------------------------- web server
POOL = None
KVS = None
SERVER = None
RESTART = False
ENGINE_ERROR = ""
PORT = 8765
TYPES = {".html": "text/html; charset=utf-8", ".json": "application/json", ".js": "text/javascript",
         ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml"}


class Handler(BaseHTTPRequestHandler):
    server_version = "ChessCoach/" + VERSION

    def log_message(self, fmt, *args):  # keep the console quiet
        pass

    def _host_ok(self):
        host = (self.headers.get("Host") or "").split(":")[0]
        return host in ("127.0.0.1", "localhost")

    def _update_ok(self, kind="update"):
        """Installing code (or replacing or reading out all saved data) must come from this app's own page. The
        custom header makes browsers send a preflight that this server never approves, so no other website can
        trigger it."""
        origin = self.headers.get("Origin")
        return self.headers.get("X-Chess-Coach") == kind and \
            (origin is None or origin in ("http://127.0.0.1:%d" % PORT, "http://localhost:%d" % PORT))

    def _install(self, source):
        try:
            ver = apply_update(source)
        except (ValueError, zipfile.BadZipFile) as e:
            return self._json(400, {"error": str(e) if isinstance(e, ValueError) else "That file isn't a valid zip."})
        except Exception as e:
            return self._json(500, {"error": "The update couldn't be installed: %s" % e})
        self._json(200, {"ok": True, "version": ver})
        schedule_restart()

    def _send(self, code, body, ctype="application/json"):
        data = body if isinstance(body, bytes) else body.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def _json(self, code, obj):
        self._send(code, json.dumps(obj))

    def _body(self, limit=64 * 1024 * 1024):
        n = int(self.headers.get("Content-Length") or 0)
        if n > limit:
            raise ValueError("body too large")
        return self.rfile.read(n) if n else b""

    def do_GET(self):
        if not self._host_ok():
            return self._send(403, "forbidden", "text/plain")
        url = urllib.parse.urlsplit(self.path)
        path = url.path
        if path in ("/", "/index.html"):
            return self._file("index.html")
        if path == "/openings.json":
            return self._file("openings.json")
        if path == "/api/info":
            return self._json(200, {"app": True, "version": VERSION, "engines": len(POOL.engines) if POOL else 0,
                                    "engine": POOL.name if POOL else "", "error": ENGINE_ERROR, "saved": KVS.counts(),
                                    "phone": isinstance(self, LanHandler)})
        if path == "/api/lan":
            return self._json(200, lan_state())
        if path == "/api/lan/qr":
            st = lan_state()
            try:
                u = st["urls"][int((urllib.parse.parse_qs(url.query).get("i") or ["0"])[0])]
            except (ValueError, IndexError):
                return self._json(404, {"error": "phone access is off"})
            svg = qr_svg(u["url"] + "?code=" + st["code"])
            return self._send(200, svg, "image/svg+xml") if svg else self._json(404, {"error": "no QR library"})
        if path == "/api/update/check":
            f = find_update()
            o = check_online(force="force=1" in (url.query or ""))
            if o and f and version_key(f[1]) >= version_key(o["version"]):
                o = None  # the zip in Downloads is at least as new
            return self._json(200, {"version": VERSION, "data": DATA_DIR, "repo": UPDATE_REPO if repo_ok(UPDATE_REPO) else "",
                                    "found": {"version": f[1], "file": os.path.basename(f[0])} if f else None,
                                    "online": {"version": o["version"], "notes": o["notes"]} if o else None})
        if path == "/api/backup":
            if not self._update_ok("backup") or not KVS:
                return self._json(403, {"error": "forbidden"})
            data = make_backup()
            self.send_response(200)
            self.send_header("Content-Type", "application/gzip")
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Content-Disposition", 'attachment; filename="chess-coach-backup-%s.json.gz"' % time.strftime("%Y-%m-%d"))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(data)
            return
        if path.startswith("/api/kvkeys/"):
            ns = path[len("/api/kvkeys/"):]
            if ns not in KV_NAMESPACES:
                return self._json(400, {"error": "bad namespace"})
            return self._json(200, KVS.keys(ns))
        if path.startswith("/api/kv/"):
            ns, key = self._kv_key(path)
            if ns is None:
                return self._json(400, {"error": "bad key"})
            v = KVS.get(ns, key)
            return self._send(200, v) if v is not None else self._json(404, {"error": "not found"})
        if path == "/api/fetch":
            return self._proxy(urllib.parse.parse_qs(url.query))
        self._json(404, {"error": "not found"})

    def do_PUT(self):
        if not self._host_ok():
            return self._send(403, "forbidden", "text/plain")
        path = urllib.parse.urlsplit(self.path).path
        if not path.startswith("/api/kv/"):
            return self._json(404, {"error": "not found"})
        ns, key = self._kv_key(path)
        if ns is None:
            return self._json(400, {"error": "bad key"})
        try:
            raw = self._body().decode("utf-8")
            json.loads(raw)  # must be valid JSON
        except Exception:
            return self._json(400, {"error": "invalid JSON"})
        KVS.put(ns, key, raw)
        self._json(200, {"ok": True})

    def do_POST(self):
        if not self._host_ok():
            return self._send(403, "forbidden", "text/plain")
        path = urllib.parse.urlsplit(self.path).path
        if path == "/api/lan":
            # turning phone access on opens a port to the network: only this app's own page may do it (the
            # custom header makes other websites' requests need a preflight, which is never approved)
            if self.headers.get("X-Chess-Coach") != "lan":
                return self._json(403, {"error": "forbidden"})
            try:
                req = json.loads(self._body(4096) or b"{}")
            except Exception:
                return self._json(400, {"error": "bad request"})
            if req.get("newcode"):
                new_lan_code()
            if req.get("on") is True:
                lan_start()
            elif req.get("on") is False:
                lan_stop()
            return self._json(200, lan_state())
        if path == "/api/restore":
            # ?check=1 only reads the backup and says what is in it; without it, everything saved is replaced
            if not self._update_ok("restore") or not KVS:
                return self._json(403, {"error": "forbidden"})
            try:
                rows, summary = read_backup(self._body(1 << 30))
                if "check=1" not in (urllib.parse.urlsplit(self.path).query or ""):
                    restore_backup(rows)
                    summary["restored"] = True
                return self._json(200, summary)
            except ValueError as e:
                return self._json(400, {"error": str(e)})
            except Exception as e:
                return self._json(500, {"error": "Restoring failed: %s" % e})
        if path == "/api/alive":
            try:
                req = json.loads(self._body(1024) or b"{}")
                tabs_ping(str(req.get("id", ""))[:40], req.get("state", "open"))
            except Exception:
                return self._json(400, {"error": "bad request"})
            return self._json(200, {"ok": True})
        if path == "/api/stop":
            if POOL:
                POOL.stop()
            return self._json(200, {"ok": True})
        if path == "/api/eval":
            if not POOL:
                return self._json(503, {"error": ENGINE_ERROR or "engine unavailable"})
            try:
                req = json.loads(self._body(1 << 20) or b"{}")
                fen, moves, depth = req.get("fen", ""), req.get("moves", []), int(req.get("depth", 16))
                multipv = int(req.get("multipv", 2))
                if not FEN_RE.match(fen) or not isinstance(moves, list) or len(moves) > 1200 \
                        or not all(isinstance(m, str) and MOVE_RE.match(m) for m in moves) or not 1 <= depth <= 40 \
                        or not 1 <= multipv <= 5:
                    return self._json(400, {"error": "bad position"})
                return self._json(200, POOL.analyse(fen, moves, depth, multipv))
            except Exception as e:
                return self._json(500, {"error": str(e)})
        if path == "/api/evalbatch":
            return self._eval_batch()
        if path == "/api/evalset":
            return self._eval_set()
        if path in ("/api/update/install", "/api/update/upload"):
            if not self._update_ok():
                return self._json(403, {"error": "forbidden"})
            if path == "/api/update/upload":
                try:
                    data = self._body(64 * 1024 * 1024)
                except ValueError:
                    return self._json(400, {"error": "That file is too big to be a Chess Coach update."})
                return self._install(data)
            try:
                req = json.loads(self._body(4096) or b"{}")
                want = req.get("version")
            except Exception:
                return self._json(400, {"error": "bad request"})
            if req.get("source") == "online":
                o = check_online()
                if not o or o["version"] != want:
                    return self._json(404, {"error": "That update is no longer available online."})
                try:
                    data = download_online(o)
                except ValueError as e:
                    return self._json(502, {"error": str(e)})
                except Exception as e:
                    return self._json(502, {"error": "The download failed (%s). Check your connection and try again." % e})
                return self._install(data)
            f = find_update()
            if not f or f[1] != want:
                return self._json(404, {"error": "The update file is no longer in your Downloads folder."})
            return self._install(f[0])
        self._json(404, {"error": "not found"})

    def _eval_batch(self):
        """POST {fen, moves[], indices[], depth}: analyse the position after moves[:i] for each i.
        Streams one JSON line per position, {"i", "r"} (same "r" as /api/eval) or {"i", "error"}."""
        if not POOL:
            return self._json(503, {"error": ENGINE_ERROR or "engine unavailable"})
        try:
            req = json.loads(self._body(1 << 20) or b"{}")
            fen, moves, indices = req.get("fen", ""), req.get("moves", []), req.get("indices", [])
            depth = int(req.get("depth", 16))
        except Exception:
            return self._json(400, {"error": "bad request"})
        if not isinstance(fen, str) or not FEN_RE.match(fen) or not isinstance(moves, list) or len(moves) > 1200 \
                or not all(isinstance(m, str) and MOVE_RE.match(m) for m in moves) or not 1 <= depth <= 40 \
                or not isinstance(indices, list) or len(indices) > 1201 \
                or not all(type(i) is int and 0 <= i <= len(moves) for i in indices):
            return self._json(400, {"error": "bad position"})
        self._stream_job(BatchJob(fen, [(i, moves[:i]) for i in indices], depth))

    def _eval_set(self):
        """POST {fen, lines[][], depth}: analyse the position after each move list (the trainer sends every
        legal reply to a position, so one request scores them all across the pool). Streams {"i", "r"}
        lines like /api/evalbatch, with i the index into lines."""
        if not POOL:
            return self._json(503, {"error": ENGINE_ERROR or "engine unavailable"})
        try:
            req = json.loads(self._body(1 << 20) or b"{}")
            fen, lines, depth = req.get("fen", ""), req.get("lines", []), int(req.get("depth", 14))
        except Exception:
            return self._json(400, {"error": "bad request"})
        if not isinstance(fen, str) or not FEN_RE.match(fen) or not isinstance(lines, list) or len(lines) > 400 \
                or not all(isinstance(l, list) and len(l) <= 40 and all(isinstance(m, str) and MOVE_RE.match(m) for m in l) for l in lines) \
                or not 1 <= depth <= 40:
            return self._json(400, {"error": "bad position"})
        self._stream_job(BatchJob(fen, list(enumerate(lines)), depth))

    def _stream_job(self, job):
        self.send_response(200)
        self.send_header("Content-Type", "application/x-ndjson")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Connection", "close")
        self.end_headers()
        try:
            for item in job.run():
                self.wfile.write((json.dumps(item) + "\n").encode("utf-8"))
                self.wfile.flush()
        except Exception:
            job.cancelled = True  # the page went away or cancelled: stop handing out positions
        self.close_connection = True

    def _kv_key(self, path):
        parts = path.split("/", 4)  # ['', 'api', 'kv', ns, key]
        if len(parts) != 5 or parts[3] not in KV_NAMESPACES:
            return None, None
        key = urllib.parse.unquote(parts[4])
        return (parts[3], key) if 0 < len(key) <= 512 else (None, None)

    def _file(self, name):
        p = os.path.join(WEB_DIR, name)
        if not os.path.isfile(p):
            return self._json(404, {"error": "missing " + name})
        with open(p, "rb") as f:
            self._send(200, f.read(), TYPES.get(os.path.splitext(name)[1], "application/octet-stream"))

    def _proxy(self, q):
        """Fetch public game data from chess.com or lichess for the page (no browser CORS limits)."""
        target = (q.get("url") or [""])[0]
        accept = (q.get("accept") or ["application/json"])[0]
        u = urllib.parse.urlsplit(target)
        if u.scheme != "https" or u.hostname not in FETCH_HOSTS:
            return self._json(400, {"error": "only chess.com and lichess.org can be fetched"})
        req = urllib.request.Request(target, headers={"User-Agent": USER_AGENT, "Accept": accept})
        try:
            resp = urllib.request.urlopen(req, context=SSL_CTX, timeout=120)
        except urllib.error.HTTPError as e:
            return self._json(e.code, {"error": "HTTP %d from %s" % (e.code, u.hostname)})
        except Exception as e:
            return self._json(502, {"error": "couldn't reach %s: %s" % (u.hostname, e)})
        # stream the body through as it arrives (lichess sends games one by one)
        self.send_response(200)
        self.send_header("Content-Type", resp.headers.get("Content-Type", "application/octet-stream"))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Connection", "close")
        self.end_headers()
        try:
            while True:
                chunk = resp.read(16384)
                if not chunk:
                    break
                self.wfile.write(chunk)
                self.wfile.flush()
        except Exception:
            pass
        finally:
            resp.close()
        self.close_connection = True



# ---------- phone access: a second listener for the home network, behind an access code ----------
# The main server only answers 127.0.0.1. Phone access opens another port on every network interface
# (0.0.0.0), so a phone on the same Wi-Fi (or on Tailscale) can use the app. Every request there needs the
# access code (once, then a cookie). Installing updates and changing phone access stay local-only.
LAN = {"server": None, "port": None}
LAN_LOCK = threading.Lock()
LAN_FAILS = {}  # client ip -> times of wrong codes
LAN_COOKIE = "cc_phone"


def settings_path():
    return os.path.join(DATA_DIR, "settings.json")


def load_settings():
    try:
        with open(settings_path(), encoding="utf-8") as f:
            s = json.load(f)
            return s if isinstance(s, dict) else {}
    except Exception:
        return {}


def save_settings(**kw):
    s = load_settings()
    s.update(kw)
    tmp = settings_path() + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(s, f)
    os.replace(tmp, settings_path())
    return s


def new_lan_code():
    """A 6-digit code to type on the phone, and the long random token its cookie carries."""
    code = "%06d" % secrets.randbelow(10 ** 6)
    save_settings(lan_code=code, lan_token=secrets.token_urlsafe(32))
    return code


def lan_ips():
    """This computer's addresses on private networks (home Wi-Fi/Ethernet) and Tailscale, best first."""
    found = set()
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("10.255.255.255", 1))  # no packet is sent; this just picks the outgoing interface
        found.add(s.getsockname()[0])
        s.close()
    except OSError:
        pass
    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            found.add(info[4][0])
    except OSError:
        pass
    out = []
    for ip in found:
        try:
            a = ipaddress.ip_address(ip)
        except ValueError:
            continue
        ts = a in ipaddress.ip_network("100.64.0.0/10")
        if a.is_loopback or a.is_link_local or not (a.is_private or ts):
            continue
        out.append({"ip": ip, "kind": "tailscale" if ts else "wifi"})
    out.sort(key=lambda x: (x["kind"] == "tailscale", not x["ip"].startswith("192.168."), x["ip"]))
    return out


def lan_state():
    s = load_settings()
    on = LAN["server"] is not None
    urls = [dict(x, url="http://%s:%d/" % (x["ip"], LAN["port"])) for x in lan_ips()] if on else []
    return {"on": on, "port": LAN["port"], "code": s.get("lan_code") if on else None, "urls": urls,
            "error": LAN.get("error")}


def lan_start(port=None, wait=0):
    with LAN_LOCK:
        if LAN["server"]:
            return True
        s = load_settings()
        if not s.get("lan_code") or not s.get("lan_token"):
            new_lan_code()
        first = int(port or s.get("lan_port") or 8766)
        server = None
        deadline = time.time() + wait
        while wait and not server and time.time() < deadline:
            try:
                server = ThreadingHTTPServer(("0.0.0.0", first), LanHandler)
            except OSError:
                time.sleep(0.3)
        for p in [] if server else [first] + [q for q in range(8766, 8786) if q != first]:
            try:
                server = ThreadingHTTPServer(("0.0.0.0", p), LanHandler)
                break
            except OSError:
                continue
        if not server:
            LAN["error"] = "No free network port between 8766 and 8785."
            return False
        server.daemon_threads = True
        LAN.update(server=server, port=server.server_address[1], error=None)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        save_settings(lan=True, lan_port=LAN["port"])
        for u in lan_state()["urls"]:
            log("Phone access: %s (code %s)" % (u["url"], load_settings().get("lan_code")))
        return True


def lan_stop(remember=True):
    with LAN_LOCK:
        server = LAN["server"]
        LAN["server"] = None
        if server:
            threading.Thread(target=lambda: (server.shutdown(), server.server_close()), daemon=True).start()
        if remember:
            save_settings(lan=False)


def qr_svg(text):
    """The text as a QR code (SVG), or None if the QR library is missing."""
    try:
        from qrcodegen import QrCode
    except Exception:
        return None
    qr = QrCode.encode_text(text, QrCode.Ecc.MEDIUM)
    n, b = qr.get_size(), 3
    path = "".join("M%d,%dh1v1h-1z" % (x + b, y + b) for y in range(n) for x in range(n) if qr.get_module(x, y))
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" shape-rendering="crispEdges">'
            '<rect width="100%%" height="100%%" fill="#fff"/><path d="%s" fill="#000"/></svg>' % (n + 2 * b, n + 2 * b, path))


LOGIN_PAGE = """<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Chess Coach</title><style>body{margin:0;font:17px/1.5 system-ui,sans-serif;background:#22211e;color:#ecebe7;display:grid;place-items:center;min-height:100vh}
form{background:#2d2b27;border:1px solid #3b3934;border-radius:14px;padding:24px;width:min(340px,90vw)}h1{font-size:24px;margin:0 0 6px}
p{color:#a7a49c;font-size:15px;margin:0 0 16px}input{width:100%%;box-sizing:border-box;font-size:28px;letter-spacing:.3em;text-align:center;padding:10px;border-radius:8px;border:1px solid #3b3934;background:#22211e;color:#ecebe7}
button{margin-top:14px;width:100%%;min-height:48px;border:0;border-radius:8px;background:#5d9a2f;color:#fff;font-size:18px;font-weight:700}.err{color:#f28b82}</style></head>
<body><form method="post" action="/phone-login"><h1>Chess Coach</h1><p>Enter the access code shown on your computer, under Phone access.</p>%s
<input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" required autofocus aria-label="Access code">
<button>Open Chess Coach</button></form></body></html>"""


class LanHandler(Handler):
    """The phone listener: the same app, behind the access code."""
    LAN_ONLY_LOCAL = ("/api/update/install", "/api/update/upload", "/api/lan", "/api/alive", "/api/backup", "/api/restore")

    def _host_ok(self):
        return True  # any address of this computer; the access code protects it instead

    def _authed(self):
        tok = load_settings().get("lan_token") or ""
        for part in (self.headers.get("Cookie") or "").split(";"):
            k, _, v = part.strip().partition("=")
            if k == LAN_COOKIE and tok and hmac.compare_digest(v, tok):
                return True
        return False

    def _blocked(self):
        ip = self.client_address[0]
        now = time.time()
        LAN_FAILS[ip] = [t for t in LAN_FAILS.get(ip, []) if now - t < 600]
        return len(LAN_FAILS[ip]) >= 8

    def _try_code(self, code):
        """True and a cookie if the code is right. Eight wrong codes from one device lock it out for 10 minutes."""
        if self._blocked():
            return None
        s = load_settings()
        if code and s.get("lan_code") and hmac.compare_digest(str(code), s["lan_code"]):
            LAN_FAILS.pop(self.client_address[0], None)
            return "%s=%s; Max-Age=31536000; Path=/; HttpOnly; SameSite=Lax" % (LAN_COOKIE, s["lan_token"])
        LAN_FAILS.setdefault(self.client_address[0], []).append(time.time())
        return False

    def _redirect(self, cookie=None):
        self.send_response(303)
        self.send_header("Location", "/")
        if cookie:
            self.send_header("Set-Cookie", cookie)
        self.send_header("Content-Length", "0")
        self.end_headers()

    def _login(self, msg=""):
        self._send(401, LOGIN_PAGE % ('<p class="err">%s</p>' % msg if msg else ""), "text/html; charset=utf-8")

    def _gate(self):
        """Returns True when the request may go on to the app."""
        url = urllib.parse.urlsplit(self.path)
        if self.command == "POST" and url.path == "/phone-login":
            try:
                code = urllib.parse.parse_qs(self._body(4096).decode("utf-8", "replace")).get("code", [""])[0].strip()
            except ValueError:
                code = ""
            c = self._try_code(code)
            if c:
                self._redirect(c)
            else:
                self._login("Too many wrong codes. Wait 10 minutes and try again." if c is None else "That code isn't right. Check it on your computer.")
            return False
        q = urllib.parse.parse_qs(url.query)
        if self.command == "GET" and "code" in q:  # the QR code carries the code: log in and drop it from the address
            c = self._try_code(q["code"][0].strip())
            if c:
                self._redirect(c)
            else:
                self._login("Too many wrong codes. Wait 10 minutes and try again." if c is None else "That code has changed. Scan the new QR code or type the code.")
            return False
        if not self._authed():
            if self.command == "GET" and url.path in ("/", "/index.html"):
                self._login()
            else:
                self._json(401, {"error": "Enter the access code first."})
            return False
        if url.path.startswith(self.LAN_ONLY_LOCAL):
            self._json(403, {"error": "Only possible on the computer itself."})
            return False
        return True

    def do_GET(self):
        if self._gate():
            super().do_GET()

    def do_POST(self):
        if self._gate():
            super().do_POST()

    def do_PUT(self):
        if self._gate():
            super().do_PUT()


def already_running(port):
    try:
        with urllib.request.urlopen("http://127.0.0.1:%d/api/info" % port, timeout=1.5) as r:
            return json.load(r).get("app") is True
    except Exception:
        return False


def schedule_restart():
    """Stop serving and exit with RESTART_CODE, so the supervisor starts the newly installed version."""
    global RESTART
    RESTART = True
    try:
        with open(os.path.join(DATA_DIR, "restart.json"), "w") as f:
            json.dump({"port": PORT}, f)
    except OSError:
        pass
    threading.Timer(0.6, SERVER.shutdown).start()


# ---------- reopening the page from the program window ----------
# Every open tab of the page (on this computer, not phones) checks in at /api/alive every 5 s as "open" (visible)
# or "hidden", says "frozen" when the browser freezes it and "closed" when it goes away. Closing the whole browser
# can lose the "closed" message, so a tab that stops checking in counts as gone too. When the last tab is gone
# for a few seconds (a reload checks back in within that time), the window offers to open it again.
TABS = {}            # tab id -> (state, last check-in)
TABS_LOCK = threading.Lock()
TAB_GONE = {"open": 20, "hidden": 150}  # seconds without a check-in before a tab counts as gone (browsers slow
                                          # down timers in hidden tabs to once a minute)
CONSOLE = False      # True when someone can type in the program window
REOPEN = {"seen": False, "since": None, "asked": False, "url": ""}


def tabs_ping(tid, state):
    if not tid:
        return
    with TABS_LOCK:
        if state not in ("open", "hidden", "frozen"):
            TABS.pop(tid, None)
        else:
            TABS[tid] = (state, time.time())
        REOPEN["seen"] = True


def tabs_open():
    now = time.time()
    with TABS_LOCK:
        for tid, (state, t) in list(TABS.items()):
            if state != "frozen" and now - t > TAB_GONE.get(state, 20):
                del TABS[tid]
        return len(TABS)


def watch_tabs():
    def run():
        while True:
            time.sleep(1)
            if not REOPEN["seen"] or RESTART:
                continue
            if tabs_open():
                REOPEN["since"], REOPEN["asked"] = None, False
                continue
            REOPEN["since"] = REOPEN["since"] or time.time()
            if not REOPEN["asked"] and time.time() - REOPEN["since"] >= 4:
                REOPEN["asked"] = True
                log("")
                log("The Chess Coach tab was closed. The program is still running.")
                if CONSOLE:
                    log("Open it again? Type y and press Enter (or just close this window to quit).")
    threading.Thread(target=run, daemon=True).start()


def console_line(line):
    """A line typed in the program window."""
    a = line.strip().lower()
    if a in ("y", "yes", "o", "open"):
        if REOPEN["url"]:
            log("Opening " + REOPEN["url"])
            webbrowser.open(REOPEN["url"])
            REOPEN["asked"] = True
    elif a in ("n", "no"):
        log("OK. Type y and press Enter any time to open it.")


def stdin_lines():
    """Lines from stdin, read straight from file descriptor 0: a thread blocked inside sys.stdin's buffered reader
    can make Python abort with a lock error when the program exits."""
    buf = b""
    while True:
        try:
            chunk = os.read(0, 1024)
        except OSError:
            chunk = b""
        if not chunk:
            return
        buf += chunk
        while b"\n" in buf:
            line, buf = buf.split(b"\n", 1)
            yield line + b"\n"


def read_console(quit_at_end):
    """Read typed lines (in the child, the supervisor passes them on through our stdin). At the end of the stream:
    quit if it was the supervisor's pipe (it went away), otherwise just stop reading."""
    def run():
        for raw in stdin_lines():
            try:
                console_line(raw.decode("utf-8", "replace"))
            except Exception:
                pass
        if quit_at_end:
            os._exit(0)
    threading.Thread(target=run, daemon=True).start()


def supervise():
    """Run the program as a child process, and start it again whenever it exits after an update (the new
    process loads the new files). Ctrl+C and closing the window stop both."""
    env = dict(os.environ, CHESS_COACH_CHILD="1")
    try:
        if sys.stdin and sys.stdin.isatty():
            env["CHESS_COACH_CONSOLE"] = "1"
    except Exception:
        pass
    args = [a for a in sys.argv[1:] if a != "--restart"]
    restart = False
    cur = {}

    def forward():
        """Pass lines typed in this window on to the running child (y + Enter reopens the page)."""
        for line in stdin_lines():  # at the end (Ctrl+C, no window): stop reading, never close the child's stdin
            try:
                cur["child"].stdin.write(line)
                cur["child"].stdin.flush()
            except Exception:
                pass
    if env.get("CHESS_COACH_CONSOLE"):
        threading.Thread(target=forward, daemon=True).start()
    while True:
        # stdin is a pipe only we hold: if this process dies, the child sees it close and quits too.
        child = cur["child"] = subprocess.Popen([sys.executable, os.path.abspath(__file__)] + args + (["--restart"] if restart else []),
                                                env=env, stdin=subprocess.PIPE)
        if os.name != "nt":
            signal.signal(signal.SIGTERM, lambda *_: (child.terminate(), sys.exit(0)))
        try:
            code = child.wait()
        except KeyboardInterrupt:
            try:
                code = child.wait(timeout=15)
            except subprocess.TimeoutExpired:
                child.kill()
                code = 0
        if code != RESTART_CODE:
            return code
        restart = True


def main():
    global POOL, KVS, ENGINE_ERROR, PORT, SERVER, CONSOLE
    ap = argparse.ArgumentParser(description="Chess Coach")
    ap.add_argument("--port", type=int, default=8765)
    ap.add_argument("--engines", type=int, default=0, help="number of engines to run in parallel (default: one per CPU core)")
    ap.add_argument("--no-browser", action="store_true")
    ap.add_argument("--data", help="folder for your saved data (default: your user data folder)")
    ap.add_argument("--restart", action="store_true", help=argparse.SUPPRESS)
    ap.add_argument("--no-supervisor", action="store_true", help=argparse.SUPPRESS)
    args = ap.parse_args()
    if os.environ.get("CHESS_COACH_CHILD") == "1":
        # our stdin is the supervisor's pipe: typed lines come through it, and it closes if the supervisor dies
        CONSOLE = os.environ.get("CHESS_COACH_CONSOLE") == "1"
        read_console(True)
    else:
        try:
            CONSOLE = bool(sys.stdin and sys.stdin.isatty())
        except Exception:
            CONSOLE = False
        if CONSOLE:
            read_console(False)
    set_data_dir(args.data or os.environ.get("CHESS_COACH_DATA") or default_data_dir())

    log("Chess Coach %s" % VERSION)
    if not args.restart and already_running(args.port):
        log("Already running; opening it in your browser.")
        if not args.no_browser:
            webbrowser.open("http://127.0.0.1:%d/" % args.port)
        return
    if not os.path.isfile(os.path.join(WEB_DIR, "index.html")):
        log("The 'web' folder is missing. Keep chess_coach.py next to the web folder from the download.")
        return

    migrate_data(search=not (args.data or os.environ.get("CHESS_COACH_DATA")))
    KVS = KV(DB_PATH)
    path = find_engine()
    if path:
        # One single-threaded engine per logical CPU: positions are independent, so this uses every core.
        n = args.engines or max(1, os.cpu_count() or 2)
        try:
            POOL = Pool(path, n)
            log("Running %d Stockfish engine%s in parallel." % (n, "" if n == 1 else "s"))
        except Exception as e:
            ENGINE_ERROR = "Stockfish failed to start: %s" % e
            log(ENGINE_ERROR)
    else:
        ENGINE_ERROR = "Stockfish isn't installed; see the program window."

    server = None
    want = None
    if args.restart:  # come back on the same port, so the open page can reload; the old process may still hold it briefly
        try:
            rp = os.path.join(DATA_DIR, "restart.json")
            with open(rp) as f:
                want = int(json.load(f)["port"])
            os.remove(rp)
        except Exception:
            want = args.port
        deadline = time.time() + 20
        while not server and time.time() < deadline:
            try:
                server = ThreadingHTTPServer(("127.0.0.1", want), Handler)
            except OSError:
                time.sleep(0.3)
    for port in ([] if server else range(args.port, args.port + 20)):
        try:
            server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
            break
        except OSError:
            continue
    if not server:
        log("Couldn't find a free port.")
        return
    server.daemon_threads = True
    SERVER = server
    PORT = server.server_address[1]
    url = "http://127.0.0.1:%d/" % PORT
    log("")
    log("Chess Coach is running at " + url)
    log("Saved data: " + DATA_DIR)
    log("Keep this window open while you use it. Close it (or press Ctrl+C) to quit.")
    REOPEN["url"] = url
    if CONSOLE:
        log("Closed the tab by accident? Type y here and press Enter to open it again.")
    watch_tabs()
    if load_settings().get("lan"):
        lan_start(wait=10 if args.restart else 0)
    if not args.no_browser and PORT != want:
        threading.Timer(0.8, lambda: webbrowser.open(url)).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        log("Shutting down...")
        lan_stop(remember=False)
        server.server_close()
        if POOL:
            POOL.quit()
    return RESTART_CODE if RESTART else 0


def run_child():
    """Run main() and leave with os._exit: the stdin watcher thread would block a normal interpreter exit."""
    code = 1
    try:
        code = main() or 0
    except SystemExit as e:
        code = e.code if isinstance(e.code, int) else (0 if e.code is None else 1)
    except BaseException:
        import traceback
        traceback.print_exc()
    finally:
        sys.stdout.flush()
        sys.stderr.flush()
    os._exit(code)


if __name__ == "__main__":
    if os.environ.get("CHESS_COACH_CHILD") == "1":
        run_child()
    elif "--no-supervisor" in sys.argv:
        sys.exit(main())
    else:
        sys.exit(supervise())
