# Backup and restore test: save some data, download a backup from the page, change the data, restore the backup
# through the page, and check everything came back (and that a copy of the replaced data was kept).
# Run after build.py: python tests/test_backup.py (needs Playwright; STOCKFISH can point at an engine).
import asyncio, gzip, json, os, shutil, subprocess, sys, tempfile, time, urllib.request
from playwright.async_api import async_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = tempfile.mkdtemp()
shutil.copytree(os.path.join(ROOT, "dist", "Chess Coach"), os.path.join(D, "app"), ignore=shutil.ignore_patterns("engine", "*.db"))
URL = "http://127.0.0.1:8795"
FAILS = []
def check(ok, msg):
    print(("PASS " if ok else "FAIL ") + msg)
    if not ok: FAILS.append(msg)
def req(method, path, body=None, headers=None):
    r = urllib.request.Request(URL + path, data=body, method=method, headers=headers or {})
    try:
        with urllib.request.urlopen(r) as f: return f.status, f.read()
    except urllib.error.HTTPError as e: return e.code, e.read()
def put(ns, k, v): return req("PUT", "/api/kv/%s/%s" % (ns, k), json.dumps(v).encode(), {"Content-Type": "application/json"})
def get(ns, k):
    st, b = req("GET", "/api/kv/%s/%s" % (ns, k)); return json.loads(b) if st == 200 else None
proc = subprocess.Popen([sys.executable, "chess_coach.py", "--no-browser", "--no-supervisor", "--engines", "1", "--port", "8795", "--data", D + "/data"],
                        cwd=D + "/app", stdout=open(D + "/log.txt", "w"), stderr=subprocess.STDOUT)
for _ in range(100):
    try: urllib.request.urlopen(URL + "/api/info", timeout=1); break
    except Exception: time.sleep(0.3)
async def main():
    put("meta", "course:london", {"lines": {"main": {"box": 3}}})
    put("games", "chess.com|tester", {"items": [{"id": "c:1"}], "olderDone": False})
    put("pos", "14:c:1", [{"ev": {"cp": 20}}])
    check(req("GET", "/api/backup")[0] == 403 and req("POST", "/api/restore", b"{}")[0] == 403, "backup and restore need the page's own header")
    async with async_playwright() as p:
        b = await p.chromium.launch(); ctx = await b.new_context(accept_downloads=True); pg = await ctx.new_page()
        errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(URL + "/"); await pg.wait_for_timeout(1200)
        await pg.click("#bkbtn"); await pg.wait_for_timeout(200)
        async with pg.expect_download() as dl:
            await pg.click("#bkmake")
        d = await dl.value
        path = D + "/" + d.suggested_filename; await d.save_as(path)
        doc = json.loads(gzip.decompress(open(path, "rb").read()))
        keys = {(r[0], r[1]) for r in doc["rows"]}
        check(d.suggested_filename.startswith("chess-coach-backup-") and doc["app"] == "chess-coach" and {("meta", "course:london"), ("games", "chess.com|tester"), ("pos", "14:c:1")} <= keys,
              "the backup file holds the saved data (%s, %d entries)" % (d.suggested_filename, len(doc["rows"])))
        check("Saved" in await pg.inner_text("#bkmsg"), "the page says where the backup went")
        # change things, then restore
        put("meta", "course:london", {"lines": {}}); put("meta", "extra", {"x": 1})
        await pg.set_input_files("#bkfile", path); await pg.wait_for_selector("#bkgo")
        txt = await pg.inner_text("#bkres")
        check("1 analyzed game" in txt and "1 account" in txt, "restore first shows what is in the backup (%s)" % txt.split("\n")[0][:90])
        check(get("meta", "extra") == {"x": 1}, "looking at a backup changes nothing")
        await pg.click("#bkgo"); await pg.wait_for_timeout(2500)
        check(get("meta", "course:london") == {"lines": {"main": {"box": 3}}} and get("meta", "extra") is None, "restoring brings the backup back and replaces the rest")
        bdir = os.path.join(D, "data", "backups")
        check(any(f.startswith("before-restore-") for f in os.listdir(bdir)), "a copy of the replaced data is kept")
        # a file that isn't a backup
        bad = D + "/bad.json.gz"; open(bad, "wb").write(gzip.compress(b'{"hello": 1}'))
        await pg.click("#bkbtn"); await pg.set_input_files("#bkfile", bad); await pg.wait_for_timeout(800)
        check("isn't a Chess Coach backup" in await pg.inner_text("#bkres"), "a wrong file is refused with a clear message")
        check(not errs, "no page errors " + "; ".join(errs))
        await b.close()
try:
    asyncio.run(main())
finally:
    proc.terminate()
    try: proc.wait(10)
    except subprocess.TimeoutExpired: proc.kill()
    shutil.rmtree(D, ignore_errors=True)
print("\nall checks passed" if not FAILS else "\n%d FAILED" % len(FAILS))
sys.exit(1 if FAILS else 0)
