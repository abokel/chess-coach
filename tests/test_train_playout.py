"""Browser test of "Play out your key moments" (Win it again, Your endgames) in the report (needs Playwright).

  python build.py
  python tests/test_train_playout.py

Starts dist/Chess Coach/chess_coach.py on port 8816 with one engine and a temporary data folder, serves the
mock chess.com archive of tests/e2e_program.py (user "Tester"), builds a 25-game report at depth 8, then checks
both play-out lists against the selection rules, opens a play-out (position, goal, strength), saves a failed
and a won try, and checks the judged goals on two small positions (a won one resigns, a lost hold fails).
Set STOCKFISH to a Stockfish binary to skip the download.
"""
import asyncio, json, os, shutil, subprocess, sys, tempfile, time
from playwright.async_api import async_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from e2e_program import fake_fetch  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8816

# every listed item follows the rules: user to move, out of the opening, the right eval and game result
RULES = """() => {
  const C = ChessCoach, out = [];
  for (const k of ['win', 'eg']) for (const x of C.PO.items[k]) {
    const G = C.R.games.get(x.id), sm = G.sum, fen = G.game.fens[x.i], ev = G.pos[x.i].ev;
    const s = x.cp, v = s.mate ? (s.v > 0 ? 10 : -10) : s.v / 100;
    const ok = fen === x.fen && fen.split(' ')[1] === sm.color && (k === 'win'
      ? sm.result !== 'win' && v >= 3 && x.goal === 'win'
      : (x.goal === 'win' ? v >= 2 : v > -1 && v < 2) && x.i >= sm.eg.ply && x.i <= sm.eg.ply + 1);
    if (!ok) out.push(k + ' ' + x.key);
  }
  return out;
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
        await pg.route("**/api/fetch*", fake_fetch)
        await pg.goto(url); await pg.wait_for_timeout(800)
        await pg.fill("#user", "Tester"); await pg.wait_for_timeout(600)
        await pg.click("#t-report"); await pg.select_option("#ngames", "25"); await pg.select_option("#rdepth", "8")
        await pg.click("#rgo")
        await pg.wait_for_function("document.getElementById('rstatus').textContent.startsWith('Done') || document.querySelector('#rstatus .err')", timeout=900000)
        check((await pg.inner_text("#rstatus")).startswith("Done"), "25-game report built")
        n = await pg.evaluate("({win: ChessCoach.PO.items.win.length, eg: ChessCoach.PO.items.eg.length, egw: ChessCoach.PO.items.eg.filter(x => x.goal === 'win').length, egd: ChessCoach.PO.items.eg.filter(x => x.goal === 'draw').length})")
        print("  items:", n)
        check(n["win"] >= 1 and n["eg"] >= 1, "both lists have positions (%s)" % n)
        bad = await pg.evaluate(RULES)
        check(not bad, "every item follows the selection rules" + (": " + ", ".join(bad) if bad else ""))
        # the first winning position of each non-won game, computed independently
        exp = await pg.evaluate("""() => { let k = 0;
          for (const [id, G] of ChessCoach.R.games) {
            const sm = G.sum; if (!sm || (sm.result !== 'draw' && sm.result !== 'loss')) continue;
            const sg = sm.color === 'w' ? 1 : -1;
            for (let i = 2; i < G.game.fens.length; i++) {
              const f = G.game.fens[i].split(' '), e = G.pos[i] && G.pos[i].ev; if (f[1] !== sm.color || !e) continue;
              let npm = 0; for (const ch of f[0].toLowerCase()) npm += ({n: 3, b: 3, r: 5, q: 9})[ch] || 0;
              if (npm > 26 && +f[5] <= 12) continue;  // still the opening
              const cp = e.mate !== undefined ? ((e.mate === 0 ? (e.winner === sm.color ? 1 : -1) : e.mate * sg) > 0 ? 1e5 : -1e5) : e.cp * sg;
              if (cp >= 300) { k++; break; }
            } }
          return k; }""")
        check(exp == n["win"], "Win it again lists the non-won games with a clear win (%d of %d)" % (n["win"], exp))
        # the cards
        await pg.click('[data-rt="conversion"]'); await pg.wait_for_timeout(200)
        check(await pg.locator("#po-win-card").is_visible() and await pg.locator("#po-win .pocard").count() == min(12, n["win"]), "Conversion tab shows the Win it again card")
        sub = await pg.inner_text("#po-win-sub")
        check("Stockfish strength" in sub and "0 tried" in sub, "the card says how many were tried and the strength (" + sub[-90:] + ")")
        card = (await pg.inner_text("#po-win .pocard >> nth=0")).lower()  # status tags are shown in capitals
        check("vs " in card and "start +" in card and "goal: win it" in card and "not tried" in card and "play it" in card, "an item shows game, start eval, goal and status (" + card.replace("\n", " | ") + ")")
        check(await pg.locator("#po-win .pocard .board.mini").count() >= 1, "items have a mini board")
        dates = await pg.evaluate("ChessCoach.PO.items.win.map(x => x.ts)")
        check(dates == sorted(dates, reverse=True), "newest games first")
        await pg.click('[data-rt="endgames"]'); await pg.wait_for_timeout(200)
        check(await pg.locator("#po-eg-card").is_visible() and await pg.locator("#po-eg .pocard").count() == min(12, n["eg"]), "Endgames tab shows the Your endgames card")
        # play it: opens play mode from that position with the right goal and a free strength choice
        await pg.click('[data-rt="conversion"]'); await pg.wait_for_timeout(200)
        x = await pg.evaluate("ChessCoach.PO.items.win[0]")
        lvl = await pg.evaluate("Number(document.getElementById('po-win-lvl').value)")
        await pg.locator("#po-win [data-po]").first.click(); await pg.wait_for_timeout(600)
        st = await pg.evaluate("({on: ChessCoach.PL.on, start: ChessCoach.PL.start, me: ChessCoach.PL.me, g: ChessCoach.PL.goal && ChessCoach.PL.goal.type, judge: ChessCoach.PL.goal && ChessCoach.PL.goal.judge, level: ChessCoach.PL.level})")
        check(st["on"] and st["start"] == x["fen"] and st["me"] == x["color"] and st["g"] == "win" and st["judge"], "Play it opens play mode from that position with the win goal")
        check(st["level"] == lvl and not await pg.is_disabled("#pllevel") and await pg.inner_text("#plmode") == "Win it again", "it plays at the card's strength, which can be changed (level %d)" % st["level"])
        ctx = await pg.inner_text("#plctx")
        check("Win it" in ctx and "resigns" in ctx and "\u2014" not in ctx, "the task is explained (" + ctx + ")")
        # change the strength in play mode: kept for play-outs
        await pg.select_option("#pllevel", "2"); await pg.wait_for_timeout(200)
        check(await pg.evaluate("ChessCoach.TRAIN.data.poLevel") == 2 and await pg.evaluate("ChessCoach.PL.o.level") == 2, "a strength picked in play mode is saved for play-outs")
        # give up: a failed try
        await pg.click('[data-pl="resign"]'); await pg.wait_for_timeout(300)
        e = await pg.evaluate(f"ChessCoach.TRAIN.data.playouts[{json.dumps(x['key'])}]")
        check(e and e["tries"] == 1 and e["wins"] == 0 and e["res"] == "failed", "giving up saves a failed try (%s)" % e)
        await pg.click('[data-pl="close"]'); await pg.wait_for_timeout(200)
        t = (await pg.inner_text(f'#po-win [data-pokey="{x["key"]}"]')).lower()
        check("failed" in t and "1 try" in t, "the card shows the failed try")
        # win it (simulated end of a won game, no help)
        await pg.locator(f'#po-win [data-po="{x["key"]}"]').click(); await pg.wait_for_timeout(400)
        await pg.evaluate("ChessCoach.PL.goal.onDone(true, true)"); await pg.wait_for_timeout(300)
        await pg.click("#plexit"); await pg.wait_for_timeout(200)
        t = (await pg.inner_text(f'#po-win [data-pokey="{x["key"]}"]')).lower()
        check("won" in t and "with help" not in t and "2 tries" in t and "1 won" in t, "a win is saved and shown (" + t.replace("\n", " | ") + ")")
        await pg.wait_for_timeout(500)
        saved = await pg.evaluate("fetch('/api/kv/meta/' + encodeURIComponent(ChessCoach.TRAIN.key)).then(r => r.json())")
        sv = (saved or {}).get("playouts", {}).get(x["key"])
        check(sv and sv["tries"] == 2 and sv["wins"] == 1 and sv["clean"] == 1 and saved.get("poLevel") == 2, "results are saved in the training data (%s)" % sv)
        # an endgame item: win or hold goal by its eval
        y = await pg.evaluate("ChessCoach.PO.items.eg[0]")
        await pg.click('[data-rt="endgames"]'); await pg.wait_for_timeout(200)
        await pg.locator("#po-eg [data-po]").first.click(); await pg.wait_for_timeout(400)
        st = await pg.evaluate("({start: ChessCoach.PL.start, g: ChessCoach.PL.goal.type, mode: document.getElementById('plmode').textContent})")
        check(st["start"] == y["fen"] and st["g"] == y["goal"] and st["mode"] == "Your endgame", "an endgame play-out starts with the %s goal" % y["goal"])
        await pg.evaluate("ChessCoach.PL.goal.onDone(true, false)"); await pg.click("#plexit"); await pg.wait_for_timeout(200)
        t = (await pg.inner_text(f'#po-eg [data-pokey="{y["key"]}"]')).lower()
        check("with help" in t, "a success with help is shown as such (" + t.replace("\n", " | ") + ")")
        # the judged goals for real: K+Q vs K, Stockfish resigns once you have a mate; K vs K+Q, the hold fails
        await pg.evaluate("""window._po = []; ChessCoach.openPlay({fen: '7k/8/5K2/8/8/8/8/1Q6 w - - 0 1', me: 'w', level: 0, mode: 'Win it again',
          goal: {type: 'win', judge: true, moves: 60, after: 1, floor: 150, onDone: (ok, clean) => window._po.push([ok, clean])}})""")
        await pg.wait_for_timeout(300)
        await pg.click('#plboard [data-sq="b1"]'); await pg.click('#plboard [data-sq="b6"]')
        await pg.wait_for_function("window._po.length > 0", timeout=60000)
        check(await pg.evaluate("window._po[0]") == [True, True] and "resigns" in await pg.inner_text("#plfb"), "a won play-out ends when Stockfish resigns (" + await pg.inner_text("#plfb") + ")")
        await pg.wait_for_timeout(1200)
        check(await pg.evaluate("ChessCoach.PL.b.history().length") <= 2, "Stockfish stops playing once it resigned")
        await pg.evaluate("""window._po = []; ChessCoach.openPlay({fen: '7K/8/5k2/8/8/8/8/1q6 w - - 0 1', me: 'w', level: 0, mode: 'Your endgame',
          goal: {type: 'draw', judge: true, moves: 30, onDone: (ok, clean) => window._po.push([ok, clean])}})""")
        await pg.wait_for_timeout(300)
        await pg.click('#plboard [data-sq="h8"]'); await pg.click('#plboard [data-sq="g8"]')
        await pg.wait_for_function("window._po.length > 0", timeout=60000)
        check(await pg.evaluate("window._po[0][0]") is False and "slipped" in await pg.inner_text("#plfb"), "a lost hold ends early (" + await pg.inner_text("#plfb") + ")")
        await pg.click("#plexit")
        if os.environ.get("SHOT"):
            await pg.click('[data-rt="conversion"]'); await pg.wait_for_timeout(200)
            await pg.locator("#po-win-card").screenshot(path=os.path.join(os.environ["SHOT"], "playout_win.png"))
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
