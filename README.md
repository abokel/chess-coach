# Chess Coach

Free chess.com-style game review with Stockfish: move labels, accuracy, the better move shown on the
board, and a playing report across up to 1000 of your chess.com or lichess games. Plus a trainer built from
your own mistakes, opening courses (London, Caro-Kann, Slav), endgame drills and play against Stockfish.

- **Download:** get `Chess-Coach.zip` from the [latest release](https://github.com/abokel/chess-coach/releases/latest),
  unzip it and double-click the launcher. Installed copies update themselves from new releases.
- **Build it:** `python build.py`, then double-click the launcher in `dist/Chess Coach/` (or run
  `python "dist/Chess Coach/chess_coach.py"`). It needs Python 3.8+. The first run downloads Stockfish 18.
- **Work on it with Claude Code:** open this folder and run `claude`. Project notes are in `CLAUDE.md`.
- **Test it:** `node tests/test_classify.mjs`, `node tests/test_profile.mjs`, `node tests/test_courses.mjs`,
  `python tests/test_update.py`, `python tests/e2e_program.py` (see `CLAUDE.md`)
- **Release an update:** `python build.py`, then `python tools/release.py`

This project is GPLv3. Licenses: Stockfish GPLv3 (downloaded at runtime), chess.js BSD-2, pieces CC BY-SA 3.0 (Cburnett),
Brilliant/Great logic adapted from WintrChess (GPLv3), opening names from lichess chess-openings (CC0).
