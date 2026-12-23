"""Browser test of the "Saving lost positions" trainer module (needs Playwright).

  python build.py
  python tests/test_train_defence.py

Starts dist/Chess Coach/chess_coach.py on port 8811 (one engine) with a temporary data folder and the mock
chess.com archive of tests/e2e_program.py (user "Tester"), builds a small report, then checks: the module is
listed with positions from lost positions, a wrong defence is rejected, the engine's defence is accepted,
the position goes on the retry list as a defence, and "Try to save it vs Stockfish" opens play mode with the
hold goal at a weaker, changeable strength. Set STOCKFISH to a Stockfish binary to skip the download.
"""
import asyncio, os, shutil, subprocess, sys, tempfile, time
from playwright.async_api import async_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from e2e_program import fake_fetch  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8811

# the judge on made-up positions (White to move, lost): close moves pass, faster losses don't
JUDGE = """() => { const J = ChessCoach.DEF.judge, P = (ev, b) => ({ ev, best: { uci: 'a2a3', ev: b || ev } });
  return [J(P({ cp: -300 }), { cp: -330 }, 'w').ok, J(P({ cp: -300 }), { cp: -420 }, 'w').ok, J(P({ cp: -300 }), { mate: -3 }, 'w').ok,
    J(P({ mate: -8 }), { mate: -7 }, 'w').ok, J(P({ mate: -8 }), { mate: -4 }, 'w').ok, J(P({ cp: -400 }), { draw: true }, 'w').ok,
    J(P({ cp: 300 }), { cp: 270 }, 'b').ok, J(P({ cp: 300 }), { cp: 450 }, 'b').ok,
    ChessCoach.DEF.meaningful({ cp: -300 }, { cp: -350 }, 'w', 1), ChessCoach.DEF.meaningful({ cp: -300 }, { cp: -450 }, 'w', 1),
    ChessCoach.DEF.meaningful({ mate: -9 }, { mate: -3 }, 'w', 0), ChessCoach.DEF.meaningful({ mate: -9 }, { mate: -8 }, 'w', 0)]; }"""
