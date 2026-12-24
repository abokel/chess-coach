#!/usr/bin/env python3
"""Build Chess Coach from src/ into dist/.

  dist/web/index.html, dist/web/openings.json   the single-page app (also what the claude.ai artifact hosts)
  dist/Chess Coach/                             the runnable program folder (Python server + web/)
  dist/Chess Coach.zip                          the same folder, zipped for sharing

Run:  python build.py
No npm install needed: chess.js and the piece sprite are vendored in vendor/.
"""
import datetime
import hashlib
import json
import os
import re
import shutil
import zipfile

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC, APP, VENDOR, DATA, DIST = (os.path.join(ROOT, d) for d in ("src", "app", "vendor", "data", "dist"))


def read(*parts):
    with open(os.path.join(*parts), encoding="utf-8") as f:
        return f.read()


def sprite():
    """Piece symbols as an inline <svg><defs> block (one <g id="wk"> ... per piece)."""
    sp = read(VENDOR, "pieces.svg")
    body = sp[sp.index(">", sp.index("<svg ")) + 1:sp.rindex("</svg>")]
    body = re.sub(r"<title>.*?</title>|<desc>.*?</desc>", "", body, flags=re.S)
    body = re.sub(r'\s+id="Shape"', "", body)
    body = re.sub(r"\n\s*", " ", body).strip()
    return '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' + body + "</defs></svg>"


PIECESETS = (("merida", "Merida"), ("chessnut", "Chessnut"), ("celtic", "Celtic"), ("spatial", "Spatial"), ("mpchess", "MPChess"), ("fantasy", "Fantasy"), ("papercut", "Papercut"), ("rhosgfx", "RhosGFX"))


def piecesets():
    """Extra piece sets (vendor/piecesets/<set>/wK.svg ...) as a JS object literal:
    {set: {name, p: {wk: [viewBox, inner markup], ...}}}. Ids are prefixed per set and piece so they never clash."""
    out = {}
    for key, name in PIECESETS:
        pcs = {}
        for c in "wb":
            for t in "KQRBNP":
                sv = read(VENDOR, "piecesets", key, c + t + ".svg")
                sv = re.sub(r"<\?xml.*?\?>|<!--.*?-->|<metadata.*?</metadata>|<title>.*?</title>|<sodipodi:namedview.*?(/>|</sodipodi:namedview>)", "", sv, flags=re.S)
                m = re.search(r"<svg\b([^>]*)>(.*)</svg>", sv, flags=re.S)
                vb = re.search(r'viewBox="([^"]*)"', m.group(1))
                if vb:
                    box = vb.group(1)
                else:
                    num = lambda a: re.search(a + r'="([\d.]+)', m.group(1)).group(1)
                    box = "0 0 %s %s" % (num("width"), num("height"))
                inner = m.group(2)
                # <style> class rules would apply to the whole page: inline them on the elements instead
                rules = {}
                for css in re.findall(r"<style[^>]*>(.*?)</style>", inner, flags=re.S):
                    for sel, decl in re.findall(r"\.([\w-]+)\s*\{([^}]*)\}", css):
                        rules[sel] = decl.strip().rstrip(";")
                inner = re.sub(r"<style[^>]*>.*?</style>", "", inner, flags=re.S)
                def inline(g):
                    st = ";".join(rules[c] for c in g.group(1).split() if c in rules)
                    return ' style="%s"' % st if st else ""
                inner = re.sub(r'\sclass="([^"]*)"', inline, inner)
                # an element with both a style from a class and its own: merge into one attribute
                inner = re.sub(r'style="([^"]*)"((?:\s+[\w:-]+="[^"]*")*?)\s+style="([^"]*)"', r'\2 style="\1;\3"', inner)
                inner = re.sub(r'\s(?:inkscape|sodipodi):[\w-]+="[^"]*"', "", inner)
                pre = "%s-%s%s-" % (key, c, t.lower())
                inner = re.sub(r'\bid="([^"]+)"', lambda g: 'id="%s%s"' % (pre, g.group(1)), inner)
                inner = re.sub(r'url\(#([^)]+)\)', lambda g: "url(#%s%s)" % (pre, g.group(1)), inner)
                inner = re.sub(r'((?:xlink:)?href)="#([^"]+)"', lambda g: '%s="#%s%s"' % (g.group(1), pre, g.group(2)), inner)
                inner = re.sub(r">\s+<", "><", inner).strip()
                pcs[c + t.lower()] = [box, inner]
        out[key] = {"name": name, "p": pcs}
    return json.dumps(out, separators=(",", ":")).replace("</", "<\\/")


def chessjs():
    """vendor/chess.js is the ESM build; expose it as window.Chess for the page."""
    cj = read(VENDOR, "chess.js").replace("//# sourceMappingURL=chess.js.map", "")
    cj, n = re.subn(r"\nexport \{[^}]*\};\s*$", "\nwindow.Chess = Chess;\n", cj)
    assert n == 1, "unexpected chess.js build: no trailing export block"
    return "/*! chess.js | (c) Jeff Hlywa | BSD-2-Clause, see vendor/chess.js.LICENSE */\n" + cj


def plain(name):
    """A src module with its Node export line disabled, for inlining as a classic script."""
    return read(SRC, name).replace("if (typeof module !== 'undefined')", "//")


