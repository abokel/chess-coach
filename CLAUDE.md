# Chess Coach

A free, chess.com-style game review tool with an analysis board (any position, Stockfish's top lines and a move tree). Stockfish analyzes every move, labels it (Brilliant, Great, Best, Excellent, Good, Book, Inaccuracy, Mistake, Miss, Blunder), scores accuracy, and builds a "playing report" across up to 1000 of the user's chess.com or lichess games: a coaching dashboard with skill scores and a trainer that drills positions from the user's own games. A Learn tab teaches a full opening repertoire (London as White, Caro-Kann and Slav as Black) with spaced-repetition drills, plus endgame drills against Stockfish. Any position can be played out against Stockfish at 7 strength levels.

The owner uses a Windows PC with Python installed and wants Claude to handle the technical work, keep explanations concise, and give direct recommendations. Avoid em dashes in user-facing text. Personal notes, if any, are in CLAUDE.local.md (not in git).

## Two ways it runs (one codebase)

1. **The program (main way to use it).** `app/chess_coach.py` is a Python standard-library server. It downloads official Stockfish 18 on first run, runs several native engines in parallel, proxies chess.com/lichess requests, and saves everything in SQLite (`chess_coach.db`) in a per-user data folder outside the program folder, so updates never touch it. It updates itself from a newer zip (see "Updates"). It serves the same web page, which detects "app mode" through `GET /api/info`.
2. **A claude.ai artifact.** It hosts `dist/web/index.html` plus `openings.json`. That sandbox blocks all outside requests, so the page falls back to Stockfish 18 asm.js loaded from cdn.jsdelivr.net in Web Workers, browser IndexedDB storage, and .pgn uploads instead of fetching by username. Claude Code can't update the artifact: to refresh it, the owner pastes the new `dist/web/index.html` into a claude.ai chat.

Native Stockfish is about 6x faster than the browser build (measured: 1.1 s vs 6.5 s per game at depth 12 on the same 2 cores). It also uses the full NNUE network instead of the browser's smaller "lite" one.

## Layout

```
src/index.src.html   page template: HTML/CSS + the app module. Placeholders /*CORE*/ /*DRIVER*/ /*GAME*/
                     /*PROFILE*/ /*COURSES*/ /*CHESSJS*/ <!--SPRITE--> are filled in by build.py
src/core.js          PURE analysis core (no DOM, runs in Node): expected points, classification
                     (incl. piece-safety logic for Brilliant), accuracy, UCI parsing, opening book lookup,
                     motifOf (tactical theme of a move: mate, fork, pin, free material)
src/driver.js        UCI driver for one engine (Worker or child process); serializes searches
src/game.js          PGN -> game object (moves, fens, uci), evalIndex, runPool (parallel engines),
                     criticalIndices (positions to re-search deeper)
src/profile.js       per-game summary + aggregate report (all dashboard stats) + skills + coach note + takeaways
src/courses.js       opening courses (London, Caro-Kann, Slav as annotated lines), position tree, spaced
                     repetition, follow() = how a game went through the course, ENDGAMES (drill positions).
                     Placeholder /*COURSES*/
app/chess_coach.py   the program: engine download/pool, HTTP API, SQLite key-value store
app/*.bat|*.command  double-click launchers; app/README.txt ships with the program;
                     app/qrcodegen.py (QR codes for phone access, MIT)
vendor/              chess.js 1.4.0 ESM (BSD-2) and the piece sprite (Cburnett, CC BY-SA 3.0)
data/openings.json   opening book: hashed positions + names, built from lichess chess-openings (CC0)
tools/mkbook.mjs     rebuilds data/openings.json
tests/               classifier, report, course and online-update tests, fixture generator, browser e2e test
build.py             -> dist/web/, dist/Chess Coach/, dist/Chess Coach.zip, dist/release/ (online update assets)
tools/release.py     publishes dist/release as a GitHub release by hand (needs gh); normally the
                     .github/workflows/release.yml workflow does it on every push to main
```

## Commands

```
python build.py                                   # build everything into dist/
python "dist/Chess Coach/chess_coach.py"          # run the program (opens the browser)
node tests/test_classify.mjs                      # classifier regression test (no engine needed)
node tests/test_profile.mjs                       # report statistics test (no engine needed)
node tests/test_courses.mjs                       # opening course test (no engine needed)
python tests/test_update.py                       # online update test (no network; run build.py first)
node tests/analyze.mjs game.pgn 18 tests/fixtures/x.json   # make a fixture (uses STOCKFISH env var or the
                                                  # engine the built program downloaded)
python tests/e2e_program.py                       # full browser test (needs: pip install playwright)
```

No npm install is needed. Node 18+ and Python 3.8+ are enough. Run `node tests/test_classify.mjs` after any change to `src/core.js`, `node tests/test_profile.mjs` after any change to `src/profile.js` or `motifOf`, and `node tests/test_courses.mjs` after any change to `src/courses.js`.

The e2e test can reuse an engine instead of downloading one: set `STOCKFISH` to a Stockfish binary. The page exposes `window.ChessCoach = {R, S, TRAIN, PRE, LEARN, PL, openPlay}` for tests and debugging (the app script is a module).

## How the program works (app/chess_coach.py)

- Engine: `find_engine()` tries `STOCKFISH`, then `engine/engine.json`, then `engine/stockfish*` (in the data folder), then PATH. Otherwise it downloads from `github.com/official-stockfish/Stockfish/releases/download/sf_18/` and falls back across builds: avx2, then sse41-popcnt, then plain x86-64 (each is tested with `uci`). Use sf_18, not sf_19: sf_19 switched to "universal binaries" with different asset names that we couldn't verify.
- Pool: one engine per logical CPU (`os.cpu_count()`), no cap, so analysis uses every core. Each engine runs Threads 1, Hash 32, MultiPV 2 (about 85 MB of its own memory each). Override with `--engines N`.
- API (bound to 127.0.0.1, Host header checked; phone access adds a second listener, see below):
  - `GET /api/info`
  - `POST /api/eval {fen, moves[], depth, multipv?}` returns `{bestmove, lines:{1:{ev,pv,depth},2:{...}}}`, with ev from the side to move's point of view. `multipv` (1-5, default 2) sets how many lines; the engine goes back to MultiPV 2 afterwards
  - `POST /api/evalbatch {fen, moves[], indices[], depth}` streams NDJSON, one `{i, r}` line per position as it finishes (`r` as in `/api/eval`), spread across the whole pool. The page uses this, not `/api/eval`: browsers allow only 6 open connections per host, so one request per position could never keep more than 6 engines busy.
  - `POST /api/evalset {fen, lines[][], depth}` streams the same way for the position after each move list (`i` = index into `lines`). The trainer preload uses it to score every reply to a position at once.
  - `POST /api/stop` (also cancels running batches)
  - `GET|PUT /api/kv/<pos|games|meta>/<key>` (JSON values)
  - `GET /api/kvkeys/<ns>`: every key in a namespace (the page uses it to know which games are analyzed at which depth)
  - `GET /api/fetch?url=&accept=`: a streaming proxy, allowlisted to api.chess.com and lichess.org
- Input to the engine is validated (FEN regex, UCI move regex, depth 1 to 40), so nothing can inject UCI commands.

## Phone access (app/chess_coach.py "phone access" section + `LANUI` in the page)

- Off by default. "Phone access" in the footer (computer only) calls `POST /api/lan {on | newcode}` (needs the `X-Chess-Coach: lan` header, so other websites can't trigger it) and `GET /api/lan` (`{on, port, code, urls[{ip, kind: wifi|tailscale, url}]}`), `GET /api/lan/qr?i=N` (SVG QR of `url?code=...`, made with the vendored `app/qrcodegen.py`, Nayuki, MIT).
- `lan_start()` opens a second `ThreadingHTTPServer` on `0.0.0.0`, port 8766 (or the next free up to 8785, saved), with `LanHandler`: any Host, but every request needs the cookie `cc_phone` (= `lan_token`); `/phone-login` (form) or `?code=` (the QR link) checks the 6-digit `lan_code` and sets it (1 year, HttpOnly, SameSite=Lax), then redirects to `/`. Without it: a login page for `/`, 401 for the rest. 8 wrong codes from one IP in 10 minutes lock that IP out. `/api/update/install|upload` and `/api/lan*` are refused there. `/api/info` returns `phone: true` there, and the page hides the updater and the Phone access button.
- Settings live in `DATA_DIR/settings.json` (`lan`, `lan_port`, `lan_code`, `lan_token`); with `lan` on, the program turns phone access back on at start (after an update it waits up to 10 s for the old process to free the port). "New code" replaces code and token, so signed-in phones are signed out. `lan_ips()` lists private IPv4 addresses (home network) and 100.64.0.0/10 (Tailscale).
- Test: `python tests/test_phone.py` (after build.py; Playwright).

## Saved data and updates (app/chess_coach.py)

- Data folder (`set_data_dir`): `%LOCALAPPDATA%\Chess Coach` on Windows, `~/Library/Application Support/Chess Coach` on Mac, `$XDG_DATA_HOME/chess-coach` or `~/.local/share/chess-coach` elsewhere. Override with `--data DIR` or `CHESS_COACH_DATA`. It holds `chess_coach.db`, `engine/` (Stockfish), `backups/` and a short-lived `restart.json`.
- `migrate_data`: older versions kept `chess_coach.db` and `engine/` next to the program. If the data folder has no database, it copies the program folder's one (SQLite backup API, then renames the old file `.moved`). On a fresh copy it searches Downloads, Desktop, Documents (and OneDrive's) up to 4 levels deep for the newest `chess_coach.db` and copies it, with that copy's Stockfish. The search is skipped when `--data`/`CHESS_COACH_DATA` is set (tests).
- `VERSION` is `"dev"` in the source; `build.py` stamps the build time (`YYYY.MM.DD.HHMM`, or `CHESS_COACH_VERSION`). Versions compare as tuples of numbers.
- Supervisor: running `chess_coach.py` starts `supervise()`, which runs the real program as a child (`CHESS_COACH_CHILD=1`, stdin a pipe so the child quits if the supervisor dies) and starts it again when it exits with `RESTART_CODE` (3). `--no-supervisor` runs it directly. The child leaves through `os._exit` (`run_child`), because the stdin watcher thread would block a normal exit.
- Updates: `find_update()` looks in Downloads and Desktop for `chess*coach*.zip` files holding a Chess Coach program (`<top>/chess_coach.py` with a `VERSION` line + `<top>/web/index.html`) newer than `VERSION`. `GET /api/update/check` returns `{version, data, found}`. `POST /api/update/install {version}` installs the found zip; `POST /api/update/upload` (zip body) installs an uploaded one. Both need the `X-Chess-Coach: update` header and a same-origin (or absent) Origin, so no other website can trigger an install. `apply_update` skips `engine/`, databases and unsafe paths, writes only changed files (backed up first in `backups/version-<old>`, three kept), saves a changed launcher as `<name>.new` (a running .bat/.command must not be overwritten), then `schedule_restart()` exits with code 3 and the new process rebinds the same port (`restart.json`) so the page can reload. The page polls `/api/info` until the version changes.
- Online updates: `UPDATE_REPO` ("owner/name", stamped by build.py from `CHESS_COACH_REPO` or `update_repo.txt`; empty = off). `check_online()` reads `https://github.com/<repo>/releases/latest/download/version.json` (`{version, tag, zip, sha256, notes}`, validated, cached 1 h, 10 s timeout) and `/api/update/check` adds `online` and `repo`. `POST /api/update/install {version, source: "online"}` downloads `releases/download/<tag>/<zip>` (`gh_get`: only github.com and GitHub's download hosts, redirects checked, 64 MB cap), checks the sha256, keeps a copy in `DATA_DIR/updates`, then installs like a local zip. The page shows "Update available" and a "Check for updates" button (`?force=1`).
- To ship an update: push to `main`. The GitHub Actions workflow `.github/workflows/release.yml` runs the unit tests, builds (version = UTC build time, notes = the commit's first line) and publishes a release with `Chess-Coach.zip` and `version.json`; every installed copy then offers it. Cloud Claude sessions can't create releases directly (the API refuses), which is why the workflow does it. `tools/release.py` does the same by hand with an authenticated `gh`. Without the feed, send `dist/Chess Coach.zip`: saved to Downloads, the app offers Install in its bar.

## How the page works (src/index.src.html, app module)

- `appReady` detects the program. `getEngines()` returns HTTP drivers in program mode and Web Worker drivers otherwise. `Store.get/put` writes to the server key-value store in program mode and to IndexedDB otherwise.
- Saved data:
  - `pos/<depth>:<gameId>` holds slimmed per-position analyses
  - `games/<site>|<user>` holds the user's fetched game list (`items`, `olderDone`)
  - `meta/account` holds the last site and user
  - `meta/speed` holds measured report speed per depth (seconds per new game, engine count), used by the time estimate
  - `meta/pre:<hash of fen|depth>` holds preloaded trainer answers: `{fen, depth, evs: {uci: ev}}`
  - `meta/course:<id>` holds opening course progress: `lines` (id -> `{box, due, runs, clean, last, failed}`, days as `Courses.dayNum`); `meta/learn` the last course opened
  - `meta/endgames` holds endgame drill progress (id -> `{tries, wins, clean}`); `meta/play` the chosen Stockfish strength, whether the eval bar shows and whether moves are rated
  - `meta/train:<site>|<user>` holds training progress: `solved` (key -> first try, time, module), `days` trained, today's `queue`/`done` per module, the retry list `srs` (key -> `{box, due, misses, src}`, `src` = self-contained position + engine answer) and `mastered`
- Fetching: `ccNewer`/`ccOlder` walk chess.com's monthly archives. `liNewer`/`liOlder` use lichess's `since`/`until` parameters. `ensureItems(n)` checks for new games, then pages older ones. If the site can't be reached, it falls back to saved games. `newestTs`/`oldestTs` count only fetched games (not imported ones), so imports never make fetching skip games.
- Bot games: chess.com's public API leaves out games against its bots, so they come in as .pgn files ("Add games from a .pgn file", `importPgnFiles`). Imported games get `imp: true` and the same id a fetched game would get (`pgnId`: chess.com `Link`, lichess `Site`), so nothing is listed twice; games that don't include the user are skipped. They are saved with the account and used by reports. `isBot(it)` (cached in `it.bot`) = a chess.com `/computer/` link, an Event mentioning computer/bot, a player name like `*-bot`, Stockfish, Komodo or "lichess AI", or lichess `aiLevel` (fetched AI games also get the name "Stockfish level N"). The Opponents filter (`#oppf`: everyone / people / bots) applies to the game list and to reports, like the time-control filter.
- Engines in program mode: `getEngines()` returns an array with `.batch` (`httpBatch`) and `.stopAll`; `runPool` hands the whole index list to `.batch`. `buildReport` keeps the next game's analysis running while the current game finishes and is classified, so engines never idle between games. In browser mode it runs one Web Worker per core (`poolSize()`, 1 on touch devices).
- Review flow: `analyze()` makes a full pass at the chosen depth, then a deeper pass (depth + 3) on critical positions (win-chance swing of 10% or more). `update()` reclassifies (throttled by `scheduleUpdate`).
- Report size: `#rspan` time frame (Latest games, Past week / month / year = 7 / 30 / 365 days before now, by each game's end time `it.ts`) and `#ngames` (the number of games, or with a time frame the cap "Up to", set to 1000 when a frame is picked and back to 25 for Latest). `ensureItems(n, say, since)` fetches older games until there are n or the fetched games reach back past `since`; `pickItems(list, n, since)` selects; `estimate()` counts the frame's games already fetched and says when older ones still get fetched. A .pgn file uses the same choice.
- Report flow (`buildReport`): for each game it uses the deepest saved analysis at the chosen depth or deeper (`SAVED`, from `/api/kvkeys/pos`), otherwise analyzes it. Then it re-searches the critical positions at depth + 3, like a review does. Positions re-searched carry `chk`; position 0 carries `gchk` once the whole game was checked, so older saves are upgraded once and never re-checked. Report depths: 8 to 14 in the browser, up to 18 in the program (default 14 there).

## The report dashboard (src/index.src.html, "report dashboard" and "training" sections)

- Layout: coach note + key stats + "Start today's training" button, the "Today's training" list, then tabs Overview, Best moves, Openings, Tactics, Endgames, Conversion, Clock, Habits, Style, Games (`showRTab`). `renderReport()` re-renders everything from `Profile.aggregate()`; it runs every 1.5 s while a report builds.
- Skills (`Profile.skills`), each 0-100 or null with too little data: Opening = mean of opening-phase accuracy and win chance after move 12; Tactics = 60% share of winning tactics found (70% found = full marks) + 40% your errors vs your opponents'; Endgame = endgame move accuracy; Conversion = won / reached winning (85%+); Resourcefulness = saved / was lost (15% or less), times 1.5; Clock = half from the share of losses on time, a quarter each from the error rate in time trouble and on quick moves.
- Best moves (`renderHighlights`): every brilliant and great move of the user's, newest first, as cards (board after the move with its badge); clicking one opens the game in the review at that move (`data-gp`). Filter chips All / Brilliant / Great, 24 at a time. The Games tab has a `!! / !` column with each game's counts.
- Tactical chances: a move of yours in a position where only the engine's top move works (second best loses 10% or more) or there was a mate in one, and the top move has a theme from `motifOf`. Plain recaptures are not counted as free material. Found = you played the top move.
- Clock: time spent = own clock two plies back minus now, plus increment. "Quick" = under max(2 s, 1% of the base time) with more than 10% of the clock left (book and forced moves excluded). Losses on time come from the Termination header.
- All dates and times use US Eastern Time (America/New_York, EST/EDT), never the computer's own zone: `Core.TZ`, `Core.etParts(ts)` ({y, m, d, h, wd}), `Core.etDate(ts)` ('YYYY-MM-DD'), `Core.etDay(ts)` (day number) and `Core.dayStr(n)`. Game dates come from the exact end time (`it.ts`, or UTCDate+UTCTime) converted to ET (`it.et = true`); `etItem()` converts saved games on load. Habits, progress periods, training days and streaks, and `Courses.dayNum` (its own formatter, so courses.js stays standalone) all turn over at midnight ET. Test fixtures should use midday UTC times so they don't fall on the day before.
- Habits use the game end time in Eastern Time. A session is games less than an hour apart.
- Move tree (Openings tab, `#oxcard`, `OX`, `oxIndex`, `renderExplorer`): every position of the first 30 moves of the report's games from the standard start, keyed by user colour + FEN without move counters (transpositions merge), with each move played from it (count, W/D/L for the user, average eval after it from the user's side, last played, how often it was the user's mistake), the engine's move there (deepest saved search) and the newest 8 games that reached it (`data-gp`, opens the review at that ply). Navigate by clicking a move row, playing on the board (`oxboard`, drag enabled), the path buttons, Back/Start, Left arrow, or typing moves (`#oxjump`). As White / As Black switches colour. The index is rebuilt only when the game count or user changes. Building a report for another username makes it a scouting tool.
- Style (`renderStyle`, `Profile.style`, per game `sum.sty` from `styleOf`): the user is compared with their opponents in the same games. Per side it counts checks, captures, moves whose piece then attacks the enemy king zone, pawn storms (pawn pushed past its 3rd rank on a file next to a king that left the centre files), piece moves into the enemy half, retreats, sacrifices (a sound move after which that side stays 1+ pawn down at plies +2, +4, +6), exchanges started (a capture, not itself a recapture, taken straight back by a piece of similar value) and queen trades, only-move positions faced, and time per move. These count only in level positions (eval within 1.5 pawns for the mover), since the winning side attacks whatever its style; castling, early queen moves and time count everywhere. Five spectra (Defensive/Aggressive, Safe/Risky, Keeps pieces/Trades, Quiet/Sharp, Fast/Deliberate) = `50 + 50*tanh(log ratio / 0.35)` of the user's rate vs the opponents', with rates shrunk toward the pooled rate (prior of max(150 moves, 6 expected events)). An archetype (`STYLES`), "what works" (score in the more vs less aggressive half of games, sharp vs calm half, opposite castling, trading when 2+ pawns ahead vs level) and up to 4 tips (`styleAdvice`). Needs 5 games and 100 level moves per side.
- Game ratings (`Core.gameRating(res, c, elo)`, `Core.ratingFrom(score, elo)`, `Core.gameScore`, `Core.typicalScore`): an estimate of chess.com's Game Rating (100-3000, rounded to 10). Accuracy alone barely separates levels (in equal-rated chess.com rapid games the median score goes only from 46 at 500 to 54 at 2000, since stronger players face stronger opponents), so, like chess.com, it starts from the player's rating in that game (1200 assumed without one): `min(elo + 750, elo + 200 + 39.4 * (score - typicalScore(elo)))`. The cap: chess.com's game ratings level off (84.5%, 86% and 90.6% accuracy all got 1200-1250 for ~500-rated players). Score = (mean of move accuracies weighted by 4p(1-p) of the win chance before the move, floor 0.05 + harmonic mean), each move floored at 5: one big error counts heavily, moves in a decided game little. `TYP_PTS` from 260 chess.com rapid player-games (450 to 2700) at depth 14. Fitted on 9 chess.com Game Ratings of the owner's ~480-rated rapid games (`tests/fixtures/gamerating_chesscom.json`, anonymized, with chess.com's accuracies and, for game 5, its Brilliant/Great counts): mean error 61, held-out 79, 33 of 34 pairs in chess.com's order. Using chess.com's own accuracy (API `accuracies`) instead was tried and did worse (held-out 130). A 10th (queen lost on move 6, chess.com gave 100) fits no model and is excluded. Null with fewer than 5 own non-book, non-forced moves. `grFix` = with the worst move's accuracy raised to the median move's. More chess.com reviews (screenshot of the Game Rating row) improve the fit, especially from other rating levels.
- Ratings by area (`Core.areasOf`, `Core.areaRatings`, `Profile.areas`): each game also gets a rating for Opening (moves 1-12, `Core.phaseOf`), Tactics (outside the book: only the top move holds, a forced mate is on, the opponent's last move lost 10%+, or this move lost 10%+ to a capture or check), Strategy (every other middlegame move outside the book) and Endgame (26 or fewer points of pieces). Forced moves count nowhere. Each area's score (`gameScore` of its moves) is mapped onto the game-score scale (`AREA_CAL`: median and IQR per area on the 260 calibration player-games, matched to the game score's 54.4 / 18.9), then `ratingFrom` with the player's rating. Null below `AREA_MIN` moves (5, tactics 3). Summaries store `ar` and `oar`; the aggregate's `areas` = median per area over games that have it (3+ games), the difference from the typical level, opponents' median, and `weak`/`strong` (50+ from the level). Shown in the review (`#areat`, under the accuracies), the Overview (`#areacard`), the Games table rating tooltip and a Potential tip.
- Potential (`Profile.strength`, `renderPotential` on the Style tab, plus two key stats): typical level = median game rating, good games = 75th percentile, rating now = latest game's Elo, best style conditions = the best median of the aggression and sharpness halves (as in Style). Target = average of good games, worst-move-fixed median and best conditions, rounded to 50, at least 50 above the level and the current rating, at most 500 above the level; if that leaves it below the current rating + 50 (`offScale`, usually fast games), rating + 100. Accuracy in the tip = median accuracy of the games near the level and of the games at the target or above (3+). Needs 10 games (level from 3).
- Trainer: positions come from your mistakes, blunders, misses and missed tactics (`buildPools`), sorted by loss into five modules (tactics, opening, endgame, conversion = errors while 70%+, otherwise mistakes). A daily queue per module (5/6/4/3/3) is kept stable for the day. Answers: the top move, a mate, or any move the engine rates within 2.5% win chance of it (checked with one search) count as solved. Hints and wrong tries mean it isn't "right first time".
- Trainer preload (`PRE`): after a report finishes, and on each position (current + next 2 first), every legal reply except the engine's two known moves and game-ending moves is scored at `trainDepth` (program 12-16, browser 10-12), via `/api/evalset` or the Web Workers, and saved in `meta/pre:`. `tryMove` then judges a wrong answer instantly; a reply still being scored is awaited, anything else falls back to one search. `stopPreload()` runs before any review or report; `cancel()` bumps `PRE.gen`.

## Retry list, play mode, progress (src/index.src.html)

- Retry list (`srsGrade`, `addSrsPool`): a trainer position not solved cleanly (wrong first try, hint, shown answer) gets `D.srs[key] = {box: 1, due: tomorrow}`; a clean solve on its due day moves it up (`SRS_GAPS` 1, 3, 7, 16, 35 days), after box 5 it is removed and counted in `mastered`. Due entries form the first module, "Positions to retry" (`MODS[0]`, key `r:<key>`, no daily cap); other modules skip positions on the retry list. Trainer positions resolve through `pzData(pz)`: a report game (`gid`, `i`) or `pz.src`.
- "Retry my mistakes" (`startRetry`, review tab): the reviewed game's mistakes, misses and blunders by the user (`myColor`: account name in the headers, else the board side) open in the trainer with self-contained puzzles; `A.from = 'review'` brings Exit back to the review.
- Play mode (`openPlay(o)`, overlay `#play`): `{fen, me, title, ctx, goal}`. `LEVELS` (7): depth 1-18 plus a chance of a random move (`rnd`) or the engine's second choice (`p2`, only if it loses under 30%); browser mode caps depth at 14. An eval bar left of the board (`plEval`: its own depth-16 search of each new position on the last engine, so it doesn't delay Stockfish's reply; `#plevon` turns it off, saved in `meta/play` as `bar`). Move ratings (`#plrate` "Rate moves", saved as `rate`): each of your moves gets the review's label (`plRate`: every position's depth-16 MultiPV 2 search, shared with the eval bar through `plAnalyze`/`PL.an` and run even with the bar off, then `Core.classifyGame` over the game so far), shown as a badge on the board, a line above the moves ("Best was …" for weaker moves) and a dot in the move list (`PL.rated`: ply -> `{cls, loss, san, bestSan}`; take-backs drop theirs). No premoves, but while Stockfish thinks you can pick up your own piece (`$('plboard').early`, used by `enableDrag`): dropped before the reply it goes back; still held when the reply comes, it moves on release. Hint (engine arrow), take back, restart, resign, "Analyze this game" (PGN with SetUp/FEN into the review). Entry points: review "Play from here", trainer "Play it out", course "Play on", Learn "Play a full game", endgame drills. Goals: `mate` (within N of your moves), `promote` (promote and the engine's eval stays +5 or mate), `draw` (draw by rule, or after N moves the eval is above -1.5); hints or take-backs make a success "with help". Results go to `goal.onDone(ok, clean)`.
- Progress over time (`Profile.progress`): games split by month (by week when they span under 90 days), periods with 5+ games, last 12, each with score, accuracy, blunders per game and the six skills; a table on the Overview. People vs bots: `summarize` stores `bot` (from `isBot(it)`), `aggregate().vsType` = `{people, bots}` with n, score, accuracy, blunders a game; card shown when both exist.

## The Analysis tab (src/index.src.html, "analysis board" section)

- Any position: play moves on the board (both sides, drag or click; promotions are queens), paste a FEN or moves/PGN (`#anload`), or "Set up position" (`AN.edit`: piece palette, side to move, castling rights inferred from kings and rooks on their home squares; it refuses a position without one king each or with the side not to move in check). The review's "Analyze position" button (`openAnalysis`) opens the current game position here; "Play" opens play mode from it.
- Engine: `anRun` searches the current position with `multipv` 1-5 (`#anmpv`, default 3) at depth 12-24 (`#andepth`, default 20), a quick depth-10 pass first; a newer position wins. It uses the first engine; tree searches (`anExpand`, max depth 18; "Grow tree" depth 16) use the others. Drivers take `evalPos(fen, moves, stm, depth, multipv)` and return `r.lines` (`Core.linesOf`: `[{uci, ev (White's view), pv, depth}]`).
- Tree (`AN.root`, nodes `{fen, uci, san, parent, kids, ev, pv, lines, ldepth, you, open, last}`): every searched position adds its engine moves as children (eval after the move + the rest of the line as a preview); moves you play are marked "you"; clicking a move in an engine line adds that line to the tree. "+" on a node searches it, "Grow tree from here" = the best moves here and the best replies to each. Children are sorted best-first for the side to move. Left/Right arrows step back and forward (`node.last` remembers the branch).

## The Learn tab (src/courses.js + "openings" section of the page)

- A course is data: `{id, name, color, tag, intro, ideas[[title, text]], lines[{id, ch (chapter), name, pgn, notes}]}`. Notes are keyed by the move as written in PGN (`'4.Nf3'`, `'4...c5'`); a note applies to that move in every line through the same position. Add a course by adding it to `Courses.LIST`; the UI shows a picker once there are two.
- Rules the test enforces: lines are legal, one course move per position (FEN without move counters, so transpositions merge), every note key matches a move, every course move has a note, lines end on a course move.
- Courses: `london` (White, 61 lines in 8 chapters), `caro` (Black vs 1.e4, 60 lines in 5 chapters), `slav` (Black vs 1.d4, 60 lines in 6 chapters, incl. the London, Colle and other systems without c4). Lines are kept grouped by chapter in the file, because the Lines card starts a new chapter whenever `ch` changes. Each chapter is a `<details class="lchap">` with its counts; the one holding the first due line (else the next new one) starts open, and open chapters are remembered per course in `LEARN.open`. Long lines show their last 10 plies in the list. Several lines are traps (the opponent's natural-looking mistake and the refutation). The picker (`#lpick`) shows each course's due count; the tab badge sums due lines over all courses (`LEARN.sts`).
- Every London course move was checked with Stockfish at depth 20 and is within 1.5% win chance of its best move; every Caro-Kann and Slav move for Black at depth 18 is within 1% (a few candidates that lost 2-4% were replaced). The opponent's moves were chosen from common human replies and checked too (the line's final position is not losing for the learner). Moves flagged at depth 18 were re-checked at depth 20-21 and replaced if still over the limit. Check new lines the same way before adding them (a wrong "theory" line teaches bad habits).
- Endgame drills (`Courses.ENDGAMES`, `renderDrills`): two-rook ladder, KQ vs K, KR vs K, two king-and-pawn wins, Lucena, Philidor (draw as Black), lone king vs pawn (draw as Black). Each was checked with Stockfish at depth 24 (wins winning, draws drawn); move limits leave room to spare.
- Sessions (`LEARN.S`): `learn` (step through with arrows and notes, then play it), `drill`, `review` (lines due today) and `free` (random lines, weaker ones more often). In a drill the opponent's moves play automatically; a wrong move highlights the piece, a second shows the arrow. Hints, wrong moves or looking at the line make the run not clean.
- Spaced repetition (`Courses.grade`): a clean run moves the line up a box (reviews after 1, 3, 7, 16, 35 days); a run with mistakes drops it to box 1, due today; fixed the same day, it comes back tomorrow. Clean repeats on a day it was already passed don't push it further.
- "In your games": White courses: the user's games with the course's colour, first move and its signature move (the main line's second course move, Bf4) within the first three moves. Black courses: games that start with the main line's first two moves (1.e4 c6, 1.d4 d5). `Courses.follow` reports where the user left the course (grouped, with Drill it / See game), replies the course doesn't cover, and treats move-order transpositions that rejoin the course within 6 plies as staying in it.
- Better-move viewer: `S.view = {i, k}`. With `k = null`, the board shows the position before move i, with the played move as a red arrow and the engine's move as a green one. With `k = 0..n`, it steps through the engine's line. Clicking a costliest move in the report opens this view.
- Everything from outside the page (PGNs, names, API data) must be escaped (`esc()`) before it goes into HTML.

## Classification (src/core.js), and how it was calibrated

The rules follow chess.com's published rules (support article 8572705): labels by expected-points loss, Brilliant = good piece sacrifice, Great = critical move, Miss = failing to punish. Piece-safety logic for Brilliant is adapted from WintrChess (github.com/wintrcat/wintrchess, GPLv3).

- Expected points: `1/(1+exp(-0.0035*cp))`. Mates count as 0 or 1. Graphs and eval bars use the same curve.
- Cutoffs (`CUT`, expected points lost): best < 0.01, excellent < 0.03, good < 0.06, inaccuracy < 0.09, mistake < 0.20, blunder above that. Mate-to-mate and mate-to-centipawn cases have their own rules in `pointLossClass`.
- Great (top move only, after `candidate()`): either (a) the second-best move loses at least 0.10 and leaves the mover at 0.50 or less (no better than equal; a second best that still wins doesn't make the move critical, which removed most surplus Greats against chess.com), or (b) the opponent's previous move lost at least 10% (and was not a Miss), our chances rise by at least 0.10 compared with before that error, they were under 0.85 before it, and the move is not an even trade.
- Brilliant: the WintrChess unsafe-piece check (x-ray attackers/defenders, danger levels, trapped pieces). Not allowed in bare endgames (a rook or less on the board), nor when the second-best move is already +5 or more (`BRILL_WINNING`; chess.com gave no Brilliant for a +6 knight sacrifice).
- Miss: a non-top move that turns a winning position (65% or more, created by the opponent's error of 10% or more) into one below 60% but still at least 25%. Also any missed forced mate in 3 or fewer.
- Book: every earlier move was book, and the position after the move is in data/openings.json or, within the first 10 plies, the move loses under 2% (chess.com's book is bigger than ours; this matched its book counts on 4 reviews to within 1).
- Accuracy: per move `103.16*exp(-20*loss) - 3.17`, averaged. The rate 20 (WintrChess uses 4) was fitted to chess.com, and re-checked on 29 of the owner's reviewed games (58 player-games): median difference +0.4, typical per-game difference about 11 (their engine and formula differ), no other rate does better.

Calibration data so far: one real chess.com Game Review (`tests/fixtures/game1_chesscom.json`, from the owner's screenshots; player names replaced). Current result:
- 16 of the 22 moves chess.com marked match exactly.
- Great is 2/2 for both players.
- Blunders match: 2/2 for White, 4/4 for Black.
- Accuracy is 67.6 vs 68.8 for White and 77.3 vs 75.9 for Black.

On 40 random lichess games (900 to 1900 rating), the median accuracy is about 72.

The remaining differences, and what's behind them:
- 15.g4 and 9...d5: chess.com's engine evaluates those positions differently from ours (their depth and version are unknown).
- 5...bxc6 Book: chess.com's opening book is bigger than lichess's named-openings list.
- "Tricky" (!?): a newer chess.com label that it doesn't document. Not implemented.

Chess.com also bases its expected points on player rating; we don't.

**To calibrate further:** for each new chess.com review the owner shares:
1. Save the PGN in tests/fixtures.
2. Run `tests/analyze.mjs` at depth 18.
3. Add a `*_chesscom.json` file with the counts, the marked labels and the accuracies.
4. Extend `test_classify.mjs`.
5. Then tune `CUT`, `ACC_RATE` (or use `Core.configure`), and the Great/Miss rules.

Don't overfit a single game. Keep the Opera Game checks passing.

The report also compares our accuracy with chess.com's own, using the `accuracies` field the chess.com API includes for reviewed games. With 8 or more such games and a correlation of at least 0.5, it shows a fitted "on chess.com's scale" figure (`Profile.aggregate().cal`).

## Constraints and gotchas

- The page must keep working inside the claude.ai artifact sandbox. Scripts may only load from cdnjs, cdn.jsdelivr.net/npm, unpkg and similar CDNs. `fetch` to other hosts is blocked, `alert`/`confirm` don't work, and downloads started by the page are blocked. Keep the built page a single HTML file plus openings.json.
- `src/core.js` must stay pure and loadable by Node (`module.exports` guarded). The build disables that line for the browser.
- Plain JavaScript only: no bundler, no framework. The build only fills in placeholders.
- Classification must stay fast: about 0.15 s per game, so a 1000-game report spends under 3 minutes on it. `unsafePieces` uses a cheap `isAttacked` check first.
- Licensing: Stockfish (GPLv3) is downloaded at runtime, not bundled. Because the WintrChess-derived logic is GPLv3, treat this project as GPLv3.
