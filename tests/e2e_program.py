"""End-to-end test of the built program in a real browser (optional; needs Playwright).

  pip install playwright && python -m playwright install chromium
  python build.py
  python tests/e2e_program.py

Starts dist/Chess Coach/chess_coach.py on port 8790, serves fake chess.com responses from
tests/fixtures/mock_chesscom (user "Tester"), then checks: saved game lists, single-game analysis,
a 50-game report, the dashboard, the trainer, the openings course, and the updater. Uses its own
temporary copy and data folder, so your real saved data is never touched.
"""
import asyncio, json, os, re, shutil, subprocess, sys, tempfile, time, urllib.parse, zipfile
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MOCK = os.path.join(ROOT, "tests", "fixtures", "mock_chesscom")
BASE = "https://api.chess.com/pub/player/tester/games/"
FAKE = {BASE + "archives": json.dumps({"archives": [BASE + "2026/11", BASE + "2026/12"]}),
        BASE + "2026/11": open(os.path.join(MOCK, "mock_m11.json")).read(),
        BASE + "2026/12": open(os.path.join(MOCK, "mock_m12.json")).read()}


# lichess games of "TesterLi" (the same person's second account): 5 mock games renamed, as lichess's NDJSON
LI = []
for k, g in enumerate(json.load(open(os.path.join(MOCK, "mock_m11.json")))["games"][:5]):
    LI.append({"id": "lichtst%d" % k, "variant": "standard", "speed": "rapid", "createdAt": g["end_time"] * 1000 + 3600000,
               "players": {"white": {}, "black": {}}, "pgn": g["pgn"].replace('[Site "Chess.com"]', '[Site "https://lichess.org/lichtst%d"]' % k).replace('"Tester"', '"TesterLi"')})
LI.sort(key=lambda g: -g["createdAt"])


async def fake_fetch(route):
    url = urllib.parse.parse_qs(urllib.parse.urlsplit(route.request.url).query)["url"][0]
    if url.startswith("https://lichess.org/api/games/user/TesterLi?"):
        q = urllib.parse.parse_qs(urllib.parse.urlsplit(url).query)
        gs = [g for g in LI if g["createdAt"] >= int(q.get("since", ["0"])[0]) and g["createdAt"] <= int(q.get("until", ["99999999999999"])[0])][:int(q.get("max", ["300"])[0])]
        await route.fulfill(status=200, headers={"Content-Type": "application/x-ndjson"}, body="".join(json.dumps(g) + "\n" for g in gs))
        return
    body = FAKE.get(url)
    await route.fulfill(status=200 if body else 404, headers={"Content-Type": "application/json"}, body=body or "{}")


async def drill_line(pg):
    for _ in range(80):
        st = await pg.evaluate("({ph: ChessCoach.LEARN.S.phase})")
        if st["ph"] == "done": return
        if st["ph"] == "auto": await pg.wait_for_timeout(150); continue
        u = await pg.evaluate("ChessCoach.LEARN.S.L.plies[ChessCoach.LEARN.S.ply].uci")
        await pg.click(f'#lboard [data-sq="{u[:2]}"]'); await pg.click(f'#lboard [data-sq="{u[2:4]}"]'); await pg.wait_for_timeout(50)


