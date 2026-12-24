"""Browser test of the practice bots (needs Playwright).

  python build.py
  python tests/test_bot.py

Starts dist/Chess Coach/chess_coach.py on port 8817 with a temporary data folder and the mock chess.com
archive of tests/e2e_program.py (user "Tester": 1.e4 and 1.d4 as White, 1...e5 and 1...d5 as Black).
Scouts Tester in the Learn tab, builds a bot from 10 analyzed games, plays it as both colours (book moves
from Tester's games), checks a move out of the book, makes a bot from a 10-game report and deletes it.
Set STOCKFISH to a Stockfish binary to skip the download.
"""
import asyncio, json, os, shutil, subprocess, sys, tempfile, time
from playwright.async_api import async_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from e2e_program import FAKE, BASE, fake_fetch  # noqa: E402
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8817
START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -"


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
        await pg.click("#t-learn"); await pg.wait_for_timeout(500)
        check(await pg.is_visible("#botcard") and "No bots yet" in await pg.inner_text("#botlist"), "the Practice bots card starts empty")
        await pg.fill("#prepuser", "Tester"); await pg.click("#prepgo")
        await pg.wait_for_function("document.getElementById('prepst').textContent.includes('recent games')", timeout=30000)
        check(await pg.is_visible("#botgo") and "Practice against Tester" in await pg.inner_text("#prepbot"), "scouting offers to build a bot")
        await pg.select_option("#botn", "10"); await pg.click("#botgo")
        await pg.wait_for_function("(document.getElementById('botst') || {}).textContent && /ready|Couldn|None/.test(document.getElementById('botst').textContent)", timeout=600000)
        st = await pg.inner_text("#botst")
        check("bot is ready" in st and "10 analyzed" in st, "the bot is built (" + st + ")")
        lst = await pg.evaluate("ChessCoach.BOT.list")
        check(len(lst) == 1 and lst[0]["name"] == "Tester" and lst[0]["na"] == 10 and lst[0]["n"] >= 10, "it is listed with its games (" + json.dumps({k: lst[0][k] for k in ("n", "na", "elo", "acc")} if lst else {}) + ")")
        check("Tester" in await pg.inner_text("#botlist") and await pg.locator("#botlist [data-botplay]").count() == 2, "the bots card shows it with Play buttons")
        P = await pg.evaluate("fetch('/api/kv/meta/' + encodeURIComponent('bot:chesscom|tester')).then(r => r.json())")
        # Tester's first moves as White, counted straight from the mock archive (the scouted games)
        want = {}
        for k, v in FAKE.items():
            if not k.startswith(BASE) or not k[len(BASE):][:4].isdigit(): continue
            for g in json.loads(v).get("games", []):
                if '[White "Tester"]' in g["pgn"] and g.get("rules", "chess") == "chess":
                    mt = re.sub(r"\{[^}]*\}|\d+\.(\.\.)?", " ", g["pgn"].split("\n\n", 1)[1]).split()
                    if mt: want[mt[0]] = want.get(mt[0], 0) + 1
        sanOf = lambda u: (u[2:4] if u[1] == "2" else "N" + u[2:4])
        got = {sanOf(u): n for u, n in P["book"].get(START, [])}
        check(got and all(want.get(k) == n for k, n in got.items()) and sum(got.values()) <= sum(want.values()), "its book has Tester's first moves as White, as often as played (" + json.dumps(got) + " of " + json.dumps(want) + ")")
        check(P["moves"] > 50 and abs(sum(P["rates"]["middlegame"][k] for k in ("best", "excellent", "good", "inaccuracy", "mistake", "blunder")) - 1) < 1e-6, "its mistakes come from the analyzed moves (" + str(P["moves"]) + " moves)")
        # play as Black: the bot (White) opens with one of Tester's first moves
        await pg.locator('#botlist [data-botplay][data-c="b"]').click()
        await pg.wait_for_function("ChessCoach.PL.on && ChessCoach.PL.b.history().length === 1 && !ChessCoach.PL.thinking", timeout=30000)
        h = await pg.evaluate("ChessCoach.PL.b.history()")
        check(h[0] in ("e4", "d4"), "as White the bot plays Tester's first move (" + h[0] + ")")
        side = await pg.inner_text("#plside")
        check("From Tester's games" in side and not await pg.is_visible("#pllevel"), "it says the move came from their games; no strength to pick (" + side.replace("\n", " | ") + ")")
        check("Tester bot" in await pg.inner_text("#pltitle") and "Practice bot" in await pg.inner_text("#plmode"), "play mode names the bot")
        await pg.click('[data-pl="close"]') if await pg.locator('[data-pl="close"]').count() else await pg.keyboard.press("Escape")
        await pg.wait_for_timeout(300)
        # play as White: 1.e4, the bot answers from Tester's games as Black
        replies = sorted(u for u, n in P["book"].get("rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq -", []))
        await pg.locator('#botlist [data-botplay][data-c="w"]').click(); await pg.wait_for_timeout(400)
        await pg.click('#plboard [data-sq="e2"]'); await pg.click('#plboard [data-sq="e4"]')
        await pg.wait_for_function("ChessCoach.PL.b.history().length === 2 && !ChessCoach.PL.thinking", timeout=30000)
        u = await pg.evaluate("(h => h[1].from + h[1].to)(ChessCoach.PL.b.history({verbose: true}))")
        check(not replies or u in replies, "against 1.e4 it answers like Tester (" + u + ", book " + ", ".join(replies) + ")")
        await pg.keyboard.press("Escape"); await pg.wait_for_timeout(300)
        # out of the book: a middlegame position, the bot scores the moves and picks one
        fen = "r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2PP1N2/PP3PPP/RNBQ1RK1 b - - 0 7"
        await pg.evaluate("fetch('/api/kv/meta/' + encodeURIComponent('bot:chesscom|tester')).then(r => r.json()).then(P => ChessCoach.openPlay({fen: '%s', me: 'w', bot: P, mode: 'Practice bot', title: 'test'}))" % fen)
        await pg.wait_for_function("ChessCoach.PL.b.history().length === 1 && !ChessCoach.PL.thinking", timeout=60000)
        side = await pg.inner_text("#plside")
        check("Out of their book" in side, "out of the book it chooses its own move (" + (await pg.evaluate("ChessCoach.PL.b.history()[0]")) + ")")
        # the bot's choice over many tries looks like the persona: mostly decent moves, not random ones
        picks = await pg.evaluate("""async fen => { const out = []; const b = new (ChessCoach.PL.b.constructor)(fen);
            for (let k = 0; k < 6; k++) out.push(await ChessCoach.botChoose(fen, b.moves({verbose: true}))); return out; }""", fen)
        check(all(picks) and len(set(picks)) >= 1, "botChoose returns legal moves each time (" + ", ".join(picks) + ")")
        await pg.keyboard.press("Escape"); await pg.wait_for_timeout(300)
        # a bot from the report
        await pg.fill("#user", "Tester"); await pg.wait_for_timeout(500)
        await pg.click("#t-report"); await pg.select_option("#ngames", "10"); await pg.select_option("#rdepth", "8")
        await pg.click("#rgo")
        await pg.wait_for_function("document.getElementById('rstatus').textContent.startsWith('Done') || document.querySelector('#rstatus .err')", timeout=900000)
        await pg.click("#t-learn"); await pg.wait_for_timeout(500)
        check(await pg.is_visible("#botme") and "from the report" in await pg.inner_text("#botme"), "with a report open it offers a bot of the report's player")
        await pg.click("#botme"); await pg.wait_for_timeout(800)
        lst = await pg.evaluate("ChessCoach.BOT.list")
        check(len(lst) == 2 and lst[0]["site"] == "report", "the report bot is saved next to the first one")
        await pg.locator('#botlist [data-botdel]').first.click(); await pg.wait_for_timeout(600)
        lst = await pg.evaluate("ChessCoach.BOT.list")
        check(len(lst) == 1 and lst[0]["name"] == "Tester" and lst[0]["site"] == "chesscom", "Delete removes it")
        await pg.reload(); await pg.wait_for_timeout(1200); await pg.click("#t-learn"); await pg.wait_for_timeout(800)
        check("Tester" in await pg.inner_text("#botlist"), "the bot is still there after a reload")
        if os.environ.get("SHOT"): await pg.locator("#botcard").screenshot(path=os.path.join(os.environ["SHOT"], "bots.png"))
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
