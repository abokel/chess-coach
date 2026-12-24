"""Browser test of the opponent prep sheet (needs Playwright).

  python build.py
  python tests/test_prepsheet.py

Starts dist/Chess Coach/chess_coach.py on port 8821 with a temporary data folder and the mock chess.com
archive of tests/e2e_program.py (user "Tester"). Scouts Tester in the Learn tab, opens the prep sheet and
checks each section (header, Play this, weak spots, lines to review, how to beat them, warm up), that the
course button opens the course, Drill opens a drill, the warm-up buttons (build the bot, then play a saved
bot), Copy as text, Print (only the sheet prints), Escape, and the phone layout (390x844: no sideways
scrolling, one column, 44px tap targets). Set SHOTS to a folder to save desktop and phone screenshots.
Set STOCKFISH to a Stockfish binary to skip the download.
"""
import asyncio, os, re, shutil, subprocess, sys, tempfile, time
from playwright.async_api import async_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from e2e_program import fake_fetch  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8821
PERSONA = {"name": "Tester", "site": "chesscom", "built": 1766000000000, "n": 40, "na": 20, "styled": True, "aggr": 75, "trade": 50, "book": {}, "elo": 1200,
           "loss": {"opening": [0] * 60 + [12] * 2, "middlegame": [0] * 80 + [12] * 6, "endgame": [0] * 20 + [15] * 8}, "lossLow": [], "perHundred": {"blunders": 2}}


async def scout(pg):
    await pg.click("#t-learn"); await pg.wait_for_timeout(400)
    await pg.fill("#prepuser", "Tester"); await pg.click("#prepgo")
    await pg.wait_for_function("document.getElementById('prepst').textContent.includes('recent games')", timeout=30000)
    await pg.wait_for_timeout(300)


async def open_sheet(pg):
    await pg.click("#psopen")
    await pg.wait_for_function("!document.getElementById('psov').hidden", timeout=5000)
    await pg.wait_for_timeout(200)


async def full_shot(pg, path):
    # the sheet scrolls inside a fixed overlay, so make the window as tall as the sheet for one picture
    vp = pg.viewport_size
    h = await pg.evaluate("document.querySelector('.pscard').getBoundingClientRect().height + 60")
    await pg.set_viewport_size({"width": vp["width"], "height": int(h)}); await pg.wait_for_timeout(200)
    await pg.screenshot(path=path)
    await pg.set_viewport_size(vp); await pg.wait_for_timeout(100)