async def run(url):
    fails = []
    def check(ok, msg):
        print(("PASS " if ok else "FAIL ") + msg)
        if not ok:
            fails.append(msg)
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={"width": 1280, "height": 900})
        errors = []
        pg.on("pageerror", lambda e: errors.append(str(e)))
        await pg.route("**/api/fetch*", fake_fetch)
        await pg.goto(url); await pg.wait_for_timeout(800)
        check(await pg.evaluate("document.body.classList.contains('app')"), "page runs in program mode")
        # board look: a theme and a piece set are applied to every board and saved
        await pg.click("#lookbtn"); await pg.wait_for_timeout(200)
        check(await pg.locator("#lookboards button").count() >= 18 and await pg.locator("#lookpieces button").count() == 9, "Board & sounds lists the board themes and piece sets")
        await pg.click('[data-lb="brown"]'); await pg.click('[data-lp="merida"]'); await pg.click('[data-ls="capture"]')
        await pg.click('[data-lsnd="soft"]'); await pg.uncheck('[data-lf="coords"]'); await pg.select_option("#lookanim", "fast"); await pg.click("#lookclose")
        await pg.reload(); await pg.wait_for_timeout(1200)
        dk = await pg.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--dk').trim()")
        check(dk == "#b88762" and 'viewBox="0 0 50 50"' in await pg.evaluate("document.getElementById('wk').innerHTML"), f"the chosen board and pieces are saved ({dk})")
        lk = await pg.evaluate("Promise.resolve(document.documentElement.classList.contains('nocoords'))")
        await pg.click("#lookbtn"); await pg.wait_for_timeout(100)
        check(lk and await pg.get_attribute('[data-lsnd="soft"]', "aria-pressed") == "true" and await pg.input_value("#lookanim") == "fast", "sound style, coordinates and animation speed are saved")
        await pg.click('[data-lb="wood"]'); await pg.wait_for_timeout(100)
        check(await pg.evaluate("document.documentElement.classList.contains('btex') && getComputedStyle(document.querySelector('#lookboard'), '::after').backgroundImage.startsWith('url')"), "a wood board lays its grain over the squares")
        await pg.click('[data-lb="green"]'); await pg.click('[data-lp="cburnett"]'); await pg.click('[data-lsnd="wood"]'); await pg.check('[data-lf="coords"]'); await pg.click("#lookclose")
        await pg.fill("#user", "Tester"); await pg.wait_for_timeout(600)
        await pg.click("#gload")
        await pg.wait_for_function("document.getElementById('gstatus').textContent.includes('saved')", timeout=30000)
        check(await pg.locator("#glist button").count() == 80, "80 games fetched and listed")
        await pg.reload(); await pg.wait_for_timeout(1500)
        check(await pg.locator("#glist button").count() == 80, "games still listed after reload (saved)")
        # bot games: chess.com doesn't share them, so they are added from a .pgn file (kept with the account)
        await pg.set_input_files("#gimport", os.path.join(ROOT, "tests", "fixtures", "bots.pgn")); await pg.wait_for_timeout(500)
        st = await pg.inner_text("#gstatus")
        check("Added 2 games (2 against bots)" in st and "1 was already saved" in st and "1 didn't include" in st, "bot games import from a .pgn (" + st + ")")
        check(await pg.locator("#glist button").count() == 82 and await pg.locator("#glist .tag").count() == 2, "imported bot games listed and tagged")
        await pg.select_option("#oppf", "bots"); await pg.wait_for_timeout(200)
        check(await pg.locator("#glist button").count() == 2, "Opponents filter: bots only")
        await pg.select_option("#oppf", "people"); await pg.wait_for_timeout(200)
        check(await pg.locator("#glist button").count() == 80, "Opponents filter: people only")
        await pg.select_option("#oppf", ""); await pg.reload(); await pg.wait_for_timeout(1500)
        check(await pg.locator("#glist button").count() == 82, "imported games are saved")
        await pg.select_option("#depth", "14")
        await pg.locator("#glist button").nth(0).click()
        await pg.wait_for_function("document.getElementById('status').textContent.startsWith('Done') || document.querySelector('#status .err')", timeout=600000)
        check((await pg.inner_text("#status")).startswith("Done"), "single game analyzed")
        check("Game rating" in await pg.inner_text("#accs"), "review shows each player's game rating")
        at = await pg.inner_text("#areat")
        check(await pg.locator("#areat").is_visible() and all(k in at for k in ["Opening", "Tactics", "Strategy", "Endgame"]) and any(ch.isdigit() for ch in at), "review shows ratings by area")
        if os.environ.get("SHOTS"): await pg.locator("#areat").locator("xpath=..").screenshot(path=os.path.join(os.environ["SHOTS"], "review_areas.png"))
        await pg.click("#t-report"); await pg.select_option("#ngames", "50"); await pg.select_option("#rdepth", "10")
        await pg.click("#rgo")
        await pg.wait_for_function("document.getElementById('rstatus').textContent.startsWith('Done') || document.querySelector('#rstatus .err')", timeout=1800000)
        check((await pg.inner_text("#rstatus")).startswith("Done"), "50-game report built")
        for tab in ["highlights", "openings", "tactics", "endgames", "conversion", "clock", "habits", "style", "games", "overview"]:
            await pg.click(f'[data-rt="{tab}"]'); await pg.wait_for_timeout(150)
            check(await pg.locator(f"#rp-{tab}").is_visible(), f"report tab '{tab}' shows")
        await pg.click('[data-rt="style"]'); await pg.wait_for_timeout(150)
        pot = await pg.inner_text("#stpot")
        check("You typically play like" in pot and "How the target is set" in pot and await pg.locator("#stpot .pchart .pm").count() >= 2, "style tab: your potential, with a target")
        check("you typically play like" in (await pg.inner_text("#cstats")).lower(), "key stats show the typical game rating and the target")
        sth = await pg.inner_text("#sth")
        check(await pg.locator("#stspec .spec").count() == 5 and await pg.locator("#stnums tr").count() >= 10 and "Not enough" not in sth,
              "style tab: archetype, 5 spectra and the numbers (" + sth.split("\n")[1][:40] + ")")
        if os.environ.get("SHOTS"): await pg.screenshot(path=os.path.join(os.environ["SHOTS"], "style.png"), full_page=True)
        # move tree: follow your most played move, then the reply, and jump by typing moves
        await pg.click('[data-rt="openings"]'); await pg.wait_for_timeout(150)
        n0 = await pg.locator("#oxmoves tr[data-oxm]").count()
        top = await pg.locator("#oxmoves tr[data-oxm] .lm").first.inner_text() if n0 else ""
        check(n0 > 0 and await pg.locator("#oxboard .sq").count() == 64 and "Reached in" in await pg.inner_text("#oxsum"), f"move tree: start position lists your first moves ({n0}, top {top})")
        await pg.locator("#oxmoves tr[data-oxm] .lm").first.click(); await pg.wait_for_timeout(150)
        check(await pg.locator("#oxpath .lm").count() == 2 and "your opponents played" in (await pg.inner_text("#oxmoves")).lower(), "move tree: after your move it shows the opponents' replies")
        if await pg.locator("#oxmoves tr[data-oxm]").count():
            await pg.locator("#oxmoves tr[data-oxm] .lm").first.click(); await pg.wait_for_timeout(150)
            check(re.search("you played|no moves", (await pg.inner_text("#oxmoves")).lower()) is not None, "move tree: after their reply it shows what you played next")
        if os.environ.get("SHOTS"): await pg.locator("#oxcard").screenshot(path=os.path.join(os.environ["SHOTS"], "tree.png"))
        await pg.click('[data-ox="back"]'); await pg.wait_for_timeout(100)
        check(await pg.locator("#oxpath .lm").count() == 2, "move tree: Back steps back")
        await pg.fill("#oxin", "1.e4 e5 2.Nf3"); await pg.press("#oxin", "Enter"); await pg.wait_for_timeout(150)
        check(await pg.locator("#oxpath .lm").count() == 4, "move tree: jump by typing moves")
        await pg.click('[data-oxc="b"]'); await pg.wait_for_timeout(100)
        check(await pg.locator("#oxpath .lm").count() == 1 and await pg.locator("#oxboard .sq").first.get_attribute("data-sq") == "h1", "move tree: As Black resets and flips the board")
        gb = pg.locator("#oxgames button").first
        if await gb.count():
            await gb.click(); await pg.wait_for_timeout(400)
            check(await pg.locator("#tab-review").is_visible(), "move tree: a game opens in the review")
            await pg.click("#t-report")
        await pg.click('[data-rt="overview"]'); await pg.wait_for_timeout(150)
        await pg.click('[data-rt="highlights"]'); await pg.wait_for_timeout(150)
        hh = await pg.inner_text("#hlh"); ncards = await pg.locator("#hlgrid .hlcard").count()
        check("brilliant and" in hh and ncards > 0, "best moves tab lists brilliant and great moves (" + hh.split("\n")[1][:60] + f", {ncards} cards)")
        if ncards:
            await pg.locator("#hlgrid .hlcard").nth(0).click(); await pg.wait_for_timeout(500)
            check(await pg.locator("#tab-review").is_visible() and await pg.locator("#moves .on, #moves [aria-current]").count() >= 0, "a best move opens its game in the review")
            await pg.click("#t-report"); await pg.click('[data-rt="overview"]'); await pg.wait_for_timeout(150)
        check(await pg.locator("#meters .meter").count() == 6, "skill profile lists 6 skills")
        check(await pg.locator("#areacard").is_visible() and await pg.locator("#areatiles .tile").count() == 4 and "Tactics" in await pg.inner_text("#areatiles"), "overview: rating by area, 4 areas (" + (await pg.inner_text("#areasub")) + ")")
        if os.environ.get("SHOTS"): await pg.locator("#areacard").screenshot(path=os.path.join(os.environ["SHOTS"], "areas.png"))
        check(len(await pg.inner_text("#rcoach")) > 40, "coach note is written")
        check(await pg.locator("#radar polygon").count() >= 5, "skill radar drawn")
        # training: open today's session, use the answer, and the count moves on
        check(not await pg.locator("#tstart").is_disabled(), "training has positions")
        await pg.click("#tstart"); await pg.wait_for_timeout(300)
        check(await pg.locator("#rtrain").is_visible() and await pg.locator("#tboard .sq").count() == 64, "trainer opens with a board")
        await pg.click('[data-tv="show"]'); await pg.wait_for_timeout(200)
        check("best move was" in await pg.inner_text("#tfb"), "trainer shows the answer")
        await pg.click('[data-tv="next"]'); await pg.wait_for_timeout(300)
        # play the engine's move by clicking its squares (read from the hint)
        await pg.click('[data-tv="hint"]'); await pg.wait_for_timeout(150)
        frm = (await pg.inner_text("#tfb")).split(" on ")[1][:2]
        await pg.click(f'#tboard [data-sq="{frm}"]'); await pg.wait_for_timeout(150)
        check(await pg.locator("#tboard .md").count() >= 1, "selecting a piece shows its moves")
        best = await pg.evaluate("ChessCoach.TRAIN.active.P.best.uci")
        await pg.click(f'#tboard [data-sq="{best[2:4]}"]'); await pg.wait_for_timeout(400)
        check("Correct" in await pg.inner_text("#tfb"), "playing the best move is accepted")
        # preloading: the next position's replies are scored ahead of time, so a wrong move is judged at once
        await pg.click('[data-tv="next"]'); await pg.wait_for_timeout(200)
        ready = """() => { const A = ChessCoach.TRAIN.active; for (const [k, E] of ChessCoach.PRE.mem) if (k.startsWith(A.fen + '|') && E.done) return true; return false; }"""
        await pg.wait_for_function(ready, timeout=120000)
        worst = await pg.evaluate("""() => { const A = ChessCoach.TRAIN.active, w = A.color === 'w' ? 1 : -1;
            const sc = ev => ev.mate != null ? w * Math.sign(ev.mate) * (1e5 - Math.abs(ev.mate)) : w * ev.cp;
            for (const [k, E] of ChessCoach.PRE.mem) if (k.startsWith(A.fen + '|') && E.done) {
              return [...E.evs].sort((a, b) => sc(a[1]) - sc(b[1]))[0][0]; } }""")
        await pg.click(f'#tboard [data-sq="{worst[:2]}"]'); await pg.click(f'#tboard [data-sq="{worst[2:4]}"]')
        await pg.wait_for_timeout(60)
        fb = await pg.inner_text("#tfb")
        check("Not quite" in fb and "Checking" not in fb, "a preloaded wrong move is judged instantly (" + fb[:60] + ")")
        keys = await pg.evaluate("fetch('/api/kvkeys/meta').then(r => r.json())")
        keys = keys.get("keys", keys) if isinstance(keys, dict) else keys
        check(any(str(k).startswith("pre:") for k in keys), "preloaded answers are saved")
        await pg.wait_for_timeout(1200)
        await pg.click("#texit"); await pg.wait_for_timeout(200)
        check("2 of" in await pg.inner_text("#sesscount"), "session count advances (" + await pg.inner_text("#sesscount") + ")")
        check("1" in await pg.inner_text("#trainstats"), "training stats filled in")
        # retry list: the position whose answer was shown comes back tomorrow
        srs = await pg.evaluate("Object.entries(ChessCoach.TRAIN.data.srs).map(([k, e]) => [k, e.box, e.due, e.misses])")
        check(len(srs) == 2 and all(x[1] == 1 and x[3] == 1 for x in srs), "positions with a shown answer or a hint go on the retry list (%s)" % srs)
        check("Retry list: 2 positions" in await pg.inner_text("#trainstats"), "training stats count the retry list")
        # openings: the report links to the course, a line can be studied and drilled, and your games are checked
        await pg.click('[data-rt="openings"]'); await pg.click('[data-learn="london"]'); await pg.wait_for_timeout(300)
        check(await pg.locator("#tab-learn").is_visible() and await pg.locator("#llines .lline").count() >= 8, "openings course opens from the report")
        lg = await pg.inner_text("#lgames")
        check("Build a playing report" not in lg and len(lg) > 30, "course checks your own games (" + lg[:70].replace("\n", " ") + ")")
        await pg.click("#lgo"); await pg.wait_for_timeout(200)
        for _ in range(3): await pg.click('[data-lv="next"]')
        await pg.wait_for_timeout(100)
        check("Bf4" in await pg.inner_text("#lfb"), "study mode explains each move")
        await pg.click('[data-lv="play"]'); await pg.wait_for_timeout(100)
        for _ in range(60):
            st = await pg.evaluate("({ph: ChessCoach.LEARN.S.phase})")
            if st["ph"] == "done": break
            if st["ph"] == "auto": await pg.wait_for_timeout(150); continue
            u = await pg.evaluate("ChessCoach.LEARN.S.L.plies[ChessCoach.LEARN.S.ply].uci")
            await pg.click(f'#lboard [data-sq="{u[:2]}"]'); await pg.click(f'#lboard [data-sq="{u[2:4]}"]'); await pg.wait_for_timeout(50)
        check("No mistakes" in await pg.inner_text("#lfb"), "drilling a line cleanly schedules its review")
        await pg.click("#lexit"); await pg.wait_for_timeout(200)
        ls = (await pg.inner_text("#lstats")).replace("\n", " ")
        check("1 line started" in ls, "course progress is saved (" + ls + ")")
        check(await pg.inner_text("#t-learn") == "Learn", "the tab is called Learn")
        # London decision tree: follow Black's choices, the board and caption follow, a line opens from it
        await pg.click('[data-course="london"]'); await pg.wait_for_timeout(200)
        for sel in ['[data-dt="0:0"]', '[data-dt="1:0"]', '[data-dt="2:0"]']:
            await pg.click(sel); await pg.wait_for_timeout(100)
        cap = await pg.inner_text("#dtcap")
        check(await pg.locator("#dtflow .dtlvl").count() == 4 and "4.Nf3" in cap and await pg.locator("#dtboard .arrows line").count() == 1, "decision tree: three choices followed (" + cap.split("\n")[-2 if "\n" in cap else 0][:60] + ")")
        check(await pg.get_attribute('#dtcap [data-line]', 'data-line') == "main", "decision tree: offers its course line to drill")
        await pg.click('[data-dtk="-1"]'); await pg.wait_for_timeout(100)
        check(await pg.locator("#dtflow .dtlvl").count() == 1 and await pg.locator("#dtrules div").count() >= 4, "decision tree: start over, and the rules of thumb")
        # every legal reply is covered: "All 20 replies covered" opens the course's, the common and the rare ones
        n0 = await pg.locator("#dtflow .dtopts .dto").count()
        more = pg.locator("#dtflow [data-dtmore]")
        check(await more.count() == 1 and "All 20 replies covered" in await more.inner_text(), "decision tree: every reply to 1.d4 is covered (" + (await more.inner_text()).replace("\n", " ") + ")")
        await more.click(); await pg.wait_for_timeout(100)
        n1 = await pg.locator("#dtflow .dtopts .dto").count()
        grp = await pg.locator("#dtflow .dtgrp").all_inner_texts()
        nr = await pg.locator("#dtflow .dtr").count()
        check(n1 > n0 and len(grp) == 3 and nr > 0 and n1 + nr == 20, f"decision tree: replies grouped ({' / '.join(g.split(chr(10))[0] for g in grp)})")
        await pg.locator("#dtflow .dtr").first.click(); await pg.wait_for_timeout(150)
        cap = await pg.inner_text("#dtcap")
        check("Stockfish" in cap and await pg.locator("#dtflow .dtr.sel").count() == 1 and await pg.locator("#dtboard .arrows line").count() == 1, "decision tree: a rare reply shows your answer on the board (" + cap.replace("\n", " ")[:80] + ")")
        await pg.click(f'[data-dt="0:{n1 - 1}"]'); await pg.wait_for_timeout(100)
        check(await pg.locator("#dtboard .arrows line").count() == 1 and await pg.locator("#dtcap [data-line]").count() == 1, "decision tree: a common reply offers its generated line")
        await pg.click('[data-dtk="-1"]'); await pg.wait_for_timeout(100)
        # Black repertoire: the Caro-Kann course, its board seen from Black's side, and playing on after a line
        await pg.click('[data-course="caro"]'); await pg.wait_for_timeout(300)
        check("Caro-Kann" in await pg.inner_text("#lname") and await pg.locator("#llines .lline").count() == await pg.evaluate("ChessCoach.LEARN.C.lines.length") >= 60, "the Caro-Kann course opens with all its lines")
        await pg.click("#lgo"); await pg.wait_for_timeout(200); await pg.click('[data-lv="play"]'); await pg.wait_for_timeout(100)
        await drill_line(pg)
        check("No mistakes" in await pg.inner_text("#lfb"), "a Caro-Kann line drills as Black (White's moves play automatically)")
        await pg.click('[data-lv="playon"]'); await pg.wait_for_timeout(300)
        check(await pg.locator("#play").is_visible() and "Play on" in await pg.inner_text("#pltitle"), "play on vs Stockfish opens after a line")
        await pg.wait_for_function("ChessCoach.PL.b.history().length === 1 && !ChessCoach.PL.thinking", timeout=30000)
        check(await pg.evaluate("ChessCoach.PL.me") == "b", "Stockfish makes White's move, you play Black")
        await pg.click('[data-pl="hint"]'); await pg.wait_for_function("ChessCoach.PL.arrows.length", timeout=30000)
        u = await pg.evaluate("ChessCoach.PL.arrows[0].uci")
        await pg.click(f'#plboard [data-sq="{u[:2]}"]'); await pg.click(f'#plboard [data-sq="{u[2:4]}"]')
        await pg.wait_for_function("ChessCoach.PL.b.history().length === 3 && !ChessCoach.PL.thinking", timeout=30000)
        check(True, "a move against Stockfish gets a reply")
        await pg.wait_for_function("ChessCoach.PL.rated.get(1) && ChessCoach.PL.rated.get(1).cls", timeout=60000)
        cls = await pg.evaluate("ChessCoach.PL.rated.get(1).cls"); rtxt = await pg.inner_text("#plrated")
        check(cls in ("best", "book", "excellent", "great", "brilliant", "good") and await pg.locator("#plmoves .dot").count() == 1 and rtxt.strip() != "", f"your move is rated ({cls}: {rtxt.strip()})")
        await pg.click('[data-pl="undo"]'); await pg.wait_for_timeout(100)
        check(await pg.evaluate("ChessCoach.PL.b.history().length") == 1, "take back undoes your move and the reply")
        check(await pg.evaluate("ChessCoach.PL.rated.size") == 0 and await pg.locator("#plmoves .dot").count() == 0, "taking a move back removes its rating")
        # a bad move gets a bad label: put the queen en prise from a set position
        await pg.evaluate("ChessCoach.openPlay({fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5Q2/PPPP1PPP/RNB1KBNR w KQkq - 0 3', me: 'w', title: 'Test'})"); await pg.wait_for_timeout(200)
        await pg.click('#plboard [data-sq="f3"]'); await pg.click('#plboard [data-sq="f7"]')
        await pg.wait_for_function("ChessCoach.PL.rated.get(0) && ChessCoach.PL.rated.get(0).cls", timeout=60000)
        rtxt = await pg.inner_text("#plrated")
        check(await pg.evaluate("ChessCoach.PL.rated.get(0).cls") == "blunder" and "Best was" in rtxt and await pg.locator("#plboard .badge").count() == await pg.evaluate("ChessCoach.PL.b.history({verbose: true}).slice(-1)[0].to === 'f7' ? 0 : 1"), "a queen sacrifice for nothing is rated a blunder (" + rtxt.strip() + ")")
        await pg.click("#plexit"); await pg.click("#lexit"); await pg.wait_for_timeout(200)
        check("1 due" not in await pg.inner_text("#lpick") and await pg.locator('[data-course="caro"][aria-pressed="true"]').count() == 1, "course picker shows the courses")
        # endgame drills: mate with two rooks (following the hints), saved progress, then review the game
        check(await pg.locator('#egsecs details.lchap').count() == 5 and await pg.locator('#egsecs details.lchap[open]').count() == 1 and await pg.locator('#egsecs [data-eg]').count() == 25, "endgame drills: 25 drills in 5 sections, the first open")
        await pg.click('[data-eg="two-rooks"]'); await pg.wait_for_timeout(200)
        check(await pg.locator('#egintro').is_visible() and 'ladder' in await pg.inner_text('#egintro') and await pg.evaluate("!ChessCoach.PL.on"), "a drill shows its technique before it starts")
        await pg.click('[data-egstart="two-rooks"]'); await pg.wait_for_timeout(300)
        for _ in range(12):
            if await pg.evaluate("!!ChessCoach.PL.over"): break
            await pg.click('[data-pl="hint"]'); await pg.wait_for_function("ChessCoach.PL.arrows.length", timeout=30000)
            u = await pg.evaluate("ChessCoach.PL.arrows[0].uci")
            await pg.click(f'#plboard [data-sq="{u[:2]}"]'); await pg.click(f'#plboard [data-sq="{u[2:4]}"]')
            await pg.wait_for_function("!ChessCoach.PL.thinking", timeout=30000)
        check("Checkmate" in await pg.inner_text("#plfb") and "with help" in await pg.inner_text("#plfb"), "two-rook drill: mate is recognised (with help)")
        n = await pg.evaluate("ChessCoach.PL.b.history().length")
        await pg.evaluate("document.getElementById('status').textContent = ''")
        await pg.click('[data-pl="analyze"]')
        await pg.wait_for_function("document.getElementById('status').textContent.startsWith('Done')", timeout=120000)
        check(await pg.evaluate("ChessCoach.S.game.moves.length") == n and (await pg.evaluate("ChessCoach.S.game.startFen")).startswith("8/8/3k4"), "a drill game opens in the review from its start position")
        await pg.click("#t-learn"); await pg.wait_for_timeout(200)
        check("1 of 25 done" in await pg.inner_text("#egsum"), "drill progress is saved (" + await pg.inner_text("#egsum") + ")")
        await pg.click("#t-report"); await pg.wait_for_timeout(200)
        await pg.click('[data-rt="tactics"]')
        await pg.locator("#rworst button").nth(0).click(); await pg.wait_for_timeout(500)
        txt = await pg.inner_text("#expl")
        check("You played" in txt and await pg.locator("#board .arrows line").count() >= 1, "costliest move opens the better-move viewer")
        # retry my mistakes: this game's errors in the trainer, then back to the game
        await pg.click("#retry"); await pg.wait_for_timeout(400)
        check(await pg.locator("#rtrain").is_visible() and await pg.inner_text("#texit") == "Back to the game", "retry my mistakes opens the trainer")
        await pg.click("#texit"); await pg.wait_for_timeout(300)
        check(await pg.locator("#tab-review").is_visible(), "back to the game from the retry session")
        await pg.click("#t-report")
        await pg.evaluate("document.getElementById('rstatus').textContent = ''")  # don't match the first run's "Done"
        await pg.click("#rgo")
        await pg.wait_for_function("document.getElementById('rstatus').textContent.startsWith('Done')", timeout=300000)
        txt = await pg.inner_text("#rstatus")
        check("loaded from earlier runs" in txt, "second report run reuses saved analyses (" + txt + ")")
        # progress over time and people vs bots on the Overview
        await pg.click('[data-rt="overview"]'); await pg.wait_for_timeout(200)
        check(await pg.locator("#progcard").is_visible() and await pg.locator("#progtab tr").count() >= 3, "progress over time table (" + (await pg.inner_text("#proghead"))[:80] + ")")
        check(await pg.locator("#vscard").is_visible() and "Against bots" in await pg.inner_text("#vsbody"), "people vs bots card")
        await pg.locator("#rp-overview").screenshot(path=os.path.join(ROOT, "dist", "overview.png")) if os.environ.get("SHOT") else None
        # a day later (simulated), the retry position is due in the Positions to retry module
        await pg.evaluate("Object.values(ChessCoach.TRAIN.data.srs).forEach(e => e.due -= 1)")
        await pg.evaluate("document.getElementById('rstatus').textContent = ''")
        await pg.click("#rgo")
        await pg.wait_for_function("document.getElementById('rstatus').textContent.startsWith('Done')", timeout=300000)
        row = await pg.inner_text('[data-mod="review"]')
        check("0 / 2" in row.replace("\n", " "), "a due retry position is in today's training (" + row.replace("\n", " ") + ")")
        await pg.click('[data-mod="review"]'); await pg.wait_for_timeout(300)
        check("Retry" in await pg.inner_text("#tctx"), "the retry position says it is a retry")
        best = await pg.evaluate("ChessCoach.TRAIN.active.P.best.uci")
        await pg.click(f'#tboard [data-sq="{best[:2]}"]'); await pg.click(f'#tboard [data-sq="{best[2:4]}"]'); await pg.wait_for_timeout(400)
        e = await pg.evaluate("Object.values(ChessCoach.TRAIN.data.srs).map(e => [e.box, e.due])")
        check(len(e) == 2 and sorted(x[0] for x in e) == [1, 2], "solving one cleanly moves it up a box (%s)" % e)
        await pg.wait_for_timeout(1200); await pg.click("#texit"); await pg.wait_for_timeout(200)
        # a shallower report reuses the deeper analyses already saved
        await pg.select_option("#rdepth", "8"); await pg.wait_for_timeout(200)
        check("already analyzed" in await pg.inner_text("#rest"), "estimate sees saved deeper analyses (" + await pg.inner_text("#rest") + ")")
        await pg.evaluate("document.getElementById('rstatus').textContent = ''")
        await pg.click("#rgo")
        await pg.wait_for_function("document.getElementById('rstatus').textContent.startsWith('Done')", timeout=300000)
        txt = await pg.inner_text("#rstatus")
        check("50 loaded from earlier runs" in txt, "depth 8 report reuses depth 10 analyses (" + txt + ")")
        # time frame: past week / month / year instead of a number of games
        await pg.select_option("#rspan", "year"); await pg.wait_for_timeout(200)
        est = await pg.inner_text("#rest")
        check(await pg.inner_text("#nglab") == "Up to" and await pg.input_value("#ngames") == "1000" and "the past year" in est, "time frame: past year turns the count into a cap (" + est + ")")
        await pg.select_option("#rspan", "week"); await pg.wait_for_timeout(200)
        check("the past week" in await pg.inner_text("#rest"), "time frame: past week estimate (" + await pg.inner_text("#rest") + ")")
        await pg.select_option("#rspan", ""); await pg.wait_for_timeout(200)
        check(await pg.inner_text("#nglab") == "Games" and await pg.input_value("#ngames") == "25", "time frame: back to the latest games")
        # updater: a newer zip in Downloads is offered, installs, and the program comes back with the data intact
        check("version" in await pg.inner_text("#appver"), "footer shows the version (" + await pg.inner_text("#appver") + ")")
        check(await pg.locator("#updbar").is_visible() and "9999" in await pg.inner_text("#updmsg"), "update bar offers the newer zip in Downloads")
        async with pg.expect_navigation(timeout=90000):
            await pg.click("#updgo")
        await pg.wait_for_function("document.getElementById('appver').textContent.includes('9999')", timeout=30000)
        check(True, "update installs and the page reloads into the new version")
        await pg.wait_for_timeout(1500)
        check(await pg.locator("#glist button").count() == 82, "saved games are still there after the update")
        check(await pg.locator("#updbar").is_hidden(), "no update offered once installed")
        # chess.com + lichess together, with a different lichess username; each site's games are saved separately
        await pg.click("#t-review"); await pg.select_option("#site", "both"); await pg.wait_for_timeout(100)
        check(await pg.locator("#user2").is_visible() and await pg.inner_text("#userlab") == "chess.com username", "chess.com + lichess shows a lichess username field")
        await pg.fill("#user2", "TesterLi"); await pg.wait_for_timeout(700)
        check(await pg.locator("#glist button").count() == 82, "the combined account starts with the saved chess.com games")
        await pg.evaluate("document.getElementById('gstatus').textContent = ''")
        await pg.click("#gload")
        await pg.wait_for_function("document.getElementById('gstatus').textContent.includes('saved')", timeout=30000)
        gl = await pg.inner_text("#glist")
        check(await pg.locator("#glist button").count() == 87 and "TesterLi" not in gl and "Tester " not in gl, "lichess games are added and the user is recognised under both names (" + await pg.inner_text("#gstatus") + ")")
        await pg.reload(); await pg.wait_for_timeout(1500)
        check(await pg.input_value("#site") == "both" and await pg.input_value("#user2") == "TesterLi" and await pg.locator("#glist button").count() == 87, "the combined account is remembered")
        await pg.select_option("#site", "chesscom"); await pg.wait_for_timeout(700)
        check(await pg.locator("#glist button").count() == 82 and await pg.locator("#user2").is_hidden(), "the chess.com account alone keeps only its games")
        # analysis board: Stockfish's top lines, follow a line, grow the tree, set up a position
        await pg.click("#t-analysis"); await pg.wait_for_timeout(300)
        await pg.select_option("#andepth", "12")
        await pg.wait_for_function("document.querySelectorAll('#anlines .anl').length === 3 && document.getElementById('anstat').textContent.startsWith('Depth')", timeout=120000)
        check(await pg.locator("#anboard .sq").count() == 64, "analysis board: 3 engine lines for the start position")
        await pg.click('#anboard [data-sq="e2"]'); await pg.click('#anboard [data-sq="e4"]'); await pg.wait_for_timeout(200)
        await pg.wait_for_function("document.getElementById('anstat').textContent.startsWith('Depth')", timeout=120000)
        await pg.locator('#anlines [data-anl="0"][data-ank="1"]').click(); await pg.wait_for_timeout(200)
        check(await pg.locator("#anpath .lm").count() == 4, "analysis board: a move played and a line followed (" + (await pg.inner_text("#anpath")).replace("\n", " ") + ")")
        await pg.click("#anbuild"); await pg.wait_for_function("!document.getElementById('anbuild').disabled", timeout=180000)
        check(await pg.locator("#antree li").count() >= 10, f"analysis board: grow tree ({await pg.locator('#antree li').count()} nodes)")
        await pg.click('[data-an="edit"]'); await pg.click('[data-an="eclear"]')
        for piece, sq in [("K", "e1"), ("Q", "d1"), ("k", "e8")]:
            await pg.click(f'[data-anp="{piece}"]'); await pg.click(f'#anboard [data-sq="{sq}"]')
        await pg.click('[data-an="edone"]')
        await pg.wait_for_function("document.getElementById('anstat').textContent.startsWith('Depth')", timeout=120000)
        ev0 = (await pg.inner_text("#anlines .anl .evc >> nth=0")).strip()
        check(ev0.startswith("M") or float(ev0.replace("+", "")) >= 5, f"analysis board: set up K+Q vs K, White is winning ({ev0})")
        await pg.fill("#anin", "1.e4 c6 2.d4 d5"); await pg.press("#anin", "Enter"); await pg.wait_for_timeout(300)
        check(await pg.locator("#anpath .lm").count() == 5, "analysis board: load moves")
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
    # a fake home with a newer build of this same program in Downloads, for the updater check
    home = os.path.join(tmp, "home")
    os.makedirs(os.path.join(home, "Downloads"))
    with zipfile.ZipFile(os.path.join(ROOT, "dist", "Chess Coach.zip")) as zin, \
            zipfile.ZipFile(os.path.join(home, "Downloads", "Chess Coach (ready to run).zip"), "w") as zout:
        for info in zin.infolist():
            data = zin.read(info)
            if info.filename.endswith("chess_coach.py"):
                data = re.sub(rb'^VERSION = "[^"]*"', b'VERSION = "9999.01.01.0000"', data, count=1, flags=re.M)
            zout.writestr(info, data)
    env = dict(os.environ, HOME=home, USERPROFILE=home)
    port = os.environ.get("E2E_PORT", "8790")  # another port when several copies run at once
    proc = subprocess.Popen([sys.executable, "chess_coach.py", "--no-browser", "--port", port, "--data", os.path.join(tmp, "data")],
                            cwd=work, env=env)
    try:
        time.sleep(5)
        fails = asyncio.run(run("http://127.0.0.1:%s/" % port))
    finally:
        proc.terminate(); shutil.rmtree(tmp, ignore_errors=True)
    print("\n%d check(s) failed" % len(fails) if fails else "\nall checks passed")
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
