"""Browser test of the decision trees' "every reply covered" view (needs Playwright).

  python build.py
  python tests/test_dtree.py

Starts dist/Chess Coach/chess_coach.py on port 8824 with a temporary data folder. For every course with a
decision tree: the first question offers "All N replies covered" with N = the legal moves there; opened, it lists
every legal move once, in the groups "In your course", "Other common replies" (generated lines) and "Every other
move, rare"; a rare move shows the position with your answer as one green arrow and a note with Stockfish's
verdict; the same holds one level down. A common reply offers its generated line, which opens in the trainer.
No em dashes, "undefined" or "NaN" in the text, and no page errors. Set STOCKFISH to skip the engine download.
"""
import asyncio, os, re, shutil, subprocess, sys, tempfile, time
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8824

# the legal moves at a level's position, and what the level offers (computed in the page)
LEVEL = """k => {
  const C = ChessCoach.LEARN.C; let node = C.tree;
  for (let i = 0; i < k; i++) node = node.opts[ChessCoach.DT.path[i]].next;
  const sans = Courses.sansOf(node.opts[0].pgn).slice(0, -1), b = new Chess();
  for (const s of sans) b.move(s);
  const rare = C.rare.get(Courses.posKey(b.fen())) || [];
  const common = node.opts.map((o, i) => o.auto && /^x-/.test(o.line || '') ? i : -1).filter(i => i >= 0);
  return { legal: b.moves().length, legalSet: b.moves().sort(), opts: node.opts.length, rare: rare.length, common,
    answered: [...node.opts.filter(o => Courses.sansOf(o.pgn).length === sans.length + 1).map(o => new Chess(b.fen()).move(Courses.sansOf(o.pgn).pop()).san), ...rare.map(r => r.san)].sort() };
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
        await pg.goto(url); await pg.wait_for_timeout(800)
        await pg.click("#t-learn"); await pg.wait_for_timeout(300)
        ids = await pg.evaluate("Courses.LIST.filter(c => c.tree).map(c => c.id)")
        check(len(ids) >= 14, f"{len(ids)} courses have a decision tree")
        bad_text = []
        async def text_ok(where):
            t = await pg.inner_text("#dtflow") + "\n" + await pg.inner_text("#dtcap")
            if "\u2014" in t or "undefined" in t or "NaN" in t: bad_text.append(where)
        for cid in ids:
            await pg.click(f'[data-course="{cid}"]'); await pg.wait_for_timeout(250)
            if not await pg.locator("#dtcard").is_visible():
                check(False, f"{cid}: the decision tree shows"); continue
            for k in (0, 1):
                lvl = pg.locator("#dtflow .dtlvl").nth(k)
                info = await pg.evaluate(LEVEL, k)
                check(info["answered"] == info["legalSet"], f"{cid} level {k + 1}: every legal move has exactly one answer ({info['opts']} options, {info['rare']} rare, {info['legal']} legal)")
                more = lvl.locator("[data-dtmore]")
                if not await more.count():
                    check(info["rare"] == 0 and info["opts"] == info["legal"], f"{cid} level {k + 1}: all {info['legal']} replies are listed without an expander")
                else:
                    t = await more.inner_text()
                    check(f"All {info['legal']} replies covered" in t, f"{cid} level {k + 1}: " + t.replace("\n", ": "))
                    await more.click(); await pg.wait_for_timeout(150)
                    lvl = pg.locator("#dtflow .dtlvl").nth(k)
                    n_opts, n_rare = await lvl.locator(".dtopts .dto").count(), await lvl.locator(".dtr").count()
                    grp = [g.split("\n")[0] for g in await lvl.locator(".dtgrp").all_inner_texts()]
                    check(n_opts + n_rare == info["legal"] and await lvl.locator(".dthead").count() == 1 and len(grp) >= 2, f"{cid} level {k + 1}: {n_opts} options + {n_rare} rare = {info['legal']} ({' / '.join(grp)})")
                    labels = await lvl.locator(".dtr").all_inner_texts()
                    sans = [re.sub(r"^\d+\.(\.\.)?", "", x.split(" ")[0]) for x in labels]
                    check(len(set(sans)) == len(sans) and not (set(sans) - set(info["legalSet"])), f"{cid} level {k + 1}: each rare move once, all legal")
                    if n_rare:
                        await lvl.locator(".dtr").first.click(); await pg.wait_for_timeout(150)
                        cap = await pg.inner_text("#dtcap")
                        sel = await pg.locator(f"#dtflow .dtlvl >> nth={k} >> .dtr.sel").count()
                        check(sel == 1 and "Stockfish" in cap and await pg.locator("#dtboard .arrows line").count() == 1,
                              f"{cid} level {k + 1}: the best rare try shows your answer (" + cap.replace("\n", " ")[:110] + ")")
                    await text_ok(f"{cid} level {k + 1}")
                # one level down: the first option with a next question
                if k == 0:
                    nxt = await pg.evaluate("() => ChessCoach.LEARN.C.tree.opts.findIndex(o => o.next)")
                    if nxt < 0: break
                    await pg.click(f'[data-dt="0:{nxt}"]'); await pg.wait_for_timeout(150)
            await pg.click('[data-dtk="-1"]'); await pg.wait_for_timeout(100)
        check(not bad_text, "no em dashes, undefined or NaN in the tree or the caption %s" % bad_text[:5])
        # a common reply offers its generated line, and the line opens in the trainer
        await pg.click('[data-course="london"]'); await pg.wait_for_timeout(250)
        info = await pg.evaluate(LEVEL, 0)
        if info["common"]:
            await pg.click('#dtflow [data-dtmore="0"]'); await pg.wait_for_timeout(150)
            i = info["common"][0]
            await pg.click(f'[data-dt="0:{i}"]'); await pg.wait_for_timeout(150)
            lid = await pg.get_attribute("#dtcap [data-line]", "data-line")
            btn = await pg.inner_text("#dtcap [data-line]")
            check(bool(lid) and lid.startswith("x-london-") and btn.startswith("Learn this line"), f"a common reply offers its generated line ({btn[:70]})")
            await pg.click("#dtcap [data-line]"); await pg.wait_for_timeout(400)
            check(await pg.evaluate("ChessCoach.LEARN.S && ChessCoach.LEARN.S.L && ChessCoach.LEARN.S.L.id") == lid, "the generated line opens in the trainer")
            if await pg.locator("#lexit").is_visible(): await pg.click("#lexit"); await pg.wait_for_timeout(200)
        else:
            check(False, "the London tree has common replies at its first question")
        check(not errors, "no page errors %s" % errors[:3])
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
