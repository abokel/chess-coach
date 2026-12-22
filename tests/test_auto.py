"""Browser test of the automatic review of new games and the opponent prep card (needs Playwright).

  python build.py
  python tests/test_auto.py

Starts dist/Chess Coach/chess_coach.py on port 8796 with a temporary data folder and the mock chess.com
archive of tests/e2e_program.py (user "Tester"). Loads the games, adds a new game to the archive, runs one
automatic check and opens the review it offers; then scouts "Tester" as an opponent in the Learn tab.
Set STOCKFISH to a Stockfish binary to skip the download.
"""
import asyncio, json, os, shutil, subprocess, sys, tempfile, time
from playwright.async_api import async_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from e2e_program import FAKE, BASE, fake_fetch  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8796


async def run(url):
    fails = []
    def check(ok, msg):
        print(("PASS " if ok else "FAIL ") + msg)
        if not ok: fails.append(msg)
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={"width": 1280, "height": 900})
        errors = []
        pg.on("pageerror", lambda e: errors.append(str(e)))
        await pg.route("**/api/fetch*", fake_fetch)
        await pg.goto(url); await pg.wait_for_timeout(800)
        check(await pg.is_visible("#autorow") and await pg.is_checked("#autorev"), "automatic review is on by default")
        await pg.fill("#user", "Tester"); await pg.wait_for_timeout(600)
        # an account with no saved games: nothing to compare with, so nothing counts as new
        await pg.evaluate("ChessCoach.autoTick()"); await pg.wait_for_timeout(1500)
        check(await pg.locator(".toast").count() == 0, "no notice before any games were loaded")
        await pg.click("#gload")
        await pg.wait_for_function("document.getElementById('gstatus').textContent.includes('saved')", timeout=30000)
        n0 = await pg.locator("#glist button").count()
        await pg.evaluate("document.getElementById('rdepth').value = '10'")
        # a new game appears on chess.com, an hour after the newest one
        m12 = json.loads(FAKE[BASE + "2026/12"]); g = dict(m12["games"][-1])
        g["url"] = "https://www.chess.com/game/live/999001"; g["end_time"] = max(x["end_time"] for x in m12["games"]) + 3600
        g["pgn"] = g["pgn"].replace('[Date "2026.12.24"]', '[Date "2026.12.24"]\n[Link "https://www.chess.com/game/live/999001"]')
        m12["games"].append(g); FAKE[BASE + "2026/12"] = json.dumps(m12)
        await pg.evaluate("ChessCoach.autoTick()")
        await pg.wait_for_selector(".toast", timeout=180000)
        t = await pg.inner_text(".toast")
        check("New game reviewed" in t and "leonidas86" in t and "accuracy" in t, "the new game is reviewed in the background and announced (" + t.replace("\n", " | ")[:120] + ")")
        await pg.wait_for_function("!ChessCoach.AUTO.running", timeout=60000)
        check(await pg.evaluate("ChessCoach.AUTO.done.size") == 1, "only the new game was reviewed")
        check(await pg.locator("#glist button").count() == n0 + 1, "the new game is in the game list")
        if os.environ.get("SHOT"): await pg.locator(".toast").screenshot(path=os.path.join(os.environ["SHOT"], "toast.png"))
        await pg.click(".toast [data-aopen]"); await pg.wait_for_timeout(800)
        check(await pg.evaluate("!document.getElementById('tab-review').hidden && ChessCoach.S.pos.length > 10 && ChessCoach.S.pos.every(Boolean)"), "Open review shows that game, already analyzed")
        await pg.evaluate("ChessCoach.autoTick()"); await pg.wait_for_timeout(3000)
        check("no new games" in await pg.inner_text("#autost"), "the next check finds nothing new (" + await pg.inner_text("#autost") + ")")
        await pg.uncheck("#autorev"); await pg.reload(); await pg.wait_for_timeout(1500)
        check(not await pg.is_checked("#autorev"), "turning it off is saved")
        # opponent prep: scout Tester (plays 1.e4 and 1.d4 as White, 1...e5 and 1...d5 as Black)
        await pg.click("#t-learn"); await pg.wait_for_timeout(500)
        await pg.fill("#prepuser", "Tester"); await pg.click("#prepgo")
        await pg.wait_for_function("document.getElementById('prepst').textContent.includes('recent games') || document.getElementById('prepst').textContent.includes('fetch')", timeout=30000)
        st = await pg.inner_text("#prepst"); out = await pg.inner_text("#prepout")
        check(st.startswith("81 recent games"), "scouting fetches their games (" + st + ")")
        check("As White, first move" in out and "As Black against 1.e4" in out, "it shows what they play")
        check("Your London System" in out or "London" in out, "it shows how they meet your London")
        check(await pg.locator("#prepout .board.mini").count() >= 2 and await pg.locator("#prepout [data-pline]").count() >= 2, "positions with their choices and lines to drill")
        if os.environ.get("SHOT"): await pg.locator("#prepcard").screenshot(path=os.path.join(os.environ["SHOT"], "prep.png"))
        await pg.locator("#prepout [data-pline]").first.click(); await pg.wait_for_timeout(600)
        check(await pg.evaluate("!!ChessCoach.LEARN.S"), "a Drill button starts that course line")
        await pg.click("#lexit"); await pg.wait_for_timeout(300)
        await pg.fill("#prepuser", "nobody-here"); await pg.click("#prepgo"); await pg.wait_for_timeout(1500)
        check("No chess.com player" in await pg.inner_text("#prepst"), "an unknown name says so")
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
    proc = subprocess.Popen([sys.executable, "chess_coach.py", "--no-browser", "--port", str(PORT), "--data", os.path.join(tmp, "data")], cwd=work, env=env)
    try:
        time.sleep(4)
        fails = asyncio.run(run("http://127.0.0.1:%d/" % PORT))
    finally:
        proc.terminate(); shutil.rmtree(tmp, ignore_errors=True)
    print("\n%d check(s) failed" % len(fails) if fails else "\nall checks passed")
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
