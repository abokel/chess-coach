"""Browser test of "Why you lose", the weekly plan, Explain in the report's Games tab, the trainer's explanation
of your game move and the annotated PGN (needs Playwright).

  python build.py
  python tests/test_why.py

Starts dist/Chess Coach/chess_coach.py on port 8822 with a temporary data folder and the mock chess.com
archive of tests/e2e_program.py (user "Tester"), builds a 25-game report at depth 8 and checks the Why you
lose tab (reasons, examples, See it, Explain, Drill), the plan (ticks saved for the week), the Games tab's
Explain button, the trainer's "In your game you played..." note and the annotated PGN download.
Set STOCKFISH to a Stockfish binary to skip the download.
"""
import asyncio, json, os, re, shutil, subprocess, sys, tempfile, time
from playwright.async_api import async_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from e2e_program import fake_fetch  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8822


async def run(url):
    fails = []
    def check(ok, msg):
        print(("PASS " if ok else "FAIL ") + msg)
        if not ok: fails.append(msg)
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={"width": 1280, "height": 900}, accept_downloads=True)
        pg = await ctx.new_page()
        errors = []
        pg.on("pageerror", lambda e: errors.append(str(e)))
        await pg.route("**/api/fetch*", fake_fetch)
        await pg.goto(url); await pg.wait_for_timeout(800)
        await pg.evaluate("document.getElementById('autorev').checked = false; document.getElementById('autorev').dispatchEvent(new Event('change'))")
        await pg.fill("#user", "Tester"); await pg.wait_for_timeout(300)
        await pg.click("#t-report"); await pg.select_option("#ngames", "25"); await pg.select_option("#rdepth", "8")
        await pg.click("#rgo")
        await pg.wait_for_function("document.getElementById('rstatus').textContent.startsWith('Done') || document.querySelector('#rstatus .err')", timeout=900000)
        check((await pg.inner_text("#rstatus")).startswith("Done"), "report built")
        await pg.click('[data-rt="why"]'); await pg.wait_for_timeout(300)
        W = await pg.evaluate("ChessCoach.R.why")
        losses = await pg.evaluate("[...ChessCoach.R.games.values()].filter(g => g.sum && g.sum.result === 'loss').length")
        check(await pg.is_visible("#rp-why") and W["n"] == losses and W["n"] > 0, "the Why you lose tab explains every loss (%d)" % W["n"])
        print("   reasons:", ", ".join("%s %d" % (r["kind"], r["n"]) for r in W["reasons"]))
        top = W["reasons"][0]
        hh = await pg.inner_text("#whyh")
        check(str(round(top["share"] * 100)) + "%" in hh and top["t"].lower() in hh, "the headline names the biggest reason (" + hh[:140] + ")")
        check(await pg.locator(".whyr").count() == len(W["reasons"]) and await pg.locator("#whyout .hb").count() == len(W["reasons"]), "a card and a bar per reason")
        if os.environ.get("SHOTS"): await pg.locator("#rp-why").screenshot(path=os.path.join(os.environ["SHOTS"], "why.png"))
        ex = [g for r in W["reasons"] for g in r["games"] if g["i"] is not None][0]
        await pg.locator(f'#whyout [data-g="{ex["id"]}"][data-p="{ex["i"] + 1}"]').first.click(); await pg.wait_for_timeout(500)
        check(await pg.is_visible("#tab-review") and await pg.evaluate("ChessCoach.S.view && ChessCoach.S.view.i") == ex["i"], "See it opens the turning move in the review, with the better move")
        await pg.click("#t-report"); await pg.click('[data-rt="why"]'); await pg.wait_for_timeout(200)
        rp = pg.locator("#whyout [data-whyplay]").first
        rid, ri = await rp.get_attribute("data-whyplay"), int(await rp.get_attribute("data-p"))
        await rp.click(); await pg.wait_for_timeout(500)
        want = await pg.evaluate("([id, i]) => ChessCoach.R.games.get(id).game.fens[i]", [rid, ri])
        check(await pg.evaluate("ChessCoach.PL.on") and (await pg.evaluate("ChessCoach.PL.b.fen()")).split(" ")[:4] == want.split(" ")[:4], "Replay it starts a game against Stockfish just before the losing move")
        await pg.keyboard.press("Escape"); await pg.wait_for_timeout(300)
        await pg.locator("#whyout [data-exg]").first.click()
        await pg.wait_for_function("!document.getElementById('exov').hidden", timeout=10000)
        check(await pg.locator(".exm").count() >= 1 or "no mistakes" in await pg.inner_text("#exout"), "Explain opens the write-up of that game")
        async with pg.expect_download() as dl:
            await pg.click('[data-expgn="dl"]')
        d = await dl.value; path = await d.path(); txt = open(path).read()
        check(d.suggested_filename.endswith("-annotated.pgn") and "[Annotator" in txt and "[%eval" in txt and "Better was" in txt, "the annotated PGN downloads (" + d.suggested_filename + ", %d chars)" % len(txt))
        await pg.keyboard.press("Escape")
        # the weekly plan
        await pg.click("#t-report"); await pg.click('[data-rt="why"]'); await pg.wait_for_timeout(300)
        n = await pg.locator("#planout [data-plank]").count()
        check(3 <= n <= 5 and "Week of" in await pg.inner_text("#planwk"), "the plan has %d tasks for this week" % n)
        k = await pg.locator("#planout [data-plank]").first.get_attribute("data-plank")
        await pg.locator("#planout [data-plank]").first.check(); await pg.wait_for_timeout(400)
        sv = await pg.evaluate("fetch('/api/kv/meta/plan').then(r => r.json())")
        check(sv.get("done", {}).get(k) is True and "1 of" in await pg.inner_text("#planout"), "ticking a task saves it")
        st = pg.locator("#planout [data-plan]").first
        act = await st.get_attribute("data-plan")
        if act.startswith("mod:"):
            await st.click(); await pg.wait_for_timeout(500)
            check(await pg.locator("#rtrain").is_visible(), "Start opens the drill (" + act + ")")
            await pg.click("#t-report"); await pg.wait_for_timeout(200)
        # Explain in the Games tab
        await pg.evaluate("ChessCoach.TRAIN.active && document.querySelector('[data-tv=\"exit\"], #texit') && document.querySelector('[data-tv=\"exit\"], #texit').click()")
        await pg.click('[data-rt="games"]'); await pg.wait_for_timeout(300)
        gid = await pg.locator("#rgames [data-exg]").first.get_attribute("data-exg")
        await pg.locator("#rgames [data-exg]").first.click()
        await pg.wait_for_function("!document.getElementById('exov').hidden", timeout=10000)
        opp = await pg.evaluate("id => ChessCoach.R.games.get(id).sum.opp", gid)
        check(opp in await pg.inner_text("#exh"), "the Games tab's Explain opens that game's write-up (vs " + opp + ")")
        await pg.keyboard.press("Escape")
        # trainer: why your game move went wrong
        await pg.click("#t-report"); await pg.wait_for_timeout(200)
        mod = await pg.evaluate("['mistakes', 'opening', 'endgame', 'conversion', 'tactics'].find(k => (ChessCoach.TRAIN.pool[k] || []).length)")
        await pg.evaluate("m => ChessCoach.startTraining ? ChessCoach.startTraining(m) : document.querySelector('#sesslist [data-mod=\"' + m + '\"]').click()", mod)
        await pg.wait_for_timeout(500)
        if not await pg.locator("#rtrain").is_visible():
            await pg.locator(f'#sesslist [data-mod="{mod}"]').click(); await pg.wait_for_timeout(500)
        await pg.click('[data-tv="show"]'); await pg.wait_for_timeout(500)
        fb = await pg.inner_text("#tfb")
        check("In your game you played" in fb, "after Show the answer the trainer explains your game move (" + fb.replace("\n", " ")[:160] + ")")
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
    proc = subprocess.Popen([sys.executable, "chess_coach.py", "--no-browser", "--no-supervisor", "--port", str(PORT), "--data", os.path.join(tmp, "data"), "--engines", "1"], cwd=work, env=env)
    try:
        time.sleep(4)
        fails = asyncio.run(run("http://127.0.0.1:%d/" % PORT))
    finally:
        proc.terminate(); shutil.rmtree(tmp, ignore_errors=True)
    print("\n%d check(s) failed" % len(fails) if fails else "\nall checks passed")
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
