# Phone access test: turn it on from the computer, then log in from a "phone" (a separate browser with no
# cookie) over the network address, and check what the phone may and may not do.
# Run after build.py: python tests/test_phone.py (needs Playwright; STOCKFISH can point at an engine).
import asyncio, os, shutil, subprocess, sys, tempfile, time, json, urllib.request
from playwright.async_api import async_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TMP = tempfile.mkdtemp()
D = TMP
shutil.copytree(os.path.join(ROOT, "dist", "Chess Coach"), os.path.join(D, "app"), ignore=shutil.ignore_patterns("engine", "*.db"))
SH = os.environ.get("SHOTS")
FAILS = []
def start():
    p = subprocess.Popen([sys.executable, "chess_coach.py", "--no-browser", "--no-supervisor", "--port", "8793", "--data", D + "/data"], cwd=D + "/app", stdout=open(D + "/log.txt", "a"), stderr=subprocess.STDOUT)
    for _ in range(100):
        try: urllib.request.urlopen("http://127.0.0.1:8793/api/info", timeout=1); break
        except Exception: time.sleep(0.3)
    return p
proc = start()
def check(ok, msg):
    print(("PASS " if ok else "FAIL ") + msg)
    if not ok: FAILS.append(msg)
async def main():
    global proc
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pc = await b.new_page(viewport={"width": 1100, "height": 900})
        errs = []; pc.on("pageerror", lambda e: errs.append(str(e)))
        await pc.goto("http://127.0.0.1:8793/"); await pc.wait_for_timeout(1500)
        check(await pc.locator("#lanbtn").is_visible(), "computer: Phone access button in the footer")
        await pc.click("#lanbtn"); await pc.wait_for_timeout(500)
        await pc.click('[data-lan="on"]'); await pc.wait_for_timeout(1000)
        st = await pc.evaluate("fetch('/api/lan').then(r=>r.json())")
        print("state", {k: st[k] for k in ("on", "port", "code")}, [u["url"] for u in st["urls"]])
        check(st["on"] and len(st["code"]) == 6 and st["urls"], "computer: phone access turns on with a code and an address")
        img_ok = await pc.evaluate("(() => { const i = document.querySelector('.lanqr img'); return i && i.complete && i.naturalWidth > 0; })()")
        check(img_ok, "computer: QR code image loads")
        SH and await pc.screenshot(path=os.path.join(SH, "lan_pc.png"))
        url, code = st["urls"][0]["url"], st["code"]
        # a phone: a fresh browser, no cookie
        ph = await b.new_context(viewport={"width": 390, "height": 800}, device_scale_factor=2, is_mobile=True, has_touch=True)
        pg = await ph.new_page(); perr = []; pg.on("pageerror", lambda e: perr.append(str(e)))
        await pg.goto(url); await pg.wait_for_timeout(500)
        check("access code" in (await pg.content()), "phone: asks for the access code")
        r = await pg.request.get(url + "api/kvkeys/meta"); check(r.status == 401, "phone: API refused without the code")
        await pg.fill("input[name=code]", "000000" if code != "000000" else "111111"); await pg.click("button"); await pg.wait_for_timeout(300)
        check("isn't right" in await pg.content(), "phone: wrong code refused")
        SH and await pg.screenshot(path=os.path.join(SH, "lan_login.png"))
        await pg.fill("input[name=code]", code); await pg.click("button"); await pg.wait_for_timeout(2500)
        info = await pg.evaluate("fetch('/api/info').then(r=>r.json())")
        check(info.get("phone") is True and await pg.locator("#t-analysis").count() == 1, "phone: right code opens the app (phone mode)")
        check(await pg.locator("#lanbtn").is_hidden(), "phone: no Phone access button on the phone")
        r = await pg.request.post(url + "api/lan", data=json.dumps({"on": False}), headers={"X-Chess-Coach": "lan", "Content-Type": "application/json"})
        check(r.status == 403, "phone: can't change phone access")
        r = await pg.request.post(url + "api/update/install", data="{}", headers={"X-Chess-Coach": "update"})
        check(r.status == 403, "phone: can't install updates")
        await pg.click("#t-analysis"); await pg.wait_for_function("document.querySelectorAll('#anlines .anl').length >= 1", timeout=60000)
        check(True, "phone: Stockfish answers on the analysis board")
        await pg.wait_for_timeout(1500); SH and await pg.screenshot(path=os.path.join(SH, "lan_phone.png"))
        # QR link logs a second phone straight in
        ph2 = await b.new_context(); p2 = await ph2.new_page()
        await p2.goto(url + "?code=" + code); await p2.wait_for_timeout(1500)
        check(p2.url == url and await p2.locator("#t-analysis").count() == 1, "QR link logs in and drops the code from the address")
        # lockout after 8 wrong codes
        ph3 = await b.new_context(); p3 = await ph3.new_page()
        for k in range(8):
            await p3.request.post(url + "phone-login", form={"code": "%06d" % ((int(code) + 1 + k) % 10**6)})
        r = await p3.request.post(url + "phone-login", form={"code": code})
        check("Too many wrong codes" in await r.text(), "8 wrong codes lock the device out, even for the right code")
        # new code signs phones out
        await pc.click('[data-lan="newcode"]'); await pc.wait_for_timeout(500)
        r = await pg.request.get(url + "api/kvkeys/meta"); check(r.status == 401, "new code signs the phone out")
        # survives a restart
        proc.terminate(); proc.wait(); proc = start()
        st2 = json.load(urllib.request.urlopen("http://127.0.0.1:8793/api/lan"))
        check(st2["on"] and st2["port"] == st["port"], "phone access is back on after a restart, same port")
        await pc.goto("http://127.0.0.1:8793/"); await pc.wait_for_timeout(1000)
        await pc.click("#lanbtn"); await pc.wait_for_timeout(400); await pc.click('[data-lan="off"]'); await pc.wait_for_timeout(800)
        try: urllib.request.urlopen(url, timeout=2); closed = False
        except Exception: closed = True
        check(closed, "turning it off closes the network port")
        check(not errs and not perr, "no page errors " + str(errs + perr))
        await b.close()
try: asyncio.run(main())
finally:
    proc.terminate(); shutil.rmtree(TMP, ignore_errors=True)
print("\n%d check(s) failed" % len(FAILS) if FAILS else "\nall checks passed")
sys.exit(1 if FAILS else 0)
