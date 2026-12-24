"""Browser test of the play mode clock (needs Playwright).

  python build.py
  python tests/test_clock.py

Starts dist/Chess Coach/chess_coach.py on port 8818 with a temporary data folder. Free play: no clock by
default, a 1-minute clock that starts with White's first move, take-backs off, losing on time, a draw on time
against a lone king. A practice bot (a made-up persona with a 2 | 1 usual time control): its time control is
the default, it spends its own time and gets the increment, the PGN carries the clock times, and a changed
time control for bots is remembered. Set STOCKFISH to a Stockfish binary to skip the download.
"""
import asyncio, json, os, shutil, subprocess, sys, tempfile, time
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8818
START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"
BOT = {"name": "Test", "site": "x", "n": 1, "na": 1, "moves": 8, "elo": 1200, "acc": 70, "perHundred": {"blunders": 1, "mistakes": 2},
       "loss": {"opening": [0, 1, 5], "middlegame": [0, 2, 10], "endgame": [0, 1]}, "lossLow": [], "tc": "120+1", "book": {}, "aggr": 50, "trade": 50}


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
        play = lambda o: pg.evaluate("o => ChessCoach.openPlay(o)", o)
        async def mv(a, z):
            await pg.click(f'#plboard [data-sq="{a}"]'); await pg.click(f'#plboard [data-sq="{z}"]')
        # free play: no clock unless picked
        await play({"fen": START, "me": "w"}); await pg.wait_for_timeout(300)
        check(await pg.is_visible("#plclockl") and await pg.input_value("#plclock") == "" and not await pg.is_visible("#plclkbot"), "free play has a clock picker, off by default")
        await pg.select_option("#plclock", "60+0"); await pg.wait_for_timeout(300)
        check(await pg.inner_text("#plclkbot") == "1:00" and await pg.inner_text("#plclktop") == "1:00", "a 1-minute clock shows 1:00 for both")
        await pg.wait_for_timeout(1200)
        check(await pg.inner_text("#plclkbot") == "1:00", "nothing runs before White's first move")
        check(await pg.is_disabled('[data-pl="undo"]'), "take-backs are off with a clock")
        await mv("e2", "e4")
        await pg.wait_for_function("ChessCoach.PL.b.history().length === 2 && !ChessCoach.PL.thinking", timeout=30000)
        st = await pg.evaluate("({run: ChessCoach.PL.clock.run, w: ChessCoach.plLeft('w'), b: ChessCoach.plLeft('b')})")
        check(st["run"] == "w" and st["b"] < 60000 and st["w"] <= 60000, "after the reply your clock runs and Stockfish's time was charged (" + json.dumps({k: round(v) if isinstance(v, float) else v for k, v in st.items()}) + ")")
        check(await pg.is_disabled("#plclock"), "the time control is fixed once you moved")
        await pg.wait_for_timeout(1100)
        check(await pg.evaluate("ChessCoach.plLeft('w')") < st["w"] - 900 and "on" in (await pg.get_attribute("#plclkbot", "class")), "your clock counts down and is highlighted")
        await pg.evaluate("ChessCoach.PL.clock.t.w = ChessCoach.PL.clock.t.w - ChessCoach.plLeft('w') + 400")
        await pg.wait_for_function("!!ChessCoach.PL.over", timeout=5000)
        check("You ran out of time" in await pg.inner_text("#plfb") and "0:00.0" == await pg.inner_text("#plclkbot"), "at 0 you lose on time")
        check(await pg.is_enabled("#plclock"), "after the game the time control can change again")
        await pg.keyboard.press("Escape"); await pg.wait_for_timeout(200)
        # on time against a lone king: a draw
        await play({"fen": "8/8/8/4k3/8/8/8/R3K3 w - - 0 1", "me": "w"}); await pg.wait_for_timeout(300)
        check(await pg.input_value("#plclock") == "60+0", "the free-play time control is remembered")
        await mv("a1", "a2")
        await pg.wait_for_function("ChessCoach.PL.b.history().length === 2 && !ChessCoach.PL.thinking", timeout=30000)
        await pg.evaluate("ChessCoach.PL.clock.t.w = ChessCoach.PL.clock.t.w - ChessCoach.plLeft('w') + 300")
        await pg.wait_for_function("!!ChessCoach.PL.over", timeout=5000)
        fb = await pg.inner_text("#plfb")
        check("can't checkmate" in fb and "Draw" in fb, "out of time against a lone king is a draw (" + fb + ")")
        await pg.keyboard.press("Escape"); await pg.wait_for_timeout(200)
        # a practice bot: its usual time control, its own time use, clock times in the PGN
        await play({"fen": START, "me": "w", "bot": BOT, "mode": "Practice bot", "title": "test"}); await pg.wait_for_timeout(300)
        opts = await pg.evaluate("[...document.querySelectorAll('#plclock option')].map(o => o.textContent)")
        check(await pg.input_value("#plclock") == "120+1" and "2 | 1" in opts, "a bot game starts with the bot's usual time control (2 | 1)")
        check(await pg.inner_text("#plclktopn") == "Test bot", "the bot's clock is labelled with its name")
        await mv("e2", "e4")
        await pg.wait_for_function("ChessCoach.PL.b.history().length === 2 && !ChessCoach.PL.thinking", timeout=60000)
        lg = await pg.evaluate("ChessCoach.PL.clock.log")
        check(lg[0] == 120000 and 115000 < lg[1] <= 121000, "your first move is free; the bot spent its own time and got the increment (" + str(lg[:2]) + ")")
        await mv("d2", "d4")
        await pg.wait_for_function("ChessCoach.PL.b.history().length === 4 && !ChessCoach.PL.thinking", timeout=60000)
        lg = await pg.evaluate("ChessCoach.PL.clock.log")
        check(lg[2] is not None and lg[2] <= 121000, "your clock was charged too, plus the increment (" + str(round(lg[2])) + ")")
        await pg.click('[data-pl="resign"]'); await pg.wait_for_timeout(300)
        await pg.click('[data-pl="analyze"]'); await pg.wait_for_timeout(800)
        pgn = await pg.input_value("#pgn")
        check('[TimeControl "120+1"]' in pgn and pgn.count("[%clk ") == 4 and 'White "You"' in pgn and 'Black "Test bot"' in pgn, "the game's PGN has the time control and every clock time")
        # a changed time control for bots is remembered
        await play({"fen": START, "me": "b", "bot": BOT, "mode": "Practice bot", "title": "test"}); await pg.wait_for_timeout(200)
        await pg.select_option("#plclock", "300+0"); await pg.wait_for_timeout(500)
        sv = await pg.evaluate("fetch('/api/kv/meta/play').then(r => r.json())")
        check(sv.get("botclock") == "300+0", "a time control picked for bots is saved")
        await pg.keyboard.press("Escape"); await pg.wait_for_timeout(300)
        await play({"fen": START, "me": "w", "bot": BOT, "mode": "Practice bot", "title": "test"}); await pg.wait_for_timeout(200)
        check(await pg.input_value("#plclock") == "300+0", "and used for the next bot game")
        await pg.keyboard.press("Escape"); await pg.wait_for_timeout(200)
        # goals (drills) have no clock
        await play({"fen": "8/8/8/4k3/8/8/8/R3K2R w - - 0 1", "me": "w", "goal": {"type": "mate", "moves": 20}}); await pg.wait_for_timeout(300)
        check(not await pg.is_visible("#plclockl") and not await pg.is_visible("#plclkbot"), "drills with a goal have no clock")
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
