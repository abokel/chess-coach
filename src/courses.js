// Opening courses: a repertoire as annotated lines, merged into a position tree, plus spaced-repetition
// scheduling and a check of how your own games followed the course. Pure functions, no DOM.
// chess.js is passed in (build(course, Chess)), so this also runs in Node for tests.
const Courses = (() => {
  // Each line is a PGN move list. A note is keyed by its move as written in a PGN ("4.Nf3", "4...c5"),
  // and a note given once applies to that move in every line that shares the position.
  const LONDON = {
    id: 'london', name: 'London System', color: 'w', sig: ['d4', 'Bf4'],
    tag: 'A solid setup for White that you can play against almost anything.',
    intro: 'You play the same setup in most games: d4, the bishop out to f4 before e3, then c3, Nf3, Nd2, Bd3 and castle. Learn the ideas once and you have an opening for life. Each line below teaches one of Black\'s main answers.',
    ideas: [
      ['Bishop out first', 'Play Bf4 before e3. Once the e-pawn moves, the bishop on c1 can no longer get out on that side.'],
      ['The pyramid', 'Pawns on c3, d4 and e3. Both c3 and e3 guard d4, so Black\'s attacks on it go nowhere.'],
      ['Knight to d2', 'The queen\'s knight goes to d2, not c3, so the c-pawn can go to c3. From d2 it backs up e4 and can reach f3.'],
      ['Keep the bishop', 'When Black offers ...Bd6, step back with Bg3. If Black takes, recapture with the h-pawn: your rook gets the h-file.'],
      ['Ne5 and the kingside', 'With everything developed, a knight on e5 is the London\'s favourite outpost, often followed by Qf3, f4 or a kingside attack.'],
      ['Watch b2', 'With the bishop gone from c1, b2 is a weak spot. When Black\'s queen comes to b6, cover it with Qc2. Don\'t ignore it.'],
    ],
    lines: [
      { id: 'main', ch: 'Against 1...d5', name: 'Main line: ...e6 and ...c5',
        pgn: '1.d4 d5 2.Bf4 Nf6 3.e3 e6 4.Nf3 c5 5.c3 Nc6 6.Nbd2 Bd6 7.Bg3 O-O 8.Bd3',
        notes: {
          '1.d4': 'Every London starts with the queen\'s pawn.',
          '1...d5': 'Black\'s most common reply, taking a share of the centre.',
          '2.Bf4': 'The London bishop. It comes out first, before e3 closes its path.',
          '2...Nf6': 'Natural development.',
          '3.e3': 'Supports d4 and opens the way for your other bishop.',
          '3...e6': 'Solid, but Black\'s light-squared bishop is now shut in behind its pawns.',
          '4.Nf3': 'Develops and watches e5, the square this knight will want later.',
          '4...c5': 'Black\'s main plan: hit d4 with a pawn.',
          '5.c3': 'The pyramid is complete: c3 and e3 both guard d4.',
          '5...Nc6': 'More pressure on d4.',
          '6.Nbd2': 'To d2, not c3, where it would block the c-pawn. From d2 it backs up e4.',
          '6...Bd6': 'Black offers to trade off your best bishop.',
          '7.Bg3': 'Keep it. If ...Bxg3, recapture hxg3 and your rook on h1 gets the open h-file.',
          '7...O-O': 'Black castles.',
          '8.Bd3': 'Every minor piece is out. Plans from here: Qe2 and castle, a knight to e5, and e4 when you are ready to open the centre.',
        } },
      { id: 'early-bd6', ch: 'Against 1...d5', name: 'Black plays ...Bd6 early',
        pgn: '1.d4 d5 2.Bf4 Nf6 3.e3 e6 4.Nf3 Bd6 5.Bg3 O-O 6.Bd3 c5 7.c3 Nc6 8.Nbd2',
        notes: {
          '4...Bd6': 'Black challenges your bishop straight away.',
          '5.Bg3': 'Same idea as always: keep the bishop and let Black decide. Taking on g3 opens your h-file.',
          '5...O-O': 'Black castles first.',
          '6.Bd3': 'Develop. Your bishop on d3 points at h7, next to Black\'s king.',
          '6...c5': 'The usual strike at d4.',
          '7.c3': 'The pyramid again.',
          '8.Nbd2': 'This is the main line position, reached in a different order. The London transposes like this all the time.',
        } },
      { id: 'bxg3', ch: 'Against 1...d5', name: 'Black takes on g3',
        pgn: '1.d4 d5 2.Bf4 Nf6 3.e3 e6 4.Nf3 Bd6 5.Bg3 Bxg3 6.hxg3 Nbd7 7.Nbd2 c5 8.c3',
        notes: {
          '5...Bxg3': 'Black trades bishops.',
          '6.hxg3': 'Take with the h-pawn: the h-file opens for your rook, and the g3 pawn guards f4 and h4.',
          '6...Nbd7': 'Black develops.',
          '7.Nbd2': 'The same development as always.',
          '7...c5': 'The strike at d4.',
          '8.c3': 'd4 stays solid. Your rook already works on the h-file, so castling kingside is risky for Black. Next: bring out the last bishop (Bd3 or Bb5) and the queen, then choose a side for your king.',
        } },
      { id: 'bf5', ch: 'Against 1...d5', name: 'Black copies you with ...Bf5',
        pgn: '1.d4 d5 2.Bf4 Bf5 3.e3 e6 4.c4 Nf6 5.Nc3 c6 6.Qb3',
        notes: {
          '2...Bf5': 'Black mirrors your setup.',
          '3.e3': 'Normal development.',
          '3...e6': 'Black also opens the other bishop.',
          '4.c4': 'Now c4 is strong: Black\'s bishop has left c8, so b7 is weak.',
          '4...Nf6': 'Black develops.',
          '5.Nc3': 'Here the knight goes to c3, because the c-pawn has already moved.',
          '5...c6': 'Black supports d5.',
          '6.Qb3': 'Hits b7. Black has to defend it, and you gain time for Nf3, Be2 and castling.',
        } },
      { id: 'nf6-d5', ch: 'Against 1...Nf6', name: 'Move order: 1...Nf6, then ...d5',
        pgn: '1.d4 Nf6 2.Bf4 d5 3.e3',
        notes: {
          '1...Nf6': 'Black keeps options open: ...d5, ...g6 or ...c5 can all follow.',
          '2.Bf4': 'Same setup whatever Black does.',
          '2...d5': 'Now we have the same position as 1...d5 2.Bf4 Nf6.',
          '3.e3': 'From here, carry on exactly as in the main line.',
        } },
      { id: 'kid', ch: 'Against 1...Nf6', name: 'King\'s Indian setup: ...g6 and ...Bg7',
        pgn: '1.d4 Nf6 2.Bf4 g6 3.e3 Bg7 4.Nf3 O-O 5.Be2 d6 6.h3 Nbd7 7.O-O',
        notes: {
          '2...g6': 'Black wants a King\'s Indian: bishop to g7, castle, then ...e5.',
          '3.e3': 'Calm development.',
          '3...Bg7': 'The bishop on g7 is the heart of Black\'s setup.',
          '4.Nf3': 'This knight helps stop ...e5.',
          '4...O-O': 'Black castles.',
          '5.Be2': 'Against ...g6 the bishop goes to e2. On d3 it would only hit the solid g6 pawn.',
          '5...d6': 'Black prepares ...e5.',
          '6.h3': 'A retreat square on h2 for your bishop, so ...Nh5 can\'t trade it off.',
          '6...Nbd7': 'More support for ...e5.',
          '7.O-O': 'King safe. Next come c3 or c4 and a queenside knight. Your bishop on f4 keeps watching e5.',
        } },
      { id: 'qb6', ch: 'Against ...c5 and ...Qb6', name: 'Black hits b2 with ...Qb6',
        pgn: '1.d4 d5 2.Bf4 c5 3.e3 Nc6 4.c3 Qb6 5.Qc2 Nf6 6.Nf3 Bg4 7.Nbd2',
        notes: {
          '2...c5': 'An active try: Black hits d4 before your setup is ready.',
          '3.e3': 'Stay calm and build the pyramid.',
          '3...Nc6': 'More pressure on d4.',
          '4.c3': 'Now c3 and e3 both guard d4.',
          '4...Qb6': 'Black\'s queen targets b2, which your bishop left behind.',
          '5.Qc2': 'The simplest answer: the queen guards b2 and stays out of reach of ...c4.',
          '5...Nf6': 'Black develops.',
          '6.Nf3': 'Develop and keep watching e5.',
          '6...Bg4': 'Black pins your knight.',
          '7.Nbd2': 'Your second knight backs up f3. Next: Bd3 or Be2 and castle. If the bishop on g4 gets annoying, h3 asks it to decide.',
        } },
      { id: 'qb6-nh5', ch: 'Against ...c5 and ...Qb6', name: 'Black chases your bishop with ...Nh5',
        pgn: '1.d4 d5 2.Bf4 c5 3.e3 Nc6 4.c3 Qb6 5.Qc2 Nf6 6.Nf3 Nh5 7.Be5 f6 8.dxc5 Qxc5 9.Bd4',
        notes: {
          '6...Nh5': 'Black wants to trade the knight for your London bishop.',
          '7.Be5': 'Keep the bishop. Be5 attacks f6 and g7 and dodges the knight.',
          '7...f6': 'Black kicks the bishop again, but weakens the e6 square and the king.',
          '8.dxc5': 'Take first, so the bishop can retreat with tempo.',
          '8...Qxc5': 'Black takes back.',
          '9.Bd4': 'The bishop lands on d4 hitting Black\'s queen. You keep your good bishop and Black\'s ...f6 is a long-term weakness.',
        } },
      { id: 'qb6-bg4', ch: 'Against ...c5 and ...Qb6', name: 'Black pins with ...Bg4 first',
        pgn: '1.d4 d5 2.Bf4 c5 3.e3 Nc6 4.c3 Qb6 5.Qc2 Bg4 6.h3 Bh5 7.Be2',
        notes: {
          '5...Bg4': 'Black brings the bishop out before ...e6 can lock it in.',
          '6.h3': 'Ask the bishop what it wants.',
          '6...Bh5': 'Black keeps the bishop.',
          '7.Be2': 'Offer to trade Black\'s most active piece. Then Nf3, Nbd2 and castle.',
        } },
      { id: 'dutch', ch: 'Against 1...f5', name: 'The Dutch Defence',
        pgn: '1.d4 f5 2.Bf4 Nf6 3.e3 e6 4.Nf3 Be7 5.h3 O-O 6.Bd3',
        notes: {
          '1...f5': 'The Dutch Defence. Black wants control of e4.',
          '2.Bf4': 'The London works here too.',
          '2...Nf6': 'More control of e4.',
          '3.e3': 'The usual setup.',
          '3...e6': 'Black opens the bishop.',
          '4.Nf3': 'Develop.',
          '4...Be7': 'Black prepares to castle.',
          '5.h3': 'Prepares g4 to break up Black\'s pawns, and gives your bishop h2.',
          '5...O-O': 'Black castles.',
          '6.Bd3': 'Pressure on f5. Next: Nbd2, c3 and Qe2, with g4 as a plan when the moment is right.',
        } },
    ],
  };

  const CARO = {
    id: 'caro', name: 'Caro-Kann Defence', color: 'b', sig: ['c6', 'd5'],
    tag: 'A rock-solid answer to 1.e4: you get a healthy pawn structure and your light-squared bishop out.',
    intro: 'After 1.e4 c6 and 2...d5 you challenge White\'s centre straight away, without the weak squares other defences give up. The plan is simple: develop the light-squared bishop to f5 or g4 before playing ...e6, then ...e6, ...Nd7, ...Ngf6 and castle. Each line below covers one of White\'s main tries.',
    ideas: [
      ['Bishop out before ...e6', 'Get the c8 bishop to f5 or g4 first. Once ...e6 is played, it can no longer get out on that side.'],
      ['Hit the centre with ...c5', 'When White builds a big centre (the Advance), ...c5 attacks it from the side. It is Black\'s key pawn break.'],
      ['Solid, then active', 'Your pawns on c6, d5 and e6 are hard to attack. Finish developing first, then look for ...c5 or ...e5 to free your game.'],
      ['Trade White\'s good pieces', 'Swap off White\'s attacking bishop (often with ...Bxd3) and the game gets calmer, which suits the Caro-Kann.'],
      ['The knight on d7', 'In many lines the queen\'s knight goes to d7, supporting ...Ngf6 and ...c5 or ...e5 without blocking the c-pawn.'],
    ],
    lines: [
      { id: 'adv', ch: 'Advance Variation (3.e5)', name: 'Advance: the short main line',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Nf3 e6 5.Be2 c5 6.O-O Nc6',
        notes: {
          '1.e4': 'White opens with the king\'s pawn.',
          '1...c6': 'The Caro-Kann. It prepares ...d5 with the c-pawn backing it up.',
          '2.d4': 'White takes the full centre.',
          '2...d5': 'Challenge e4 at once. Now e4 is attacked and White must decide what to do with it.',
          '3.e5': 'The Advance Variation: White grabs space and keeps the centre closed.',
          '3...Bf5': 'The point of the Caro-Kann: the bishop comes out before ...e6 locks it in.',
          '4.Nf3': 'The quiet "short" system.',
          '4...e6': 'Now ...e6 is fine, because your bishop is already outside the pawn chain.',
          '5.Be2': 'White develops calmly.',
          '5...c5': 'Black\'s key break: hit d4, the base of White\'s centre.',
          '6.O-O': 'White castles.',
          '6...Nc6': 'More pressure on d4. Next comes ...Qb6 or ...cxd4, with ...Nge7 and ...Ng6 to attack e5.',
        } },
      { id: 'adv-bd3', ch: 'Advance Variation (3.e5)', name: 'Advance: White offers a bishop trade',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Bd3 Bxd3 5.Qxd3 e6 6.Nf3 c5',
        notes: {
          '4.Bd3': 'White offers to swap bishops.',
          '4...Bxd3': 'Take it: Black\'s bishop is the one that could become bad, so trading it is good for Black.',
          '5.Qxd3': 'White recaptures with the queen.',
          '5...e6': 'Solid. Your pawns now stand on light squares, where no bishop of yours is needed.',
          '6.Nf3': 'Development.',
          '6...c5': 'The usual strike at d4. Follow up with ...Nc6 and ...Qb6.',
        } },
      { id: 'exch', ch: 'Exchange and Panov (3.exd5)', name: 'Exchange Variation',
        pgn: '1.e4 c6 2.d4 d5 3.exd5 cxd5 4.Bd3 Nc6 5.c3 Nf6 6.Bf4 Bg4 7.Qb3 Qd7',
        notes: {
          '3.exd5': 'White exchanges in the centre.',
          '3...cxd5': 'Take back with the c-pawn: this is why you played ...c6.',
          '4.Bd3': 'White aims at your kingside.',
          '4...Nc6': 'Develop and watch d4.',
          '5.c3': 'White supports d4.',
          '5...Nf6': 'Natural development.',
          '6.Bf4': 'White develops actively.',
          '6...Bg4': 'Your bishop comes out before ...e6, as always.',
          '7.Qb3': 'White attacks b7.',
          '7...Qd7': 'Defends b7 and keeps your pieces connected. Next: ...e6, ...Bd6 and castle.',
        } },
      { id: 'panov', ch: 'Exchange and Panov (3.exd5)', name: 'Panov Attack (4.c4)',
        pgn: '1.e4 c6 2.d4 d5 3.exd5 cxd5 4.c4 Nf6 5.Nc3 e6 6.Nf3 Be7',
        notes: {
          '4.c4': 'The Panov: White attacks d5 and gets active pieces, at the cost of an isolated pawn later.',
          '4...Nf6': 'Defend d5 with a piece.',
          '5.Nc3': 'More pressure on d5.',
          '5...e6': 'Hold d5 solidly. Here the bishop stays home: this structure is more like a Queen\'s Gambit.',
          '6.Nf3': 'White develops.',
          '6...Be7': 'Get ready to castle. Black often takes on c4 later and aims at White\'s isolated d-pawn.',
        } },
      { id: 'classical', ch: 'Main line (3.Nc3 or 3.Nd2)', name: 'Classical: ...Bf5 and ...Bg6',
        pgn: '1.e4 c6 2.d4 d5 3.Nc3 dxe4 4.Nxe4 Bf5 5.Ng3 Bg6 6.h4 h6 7.Nf3 Nd7 8.h5 Bh7 9.Bd3 Bxd3 10.Qxd3 e6',
        notes: {
          '3.Nc3': 'White defends e4 with the knight.',
          '3...dxe4': 'Take the pawn: you get a free hand to develop.',
          '4.Nxe4': 'White recaptures.',
          '4...Bf5': 'The Classical: your bishop develops with tempo, hitting the knight.',
          '5.Ng3': 'The knight attacks your bishop.',
          '5...Bg6': 'Keep the bishop on the good diagonal.',
          '6.h4': 'White threatens h5, trapping your bishop.',
          '6...h6': 'Give the bishop a retreat square on h7.',
          '7.Nf3': 'Development.',
          '7...Nd7': 'Stops Ne5, which would hit your bishop.',
          '8.h5': 'White grabs space on the kingside.',
          '8...Bh7': 'The bishop retreats but stays on the diagonal.',
          '9.Bd3': 'White offers a trade.',
          '9...Bxd3': 'Take it: fewer attacking pieces for White.',
          '10.Qxd3': 'White recaptures.',
          '10...e6': 'Now ...e6 with a very solid position. Next: ...Ngf6, ...Be7 or ...Qc7, and castle queenside often.',
        } },
      { id: 'nd2', ch: 'Main line (3.Nc3 or 3.Nd2)', name: 'Move order: 3.Nd2',
        pgn: '1.e4 c6 2.d4 d5 3.Nd2 dxe4 4.Nxe4 Bf5',
        notes: {
          '3.Nd2': 'The same idea as 3.Nc3, by a different route.',
          '3...dxe4': 'Take, just as against 3.Nc3.',
          '4...Bf5': 'Same position as the Classical: carry on exactly as there.',
        } },
      { id: 'twoknights', ch: 'Other second moves', name: 'Two Knights (2.Nc3 and 3.Nf3)',
        pgn: '1.e4 c6 2.Nc3 d5 3.Nf3 Bg4 4.h3 Bxf3 5.Qxf3 e6',
        notes: {
          '2.Nc3': 'White develops before deciding on d4.',
          '2...d5': 'Still challenge e4: that is the whole idea of ...c6.',
          '3.Nf3': 'The Two Knights variation.',
          '3...Bg4': 'Pin the knight and get the bishop out.',
          '4.h3': 'White asks the bishop to decide.',
          '4...Bxf3': 'Trade it: your structure stays solid and White\'s queen comes out early.',
          '5.Qxf3': 'White recaptures.',
          '5...e6': 'Solid. Next ...Nf6, ...Nbd7 and ...Bd6 or ...Bb4.',
        } },
      { id: 'fantasy', ch: 'Other second moves', name: 'Fantasy Variation (3.f3)',
        pgn: '1.e4 c6 2.d4 d5 3.f3 e6 4.Nc3 Bb4',
        notes: {
          '3.f3': 'The Fantasy: White props up e4 with a pawn.',
          '3...e6': 'Calm and safe. Here ...e6 is fine because White\'s f3 has weakened the dark squares.',
          '4.Nc3': 'White defends e4 again.',
          '4...Bb4': 'Pin the knight and pressure e4. Black often follows with ...Nf6 or ...dxe4.',
        } },
      { id: 'accpanov', ch: 'Other second moves', name: 'Early 2.c4',
        pgn: '1.e4 c6 2.c4 d5 3.exd5 cxd5 4.cxd5 Nf6',
        notes: {
          '2.c4': 'White stops ...d5 from being comfortable.',
          '2...d5': 'Play it anyway and open the centre.',
          '3.exd5': 'White takes.',
          '3...cxd5': 'Recapture.',
          '4.cxd5': 'White wins a pawn for the moment.',
          '4...Nf6': 'Don\'t rush to take back: ...Nxd5 next wins the pawn back with good development.',
        } },
      { id: 'kia', ch: 'Other second moves', name: 'Quiet 2.d3 setup',
        pgn: '1.e4 c6 2.d3 d5 3.Nd2 e5 4.Ngf3 Bd6',
        notes: {
          '2.d3': 'A quiet King\'s Indian Attack setup.',
          '2...d5': 'Take the centre while White is slow.',
          '3.Nd2': 'White supports e4.',
          '3...e5': 'Against a slow setup, take the centre yourself.',
          '4.Ngf3': 'White hits e5.',
          '4...Bd6': 'Defend e5 and develop. Next ...Nf6 and castle.',
        } },
    ],
  };

  const SLAV = {
    id: 'slav', name: 'Slav Defence', color: 'b', sig: ['d5', 'c6'],
    tag: 'The same solid idea as the Caro-Kann, against 1.d4.',
    intro: 'Against 1.d4 you play ...d5 and, after 2.c4, ...c6: the pawn on d5 is defended and your light-squared bishop can still come out to f5. Many structures look like the Caro-Kann, so the two courses help each other. The last lines cover White\'s systems without c4, like the London.',
    ideas: [
      ['Defend d5 with ...c6', 'Against the Queen\'s Gambit, ...c6 keeps d5 solid without locking in your c8 bishop (unlike ...e6).'],
      ['Bishop to f5', 'As in the Caro-Kann, get the bishop out before ...e6. That is the whole point of the Slav.'],
      ['When to take on c4', 'After 4.Nc3 you can take on c4: White wins it back, but you gain time to develop with ...Bf5.'],
      ['The knight on c6 in the Exchange', 'In the symmetrical Exchange Slav, play ...Nc6 and ...Bf5: copy development and you are fine.'],
      ['Against the London', 'With ...c5 and ...Nc6 you hit d4 at once, and ...Bf5 copies White\'s best bishop.'],
    ],
    lines: [
      { id: 'main', ch: 'Queen\'s Gambit (2.c4)', name: 'Main line: 4.Nc3 dxc4',
        pgn: '1.d4 d5 2.c4 c6 3.Nf3 Nf6 4.Nc3 dxc4 5.a4 Bf5 6.e3 e6 7.Bxc4 Bb4 8.O-O O-O',
        notes: {
          '1.d4': 'White opens with the queen\'s pawn.',
          '1...d5': 'Take your share of the centre.',
          '2.c4': 'The Queen\'s Gambit: White attacks d5.',
          '2...c6': 'The Slav. d5 is defended and your c8 bishop stays free.',
          '3.Nf3': 'Development.',
          '3...Nf6': 'Development, watching e4.',
          '4.Nc3': 'White\'s main move.',
          '4...dxc4': 'Take the pawn: White will win it back, but you gain time.',
          '5.a4': 'Stops ...b5, which would hold on to the pawn.',
          '5...Bf5': 'Your bishop comes out, the point of the Slav.',
          '6.e3': 'White prepares Bxc4.',
          '6...e6': 'Now ...e6 is fine, with the bishop already out.',
          '7.Bxc4': 'White wins the pawn back.',
          '7...Bb4': 'Pin the knight and get ready to castle.',
          '8.O-O': 'White castles.',
          '8...O-O': 'Black castles. A solid, equal position: next ...Nbd7 and a timely ...c5 or ...e5.',
        } },
      { id: 'exch', ch: 'Queen\'s Gambit (2.c4)', name: 'Exchange Slav',
        pgn: '1.d4 d5 2.c4 c6 3.cxd5 cxd5 4.Nc3 Nf6 5.Bf4 Nc6 6.e3 Bf5',
        notes: {
          '3.cxd5': 'White exchanges, making the position symmetrical.',
          '3...cxd5': 'Recapture.',
          '4.Nc3': 'Development.',
          '4...Nf6': 'Development.',
          '5.Bf4': 'White develops the bishop actively.',
          '5...Nc6': 'Development and an eye on d4.',
          '6.e3': 'White opens the other bishop.',
          '6...Bf5': 'Copy White\'s best piece. Next ...e6, ...Bd6 or ...Be7 and castle: a comfortable equal game.',
        } },
      { id: 'e3', ch: 'Queen\'s Gambit (2.c4)', name: 'Quiet 4.e3',
        pgn: '1.d4 d5 2.c4 c6 3.Nf3 Nf6 4.e3 Bf5 5.Nc3 e6 6.Nh4 Bg6',
        notes: {
          '4.e3': 'White blocks the c1 bishop but defends c4.',
          '4...Bf5': 'Your bishop gets out before ...e6.',
          '5.Nc3': 'Development.',
          '5...e6': 'Solid.',
          '6.Nh4': 'White chases the bishop.',
          '6...Bg6': 'Keep it. If Nxg6, take back with the h-pawn: the h-file opens for your rook.',
        } },
      { id: 'nc3', ch: 'Queen\'s Gambit (2.c4)', name: 'Move order: 3.Nc3 Nf6 4.Nf3',
        pgn: '1.d4 d5 2.c4 c6 3.Nc3 Nf6 4.Nf3 dxc4',
        notes: {
          '3.Nc3': 'A different order.',
          '3...Nf6': 'Develop as usual.',
          '4.Nf3': 'Back to the main line position.',
          '4...dxc4': 'Same as the main line: carry on from there.',
        } },
      { id: 'nc3-e3', ch: 'Queen\'s Gambit (2.c4)', name: '3.Nc3 Nf6 4.e3',
        pgn: '1.d4 d5 2.c4 c6 3.Nc3 Nf6 4.e3 e6',
        notes: {
          '4.e3': 'Here ...Bf5 would leave b7 weak after Qb3.',
          '4...e6': 'So go for a Semi-Slav setup: ...Nbd7, ...Bd6 and castle, with ...dxc4 and ...b5 or ...e5 later.',
        } },
      { id: 'nf3', ch: 'Queen\'s Gambit (2.c4)', name: 'Move order: 2.Nf3 and 3.c4',
        pgn: '1.d4 d5 2.Nf3 Nf6 3.c4 c6',
        notes: {
          '2.Nf3': 'White delays c4.',
          '2...Nf6': 'Develop and wait for White to decide.',
          '3.c4': 'Now the Queen\'s Gambit after all.',
          '3...c6': 'The Slav, by a different order.',
        } },
      { id: 'qc2', ch: 'Queen\'s Gambit (2.c4)', name: 'Early 4.Qc2',
        pgn: '1.d4 d5 2.c4 c6 3.Nf3 Nf6 4.Qc2 dxc4 5.Qxc4 Bf5',
        notes: {
          '4.Qc2': 'White guards c4 with the queen and stops ...Bf5.',
          '4...dxc4': 'Take anyway: the queen has to spend another move.',
          '5.Qxc4': 'White recaptures.',
          '5...Bf5': 'Now the bishop comes out with tempo ideas against c2. Next ...e6 and ...Nbd7.',
        } },
      { id: 'london', ch: 'Systems without c4', name: 'Against the London (2.Bf4)',
        pgn: '1.d4 d5 2.Bf4 Nf6 3.e3 c5 4.c3 Nc6 5.Nd2 Bf5',
        notes: {
          '2.Bf4': 'The London System.',
          '2...Nf6': 'Development.',
          '3.e3': 'White builds the pyramid.',
          '3...c5': 'Hit d4 straight away: no need for ...c6 when White hasn\'t played c4.',
          '4.c3': 'White supports d4.',
          '4...Nc6': 'More pressure on d4.',
          '5.Nd2': 'White develops.',
          '5...Bf5': 'Copy White\'s London bishop. Next ...e6, ...Bd6 to challenge the f4 bishop, and castle.',
        } },
      { id: 'colle', ch: 'Systems without c4', name: 'Against the Colle (2.e3, 3.Bd3)',
        pgn: '1.d4 d5 2.e3 Nf6 3.Bd3 c5 4.c3 Nc6 5.f4 Bg4',
        notes: {
          '2.e3': 'A quiet start.',
          '2...Nf6': 'Develop and keep options open.',
          '3.Bd3': 'White aims at your kingside.',
          '3...c5': 'Hit the centre.',
          '4.c3': 'White supports d4.',
          '4...Nc6': 'Development.',
          '5.f4': 'A Stonewall setup.',
          '5...Bg4': 'Your bishop comes out where White\'s pawns can\'t bother it. Black is comfortable.',
        } },
    ],
  };
  const LIST = [LONDON, CARO, SLAV];

  const posKey = fen => fen.split(' ').slice(0, 3).join(' ');
  const noteKey = (ply, san) => Math.floor(ply / 2) + 1 + (ply % 2 ? '...' : '.') + san;
  const sansOf = pgn => pgn.replace(/\d+\.(\.\.)?/g, ' ').trim().split(/\s+/);

  // Parse every line and merge them into a tree: posKey -> { fen, next: Map(san -> {san, uci, lines, note}) }.
  function build(course, Chess) {
    const nodes = new Map();
    const lines = course.lines.map(L => {
      const c = new Chess(), plies = [];
      sansOf(L.pgn).forEach((s, ply) => {
        const fen = c.fen(), m = c.move(s);
        const k = posKey(fen);
        if (!nodes.has(k)) nodes.set(k, { fen, next: new Map() });
        const N = nodes.get(k), uci = m.from + m.to + (m.promotion || '');
        if (!N.next.has(m.san)) N.next.set(m.san, { san: m.san, uci, lines: [], note: '' });
        const E = N.next.get(m.san);
        E.lines.push(L.id);
        const note = (L.notes || {})[noteKey(ply, m.san)];
        if (note && !E.note) E.note = note;
        plies.push({ san: m.san, uci, from: m.from, to: m.to, fen, after: c.fen(), mine: (ply % 2 === 0) === (course.color === 'w') });
      });
      return { ...L, plies };
    });
    lines.forEach(L => L.plies.forEach(p => { p.note = nodes.get(posKey(p.fen)).next.get(p.san).note; }));
    return { ...course, nodes, lines, byId: new Map(lines.map(l => [l.id, l])) };
  }

  // Positions where the learner would have more than one course move (a broken repertoire).
  function problems(C) {
    const out = [];
    for (const [k, N] of C.nodes) if (k.split(' ')[1] === C.color && N.next.size > 1) out.push(k + ': ' + [...N.next.keys()].join(', '));
    return out;
  }

  // Walk a game (fens[i] = position before move i, moves[i].san) through the course.
  // end: 'you' (you left the course), 'them' (the opponent played something the course doesn't cover),
  // 'done' (a course line ran to its end, or the game did). inCourse = moves played inside the course.
  // A different move order that gets back into the course within a few moves (3.Nf3 e6 4.e3 for 3.e3 e6 4.Nf3)
  // is a transposition, not a departure.
  function follow(C, fens, moves) {
    for (let i = 0; i < moves.length; i++) {
      const N = C.nodes.get(posKey(fens[i]));
      if (!N) return { end: 'done', inCourse: i };
      const E = N.next.get(moves[i].san);
      if (E) continue;
      let back = -1;
      for (let j = i + 2; j <= Math.min(moves.length - 1, i + 6); j++) if (C.nodes.has(posKey(fens[j]))) { back = j; break; }
      if (back > 0) { i = back - 1; continue; }
      const turn = fens[i].split(' ')[1];
      const exp = [...N.next.values()];
      if (turn === C.color) return { end: 'you', inCourse: i, i, played: moves[i].san, expected: exp[0].san, lines: exp[0].lines };
      return { end: 'them', inCourse: i, i, played: moves[i].san };
    }
    return { end: 'done', inCourse: moves.length };
  }

  // Spaced repetition per line (Leitner boxes). box 0 = new. A clean run moves a line up a box and
  // schedules the next review after GAPS[box] days; a run with errors drops it to box 1, due today,
  // and once it is played cleanly again that day it comes back tomorrow.
  const GAPS = [0, 1, 3, 7, 16, 35];
  const dayNum = (d = new Date()) => Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 864e5);
  function grade(st, clean, today) {
    const s = { box: 0, due: today, runs: 0, clean: 0, ...(st || {}) };
    s.runs++;
    // Practising a line again on the day it was already passed doesn't push its review further out.
    if (clean && s.box && s.last === today && s.due > today) { s.clean++; return s; }
    s.last = today;
    if (!clean) { s.box = 1; s.due = today; s.failed = today; }
    else if (s.failed === today) { s.clean++; s.box = 1; s.due = today + 1; }  // fixed after a mistake: again tomorrow
    else { s.clean++; s.box = Math.min(GAPS.length - 1, s.box + 1); s.due = today + GAPS[s.box]; }
    return s;
  }
  function status(st, today) {
    if (!st || !st.box) return 'new';
    if (st.due <= today) return 'due';
    return st.box >= 3 ? 'learned' : 'learning';
  }

  // Endgame drills: play them out against full-strength Stockfish. Every position was checked with
  // Stockfish at depth 24 (wins are winning, draws are drawn); move limits leave room to spare.
  // goal: mate = deliver checkmate, promote = queen a pawn and stay clearly winning, draw = hold.
  const ENDGAMES = [
    { id: 'two-rooks', name: 'Two-rook ladder', fen: '8/8/3k4/8/8/8/8/R3K2R w - - 0 1', goal: { type: 'mate', moves: 10 },
      task: 'Checkmate within 10 moves.',
      tip: 'The rooks take turns: one cuts the king off along a rank, the other checks it one rank further back. Walk it to the edge. If the king attacks a rook, move that rook far away along the same rank.' },
    { id: 'kq-k', name: 'King and queen vs king', fen: '8/8/8/3k4/8/8/8/4K2Q w - - 0 1', goal: { type: 'mate', moves: 16 },
      task: 'Checkmate within 16 moves.',
      tip: 'Put the queen a knight\'s move away from the king to shrink its box, follow it as it moves, then bring your own king up. Careful at the edge: always leave the king a square, or it is stalemate.' },
    { id: 'kr-k', name: 'King and rook vs king', fen: '8/8/8/4k3/8/8/8/R3K3 w - - 0 1', goal: { type: 'mate', moves: 25 },
      task: 'Checkmate within 25 moves.',
      tip: 'Cut the king off with the rook, then bring your king up to face it (opposition). Check only when the kings stand opposite each other. When it is not time to check, make a waiting move with the rook along its line.' },
    { id: 'kp-k', name: 'King and pawn: the spare tempo', fen: '8/8/4k3/8/4K3/8/4P3/8 w - - 0 1', goal: { type: 'promote', moves: 15 },
      task: 'Promote the pawn and keep the win.',
      tip: 'Your king goes in front of the pawn, not behind it. Win the opposition: kings face each other with one square between them and the opponent to move. The pawn on e2 can spend a move (e3) to give the move to Black.' },
    { id: 'king-sixth', name: 'King on the sixth rank', fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1', goal: { type: 'promote', moves: 12 },
      task: 'Promote the pawn and keep the win.',
      tip: 'With your king on the sixth rank in front of the pawn, it is a win whoever moves. Step aside (Kd6 or Kf6) to take the key squares, push only when the pawn is protected, and watch out for stalemate.' },
    { id: 'lucena', name: 'Lucena position: build a bridge', fen: '1K6/1P1k4/8/8/8/8/r7/2R5 w - - 0 1', goal: { type: 'promote', moves: 20 },
      task: 'Promote the pawn and keep the win.',
      tip: 'Check the black king one file further away (Rd1+), then bring your rook to the fourth rank (Rd4). Walk your king out; when the checks come, block with the rook: that is the bridge.' },
    { id: 'philidor', name: 'Philidor position: hold the draw', fen: '4k3/7R/1r6/3KP3/8/8/8/8 b - - 0 1', me: 'b', goal: { type: 'draw', moves: 25 },
      task: 'You are Black. Hold the draw for 25 moves.',
      tip: 'Keep your rook on the sixth rank so the white king can\'t come forward. As soon as the pawn moves to the sixth, drop the rook to the first rank and check from behind: the king has nowhere to hide.' },
    { id: 'kp-defend', name: 'Lone king vs king and pawn', fen: '8/8/8/4k3/8/8/4P3/4K3 b - - 0 1', me: 'b', goal: { type: 'draw', moves: 25 },
      task: 'You are Black. Stop the pawn: hold the draw for 25 moves.',
      tip: 'Stay in front of the pawn and take the opposition: when the white king steps up, face it with one square between. When the pawn reaches the seventh with check, step right in front of it (...Ke8 against a pawn on e7): then White can only stalemate you or give up the pawn.' },
  ];

  return { LIST, ENDGAMES, posKey, sansOf, build, problems, follow, GAPS, dayNum, grade, status };
})();
if (typeof module !== 'undefined') module.exports = Courses;
