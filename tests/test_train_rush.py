"""Browser test of Puzzle rush (needs Playwright).

  python build.py
  python tests/test_train_rush.py

Starts dist/Chess Coach/chess_coach.py on port 8814 with one engine, a temporary data folder and the mock
chess.com archive of tests/e2e_program.py (user "Tester"), builds a 10-game report at depth 8, then runs a
puzzle rush: one right answer, one wrong (score and strikes), the clock runs out (shortened through
ChessCoach.RUSH), the end screen with the missed position and its Review button, and the saved best score.
A second run ends early after three wrong answers. Set STOCKFISH to a Stockfish binary to skip the download.
"""
import asyncio, json, os, shutil, subprocess, sys, tempfile, time
from playwright.async_api import async_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from e2e_program import fake_fetch  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8814

CUR = "(() => { const C = ChessCoach.RUSH.cur; return C && C.state === 'play' ? C.key + '|' + ChessCoach.RUSH.k : null; })()"
# a move that is clearly wrong: the move you played in the game (a mistake, blunder or missed tactic there)
PLAYED = """(() => { const C = ChessCoach.RUSH.cur, pz = C.pz; let gid = pz.gid, i = pz.i;
  if (!gid) { const m = /^(?:r:)?(.+)#(\\d+)$/.exec(pz.base || pz.key); gid = m[1]; i = +m[2]; }
  const mv = ChessCoach.R.games.get(gid).game.moves[i]; return mv.from + mv.to; })()"""


async def play(pg, uci):
    await pg.click(f'#rushboard [data-sq="{uci[:2]}"]')
    await pg.click(f'#rushboard [data-sq="{uci[2:4]}"]')