def build_page():
    html = read(SRC, "index.src.html")
    html = html.replace("<!--SPRITE-->", sprite())
    for key, name in (("CORE", "core.js"), ("DRIVER", "driver.js"), ("GAME", "game.js"), ("PROFILE", "profile.js"), ("COURSES", "courses.js")):
        code = plain(name)
        # the generated course lines (tools/extend_courses.mjs) go in first: courses.js reads COURSES_MORE
        if name == "courses.js" and os.path.exists(os.path.join(SRC, "courses_more.js")):
            code = plain("courses_more.js") + "\n" + code
        html = html.replace("/*%s*/" % key, code)
    html = html.replace("/*CHESSJS*/", chessjs())
    html = html.replace("/*PIECESETS*/", piecesets())
    left = re.findall(r"/\*(CORE|DRIVER|GAME|PROFILE|COURSES|CHESSJS|PIECESETS)\*/|<!--SPRITE-->", html)
    assert not left, "unreplaced placeholders: %s" % left
    return html


def write_zip(folder, zpath):
    base = os.path.dirname(folder)
    with zipfile.ZipFile(zpath, "w", zipfile.ZIP_DEFLATED) as z:
        for dp, dn, fn in os.walk(folder):
            dn[:] = [d for d in dn if d not in ("engine", "__pycache__")]
            for f in fn:
                if f.startswith("chess_coach.db"):
                    continue
                p = os.path.join(dp, f)
                zi = zipfile.ZipInfo.from_file(p, os.path.relpath(p, base))
                zi.external_attr = (0o100000 | (0o755 if f.endswith((".command", ".py")) else 0o644)) << 16
                zi.compress_type = zipfile.ZIP_DEFLATED
                with open(p, "rb") as fh:
                    z.writestr(zi, fh.read())


def main():
    page = build_page()
    web = os.path.join(DIST, "web")
    os.makedirs(web, exist_ok=True)
    with open(os.path.join(web, "index.html"), "w", encoding="utf-8") as f:
        f.write(page)
    shutil.copy(os.path.join(DATA, "openings.json"), web)

    prog = os.path.join(DIST, "Chess Coach")
    os.makedirs(os.path.join(prog, "web"), exist_ok=True)  # keeps engine/ and chess_coach.db if present
    for name in ("README.txt", "Start Chess Coach (Windows).bat", "Start Chess Coach (Mac).command", "qrcodegen.py"):
        shutil.copy(os.path.join(APP, name), prog)
    # Stamp the build time as the version: the updater installs a zip only if its version is newer.
    version = os.environ.get("CHESS_COACH_VERSION") or datetime.datetime.now().strftime("%Y.%m.%d.%H%M")
    src, n = re.subn(r'^VERSION = "[^"]*"', 'VERSION = "%s"' % version, read(APP, "chess_coach.py"), count=1, flags=re.M)
    assert n == 1, "no VERSION line in app/chess_coach.py"
    # The GitHub repository whose releases carry online updates: CHESS_COACH_REPO or update_repo.txt.
    repo = (os.environ.get("CHESS_COACH_REPO") or (read(ROOT, "update_repo.txt") if os.path.exists(os.path.join(ROOT, "update_repo.txt")) else "")).strip()
    assert not repo or re.match(r"^[A-Za-z0-9-]+/[A-Za-z0-9_.-]+$", repo), "update_repo.txt must hold owner/name"
    src, n = re.subn(r'^UPDATE_REPO = "[^"]*"', 'UPDATE_REPO = "%s"' % repo, src, count=1, flags=re.M)
    assert n == 1, "no UPDATE_REPO line in app/chess_coach.py"
    with open(os.path.join(prog, "chess_coach.py"), "w", encoding="utf-8", newline="\n") as f:
        f.write(src)
    os.chmod(os.path.join(prog, "Start Chess Coach (Mac).command"), 0o755)
    for name in ("index.html", "openings.json"):
        shutil.copy(os.path.join(web, name), os.path.join(prog, "web"))
    write_zip(prog, os.path.join(DIST, "Chess Coach.zip"))
    # Release assets for online updates (tools/release.py uploads them): the zip and version.json.
    rel = os.path.join(DIST, "release")
    os.makedirs(rel, exist_ok=True)
    shutil.copy(os.path.join(DIST, "Chess Coach.zip"), os.path.join(rel, "Chess-Coach.zip"))
    with open(os.path.join(rel, "Chess-Coach.zip"), "rb") as f:
        digest = hashlib.sha256(f.read()).hexdigest()
    notes = os.environ.get("CHESS_COACH_NOTES") or (read(ROOT, "release_notes.txt").strip() if os.path.exists(os.path.join(ROOT, "release_notes.txt")) else "")
    with open(os.path.join(rel, "version.json"), "w", encoding="utf-8") as f:
        json.dump({"version": version, "tag": "v" + version, "zip": "Chess-Coach.zip", "sha256": digest, "notes": notes[:600]}, f, indent=1)
    print("built dist/web/index.html (%d KB), dist/Chess Coach/, dist/Chess Coach.zip (version %s)" % (len(page) // 1024, version))


if __name__ == "__main__":
    main()
