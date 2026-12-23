"""Browser test of "Find the whole line" (multi-move trainer puzzles) (needs Playwright).

  python build.py
  python tests/test_train_fullline.py

Starts dist/Chess Coach/chess_coach.py on port 8813 with one engine and a temporary data folder, puts a
made-up tactics position (a knight fork: 1. Nc7+ Kd7 2. Nxa8) into the trainer and solves it move by move.
Set STOCKFISH to a Stockfish binary to skip the download.
"""
import asyncio, json, os, shutil, subprocess, sys, tempfile, time
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8813
FEN = "r3k3/pp3ppp/8/1N6/8/8/PPP2PPP/4K3 w - - 0 1"
# Stockfish 18 at depth 16: only Nc7+ keeps White ahead (a2a4 is -2.8)
P = {"ev": {"cp": 343}, "depth": 16,
     "best": {"uci": "b5c7", "ev": {"cp": 343}, "pv": "b5c7 e8d7 c7a8 f7f5 e1d2 d7c6 d2e3 b7b5 e3d4 f5f4".split()},
     "second": {"uci": "a2a4", "ev": {"cp": -276}, "pv": []}}

SETUP = """([fen, P]) => {
  const C = window.ChessCoach, T = C.TRAIN;
  T.key = 'train:fullline-test';
  T.data = { solved: {}, days: [], day: '', queue: {}, done: {}, srs: {}, mastered: 0 };
  T.pool = { review: [], mistakes: [], tactics: [], opening: [], endgame: [], conversion: [] }; T.by = new Map();
  for (const k of ['fl#1', 'fl#2', 'fl#3']) {
    const pz = { key: k, gid: null, i: 0, mod: 'tactics', motif: 'fork', loss: 60, cls: 'blunder', san: 'a4',
      src: { fen, P, color: 'w', opp: 'Opponent', date: '2026-12-01', mod: 'tactics' } };
    T.pool.tactics.push(pz); T.by.set(k, pz);
  }
  T.data.queue.tactics = ['fl#1', 'fl#2', 'fl#3'];
  C.startTraining('tactics');
}"""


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
        await pg.goto(url); await pg.wait_for_timeout(1000)
        await pg.click("#t-report"); await pg.wait_for_timeout(300)
        check(await pg.is_checked("#tfull"), "Play out the whole line is on by default")
        await pg.evaluate(SETUP, [FEN, P]); await pg.wait_for_timeout(300)
        A = "ChessCoach.TRAIN.active"
        async def mv(a, z):
            await pg.click(f"#tboard [data-sq={a}]"); await pg.click(f"#tboard [data-sq={z}]")
        async def wait(js, t=60000):
            await pg.wait_for_function(js, timeout=t)

        # puzzle 1: the whole line, with a wrong follow-up on the way
        check(await pg.inner_text("#tprompt") == "Find the whole line", "a tactics position with a forcing line asks for the whole line")
        check(await pg.is_visible("#tflprog") and "Move 1 of 2" in await pg.inner_text("#tflprog"), "progress shows Move 1 of 2 (" + await pg.inner_text("#tflprog") + ")")
        await mv("b5", "c7")
        await wait(f"{A}.state === 'checking'", 5000)
        check("Correct" in await pg.inner_text("#tfb"), "the first move is accepted and the line goes on")
        await wait(f"{A}.state === 'play' && {A}.fl.n === 2", 5000)
        st = await pg.evaluate(f"({{ fen: {A}.fen, hl: {A}.hl, done: ChessCoach.TRAIN.data.done.tactics || [] }})")
        check(st["fen"].startswith("r7/ppNk1ppp/") and st["hl"] == ["e8", "d7"], "the opponent's reply Kd7 is played on the board (" + st["fen"] + ")")
        check(not st["done"], "the puzzle isn't marked done after the first move")
        prog = await pg.inner_text("#tflprog")
        check("Move 2 of 2" in prog and "Nc7+" in prog and "Kd7" in prog, "progress shows Move 2 of 2 and the moves so far (" + prog.replace("\n", " ") + ")")
        check("replied" in await pg.inner_text("#tfb") and "Kd7" in await pg.inner_text("#tfb"), "the reply is announced")
        if os.environ.get("SHOT"): await pg.locator("#rtrain .trainer").screenshot(path=os.path.join(os.environ["SHOT"], "fullline_step2.png"))
        await mv("c7", "b5")  # the knight goes back: the rook stays and Black is better
        await wait(f"document.getElementById('tfb').textContent.includes('Not')", 60000)
        check(True, "a wrong follow-up move is rejected (" + (await pg.inner_text("#tfb")).replace("\n", " ")[:90] + ")")
        await wait(f"{A}.state === 'play'", 5000)
        st = await pg.evaluate(f"({{ fen: {A}.cur, tries: {A}.tries, n: {A}.fl.n }})")
        check(st["fen"].startswith("r7/ppNk1ppp/") and st["tries"] == 1 and st["n"] == 2, "it goes back to the same step for another try")
        await mv("c7", "a8")
        await wait(f"{A}.state === 'done'", 5000)
        fb = await pg.inner_text("#tfb")
        check("Solved" in fb and "whole line" in fb, "the puzzle finishes as solved (" + fb.replace("\n", " ")[:100] + ")")
        r = await pg.evaluate(f"({{ res: {A}.results, srs: ChessCoach.TRAIN.data.srs['fl#1'], prog: document.getElementById('tflprog').textContent }})")
        check(r["res"][0]["solved"] and not r["res"][0]["first"], "solved, but not right first time after the wrong try")
        check(r["srs"] and len(r["srs"]["src"]["P"]["best"]["pv"]) >= 3, "it goes on the retry list with the whole line")
        check("Line complete" in r["prog"] and "Nxa8" in r["prog"], "progress shows the complete line")

        # puzzle 2: the toggle off gives the old one-move puzzle
        await pg.click("#tbtns [data-tv=next]"); await pg.wait_for_timeout(300)
        await pg.uncheck("#tfull"); await pg.wait_for_timeout(200)
        check(not await pg.is_visible("#tflprog") and await pg.inner_text("#tprompt") == "Find the best move", "with the toggle off it is a one-move puzzle")
        await mv("b5", "c7")
        await wait(f"{A}.state === 'done'", 5000)
        check("Correct" in await pg.inner_text("#tfb") and await pg.evaluate(f"{A}.cur.startsWith('r3k3/ppN')"), "the first move alone solves it, no reply is played")
        saved = await pg.evaluate("fetch('/api/kv/meta/fullline').then(r => r.json())")
        check(saved == {"on": False}, "the toggle is saved (" + json.dumps(saved) + ")")
        await pg.check("#tfull"); await pg.wait_for_timeout(200)

        # puzzle 3: Hint and Show the answer on the second step
        await pg.click("#tbtns [data-tv=next]"); await pg.wait_for_timeout(300)
        check("Move 1 of 2" in await pg.inner_text("#tflprog"), "the toggle back on gives the line again")
        await mv("b5", "c7")
        await wait(f"{A}.state === 'play' && {A}.fl.n === 2", 5000)
        await pg.click("#tbtns [data-tv=hint]"); await pg.wait_for_timeout(200)
        h = await pg.inner_text("#tfb")
        check("knight on c7" in h and "fork" not in h, "the hint is about this step's move (" + h + ")")
        await pg.click("#tbtns [data-tv=show]")
        await wait(f"{A}.state === 'done'", 5000)
        r = await pg.evaluate(f"({{ cur: {A}.cur, res: {A}.results[{A}.results.length - 1], fb: document.getElementById('tfb').textContent }})")
        check(r["cur"].startswith("N7/pp1k1ppp/") and "Nxa8" in r["fb"] and not r["res"]["first"], "Show the answer plays this step's move and ends the line, not clean")

        # a retry-list entry (self-contained src) is a line too
        await pg.evaluate("""() => { const C = window.ChessCoach, T = C.TRAIN, e = T.data.srs['fl#1'];
          const pz = { key: 'r:fl#1', base: 'fl#1', src: e.src, mod: 'review', motif: e.src.motif, loss: e.src.loss, cls: e.src.cls, san: e.src.san, gid: null };
          T.pool.review = [pz]; T.by.set(pz.key, pz); T.data.queue.review = [pz.key]; C.startTraining('review'); }""")
        await pg.wait_for_timeout(300)
        check("Move 1 of 2" in await pg.inner_text("#tflprog"), "a position from the retry list plays as a line too")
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
