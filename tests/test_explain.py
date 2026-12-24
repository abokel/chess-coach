"""Browser test of "Explain this game" and the opening recommendation in opponent prep (needs Playwright).

  python build.py
  python tests/test_explain.py

Starts dist/Chess Coach/chess_coach.py on port 8820 with a temporary data folder and the mock chess.com
archive of tests/e2e_program.py. Reviews a lost game of "Tester" against "Rival" (a mock game, opponent
renamed), opens the explanation (story, phases, the costliest moments with why and what was better, habits,
how to beat Rival), jumps to a moment on the board, scouts Rival (the mock archive with Tester renamed) for
the opening to play next time, opens that course, adds tips from a saved practice bot, and checks the
"What to play" recommendation in the Learn tab's opponent prep. Set STOCKFISH to skip the download.
"""
import asyncio, json, os, shutil, subprocess, sys, tempfile, time, urllib.parse
from playwright.async_api import async_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from e2e_program import FAKE, BASE, MOCK, fake_fetch  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8820
RB = "https://api.chess.com/pub/player/rival/games/"
RIVAL = {RB + "archives": json.dumps({"archives": [RB + "2026/11", RB + "2026/12"]}),
         RB + "2026/11": FAKE[BASE + "2026/11"].replace('"Tester"', '"Rival"').replace('\\"Tester\\"', '\\"Rival\\"'),
         RB + "2026/12": FAKE[BASE + "2026/12"].replace('"Tester"', '"Rival"').replace('\\"Tester\\"', '\\"Rival\\"')}


async def fetch(route):
    url = urllib.parse.parse_qs(urllib.parse.urlsplit(route.request.url).query)["url"][0]
    if url in RIVAL:
        return await route.fulfill(status=200, headers={"Content-Type": "application/json"}, body=RIVAL[url])
    await fake_fetch(route)


