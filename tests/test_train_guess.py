"""Browser test of "Guess the move" (needs Playwright).

  python build.py
  python tests/test_train_guess.py

Starts dist/Chess Coach/chess_coach.py on port 8815 with one engine and a temporary data folder, reviews the
first 25 moves of tests/fixtures/game1.pgn (no account, so you are White), starts Guess the move, guesses the
engine's best move (judged Best), then a bad move (judged an error), checks that the game move and the reply are
played after each guess, stops, and checks the summary and the saved history.
Set STOCKFISH to a Stockfish binary to skip the download.
"""
import asyncio, json, os, re, shutil, subprocess, sys, tempfile, time, urllib.request
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8815


def short_pgn():
    txt = open(os.path.join(ROOT, "tests", "fixtures", "game1.pgn")).read()
    head, moves = txt.split("\n\n", 1)
    cut = moves.split(" 26. ")[0]
    return head.replace('[Result "0-1"]', '[Result "*"]') + "\n\n" + cut + " *\n"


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
        check(await pg.is_disabled("#guessbtn"), "the button waits for an analyzed game")
        await pg.fill("#pgn", short_pgn())
        await pg.select_option("#depth", "14")
        await pg.click("#go")
        await pg.wait_for_function("ChessCoach.S.game && !ChessCoach.S.busy && ChessCoach.S.res.length === ChessCoach.S.game.moves.length", timeout=240000)
        await pg.wait_for_timeout(300)
        check(await pg.is_enabled("#guessbtn"), "the button is on once the game is analyzed")
        check(await pg.inner_text("#guesslast") == "", "no history before the first run")
        await pg.click("#guessbtn")
        await pg.wait_for_function("ChessCoach.GS.on && ChessCoach.GS.state === 'play'", timeout=10000)
        info = await pg.evaluate("""() => { const G = ChessCoach.GS, S = ChessCoach.S;
            return { list: G.list, i: G.i, me: G.me, firstNonBook: S.res.findIndex(r => r.color === 'w' && r.cls !== 'book'),
                     best: S.pos[G.i].best.uci, game: S.res[G.i].uci, boardOk: !document.getElementById('guess').hidden,
                     flipped: document.querySelector('#gsboard [data-sq]').dataset.sq } }""")
        check(info["me"] == "w" and info["flipped"] == "a8", "you play White, White at the bottom")
        check(info["i"] == info["firstNonBook"] and info["i"] > 0, "it starts at your first move out of the book (ply %d)" % info["i"])
        i0 = info["i"]
        # 1. guess the engine's best move
        best = info["best"]
        await pg.click('#gsboard [data-sq="%s"]' % best[:2]); await pg.click('#gsboard [data-sq="%s"]' % best[2:4])
        await pg.wait_for_function("ChessCoach.GS.results.length === 1", timeout=60000)
        r0 = await pg.evaluate("ChessCoach.GS.results[0]")
        fb = await pg.inner_text("#gsfb")
        check(r0["cls"] in ("best", "great", "brilliant"), "the engine's best move is judged Best (%s)" % r0["cls"])
        check(fb.startswith("Your guess: " + r0["san"]) and ("In the game you played" in fb or "move you played in the game" in fb), "the feedback names the guess and the game move (" + fb.replace("\n", " | ") + ")")
        await pg.wait_for_function("ChessCoach.GS.state === 'play' && ChessCoach.GS.k === 1", timeout=20000)
        st = await pg.evaluate("""() => { const G = ChessCoach.GS, S = ChessCoach.S; return { played: G.played, i: G.i, list: G.list, fenOk: G.fen === S.game.fens[G.i] } }""")
        check(st["played"][:2] == [i0, i0 + 1], "the game move and the reply are played (%s)" % st["played"])
        check(st["i"] == st["list"][1] and st["fenOk"], "the next position to guess is shown")
        check("So far" in await pg.inner_text("#gsrun"), "a running score is shown")
        # 2. a bad guess: the worst move by the background scores (they arrive while you think)
        await pg.wait_for_function("ChessCoach.GS.scores().done", timeout=120000)
        bad = await pg.evaluate("""() => { const G = ChessCoach.GS, S = ChessCoach.S, ev = G.scores().evs;
            const ep = e => !e || e.draw ? 0.5 : e.mate !== undefined ? (e.mate === 0 ? (e.winner === 'w' ? 1 : 0) : e.mate > 0 ? 1 : 0) : 1 / (1 + Math.exp(-0.0035 * e.cp));
            let w = null; for (const u in ev) if (u !== S.res[G.i].uci && (!w || ep(ev[u]) < ep(ev[w]))) w = u; return w; }""")
        check(bool(bad), "every move of the position was scored in the background (worst: %s)" % bad)
        await pg.click('#gsboard [data-sq="%s"]' % bad[:2]); await pg.click('#gsboard [data-sq="%s"]' % bad[2:4])
        await pg.wait_for_function("ChessCoach.GS.results.length === 2", timeout=3000)
        r1 = await pg.evaluate("ChessCoach.GS.results[1]")
        if os.environ.get("SHOT"): await pg.screenshot(path=os.path.join(os.environ["SHOT"], "guess.png"))
        fb = await pg.inner_text("#gsfb")
        check(r1["cls"] in ("inaccuracy", "mistake", "blunder"), "a bad guess is judged as an error at once (%s, -%.0f%%)" % (r1["cls"], r1["loss"]))
        check(r1["verdict"] == "worse" and "Worse than in the game" in fb and "Best was" in fb, "it is worse than the game move, and the best move is named")
        await pg.wait_for_function("ChessCoach.GS.state === 'play' && ChessCoach.GS.k === 2", timeout=20000)
        played = await pg.evaluate("ChessCoach.GS.played")
        check(played[2:4] == [st["i"], st["i"] + 1], "after the second guess the game goes on too (%s)" % played)
        # 3. stop: summary and saved history
        await pg.click('#gsbtns [data-gs="stop"]'); await pg.wait_for_timeout(500)
        summ = await pg.inner_text("#gssum")
        if os.environ.get("SHOT"): await pg.screenshot(path=os.path.join(os.environ["SHOT"], "guess_summary.png"))
        print("   summary: " + summ.replace("\n", " | "))
        exp = await pg.evaluate("""() => { const r = ChessCoach.GS.results; const a = k => r.reduce((s, x) => s + x[k], 0) / r.length; return [Math.round(a('acc')), Math.round(a('gacc'))] }""")
        check(("Your guesses: %d%% accuracy. In the game: %d%% on the same moves." % tuple(exp)) in summ, "the summary compares accuracies (%d%% vs %d%%)" % tuple(exp))
        check(re.search(r"Better than the game: \d+", summ) and "Same:" in summ and "Worse: " in summ, "better / same / worse counts")
        check(await pg.locator("#gssum [data-gsi]").count() >= 1, "the much worse guess is listed")
        gid = await pg.evaluate("ChessCoach.GS.gid")
        saved = await pg.evaluate("id => fetch('/api/kv/meta/' + encodeURIComponent('guess:' + id)).then(r => r.json())", gid)
        check(saved.get("n") == 2 and round(saved["acc"]) == exp[0] and round(saved["gameAcc"]) == exp[1] and saved.get("date") and len(saved.get("runs", [])) == 1, "the run is saved per game (%s)" % json.dumps({k: saved.get(k) for k in ("date", "acc", "gameAcc", "n")}))
        # a listed move opens in the review
        gi = int(await pg.locator("#gssum [data-gsi]").first.get_attribute("data-gsi"))
        await pg.locator("#gssum [data-gsi]").first.click(); await pg.wait_for_timeout(400)
        view = await pg.evaluate("ChessCoach.S.view")
        check(await pg.is_hidden("#guess") and view and view["i"] == gi, "a listed move opens in the review")
        last = await pg.inner_text("#guesslast")
        if os.environ.get("SHOT"): await pg.locator(".ctl").screenshot(path=os.path.join(os.environ["SHOT"], "guess_btn.png"))
        check(last == "Last time: %d%% vs %d%% in the game" % tuple(exp), "the review shows the last run next to the button (" + last + ")")
        # after a reload the history comes from the saved data
        await pg.reload(); await pg.wait_for_timeout(800)
        await pg.fill("#pgn", short_pgn()); await pg.select_option("#depth", "14"); await pg.click("#go")
        await pg.wait_for_function("ChessCoach.S.game && !ChessCoach.S.busy && ChessCoach.S.res.length === ChessCoach.S.game.moves.length", timeout=240000)
        await pg.wait_for_function("document.getElementById('guesslast').textContent.startsWith('Last time')", timeout=5000)
        check(True, "the saved history shows after a reload")
        # the option to start from move 1 is saved and restarts at your first move
        await pg.click("#guessbtn"); await pg.wait_for_function("ChessCoach.GS.on && ChessCoach.GS.state === 'play'", timeout=10000)
        await pg.check("#gsbook"); await pg.wait_for_timeout(500)
        check(await pg.evaluate("ChessCoach.GS.i === 0 && ChessCoach.GS.list[0] === 0"), "Start from move 1 begins at move 1")
        await pg.click('#gsbtns [data-gs="skip"]')
        await pg.wait_for_function("ChessCoach.GS.state === 'play' && ChessCoach.GS.k === 1", timeout=10000)
        check(await pg.evaluate("ChessCoach.GS.results.length === 0 && ChessCoach.GS.played.join() === '0,1'"), "Skip plays the game move and the reply without a guess")
        await pg.click('#gsbtns [data-gs="stop"]'); await pg.wait_for_timeout(300)
        check(await pg.is_hidden("#guess"), "Stop with nothing guessed just closes")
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
    proc = subprocess.Popen([sys.executable, "chess_coach.py", "--no-browser", "--no-supervisor", "--engines", "1", "--port", str(PORT), "--data", os.path.join(tmp, "data")],
                            cwd=work, env=env, stdout=open(os.path.join(tmp, "log.txt"), "a"), stderr=subprocess.STDOUT)
    try:
        for _ in range(240):  # the engine may be downloaded on first run
            try:
                if json.load(urllib.request.urlopen("http://127.0.0.1:%d/api/info" % PORT, timeout=2)).get("engines"): break
            except Exception: pass
            time.sleep(0.5)
        fails = asyncio.run(run("http://127.0.0.1:%d/" % PORT))
    finally:
        proc.terminate(); shutil.rmtree(tmp, ignore_errors=True)
    print("\n%d check(s) failed" % len(fails) if fails else "\nall checks passed")
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
