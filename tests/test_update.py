"""Online update test (no network): the GitHub feed is faked by replacing gh_get.

  python build.py
  python tests/test_update.py

Checks: feed parsing and validation, caching, the version comparison, the sha256 check, the host
allowlist (also on redirects), and that the downloaded zip installs over a copy of the program.
"""
import hashlib, importlib.util, json, os, re, shutil, sys, tempfile, urllib.error

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REL = os.path.join(ROOT, "dist", "release")
fails = []


def check(ok, msg):
    print(("PASS " if ok else "FAIL ") + msg)
    if not ok:
        fails.append(msg)


spec = importlib.util.spec_from_file_location("cc", os.path.join(ROOT, "app", "chess_coach.py"))
cc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cc)

zipdata = open(os.path.join(REL, "Chess-Coach.zip"), "rb").read()
info = json.load(open(os.path.join(REL, "version.json")))
FEED_URL = "https://github.com/someone/chess-coach/releases/latest/download/version.json"
ZIP_URL = "https://github.com/someone/chess-coach/releases/download/%s/Chess-Coach.zip" % info["tag"]
served = {FEED_URL: json.dumps(info).encode(), ZIP_URL: zipdata}
calls = []
real_get = cc.gh_get


def fake_get(url, limit, timeout=60):
    calls.append(url)
    if url not in served:
        raise urllib.error.URLError("404")
    return served[url]


cc.gh_get = fake_get
cc.log = lambda *a: None
cc.VERSION = "2026.01.01.0000"

cc.UPDATE_REPO = ""
check(cc.check_online(True) is None and not calls, "no repository set: nothing is checked")
cc.UPDATE_REPO = "someone/chess-coach"
o = cc.check_online(True)
check(o and o["version"] == info["version"] and o["sha256"] == info["sha256"], "a newer release is found")
n = len(calls)
check(cc.check_online() == o and len(calls) == n, "the answer is cached")
cc.VERSION = info["version"]
check(cc.check_online(True) is None, "the same version is not offered")
cc.VERSION = "2026.01.01.0000"
for bad, what in [({**info, "sha256": "xyz"}, "a bad checksum"), ({**info, "zip": "../evil.zip"}, "a bad file name"),
                  ({**info, "version": "9999"}, "a bad version"), ({**info, "tag": "a/b"}, "a bad tag")]:
    served[FEED_URL] = json.dumps(bad).encode()
    check(cc.check_online(True) is None, "rejects " + what)
served[FEED_URL] = b"not json"
check(cc.check_online(True) is None, "rejects a broken feed")
served[FEED_URL] = json.dumps(info).encode()
o = cc.check_online(True)

tmp = tempfile.mkdtemp()
cc.DATA_DIR = os.path.join(tmp, "data")
os.makedirs(cc.DATA_DIR)
try:
    cc.download_online({**o, "sha256": "0" * 64})
    check(False, "a download that doesn't match its checksum is refused")
except ValueError:
    check(True, "a download that doesn't match its checksum is refused")
data = cc.download_online(o)
check(data == zipdata and os.listdir(os.path.join(cc.DATA_DIR, "updates")) == ["chess-coach-%s.zip" % info["version"]], "the verified zip is downloaded and kept")

for url in ("https://example.com/x", "http://github.com/x", "https://github.com.evil.io/x"):
    try:
        real_get(url, 10)
        check(False, "refuses " + url)
    except ValueError:
        check(True, "refuses " + url)
try:
    cc._GhRedirect().redirect_request(None, None, 302, "", {}, "https://example.com/x")
    check(False, "refuses a redirect off GitHub")
except urllib.error.URLError:
    check(True, "refuses a redirect off GitHub")
check(cc.repo_ok("someone/chess-coach") and not cc.repo_ok("a/../b") and not cc.repo_ok("https://x/y") and not cc.repo_ok(""), "repository names are validated")

# install the downloaded zip over a copy of the program
prog = os.path.join(tmp, "prog")
shutil.copytree(os.path.join(ROOT, "dist", "Chess Coach"), prog, ignore=shutil.ignore_patterns("engine", "*.db"))
with open(os.path.join(prog, "chess_coach.py"), "r+", encoding="utf-8") as f:
    src = re.sub(r'^VERSION = "[^"]*"', 'VERSION = "2026.01.01.0000"', f.read(), count=1, flags=re.M)
    f.seek(0); f.write(src); f.truncate()
cc.ROOT = prog
ver = cc.apply_update(data)
now = open(os.path.join(prog, "chess_coach.py"), encoding="utf-8").read()
check(ver == info["version"] and 'VERSION = "%s"' % info["version"] in now, "the downloaded update installs")
shutil.rmtree(tmp, ignore_errors=True)

print("\n%d check(s) failed" % len(fails) if fails else "\nall checks passed")
sys.exit(1 if fails else 0)