async def wait_next(pg, before, timeout=30000):
    await pg.wait_for_function(f"(() => {{ const v = {CUR}; return !ChessCoach.RUSH.on || (v && v !== {json.dumps(before)}); }})()", timeout=timeout)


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
        await pg.fill("#user", "Tester"); await pg.wait_for_timeout(600)
        await pg.click("#t-report"); await pg.select_option("#ngames", "10"); await pg.select_option("#rdepth", "8")
        await pg.click("#rgo")
        await pg.wait_for_function("document.getElementById('rstatus').textContent.startsWith('Done') || document.querySelector('#rstatus .err')", timeout=900000)
        check((await pg.inner_text("#rstatus")).startswith("Done"), "10-game report built")
        check(not await pg.locator("#rushbtn").is_disabled() and "Best" not in await pg.inner_text("#rushbtn"), "the Puzzle rush button is enabled, no best yet")
        before = await pg.evaluate("JSON.stringify({q: ChessCoach.TRAIN.data.queue, d: ChessCoach.TRAIN.data.done, s: ChessCoach.TRAIN.data.solved, r: ChessCoach.TRAIN.data.srs})")
        n = await pg.evaluate("ChessCoach.rushPositions().length")
        check(n >= 3, f"rush positions from every trainer list ({n})")
        await pg.click("#rushbtn"); await pg.wait_for_timeout(200)
        check(await pg.locator("#rushov").is_visible() and await pg.locator("[data-rushgo]").count() == 2, "the rush opens with 3 and 5 minute modes")
        if os.environ.get("SHOT"): await pg.screenshot(path=os.path.join(os.environ["SHOT"], "rush_start.png"))
        await pg.evaluate("ChessCoach.RUSH.testSecs = 60")
        await pg.click('[data-rushgo="3"]')
        await pg.wait_for_function(CUR, timeout=5000)
        prompt = await pg.inner_text("#rushprompt")
        check(prompt in ("White to move", "Black to move") and await pg.locator("#rushboard .sq").count() == 64, "a position with the prompt (" + prompt + ")")
        side = await pg.evaluate("ChessCoach.RUSH.cur.color"); first = await pg.locator("#rushboard .sq").first.get_attribute("data-sq")
        check(first == ("a8" if side == "w" else "h1"), "your side is at the bottom")
        if os.environ.get("SHOT"): await pg.screenshot(path=os.path.join(os.environ["SHOT"], "rush_play.png"))
        c1 = await pg.inner_text("#rushclock"); await pg.wait_for_timeout(1200); c2 = await pg.inner_text("#rushclock")
        check(c1 != c2, f"the clock counts down ({c1} -> {c2})")
        # right answer: the engine's top move
        k0 = await pg.evaluate(CUR); best = await pg.evaluate("ChessCoach.RUSH.cur.P.best.uci")
        await play(pg, best)
        await wait_next(pg, k0)
        check(await pg.inner_text("#rushscore") == "1" and await pg.evaluate("ChessCoach.RUSH.strikes") == 0, "the top move scores at once")
        # wrong answer: the move played in the game
        k1 = await pg.evaluate(CUR); bad = await pg.evaluate(PLAYED); bsan = await pg.evaluate("ChessCoach.RUSH.cur.P.best.uci")
        await play(pg, bad)
        await pg.wait_for_function("ChessCoach.RUSH.strikes === 1", timeout=30000)
        check("The move was" in await pg.inner_text("#rushfb") and await pg.locator("#rushboard svg.arrows").count() == 1, "a wrong move is a strike and shows the right move")
        check(await pg.locator("#rushstrikes i.on").count() == 1 and await pg.inner_text("#rushscore") == "1", "score 1, one strike shown")
        await wait_next(pg, k1)
        check(await pg.evaluate("ChessCoach.RUSH.on && ChessCoach.RUSH.k >= 2"), "after about a second the next position comes")
        # the clock runs out
        await pg.evaluate("ChessCoach.RUSH.end = Date.now() + 700")
        await pg.wait_for_selector("#rushend:not([hidden])", timeout=5000)
        end = await pg.inner_text("#rushend")
        check("Time is up" in end and await pg.inner_text("#rushfinal") == "1" and "New best" in end, "end screen: time is up, score 1, a new best")
        check(await pg.locator(".rushmiss > div").count() == 1 and await pg.locator("[data-rushrev]").count() == 1, "the missed position is listed with a Review button")
        rush = await pg.evaluate("ChessCoach.TRAIN.data.rush")
        check(rush.get("3") == 1 and len(rush.get("runs", [])) == 1 and rush["runs"][0]["mode"] == 3 and rush["runs"][0]["score"] == 1, "best score and the run are in the training data (" + json.dumps(rush) + ")")
        saved = await pg.evaluate("fetch('/api/kv/meta/' + encodeURIComponent(ChessCoach.TRAIN.key)).then(r => r.json()).then(d => d.rush)")
        check(saved and saved.get("3") == 1, "and saved for the account")
        after = await pg.evaluate("JSON.stringify({q: ChessCoach.TRAIN.data.queue, d: ChessCoach.TRAIN.data.done, s: ChessCoach.TRAIN.data.solved, r: ChessCoach.TRAIN.data.srs})")
        check(before == after, "the daily queue, solved positions and retry list are untouched")
        # a second run: three wrong answers end it early
        await pg.click('#rushend [data-rushgo="3"]')
        for s in range(3):
            await pg.wait_for_function(CUR, timeout=30000)
            k = await pg.evaluate(CUR); bad = await pg.evaluate(PLAYED)
            await play(pg, bad)
            await pg.wait_for_function(f"ChessCoach.RUSH.strikes === {s + 1}", timeout=30000)
            if s < 2: await wait_next(pg, k)
        await pg.wait_for_selector("#rushend:not([hidden])", timeout=5000)
        end = await pg.inner_text("#rushend")
        check("Three strikes" in end and await pg.inner_text("#rushfinal") == "0" and await pg.locator(".rushmiss > div").count() == 3, "three wrong answers end the run early")
        if os.environ.get("SHOT"): await pg.screenshot(path=os.path.join(os.environ["SHOT"], "rush_end.png"))
        rush = await pg.evaluate("ChessCoach.TRAIN.data.rush")
        check(rush.get("3") == 1 and len(rush["runs"]) == 2, "the best stays 1, two runs saved")
        # Review opens the game at that move
        await pg.locator("[data-rushrev]").first.click(); await pg.wait_for_timeout(600)
        x = await pg.evaluate("ChessCoach.RUSH.last.missed[0]")
        check(await pg.locator("#rushov").is_hidden() and await pg.locator("#tab-review").is_visible() and await pg.evaluate("ChessCoach.S.ply") == x["i"]
              and await pg.evaluate(f"ChessCoach.S.game.fens[ChessCoach.S.ply] === {json.dumps(x['fen'])}"), "Review opens the game at that position")
        await pg.click("#t-report"); await pg.wait_for_timeout(300)
        check("Best: 1" in await pg.inner_text("#rushbtn"), "the button shows the best score (" + await pg.inner_text("#rushbtn") + ")")
        tkey = await pg.evaluate("ChessCoach.TRAIN.key")
        await pg.reload(); await pg.wait_for_timeout(1500)
        check(await pg.evaluate("k => fetch('/api/kv/meta/' + encodeURIComponent(k)).then(r => r.ok ? r.json() : null).then(d => d && d.rush && d.rush['3'])", tkey) == 1, "the best score survives a reload")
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
