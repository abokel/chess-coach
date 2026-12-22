# Reopen-the-page test: the program runs in a terminal (a pseudo-terminal here, like the program window), a browser
# tab opens and closes, and the window offers to open it again; typing y and Enter opens the browser.
# Run after build.py: python tests/test_reopen.py (Linux or Mac; needs Playwright; STOCKFISH can point at an engine).
import asyncio, os, pty, select, shutil, subprocess, sys, tempfile, time
from playwright.async_api import async_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = tempfile.mkdtemp()
shutil.copytree(os.path.join(ROOT, "dist", "Chess Coach"), os.path.join(D, "app"), ignore=shutil.ignore_patterns("engine", "*.db"))
OPENED = os.path.join(D, "opened.txt")
with open(os.path.join(D, "browser.sh"), "w") as f:  # stands in for the browser: notes each page it is asked to open
    f.write('#!/bin/sh\necho "$@" >> "%s"\n' % OPENED)
os.chmod(os.path.join(D, "browser.sh"), 0o755)
FAILS = []
def check(ok, msg):
    print(("PASS " if ok else "FAIL ") + msg)
    if not ok: FAILS.append(msg)
def opened():
    if not os.path.exists(OPENED): return []
    with open(OPENED) as f: return f.read().split()
out = b""
def read(t, until=None):
    """Collect the window's output for up to t seconds (stop early once `until` shows up)."""
    global out
    end = time.time() + t
    while time.time() < end and not (until and until in out):
        r, _, _ = select.select([m], [], [], 0.2)
        if r:
            try: out += os.read(m, 4096)
            except OSError: break
m, sl = pty.openpty()
env = dict(os.environ, BROWSER=os.path.join(D, "browser.sh"), PYTHONUNBUFFERED="1")
proc = subprocess.Popen([sys.executable, "chess_coach.py", "--port", "8794", "--engines", "1", "--data", D + "/data"], cwd=D + "/app",
                        stdin=sl, stdout=sl, stderr=sl, env=env)
URL = "http://127.0.0.1:8794/"
CLOSED = b"tab was closed"
async def tab(close):
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page()
        await pg.goto(URL); await pg.wait_for_timeout(1500)
        if close == "tab":
            await pg.reload(); await pg.wait_for_timeout(1000)
            await asyncio.to_thread(read, 6)
            check(CLOSED not in out, "a reload is not a closed tab")
            await pg.close(run_before_unload=True); await asyncio.sleep(1)
        await b.close()  # "browser": the whole browser closes at once, so the tab's goodbye may never arrive
try:
    read(20, b"Type y here"); time.sleep(1.5)
    check(b"Type y here and press Enter" in out, "the window says how to reopen the page")
    check(opened() == [URL], "the page opens at start")
    asyncio.run(tab("tab"))
    t0 = time.time(); read(40, CLOSED)  # a real browser says goodbye at once; headless Chromium often doesn't, then
    # the tab counts as gone 20 s after its last check-in
    check(CLOSED in out and b"Type y and press Enter" in out, "closing the tab: the window offers to open it again (%.0f s)" % (time.time() - t0))
    os.remove(OPENED)
    os.write(m, b"y\n"); read(3, b"Opening")
    time.sleep(0.5)
    check(opened() == [URL], "y + Enter opens the page again")
    n = out.count(CLOSED)
    asyncio.run(tab("browser"))
    t0 = time.time()
    while out.count(CLOSED) == n and time.time() - t0 < 45: read(1)
    check(out.count(CLOSED) == n + 1, "closing the whole browser is noticed too (%.0f s)" % (time.time() - t0))
    os.write(m, b"n\n"); read(3, b"any time")
    check(b"any time to open it" in out, "n + Enter: keeps running and says y works any time")
finally:
    proc.terminate()
    try: proc.wait(15)
    except subprocess.TimeoutExpired: proc.kill()
    shutil.rmtree(D, ignore_errors=True)
print("\nall checks passed" if not FAILS else "\n%d FAILED" % len(FAILS))
sys.exit(1 if FAILS else 0)