def lost_game():
    # Tester's first lost game as White in the mock archive, the opponent renamed Rival
    for g in json.load(open(os.path.join(MOCK, "mock_m12.json")))["games"]:
        p = g["pgn"]
        if '[White "Tester"]' in p and '[Result "0-1"]' in p and "[FEN" not in p:
            import re
            return re.sub(r'\[Black "[^"]*"\]', '[Black "Rival"]', p)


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
        await pg.route("**/api/fetch*", fetch)
        await pg.goto(url); await pg.wait_for_timeout(800)
        await pg.fill("#user", "Tester")
        check(await pg.is_disabled("#explbtn"), "Explain this game waits for an analyzed game")
        await pg.fill("#pgn", lost_game()); await pg.select_option("#depth", "14"); await pg.click("#go")
        await pg.wait_for_function("document.getElementById('status').textContent.startsWith('Done') || document.querySelector('#status .err')", timeout=300000)
        check(await pg.is_enabled("#explbtn"), "the game is analyzed and can be explained")
        await pg.click("#explbtn"); await pg.wait_for_timeout(500)
        h2, out = await pg.inner_text("#exh"), await pg.inner_text("#exout")
        check(await pg.is_visible("#exov") and "went wrong" in h2 and "Rival" in h2, "the explanation opens (" + h2 + ")")
        E = await pg.evaluate("ChessCoach.EX.E")
        check(E["result"] == "loss" and len(E["story"]) >= 2 and "You lost" in out, "it tells the story of the game (" + " ".join(E["story"])[:160] + ")")
        check(await pg.locator(".extab tr").count() >= 3, "a table of accuracy and errors per phase, you and them")
        nm = await pg.locator(".exm").count()
        check(nm == len(E["moments"]) and nm >= 1 and out.count("Why it went wrong:") == nm and out.count("What you should have played:") == nm, f"{nm} key moments, each with why it went wrong and what to play")
        check(await pg.locator(".exm .board.mini").count() == nm and await pg.locator(".exm .arrows").count() == nm, "each moment shows the position with the played and the better move")
        check("undefined" not in out and "NaN" not in out, "no undefined or NaN in the text")
        check("How to beat Rival" in out and "In this game Rival played at" in out, "a section on how to beat Rival, from this game")
        print("   e.g.:", E["moments"][0]["num"] + E["moments"][0]["san"], "-", E["moments"][0]["why"][:140])
        i0 = E["moments"][0]["i"]
        await pg.locator("[data-exi]").first.click(); await pg.wait_for_timeout(400)
        check(await pg.is_hidden("#exov") and await pg.evaluate("ChessCoach.S.view && ChessCoach.S.view.i") == i0, "Show on the board opens that move in the review")
        # scout Rival for next time
        await pg.click("#explbtn"); await pg.wait_for_timeout(300)
        await pg.click("[data-exscout]")
        await pg.wait_for_function("document.getElementById('exout').textContent.includes('Next time') || /Couldn|No /.test((document.getElementById('exst') || {}).textContent || '')", timeout=30000)
        out = await pg.inner_text("#exout")
        R = await pg.evaluate("ChessCoach.recommend(ChessCoach.EX.scout.P)")
        check("Next time: what to play against Rival" in out and ("1." + R["white"]["move"]) in out and await pg.locator("#exout .exrec").count() == 1, "scouting Rival recommends an opening (1." + R["white"]["move"] + ": " + R["white"]["why"][:120] + ")")
        check(len(R["black"]) >= 1 and all(x["course"] for x in R["black"]), "and a defence for each of their first moves (" + ", ".join(x["first"] + ": " + x["course"] for x in R["black"]) + ")")
        recs = [x for x in [R["white"]] + R["black"] if x.get("course") and x.get("line")]
        ex_drills = await pg.eval_on_selector_all("#exout .exrec .recbtns [data-pline]", "a => a.map(x => x.dataset.pcourse + '|' + x.dataset.pline)")
        check(len(ex_drills) >= 1 and ex_drills == [x["course"] + "|" + x["line"]["id"] for x in recs], "with a Drill this line button per recommendation (" + ", ".join(ex_drills) + ")")
        cid = await pg.locator("#exout [data-popen]").first.get_attribute("data-popen")
        await pg.locator("#exout [data-popen]").first.click(); await pg.wait_for_timeout(800)
        check(await pg.is_visible("#tab-learn") and await pg.evaluate("ChessCoach.LEARN.C && ChessCoach.LEARN.C.id") == cid, "the course button opens that course (" + cid + ")")
        # tips from a saved practice bot of Rival
        P = {"name": "Rival", "site": "chesscom", "built": 1766000000000, "n": 40, "na": 20, "styled": True, "aggr": 75, "trade": 50, "book": {}, "elo": 1200,
             "loss": {"opening": [0] * 60 + [12] * 2, "middlegame": [0] * 80 + [12] * 6, "endgame": [0] * 20 + [15] * 8}, "lossLow": [], "perHundred": {"blunders": 2}}
        await pg.evaluate("""P => Promise.all([
          fetch('/api/kv/meta/' + encodeURIComponent('bot:chesscom|rival'), {method: 'PUT', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(P)}),
          fetch('/api/kv/meta/bots', {method: 'PUT', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({list: [{id: 'chesscom|rival', name: 'Rival', site: 'chesscom', n: 40, na: 20, built: Date.now()}]})})])""", P)
        await pg.evaluate("ChessCoach.BOT.loaded = false")
        await pg.click("#t-review"); await pg.click("#explbtn"); await pg.wait_for_timeout(800)
        out = await pg.inner_text("#exout")
        check("Weakest in the endgame" in out and "Aggressive player" in out and await pg.locator("[data-exbot]").count() == 1, "with their practice bot saved: tips from how they play and a button to practise")
        await pg.click("[data-exbot]"); await pg.wait_for_timeout(500)
        check(await pg.evaluate("!!(ChessCoach.PL.on && ChessCoach.PL.bot && ChessCoach.PL.bot.name === 'Rival')"), "Practise against their bot opens a bot game")
        await pg.keyboard.press("Escape"); await pg.wait_for_timeout(300)
        # opponent prep in the Learn tab: what to play
        await pg.click("#t-learn"); await pg.wait_for_timeout(300)
        await pg.fill("#prepuser", "Tester"); await pg.click("#prepgo")
        await pg.wait_for_function("document.getElementById('prepst').textContent.includes('recent games')", timeout=30000)
        await pg.wait_for_timeout(300)
        po = await pg.inner_text("#prepout")
        check("What to play against Tester" in po and await pg.locator("#prepout .exrec").count() == 1 and "As White against Tester" in po, "opponent prep recommends what to play")
        check(await pg.locator("#prepout [data-popen]").count() >= 1 and "Build their practice bot" in po, "with course buttons, and a pointer to the bot for more tips")
        await pg.locator("#prepout [data-popen]").first.click(); await pg.wait_for_timeout(600)
        check(await pg.evaluate("ChessCoach.LEARN.C && ChessCoach.LEARN.C.id") == await pg.locator("#prepout [data-popen]").first.get_attribute("data-popen"), "a prep course button opens the course")
        d = pg.locator("#prepout .exrec .recbtns [data-pline]").first
        c1, l1 = await d.get_attribute("data-pcourse"), await d.get_attribute("data-pline")
        await d.click(); await pg.wait_for_timeout(800)
        S = await pg.evaluate("ChessCoach.LEARN.S")
        check(S and S["ids"] == [l1] and S["mode"] in ("learn", "drill") and await pg.evaluate("ChessCoach.LEARN.C.id") == c1, "Drill this line starts the course line their games follow (" + c1 + " " + l1 + ")")
        await pg.click("#lexit"); await pg.wait_for_timeout(300)
        if os.environ.get("SHOTS"):
            await pg.click("#t-review"); await pg.click("#explbtn"); await pg.wait_for_timeout(600)
            await pg.locator(".excard").screenshot(path=os.path.join(os.environ["SHOTS"], "explain.png"))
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
