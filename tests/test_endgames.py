"""Browser test of the endgame drills card (needs Playwright).

  python build.py
  python tests/test_endgames.py

Starts dist/Chess Coach/chess_coach.py on port 8823 with a temporary data folder and one engine. Saved progress
from older versions (a known id and one that no longer exists) still counts; the drills are grouped in five
sections and the one with the first unfinished drill starts open; a drill shows its technique before it
starts; a new drill as Black (Vancura) and one as White (triangulation) open in play mode with the right side,
take a move and get Stockfish's reply; giving up counts a try and is saved. Set STOCKFISH to a Stockfish binary
to skip the download.
"""
import asyncio, json, os, shutil, subprocess, sys, tempfile, time
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8823
OLD = {"two-rooks": {"tries": 2, "wins": 1, "clean": 1}, "gone-drill": {"tries": 1, "wins": 1, "clean": 0}}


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
        await pg.goto(url); await pg.wait_for_timeout(800)
        await pg.evaluate("v => fetch('/api/kv/meta/endgames', {method: 'PUT', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(v)})", OLD)
        await pg.reload(); await pg.wait_for_timeout(800)
        await pg.click("#t-learn"); await pg.wait_for_function("document.getElementById('egsum').textContent.length > 0", timeout=20000)
        check(await pg.inner_text("#egsum") == "1 of 25 done · 1 without help", "old progress still counts, unknown ids ignored (" + await pg.inner_text("#egsum") + ")")
        secs = await pg.eval_on_selector_all("#egsecs details.lchap", "ds => ds.map(d => [d.dataset.egsec, d.open, d.querySelectorAll('[data-eg]').length])")
        check([s[0] for s in secs] == ["Basic mates", "King and pawn", "Rook endings", "Queen vs pawn", "Minor pieces"] and sum(s[2] for s in secs) == 25, "five sections with all 25 drills (%s)" % secs)
        check([s[1] for s in secs] == [True, False, False, False, False], "the section with the first unfinished drill is open")
        check("1 done" in await pg.inner_text('#egsecs details[data-egsec="Basic mates"] summary') and await pg.locator('[data-eg="two-rooks"] .lst.learned').count() == 1, "the section and the card show the saved result")
        # a new drill as Black: the technique first, then play mode
        await pg.click('#egsecs details[data-egsec="Rook endings"] summary'); await pg.wait_for_timeout(100)
        await pg.click('[data-eg="vancura"]'); await pg.wait_for_timeout(200)
        intro = await pg.inner_text("#egintro")
        check(await pg.locator("#egintro").is_visible() and "You play Black" in intro and "Vancura" in intro and "side" in intro and await pg.evaluate("!ChessCoach.PL.on"), "clicking a drill shows its technique, not the game")
        check(await pg.locator('#egsecs details[data-egsec="Rook endings"][open] #egintro').count() == 1, "the technique shows inside its own section")
        await pg.click('[data-egclose]'); await pg.wait_for_timeout(100)
        check(await pg.locator("#egintro").count() == 0, "Close hides it")
        await pg.click('[data-eg="vancura"]'); await pg.wait_for_timeout(100)
        await pg.click('[data-egstart="vancura"]'); await pg.wait_for_timeout(300)
        check(await pg.evaluate("ChessCoach.PL.on && ChessCoach.PL.me === 'b' && ChessCoach.PL.b.history().length === 0") and await pg.inner_text("#pltitle") == "Vancura position: rook pawn" and "How:" in await pg.inner_text("#plctx"), "Start opens play mode as Black with the task and technique")
        check(await pg.locator("#pllevel").is_disabled(), "drills play full-strength Stockfish")
        await pg.click('#plboard [data-sq="f6"]'); await pg.click('#plboard [data-sq="f5"]')
        await pg.wait_for_function("ChessCoach.PL.b.history().length >= 2 && !ChessCoach.PL.thinking", timeout=60000)
        check(await pg.evaluate("ChessCoach.PL.b.history()[0]") == "Rf5+", "your move and Stockfish's reply (" + ", ".join(await pg.evaluate("ChessCoach.PL.b.history()")) + ")")
        await pg.click('[data-pl="resign"]'); await pg.wait_for_timeout(200)
        await pg.click("#plexit"); await pg.wait_for_timeout(300)
        saved = await pg.evaluate("fetch('/api/kv/meta/endgames').then(r => r.json())")
        check(saved.get("vancura") == {"tries": 1, "wins": 0, "clean": 0} and "gone-drill" in saved and saved.get("two-rooks", {}).get("clean") == 1, "giving up counts a try, saved with the old entries (%s)" % json.dumps(saved))
        card = await pg.evaluate("document.querySelector('[data-eg=\"vancura\"]').innerText")
        check("1 try" in card.lower(), "the card shows the try (" + card.replace("\n", " ") + ")")
        # a new drill as White
        await pg.click('#egsecs details[data-egsec="King and pawn"] summary'); await pg.wait_for_timeout(100)
        await pg.click('[data-eg="kp-triangle"]'); await pg.wait_for_timeout(100)
        check("You play White" in await pg.inner_text("#egintro") and "triangle" in await pg.inner_text("#egintro"), "triangulation shows its technique")
        await pg.click('[data-egstart="kp-triangle"]'); await pg.wait_for_timeout(300)
        check(await pg.evaluate("ChessCoach.PL.me === 'w' && ChessCoach.PL.goal.type === 'promote'"), "triangulation: White, promote goal")
        await pg.click('#plboard [data-sq="e4"]'); await pg.click('#plboard [data-sq="f5"]')
        await pg.wait_for_function("ChessCoach.PL.b.history().length >= 2 && !ChessCoach.PL.thinking", timeout=60000)
        check(await pg.evaluate("ChessCoach.PL.b.history()[0]") == "Kf5", "Kf5 and the reply (" + ", ".join(await pg.evaluate("ChessCoach.PL.b.history()")) + ")")
        await pg.click("#plexit"); await pg.wait_for_timeout(200)
        # every drill opens in play mode from its position
        bad = await pg.evaluate("""() => ChessCoach.LEARN && Array.from(document.querySelectorAll('#egsecs [data-eg]')).map(x => x.dataset.eg).filter(id => {
            ChessCoach.startEndgame(id); const ok = ChessCoach.PL.on && ChessCoach.PL.b.fen() === ChessCoach.PL.start; ChessCoach.PL.gen++; return !ok; })""")
        check(bad == [], "every drill opens in play mode (%s)" % bad)
        await pg.click("#plexit"); await pg.wait_for_timeout(200)
        check(not errors, "no page errors %s" % errors)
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
    proc = subprocess.Popen([sys.executable, "chess_coach.py", "--no-browser", "--no-supervisor", "--engines", "1", "--port", str(PORT), "--data", os.path.join(tmp, "data")], cwd=work, env=env)
    try:
        time.sleep(4)
        fails = asyncio.run(run("http://127.0.0.1:%d/" % PORT))
    finally:
        proc.terminate(); shutil.rmtree(tmp, ignore_errors=True)
    print("\n%d check(s) failed" % len(fails) if fails else "\nall checks passed")
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
