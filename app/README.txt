CHESS COACH
===========

Analyzes your chess.com or lichess games with Stockfish 18 running natively on your
computer. Everything you fetch or analyze is saved (see YOUR DATA), so it never has to be
fetched or analyzed twice.

START IT
  Windows:  double-click "Start Chess Coach (Windows).bat"
  Mac:      double-click "Start Chess Coach (Mac).command"
            (the first time, macOS may block it: right-click it, choose Open, then Open)
  Any OS:   in a terminal in this folder, run   python3 chess_coach.py

  It needs Python 3.8 or newer (https://www.python.org/downloads/). Nothing else to install.
  The first start downloads Stockfish 18 (about 110 MB) from the official GitHub releases
  into the "engine" folder. After that it starts in a second or two.

  The app opens in your browser. Keep the black program window open while you use it;
  close that window to quit. Closed the browser tab by accident? The window notices and
  asks; type y and press Enter there to open it again (that works any time).

YOUR DATA
  Everything you save lives in your user data folder (shown at the bottom of the page), not in
  this folder, so updates and reinstalls keep it. "💾 Backup" (top right) saves it all to one file;
  restore that file on a new computer to carry on where you left off.

USE IT
  1. Put your site and username in the bar at the top.
  2. Review a game: click "Load my recent games" (later: "Check for new games"),
     pick a game, and it analyzes it. Click any mistake, then "Show the better move
     on the board" to see your move (red) against the engine's (green) and step
     through the better line. "Play from here" lets you play on from any position
     against Stockfish; "Retry my mistakes" turns the game's errors into practice.
     "Explain this game" writes up the whole game: where it turned, why each big
     mistake lost, what you should have played, and how to beat that opponent
     (scout them for which opening to play next time).
     It can also download the game as an annotated PGN.
     While the program is open it checks for new games every 5 minutes and reviews
     them in the background; a notice pops up with "Open review" (turn it off with
     "Review new games automatically" under your game list).
  3. Playing report: choose up to 1000 games and a depth, then "Fetch games & build
     report". Stop whenever you like; the next run only does what's new. You get a
     coach's note, six skill scores, and tabs for openings, tactics, endgames,
     conversion, the clock and your habits. "Best moves" lists every brilliant and great
     move you played; click one to open that game at that move. The Overview also shows
     your progress month by month (or week by week) and how you do against people vs bots.
     "Why you lose" groups your losses by the move that lost them (a hanging piece, a
     fork, a missed win, the clock...) with examples, and builds a plan for the week.
     Each game in the Games tab has an Explain button.
     Games against chess.com bots aren't shared by chess.com, so download them as a .pgn
     (Share, PGN, Download) and use "Add games from a .pgn file". The Opponents filter at
     the top shows people only, bots only, or everyone.
  4. Training: "Start today's training" drills positions from your own games where you
     went wrong. Find the better move; Stockfish checks your answer (answers are
     worked out ahead of time, so checking is instant). Positions you miss go on a retry
     list and come back the next day, then after 3, 7, 16 and 35 days until you know them.
     "Play it out vs Stockfish" continues any position against the engine.
     Training modules include:
       - Saving lost positions: find the toughest defence when you were losing, then
         "Try to save it vs Stockfish" (hold on for 20 moves at a strength you pick).
       - What did your move allow?: play your opponent's best reply to your mistakes.
       - Tactics play out as whole lines: the opponent's reply comes automatically and
         you find the next move (up to 3 moves; "Play out the whole line" turns it off).
     "Puzzle rush" (under "Start today's training"): 3 or 5 minutes over your own
     positions, three wrong answers end it, best scores are kept.
     "Guess the move" (review, or "Guess" on a report game): replay your game and guess
     each of your moves before you see it; the summary compares you with the game.
     "Play out your key moments" (Conversion and Endgames tabs): winning positions you
     didn't win and endgames you reached, to play again against Stockfish at your level.
  5. Learn: opening courses for a full repertoire: the London System or the Italian
     Game as White (with the Advance Variation against the Caro-Kann and the
     French, the Alapin against the Sicilian, and a course against the
     Scandinavian, Pirc, Alekhine and other replies to 1.e4), the Caro-Kann
     against 1.e4 and the Slav against 1.d4 as Black, plus Beat the London (an active
     answer when White plays the London), a course against the other systems after
     1.d4 d5 (the Jobava London, the Veresov, the Blackmar-Diemer Gambit, 2.Bg5, the
     Colle and Stonewall, and the rare second moves), a course against the
     Torre, Colle and Catalan setups after 1.d4 d5 2.Nf3, a course against 1.Nc3
     (the Van Geet), a course against the English, the Reti and other first
     moves, and one just for 1.Nf3 (the Reti and the King's Indian Attack). Each
     has a decision tree ("if they
     play this, you play that") that answers every legal move: "All 20 replies
     covered" lists the course's moves, the other common replies (extra lines to
     learn and drill) and every rare move with your best answer. Step through each line
     with explanations, then play it yourself; lines come back for review on a schedule.
     With a report built, it also shows where your own games left the course.
     25 endgame drills in five sections (basic mates, king and pawn, rook endings,
     queen vs pawn, minor pieces) are played against full-strength Stockfish; each
     explains its technique before you start. You can also play a full game at 7
     strength levels.
     "Prepare for an opponent": type their username to see what they play, how
     they meet your courses, where they leave them, and which lines to review.
     It also recommends what to play: a first move as White and, as Black, a course
     for each first move they play (against 1.d4, by the system they use after
     1...d5), from how they score, with "Drill this line" for the course line their
     games follow, plus tips on how to beat them. "Prep sheet" puts it all on
     one page to read on your phone before the game (copy it as text or print it).
     "Practice bots": after scouting a player, "Build the bot" analyzes some of their
     games and makes a bot that plays their openings (as often as they played them),
     makes mistakes about as often as they do, and leans to their style. Play it as
     White or Black. You can also make a bot of the player in your open report.
     Pick a clock at the top of the game (it starts on the bot's usual time control);
     the bot uses its own time and blunders more when it is short of time, like they do.

  6. Analysis: set up any position (play moves, paste a FEN or moves, or place pieces)
     and see Stockfish's best lines. The tree grows as you explore: "+" on a move asks
     Stockfish for the best replies there.

ON YOUR PHONE
  Click "Phone access" at the bottom of the app and turn it on. Scan the QR code with
  your phone's camera (the phone must be on the same Wi-Fi), or open the address shown
  and type the 6-digit code. Stockfish keeps running on the computer, so the computer
  must stay on with Chess Coach open. The first time, Windows may ask whether Python can
  use the network: allow it on private networks. "New code" signs every phone out.
  Away from home: install Tailscale (free) on the computer and the phone, signed in to
  the same account; its address then shows in the same window. Don't use port forwarding.

YOUR DATA
  Your saved games, analyses, training and opening progress live outside this folder:
    Windows: %LOCALAPPDATA%\Chess Coach   (paste that into the File Explorer address bar)
    Mac:     ~/Library/Application Support/Chess Coach
  The exact folder is shown at the bottom of the app. Stockfish is kept there too.
  You can move, replace or delete this program folder without losing anything.
  Coming from an older version that kept chess_coach.db in this folder? It is moved
  automatically the first time you start this version (also from an older copy in your
  Downloads, Desktop or Documents folder).

UPDATING
  If this copy was set up with an online update feed, the bar appears by itself when a new
  version is out ("Update available"), or use "Check for updates" at the bottom. Install
  downloads it from GitHub, checks it, and restarts. Otherwise:
  download the new "Chess Coach ... .zip" into your Downloads folder (don't unzip it),
  then open Chess Coach: a bar at the top says "Update ready". Click "Install update" and
  it restarts by itself in a few seconds. Or use "Install an update from a .zip" at the
  bottom of the page. The files it replaces are backed up in the data folder (backups).

OPTIONS (terminal)
  python3 chess_coach.py --engines 4     run 4 engines at once (default: one per CPU core)
  python3 chess_coach.py --port 9000     use a different port
  python3 chess_coach.py --no-browser    don't open the browser automatically
  python3 chess_coach.py --data DIR      keep your saved data in DIR instead

CREDITS
  Stockfish (GPLv3), stockfishchess.org. chess.js (BSD-2). Pieces by Cburnett (CC BY-SA 3.0).
  Brilliant/Great rules adapted from WintrChess (GPLv3). Opening names from lichess
  chess-openings (CC0).
