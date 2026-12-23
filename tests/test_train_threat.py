"""Browser test of the "What did your move allow?" trainer module (needs Playwright).

  python build.py
  python tests/test_train_threat.py

Starts dist/Chess Coach/chess_coach.py on port 8812 with one engine, a temporary data folder and the mock
chess.com archive of tests/e2e_program.py (user "Tester"), builds a small report, then opens the module:
the board stays on the user's side while the opponent is to move, the user's move is highlighted, a weak
reply is rejected, the engine's reply is accepted and the explanation names the better move. A shown
answer goes on the retry list and replays from its saved copy. Set STOCKFISH to a Stockfish binary to
skip the download.
"""
import asyncio, os, shutil, subprocess, sys, tempfile, time
from playwright.async_api import async_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from e2e_program import fake_fetch  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8812

STATE = """() => { const A = ChessCoach.TRAIN.active; if (!A) return null;
  return { mod: A.pz.mod, key: A.pz.key, color: A.color, view: A.view, fen: A.fen, best: A.P.best.uci, th: A.th,
    first: document.querySelector('#tboard .sq').dataset.sq, side: document.getElementById('tside').innerText,
    prompt: document.getElementById('tprompt').innerText,
    hl: [...document.querySelectorAll('#tboard .sq.hl')].map(e => e.dataset.sq) }; }"""
# the opponent's weakest reply among the preloaded ones (scored from the side to move's point of view)
WORST = """() => { const A = ChessCoach.TRAIN.active, w = A.color === 'w' ? 1 : -1;
  const sc = ev => ev.mate != null ? w * Math.sign(ev.mate) * (1e5 - Math.abs(ev.mate)) : w * ev.cp;
  for (const [k, E] of ChessCoach.PRE.mem) if (k.startsWith(A.fen + '|') && E.done && E.evs.size)
    return [...E.evs].sort((a, b) => sc(a[1]) - sc(b[1]))[0][0];
  return null; }"""
READY = """() => { const A = ChessCoach.TRAIN.active; for (const [k, E] of ChessCoach.PRE.mem) if (k.startsWith(A.fen + '|') && E.done) return true; return false; }"""