async def run(url):
    fails = []
    def check(ok, msg):
        print(("PASS " if ok else "FAIL ") + msg)
        if not ok: fails.append(msg)
    shots = os.environ.get("SHOTS")
    if shots: os.makedirs(shots, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={"width": 1280, "height": 900})
        await ctx.grant_permissions(["clipboard-read", "clipboard-write"], origin=url.rstrip("/"))
        pg = await ctx.new_page()
        errors = []
        pg.on("pageerror", lambda e: errors.append(str(e)))
        await pg.route("**/api/fetch*", fake_fetch)
        await pg.goto(url); await pg.wait_for_timeout(800)
        await scout(pg)
        check(await pg.is_visible("#psopen") and "Prep sheet" in await pg.inner_text("#psopen"), "scouting shows a Prep sheet button in the prep card")
        await open_sheet(pg)
        P = await pg.evaluate("ChessCoach.PREP.res.P")
        R = await pg.evaluate("ChessCoach.recommend(ChessCoach.PREP.res.P)")
        D = await pg.evaluate("ChessCoach.PS.D")
        out = await pg.inner_text("#psout")
        check(await pg.is_visible("#psov") and "Prep sheet: Tester" in await pg.inner_text("#psh"), "the sheet opens over the page")
        # 1. header
        rec = "%d-%d-%d" % (P["res"]["win"], P["res"]["draw"], P["res"]["loss"])
        meta = await pg.inner_text("#psout .psmeta")
        check(rec in meta and str(P["n"]) in meta and "chess.com" in out, "header: site, record %s and %d games" % (rec, P["n"]))
        check(D["tc"] and D["tcCat"] == P["tcs"][0][0] and D["tcCat"] in meta and (not D["clock"] or D["clock"] in meta), "header: their usual time control (" + D["tc"] + ")")
        check(D["rating"] and str(D["rating"]["elo"]) in meta, "header: their latest rating (" + str(D["rating"]) + ")")
        # 2. play this
        secs = await pg.eval_on_selector_all("#psout .pssec h3", "a => a.map(x => x.textContent)")
        check(secs[:5] == ["Play this", "Their weak spots", "Review before the game", "How to beat Tester", "Warm up"], "sections in order: " + " / ".join(secs))
        play = await pg.inner_text("#psout .psplay")
        check(("1." + R["white"]["move"]) in play and R["white"]["why"] in play, "Play this: as White 1." + R["white"]["move"] + " with why")
        check(len(R["black"]) >= 1 and all(("As Black vs 1." + x["first"]) in play and x["why"] in play for x in R["black"]), "Play this: as Black against each first move (" + ", ".join(x["first"] + ": " + x["course"] for x in R["black"]) + ")")
        recs = [R["white"]] + R["black"]
        nbtn = sum(1 for x in recs if x.get("course"))
        check(await pg.locator("#psout .psplay .recbtns [data-popen]").count() == nbtn, "an Open course button for each recommendation (%d)" % nbtn)
        drills = await pg.eval_on_selector_all("#psout .psplay .recbtns [data-pline]", "a => a.map(x => x.dataset.pcourse + '|' + x.dataset.pline)")
        want = [x["course"] + "|" + x["line"]["id"] for x in recs if x.get("course") and x.get("line")]
        check(len(drills) >= 1 and drills == want and all(x["line"]["name"] in play for x in recs if x.get("course") and x.get("line")), "a Drill this line button with the line's name for each (" + ", ".join(want) + ")")
        nalso = sum(len(x.get("also") or []) for x in recs)
        check(await pg.locator("#psout .psplay .recalso [data-popen]").count() == nalso, "the second choices as smaller links (%d)" % nalso)
        # 3. weak spots, the same as the prep card's
        po = await pg.inner_text("#prepout")
        check(all(w["txt"] in po for w in D["weak"]) and all(x["txt"] in po for x in D["left"]), "weak spots (%d) and where they leave the courses (%d) match the prep card" % (len(D["weak"]), len(D["left"])))
        card_weak = set(re.findall(r"after [^;\n]*? score only \d+% \(\d+ games\)", po))
        check(len(D["weak"]) == len(card_weak), "the prep card's weak spots, each once (%d of %d mentions)" % (len(D["weak"]), po.count("score only")))
        check(sum(len(w["courses"]) for w in D["weak"]) == po.count("score only"), "a weak spot two courses share names both")
        if D["weak"]: print("   e.g.:", ", ".join(D["weak"][0]["courses"]) + ":", D["weak"][0]["txt"])
        # 4. lines to review, the same as the prep card's
        card_rev = await pg.eval_on_selector_all("#prepout .row [data-pline]", "a => a.map(x => x.dataset.pcourse + '|' + x.dataset.pline)")
        sheet_rev = await pg.eval_on_selector_all("#psout .psrev [data-pline]", "a => a.map(x => x.dataset.pcourse + '|' + x.dataset.pline)")
        check(len(sheet_rev) >= 1 and sheet_rev == card_rev, "lines to review as Drill buttons, the prep card's (%d)" % len(sheet_rev))
        check(all(r["name"] in out for r in D["review"]), "each with the line's name (" + ", ".join(r["name"] for r in D["review"][:3]) + ")")
        # 5. how to beat them
        ntips = await pg.locator("#psout .extips > div").count()
        check(ntips == len(D["tips"]) and ntips >= 1, "how to beat them: %d tips (%s)" % (ntips, ", ".join(t["t"] for t in D["tips"])))
        # 6. warm up without a bot
        check(await pg.locator("#psout [data-psbuild]").count() == 1 and await pg.locator("#psout [data-psbot]").count() == 0, "warm up: no bot yet, a button to build it")
        check("undefined" not in out and "NaN" not in out and "null" not in out, "no undefined, NaN or null in the sheet")
        # 7. copy as text
        await pg.click("#pscopy"); await pg.wait_for_timeout(300)
        txt = await pg.evaluate("navigator.clipboard.readText()")
        check("Copied" in await pg.inner_text("#psmsg") and txt == await pg.evaluate("ChessCoach.prepSheetText()"), "Copy as text copies the sheet (" + str(len(txt)) + " characters)")
        check(("As White: 1." + R["white"]["move"]) in txt and all(("As Black vs 1." + x["first"]) in txt for x in R["black"]) and "PLAY THIS" in txt and "REVIEW BEFORE THE GAME" in txt and "HOW TO BEAT TESTER" in txt, "the text has the recommendation, the lines and the tips")
        check("\u2014" not in txt and "\u2014" not in out, "no em dashes")
        print("   " + txt.split("\n")[1] + " | " + [l for l in txt.split("\n") if l.startswith("As White")][0][:110])
        # print: only the sheet
        await pg.evaluate("() => { window.__printed = 0; window.print = () => { window.__printed++; }; }")
        await pg.click("#psprint")
        check(await pg.evaluate("window.__printed") == 1, "Print opens the print dialog")
        await pg.emulate_media(media="print")
        check(await pg.is_visible("#psout") and not await pg.is_visible("#tab-learn") and not await pg.is_visible("#pscopy"), "the print stylesheet shows only the sheet (no buttons)")
        await pg.emulate_media(media="screen")
        if shots:
            await full_shot(pg, os.path.join(shots, "prepsheet-desktop.png"))
        # Escape closes it
        await pg.keyboard.press("Escape"); await pg.wait_for_timeout(200)
        check(await pg.is_hidden("#psov") and await pg.evaluate("document.body.style.overflow") == "", "Escape closes the sheet")
        # the course button opens the course
        await open_sheet(pg)
        cid = await pg.locator("#psout [data-popen]").first.get_attribute("data-popen")
        await pg.locator("#psout [data-popen]").first.click(); await pg.wait_for_timeout(800)
        check(await pg.is_hidden("#psov") and await pg.is_visible("#tab-learn") and await pg.evaluate("ChessCoach.LEARN.C && ChessCoach.LEARN.C.id") == cid, "a course button closes the sheet and opens the course (" + cid + ")")
        # Drill opens a drill of that line
        await pg.click("#t-learn"); await pg.wait_for_timeout(300)
        if await pg.is_visible("#psopen"):
            await open_sheet(pg)
            c0, l0 = sheet_rev[0].split("|", 1)
            await pg.locator("#psout .psrev [data-pline]").first.click(); await pg.wait_for_timeout(800)
            S = await pg.evaluate("ChessCoach.LEARN.S")
            check(await pg.is_hidden("#psov") and S and S["ids"] == [l0] and S["mode"] in ("learn", "drill") and await pg.evaluate("ChessCoach.LEARN.C.id") == c0 and await pg.is_visible("#lsess"), "Drill closes the sheet and starts that line (" + c0 + " " + l0 + ", " + (S or {}).get("mode", "") + ")")
            await pg.click("#lexit"); await pg.wait_for_timeout(300)
            await open_sheet(pg)
            c1, l1 = drills[0].split("|", 1)
            await pg.locator("#psout .psplay .recbtns [data-pline]").first.click(); await pg.wait_for_timeout(800)
            S = await pg.evaluate("ChessCoach.LEARN.S")
            check(await pg.is_hidden("#psov") and S and S["ids"] == [l1] and S["mode"] in ("learn", "drill") and await pg.evaluate("ChessCoach.LEARN.C.id") == c1, "Drill this line closes the sheet and starts the line their games follow (" + c1 + " " + l1 + ")")
        else:
            check(False, "the prep card is still there after opening a course")
        # warm up: build the bot focuses the build button
        await pg.click("#lexit"); await pg.wait_for_timeout(300)
        await open_sheet(pg)
        await pg.click("#psout [data-psbuild]"); await pg.wait_for_timeout(300)
        check(await pg.is_hidden("#psov") and await pg.evaluate("document.activeElement && document.activeElement.id") == "botgo", "Build their practice bot closes the sheet and focuses the build button")
        # with a saved bot: tips from it and play buttons
        await pg.evaluate("""P => Promise.all([
          fetch('/api/kv/meta/' + encodeURIComponent('bot:chesscom|tester'), {method: 'PUT', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(P)}),
          fetch('/api/kv/meta/bots', {method: 'PUT', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({list: [{id: 'chesscom|tester', name: 'Tester', site: 'chesscom', n: 40, na: 20, built: Date.now()}]})})])""", PERSONA)
        await open_sheet(pg)
        out = await pg.inner_text("#psout")
        check(await pg.locator("#psout [data-psbot]").count() == 2 and "Weakest in the endgame" in out and "Aggressive player" in out, "with their bot saved: tips from it and Play as White / Black")
        await pg.click("#psout [data-psbot='w']"); await pg.wait_for_timeout(600)
        check(await pg.is_hidden("#psov") and await pg.evaluate("!!(ChessCoach.PL.on && ChessCoach.PL.bot && ChessCoach.PL.bot.name === 'Tester')"), "Play their bot opens a bot game")
        await pg.keyboard.press("Escape"); await pg.wait_for_timeout(300)

        # phone
        ph = await b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        mp = await ph.new_page()
        mp.on("pageerror", lambda e: errors.append("phone: " + str(e)))
        await mp.route("**/api/fetch*", fake_fetch)
        await mp.goto(url); await mp.wait_for_timeout(800)
        await scout(mp)
        await open_sheet(mp)
        sw = await mp.evaluate("[document.documentElement.scrollWidth, document.documentElement.clientWidth, document.getElementById('psov').scrollWidth, document.getElementById('psov').clientWidth]")
        check(sw[0] <= sw[1] and sw[2] <= sw[3], "phone: no sideways scrolling (%s)" % sw)
        cols = await mp.eval_on_selector_all("#psout .pspick", "a => [...new Set(a.map(x => Math.round(x.getBoundingClientRect().left)))]")
        check(len(cols) == 1, "phone: the recommendations stack in one column")
        small = await mp.eval_on_selector_all("#psov button", "a => a.filter(x => x.offsetParent && x.getBoundingClientRect().height < 44).map(x => x.textContent)")
        check(not small, "phone: every button is at least 44px tall" + ("" if not small else " (" + ", ".join(small) + ")"))
        wide = await mp.eval_on_selector_all("#psout *", "a => a.filter(x => x.getBoundingClientRect().right > innerWidth + 1).map(x => x.tagName + '.' + x.className).slice(0, 5)")
        check(not wide, "phone: nothing sticks out past the screen" + ("" if not wide else " (" + ", ".join(wide) + ")"))
        if shots:
            await mp.screenshot(path=os.path.join(shots, "prepsheet-phone-top.png"))
            await full_shot(mp, os.path.join(shots, "prepsheet-phone.png"))
        await mp.click("#psclose"); await mp.wait_for_timeout(200)
        check(await mp.is_hidden("#psov"), "Close closes the sheet")
        check(not errors, "no page errors" + ("" if not errors else ": " + "; ".join(errors)))
        await b.close()
    return fails


def main():
    src = os.path.join(ROOT, "dist", "Chess Coach")
    if not os.path.isfile(os.path.join(src, "chess_coach.py")):
        sys.exit("Run python build.py first.")
    tmp = tempfile.mkdtemp()
    work = os.path.join(tmp, "Chess Coach")
    shutil.copytree(src, work, ignore=shutil.ignore_patterns("chess_coach.db*"))
    home = os.path.join(tmp, "home"); os.makedirs(home)
    env = dict(os.environ, HOME=home, USERPROFILE=home)
    proc = subprocess.Popen([sys.executable, "chess_coach.py", "--no-browser", "--no-supervisor", "--port", str(PORT), "--data", os.path.join(tmp, "data")], cwd=work, env=env)
    try:
        time.sleep(4)
        fails = asyncio.run(run("http://127.0.0.1:%d/" % PORT))
    finally:
        proc.terminate(); shutil.rmtree(tmp, ignore_errors=True)
    print("\n%d check(s) failed" % len(fails) if fails else "\nall checks passed")
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