JUDGE_WANT = [True, False, False, True, False, True, True, False, False, True, True, False]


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
        await pg.evaluate("document.getElementById('autorev').checked = false; document.getElementById('autorev').dispatchEvent(new Event('change'))")
        await pg.fill("#user", "Tester"); await pg.wait_for_timeout(300)
        check(await pg.evaluate(JUDGE) == JUDGE_WANT, "the defence judge accepts close defences and rejects faster losses")
        await pg.click("#t-report"); await pg.select_option("#ngames", "25"); await pg.select_option("#rdepth", "8")
        await pg.click("#rgo")
        await pg.wait_for_function("document.getElementById('rstatus').textContent.startsWith('Done') || document.querySelector('#rstatus .err')", timeout=900000)
        check((await pg.inner_text("#rstatus")).startswith("Done"), "report built")
        info = await pg.evaluate("""() => { const T = ChessCoach.TRAIN, d = T.pool.defence || [];
            const others = Object.keys(T.pool).filter(k => k !== 'defence' && k !== 'review').flatMap(k => T.pool[k].map(p => p.key));
            const lost = d.every(pz => { const G = ChessCoach.R.games.get(pz.gid), P = G.pos[pz.i];
              return window.ChessCoach.DEF.val(P.ev, G.sum.color) < 0 && P.best.uci !== G.game.uci[pz.i]; });
            return { n: d.length, q: (T.data.queue.defence || []).length, overlap: d.filter(p => others.includes(p.key)).length, lost,
              sorted: d.every((p, k) => !k || d[k - 1].gap >= p.gap) }; }""")
        check(info["n"] > 0 and info["q"] > 0, "the module has positions from lost positions (%d, %d today)" % (info["n"], info["q"]))
        check(info["overlap"] == 0 and info["lost"] and info["sorted"], "no position is shared with another module, all were lost, biggest gap first")
        row = pg.locator('#sesslist [data-mod="defence"]')
        check(await row.count() == 1 and "Saving lost positions" in await row.inner_text() and not await row.is_disabled(), "Today's training lists the module")
        await row.click(); await pg.wait_for_timeout(300)
        check(await pg.locator("#rtrain").is_visible() and await pg.inner_text("#tprompt") == "Find the toughest defence", "the trainer opens a defence position")
        if os.environ.get("SHOT"):
            await pg.locator("#rtrain").screenshot(path=os.path.join(os.environ["SHOT"], "defence.png"))
            print(await pg.evaluate("""ChessCoach.TRAIN.pool.defence.slice(0, 12).map(p => { const G = ChessCoach.R.games.get(p.gid), P = G.pos[p.i];
              return [p.san, p.cls, Math.round(p.gap), JSON.stringify(P.ev), JSON.stringify(P.best.ev), JSON.stringify(p.pev)].join(' '); })"""))
        check("You were losing here" in await pg.inner_text("#tctx"), "the context says you were losing (" + (await pg.inner_text("#tctx"))[:90] + ")")
        # a wrong move: one the preload scored and the judge rejects (the worst defence)
        ready = """() => { const A = ChessCoach.TRAIN.active; for (const [k, E] of ChessCoach.PRE.mem) if (k.startsWith(A.fen + '|') && E.done) return true; return false; }"""
        await pg.wait_for_function(ready, timeout=300000)
        wrong = await pg.evaluate("""() => { const A = ChessCoach.TRAIN.active, D = ChessCoach.DEF;
            for (const [k, E] of ChessCoach.PRE.mem) if (k.startsWith(A.fen + '|') && E.done) {
              const bad = [...E.evs].filter(([u, ev]) => !D.judge(A.P, ev, A.color).ok).sort((a, b) => D.val(a[1], A.color) - D.val(b[1], A.color));
              return bad.length ? bad[0][0] : null; } }""")
        check(wrong is not None, "the preload found a losing reply")
        if wrong:
            await pg.click(f'#tboard [data-sq="{wrong[:2]}"]'); await pg.click(f'#tboard [data-sq="{wrong[2:4]}"]')
            await pg.wait_for_timeout(150)
            fb = await pg.inner_text("#tfb")
            check("Not quite" in fb and ("loses faster" in fb or "mate" in fb or "gives up" in fb), "a wrong defence is rejected (" + fb[:80] + ")")
            await pg.wait_for_function("ChessCoach.TRAIN.active.state === 'play'", timeout=5000)
        best = await pg.evaluate("ChessCoach.TRAIN.active.P.best.uci")
        await pg.click(f'#tboard [data-sq="{best[:2]}"]'); await pg.click(f'#tboard [data-sq="{best[2:4]}"]')
        await pg.wait_for_timeout(400)
        check("Toughest defence!" in await pg.inner_text("#tfb"), "the engine's defence is accepted")
        srs = await pg.evaluate("Object.values(ChessCoach.TRAIN.data.srs).map(e => [e.src.mod, !!e.src.pev])")
        check(srs == [["defence", True]] if wrong else True, "a missed first try goes on the retry list as a defence (%s)" % srs)
        hold = pg.locator('[data-tv="hold"]')
        check(await hold.count() == 1 and "Try to save it" in await hold.inner_text(), "the Try to save it button is offered")
        await hold.click(); await pg.wait_for_timeout(600)
        st = await pg.evaluate("({on: ChessCoach.PL.on, goal: ChessCoach.PL.goal && ChessCoach.PL.goal.type, moves: ChessCoach.PL.goal && ChessCoach.PL.goal.moves, level: ChessCoach.PL.level, fen: ChessCoach.PL.start === ChessCoach.TRAIN.active.fen})")
        check(await pg.locator("#play").is_visible() and st["on"] and st["goal"] == "hold" and st["moves"] == 20 and st["fen"], "play mode opens from the position with the hold goal (%s)" % st)
        if os.environ.get("SHOT"): await pg.locator("#play").screenshot(path=os.path.join(os.environ["SHOT"], "defence_play.png"))
        check(st["level"] <= 2 and not await pg.locator("#pllevel").is_disabled(), "Stockfish plays a weaker level you can change")
        check("20 moves left" in await pg.inner_text("#plside") and await pg.inner_text("#plmode") == "Save it", "play mode shows the moves left")
        await pg.select_option("#pllevel", "3"); await pg.wait_for_timeout(200)
        check(await pg.evaluate("ChessCoach.PL.level === 3 && ChessCoach.PL.holdLvl === 3 && ChessCoach.PL.lvl !== 3"), "changing the strength keeps your normal level")
        await pg.click('[data-pl="resign"]'); await pg.wait_for_timeout(300)
        check(await pg.evaluate("ChessCoach.TRAIN.data.hold && ChessCoach.TRAIN.data.hold.tries === 1 && ChessCoach.TRAIN.data.hold.saved === 0"), "the try is counted")
        await pg.click("#plexit"); await pg.wait_for_timeout(200)
        await pg.click("#texit"); await pg.wait_for_timeout(300)
        ts = await pg.inner_text("#trainstats")
        check("Saving lost positions" in ts and "saved vs Stockfish: 0 of 1" in ts, "training stats list the module and the tries")
        check("1 /" in await row.inner_text(), "today's count advances (" + (await row.inner_text()).replace("\n", " ")[-12:] + ")")
        await pg.click('[data-rt="conversion"]'); await pg.wait_for_timeout(200)
        check(await pg.locator('#cdef [data-train="defence"]').count() == 1, "the Conversion tab offers the training")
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
    proc = subprocess.Popen([sys.executable, "chess_coach.py", "--no-browser", "--no-supervisor", "--engines", "1", "--port", str(PORT),
                             "--data", os.path.join(tmp, "data")], cwd=work, env=env)
    try:
        time.sleep(4)
        fails = asyncio.run(run("http://127.0.0.1:%d/" % PORT))
    finally:
        proc.terminate(); shutil.rmtree(tmp, ignore_errors=True)
    print("\n%d check(s) failed" % len(fails) if fails else "\nall checks passed")
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