async def play(pg, uci):
    await pg.click(f'#tboard [data-sq="{uci[:2]}"]'); await pg.wait_for_timeout(80)
    await pg.click(f'#tboard [data-sq="{uci[2:4]}"]')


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
        await pg.uncheck("#autorev")  # keep the one engine for the report
        await pg.fill("#user", "Tester"); await pg.wait_for_timeout(600)
        await pg.click("#gload")
        await pg.wait_for_function("document.getElementById('gstatus').textContent.includes('saved')", timeout=30000)
        await pg.click("#t-report"); await pg.select_option("#ngames", "25"); await pg.select_option("#rdepth", "8")
        await pg.click("#rgo")
        await pg.wait_for_function("document.getElementById('rstatus').textContent.startsWith('Done') || document.querySelector('#rstatus .err')", timeout=1200000)
        check((await pg.inner_text("#rstatus")).startswith("Done"), "report built")
        pool = await pg.evaluate("""ChessCoach.TRAIN.pool.threat.map(p => { const G = ChessCoach.R.games.get(p.gid);
            return { key: p.key, i: p.i, cls: p.cls, loss: p.loss, theme: p.theme, me: G.sum.color, played: p.th.played }; })""")
        check(len(pool) >= 2, f"the module has positions ({len(pool)})")
        check(all(x["key"].endswith("t") and x["cls"] in ("mistake", "blunder") and x["loss"] >= 10 and x["theme"] for x in pool),
              "only mistakes and blunders that cost 10%+ and are punished tactically: " + ", ".join(f'{x["played"]} {x["theme"]}' for x in pool[:6]))
        check(all(pool[k]["loss"] >= pool[k + 1]["loss"] for k in range(len(pool) - 1)), "biggest punishments first")
        clash = await pg.evaluate("""(() => { const T = ChessCoach.TRAIN, mine = new Set(T.pool.threat.map(p => p.key));
            return Object.entries(T.pool).filter(([k]) => k !== 'threat').flatMap(([, l]) => l.map(p => p.key)).filter(k => mine.has(k)).length; })()""")
        check(clash == 0, "its puzzle keys don't collide with the other modules'")
        row = pg.locator('#sesslist [data-mod="threat"]')
        check(await row.count() == 1 and "What did your move allow?" in await row.inner_text() and not await row.is_disabled(), "today's training lists the module")
        check(f"0 / {min(4, len(pool))}" in await row.inner_text(), "up to 4 positions a day")
        await row.click(); await pg.wait_for_timeout(400)
        st = await pg.evaluate(STATE)
        check(st and st["mod"] == "threat" and st["th"], "the module opens in the trainer")
        me = st["view"]
        check(st["color"] != me and st["fen"].split(" ")[1] == st["color"], f"your opponent is to move (you {me}, to move {st['color']})")
        check(st["first"] == ("a8" if me == "w" else "h1"), f"board shown from your side ({st['first']})")
        check("your opponent" in st["side"] and ("White" if st["color"] == "w" else "Black") in st["side"], "side to move says it is your opponent (" + st["side"].replace("\n", " ") + ")")
        check(st["prompt"] == f"You played {st['th']['played']}. What is your opponent's best reply?", "prompt: " + st["prompt"])
        check(sorted(st["hl"]) == sorted([st["th"]["last"][:2], st["th"]["last"][2:4]]), "your move is the last-move highlight")
        # a weak reply is rejected (judged from the opponent's side)
        await pg.wait_for_function(READY, timeout=180000)
        worst = await pg.evaluate(WORST)
        await play(pg, worst); await pg.wait_for_timeout(300)
        fb = await pg.inner_text("#tfb")
        check("Not quite" in fb and "for your opponent" in fb, "a weak reply is rejected (" + worst + ": " + fb[:80] + ")")
        await pg.wait_for_timeout(1300)
        check(sorted(await pg.evaluate("[...document.querySelectorAll('#tboard .sq.hl')].map(e => e.dataset.sq)")) == sorted(st["hl"]), "the board goes back with your move highlighted")
        # the engine's reply is accepted, with the explanation
        await play(pg, st["best"]); await pg.wait_for_timeout(500)
        fb = await pg.inner_text("#tfb")
        th = st["th"]
        check("Correct!" in fb and "best reply" in fb, "the best reply is accepted (" + fb.split("\n")[0] + ")")
        why = await pg.inner_text("#tfb .thwhy") if await pg.locator("#tfb .thwhy").count() else ""
        check(why.startswith(f"That's why {th['played']} was a") and (not th["better"] or f"Better was {th['better']}." in why), "explanation: " + why)
        check("—" not in fb, "no em dashes")
        # next position: show the answer, so it goes on the retry list with a self-contained copy
        await pg.click('[data-tv="next"]'); await pg.wait_for_timeout(400)
        st2 = await pg.evaluate(STATE)
        check(st2 and st2["mod"] == "threat" and st2["key"] != st["key"], "the next position is from the module too")
        await pg.click('[data-tv="show"]'); await pg.wait_for_timeout(300)
        fb = await pg.inner_text("#tfb")
        check("best reply was" in fb and "That's why" in fb, "show the answer explains it (" + fb.split("\n")[0] + ")")
        srs = await pg.evaluate(f"ChessCoach.TRAIN.data.srs[{st2['key']!r}]")
        check(len(await pg.evaluate("Object.keys(ChessCoach.TRAIN.data.srs)")) == 2, "a wrong first try and a shown answer both go on the retry list")
        check(srs and srs["src"]["th"] and srs["src"]["th"]["view"] == st2["view"] and srs["src"]["fen"] == st2["fen"], "the retry list keeps the position with its context")
        await pg.click("#texit"); await pg.wait_for_timeout(300)
        # the retry comes back the next day and replays from the saved copy
        await pg.evaluate("Object.values(ChessCoach.TRAIN.data.srs).forEach(e => e.due -= 1)")
        await pg.click("#rgo")
        await pg.wait_for_function("document.getElementById('rstatus').textContent.startsWith('Done')", timeout=600000)
        await pg.click('#sesslist [data-mod="review"]'); await pg.wait_for_timeout(400)
        st3 = await pg.evaluate(STATE)
        ref = st if st3 and st3["fen"] == st["fen"] else st2  # both went on the list (a wrong first try, a shown answer)
        check(st3 and st3["mod"] == "review" and st3["key"] == "r:" + ref["key"] and st3["th"] == ref["th"] and st3["fen"] == ref["fen"]
              and st3["color"] == ref["color"] and st3["first"] == ref["first"] and sorted(st3["hl"]) == sorted(ref["hl"]), "the retry replays inverted, from your side")
        check(st3["prompt"].startswith("You played") and "Retry" in await pg.inner_text("#tctx"), "the retry has the same prompt")
        await play(pg, st3["best"]); await pg.wait_for_timeout(500)
        check("Correct!" in await pg.inner_text("#tfb") and await pg.locator("#tfb .thwhy").count() == 1, "the retry accepts the best reply and explains it")
        check(not errors, "no page errors" + ("" if not errors else ": " + "; ".join(errors)))
        if os.environ.get("SHOT"): await pg.locator("#rtrain").screenshot(path=os.path.join(os.environ["SHOT"], "threat.png"))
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
