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
      { id: 'main', ch: 'Main line (1...d5, ...Nf6, ...e6)', name: 'Main line: ...e6 and ...c5',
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
      { id: 'early-bd6', ch: 'Main line (1...d5, ...Nf6, ...e6)', name: 'Black plays ...Bd6 early',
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
      { id: 'bxg3', ch: 'Main line (1...d5, ...Nf6, ...e6)', name: 'Black takes on g3',
        pgn: '1.d4 d5 2.Bf4 Nf6 3.e3 e6 4.Nf3 Bd6 5.Bg3 Bxg3 6.hxg3 Nbd7 7.Nbd2 c5 8.c3',
        notes: {
          '5...Bxg3': 'Black trades bishops.',
          '6.hxg3': 'Take with the h-pawn: the h-file opens for your rook, and the g3 pawn guards f4 and h4.',
          '6...Nbd7': 'Black develops.',
          '7.Nbd2': 'The same development as always.',
          '7...c5': 'The strike at d4.',
          '8.c3': 'd4 stays solid. Your rook already works on the h-file, so castling kingside is risky for Black. Next: bring out the last bishop (Bd3 or Bb5) and the queen, then choose a side for your king.',
        } },
      { id: 'main-b6', ch: 'Main line (1...d5, ...Nf6, ...e6)', name: 'Black plays ...b6: strike with e4',
        pgn: '1.d4 d5 2.Bf4 Nf6 3.e3 e6 4.Nf3 c5 5.c3 Nc6 6.Nbd2 Bd6 7.Bg3 O-O 8.Bd3 b6 9.e4 Be7 10.e5',
        notes: {
          '8...b6': 'Black prepares ...Bb7, but spends a move on the queenside.',
          '9.e4': 'Everything is developed, so open the centre now. Your pieces are better placed for it than Black\'s.',
          '9...Be7': 'Black steps out of the way of a fork with e5.',
          '10.e5': 'Gain space and push the f6 knight away from the defence of Black\'s king. Next: O-O, then Qe2 or Re1 and a kingside attack.',
        } },
      { id: 'main-re8', ch: 'Main line (1...d5, ...Nf6, ...e6)', name: 'Black plays ...Re8',
        pgn: '1.d4 d5 2.Bf4 Nf6 3.e3 e6 4.Nf3 c5 5.c3 Nc6 6.Nbd2 Bd6 7.Bg3 O-O 8.Bd3 Re8 9.Ne5',
        notes: {
          '8...Re8': 'Black prepares ...e5.',
          '9.Ne5': 'Put the knight on its best square first: from e5 it stops ...e5 and eyes f7 and c6. Follow with f4 or Qf3.',
        } },
      { id: 'main-bxg3', ch: 'Main line (1...d5, ...Nf6, ...e6)', name: 'Black takes on g3 after castling',
        pgn: '1.d4 d5 2.Bf4 Nf6 3.e3 e6 4.Nf3 c5 5.c3 Nc6 6.Nbd2 Bd6 7.Bg3 O-O 8.Bd3 Bxg3 9.hxg3 Qb6 10.Ne5',
        notes: {
          '8...Bxg3': 'Black gives up the bishop pair to remove your bishop.',
          '9.hxg3': 'Always take with the h-pawn: the h-file opens toward Black\'s castled king and your bishop on d3 aims at h7.',
          '9...Qb6': 'Black hits b2.',
          '10.Ne5': 'Ignore it. If ...Qxb2, Rb1 chases the queen and Bxh7+ is in the air: the pawn is poisoned. Your knight on e5 and the h-file give you the attack.',
        } },
      { id: 'main-bxg3-trap', ch: 'Main line (1...d5, ...Nf6, ...e6)', name: 'Trap: the poisoned b2 pawn',
        pgn: '1.d4 d5 2.Bf4 Nf6 3.e3 e6 4.Nf3 c5 5.c3 Nc6 6.Nbd2 Bd6 7.Bg3 O-O 8.Bd3 Bxg3 9.hxg3 Qb6 10.Ne5 Qxb2 11.Rb1',
        notes: {
          '10...Qxb2': 'Greedy, and a mistake.',
          '11.Rb1': 'The queen must leave, and then Bxh7+ wins: the rook on h1 already looks down the open file. Remember this pattern: hxg3 plus Bd3 means h7 is weak.',
        } },
      { id: 'early-trade', ch: 'Main line (1...d5, ...Nf6, ...e6)', name: 'Black takes on g3 before castling',
        pgn: '1.d4 d5 2.Bf4 Nf6 3.e3 e6 4.Nf3 c5 5.c3 Nc6 6.Nbd2 Bd6 7.Bg3 Bxg3 8.hxg3 Qb6 9.Qc2',
        notes: {
          '7...Bxg3': 'Black trades bishops at once.',
          '8.hxg3': 'The h-file opens for your rook, as always.',
          '8...Qb6': 'Black targets b2.',
          '9.Qc2': 'The calm answer: Qc2 guards b2. Keep your king in the centre for now; it may go to the queenside, where your rook on h1 still helps.',
        } },
      { id: 'main-cxd4', ch: 'Main line (1...d5, ...Nf6, ...e6)', name: 'Black swaps on d4',
        pgn: '1.d4 d5 2.Bf4 Nf6 3.e3 e6 4.Nf3 c5 5.c3 Nc6 6.Nbd2 cxd4 7.exd4 Bd6 8.Bg3 O-O 9.Bd3',
        notes: {
          '6...cxd4': 'Black releases the tension.',
          '7.exd4': 'Take with the e-pawn: it opens the e-file and gives your pieces e5 as an outpost.',
          '7...Bd6': 'Black offers the bishop trade.',
          '8.Bg3': 'Keep your bishop. If ...Bxg3, hxg3 opens the h-file.',
          '8...O-O': 'Black castles.',
          '9.Bd3': 'Develop toward Black\'s king. Next: O-O, Re1 and a knight to e5.',
        } },
      { id: 'main-be7', ch: 'Main line (1...d5, ...Nf6, ...e6)', name: 'Black plays ...Be7',
        pgn: '1.d4 d5 2.Bf4 Nf6 3.e3 e6 4.Nf3 c5 5.c3 Nc6 6.Nbd2 Be7 7.h3 O-O 8.Bd3',
        notes: {
          '6...Be7': 'A quieter bishop that doesn\'t challenge yours.',
          '7.h3': 'Make a home on h2 for your bishop, so ...Nh5 can\'t trade it off.',
          '7...O-O': 'Black castles.',
          '8.Bd3': 'Development complete except castling. Next: O-O, then Ne5 or Qe2 and e4.',
        } },
      { id: 'qb6-trap', ch: 'Main line (1...d5, ...Nf6, ...e6)', name: 'Trap: the knight blocks Black\'s queen',
        pgn: '1.d4 d5 2.Bf4 Nf6 3.e3 e6 4.Nf3 c5 5.c3 Nc6 6.Nbd2 Qb6 7.Rb1 Bd6 8.Bxd6',
        notes: {
          '6...Qb6': 'Black hits b2.',
          '7.Rb1': 'The rook guards b2, and your queen stays free.',
          '7...Bd6': 'A blunder.',
          '8.Bxd6': 'Black can\'t take back: the knight on c6 stands between the queen on b6 and d6. You win a piece. Always check what can really recapture.',
        } },
      { id: 'qb6-early', ch: 'Main line (1...d5, ...Nf6, ...e6)', name: 'Early ...Qb6 before ...Nc6',
        pgn: '1.d4 d5 2.Bf4 Nf6 3.e3 e6 4.Nf3 c5 5.c3 Qb6 6.Qc2 Bd6 7.Bg3',
        notes: {
          '5...Qb6': 'The queen goes after b2 straight away.',
          '6.Qc2': 'Cover b2 with the queen, the same answer as in the ...Qb6 chapter.',
          '6...Bd6': 'Black offers the bishop trade.',
          '7.Bg3': 'Keep the bishop. If ...Bxg3, hxg3 opens the h-file. Next: Nbd2, Bd3 and castle.',
        } },
      { id: 'nbd7-trap', ch: 'Main line (1...d5, ...Nf6, ...e6)', name: 'Trap: ...Nbd7 and ...Bd6',
        pgn: '1.d4 d5 2.Bf4 Nf6 3.e3 e6 4.Nf3 c5 5.c3 Nbd7 6.Nbd2 Bd6 7.Bxd6',
        notes: {
          '5...Nbd7': 'The knight goes to d7 instead of c6.',
          '6.Nbd2': 'Normal development.',
          '6...Bd6': 'A blunder in this position.',
          '7.Bxd6': 'The knight on d7 blocks the queen\'s path to d6, so nothing can recapture. You win a piece.',
        } },
      { id: 'be7-early', ch: 'Main line (1...d5, ...Nf6, ...e6)', name: 'Black castles before ...c5',
        pgn: '1.d4 d5 2.Bf4 Nf6 3.e3 e6 4.Nf3 Be7 5.Bd3 O-O 6.c3 c5 7.Nbd2 Nc6 8.Ne5',
        notes: {
          '4...Be7': 'A modest bishop move.',
          '5.Bd3': 'Develop toward the kingside.',
          '5...O-O': 'Black castles.',
          '6.c3': 'Build the pyramid before Black plays ...c5.',
          '6...c5': 'The usual strike at d4.',
          '7.Nbd2': 'Develop the last knight.',
          '7...Nc6': 'Black adds pressure on d4.',
          '8.Ne5': 'The London outpost. Follow up with f4, Qf3 and O-O for a kingside attack.',
        } },
      { id: 'b6-early', ch: 'Main line (1...d5, ...Nf6, ...e6)', name: 'Black plays ...b6 early',
        pgn: '1.d4 d5 2.Bf4 Nf6 3.e3 e6 4.Nf3 b6 5.Ne5 Bb7 6.Bd3',
        notes: {
          '4...b6': 'Black plans ...Bb7 to get the bishop out on the long diagonal.',
          '5.Ne5': 'Jump in before Black is ready. The knight is hard to remove and supports a kingside attack.',
          '5...Bb7': 'Black carries on.',
          '6.Bd3': 'Bishop and knight both aim at the kingside. Next: Nd2, Qf3 and castle.',
        } },
      { id: 'early-b6', ch: 'Main line (1...d5, ...Nf6, ...e6)', name: '...Bd6 lines: Black adds ...b6',
        pgn: '1.d4 d5 2.Bf4 Nf6 3.e3 e6 4.Nf3 Bd6 5.Bg3 O-O 6.Bd3 b6 7.Nbd2 Bb7 8.c3',
        notes: {
          '6...b6': 'Black develops the light-squared bishop on the long diagonal.',
          '7.Nbd2': 'Develop and support e4.',
          '7...Bb7': 'Black finishes the fianchetto.',
          '8.c3': 'The pyramid. Black\'s bishop on b7 bites on granite. Next: Qe2, O-O or Ne5.',
        } },
      { id: 'c5-3', ch: 'Black\'s other third moves', name: '3...c5 4.c3 Nc6 5.Nd2 e6',
        pgn: '1.d4 d5 2.Bf4 Nf6 3.e3 c5 4.c3 Nc6 5.Nd2 e6 6.Ngf3',
        notes: {
          '3...c5': 'Black hits d4 at once, before ...e6.',
          '4.c3': 'The pyramid: c3 and e3 both guard d4.',
          '4...Nc6': 'More pressure on d4.',
          '5.Nd2': 'Knight to d2 first: it keeps the queen\'s path to b3 open if Black plays ...Bf5.',
          '5...e6': 'Black shuts the light-squared bishop in.',
          '6.Ngf3': 'This is the main line position again.',
        } },
      { id: 'c5-3-bf5', ch: 'Black\'s other third moves', name: '3...c5 with ...Bf5: hit b7',
        pgn: '1.d4 d5 2.Bf4 Nf6 3.e3 c5 4.c3 Nc6 5.Nd2 Bf5 6.Qb3 Qc8 7.Ngf3 e6 8.Nh4',
        notes: {
          '5...Bf5': 'Black develops the bishop before ...e6.',
          '6.Qb3': 'With the bishop gone from c8, b7 is weak. Hit it.',
          '6...Qc8': 'Black defends b7.',
          '7.Ngf3': 'Develop.',
          '7...e6': 'Black opens the other bishop.',
          '8.Nh4': 'Chase the bishop. If it goes to g6, Nxg6 gives you the bishop pair.',
        } },
      { id: 'c5-3-qb6', ch: 'Black\'s other third moves', name: '3...c5 with ...Qb6',
        pgn: '1.d4 d5 2.Bf4 Nf6 3.e3 c5 4.c3 Qb6 5.Qc2 Nc6 6.Nf3',
        notes: {
          '4...Qb6': 'Black goes for b2.',
          '5.Qc2': 'Cover it with the queen, as always against ...Qb6.',
          '5...Nc6': 'Development.',
          '6.Nf3': 'This is the position from the ...Qb6 chapter. Next: Nbd2, Be2 or Bd3, and castle.',
        } },
      { id: 'c5-3-cxd4', ch: 'Black\'s other third moves', name: '3...c5 4.c3 cxd4',
        pgn: '1.d4 d5 2.Bf4 Nf6 3.e3 c5 4.c3 cxd4 5.exd4 Nc6 6.Bd3 Bg4 7.Nf3',
        notes: {
          '4...cxd4': 'Black swaps straight away.',
          '5.exd4': 'Take with the e-pawn: the e-file opens and e5 becomes an outpost for your knight.',
          '5...Nc6': 'Development.',
          '6.Bd3': 'Development toward Black\'s king.',
          '6...Bg4': 'Black brings out the bishop with a pin in mind.',
          '7.Nf3': 'Develop. Next: Nbd2, O-O and Qb3 to hit b7, which the bishop has left behind.',
        } },
      { id: 'bf5-3', ch: 'Black\'s other third moves', name: '3...Bf5: play c4',
        pgn: '1.d4 d5 2.Bf4 Nf6 3.e3 Bf5 4.c4 e6 5.Nc3 c6 6.Qb3',
        notes: {
          '3...Bf5': 'Black copies your bishop.',
          '4.c4': 'Once Black\'s bishop leaves c8, c4 is strong: b7 gets weak.',
          '4...e6': 'Black supports d5.',
          '5.Nc3': 'With the c-pawn already on c4, the knight goes to c3.',
          '5...c6': 'Black supports d5 again.',
          '6.Qb3': 'Hits b7. This is the position from the ...Bf5 chapter.',
        } },
      { id: 'bf5-3-bb4', ch: 'Black\'s other third moves', name: '3...Bf5 4.c4 e6 5.Nc3 Bb4',
        pgn: '1.d4 d5 2.Bf4 Nf6 3.e3 Bf5 4.c4 e6 5.Nc3 Bb4 6.Nf3 O-O 7.Be2',
        notes: {
          '5...Bb4': 'Black pins your knight.',
          '6.Nf3': 'Develop. Don\'t worry about the pin: if ...Bxc3+, bxc3 strengthens your centre.',
          '6...O-O': 'Black castles.',
          '7.Be2': 'Ready to castle. Later Qb3 can still hit b7 and the pinning bishop.',
        } },
      { id: 'c6-3', ch: 'Black\'s other third moves', name: '3...c6 with ...Bf5',
        pgn: '1.d4 d5 2.Bf4 Nf6 3.e3 c6 4.Nf3 Bf5 5.c4 e6 6.Nc3 Nbd7 7.Qb3',
        notes: {
          '3...c6': 'A Slav-style setup.',
          '4.Nf3': 'Develop and wait to see where Black\'s bishop goes.',
          '4...Bf5': 'The bishop comes out.',
          '5.c4': 'Now c4, because b7 is weak without the bishop on c8.',
          '5...e6': 'Black supports d5.',
          '6.Nc3': 'Pressure on d5.',
          '6...Nbd7': 'Black develops.',
          '7.Qb3': 'Hits b7. Black has to spend time defending it.',
        } },
      { id: 'c6-3-bg4', ch: 'Black\'s other third moves', name: '3...c6 with ...Bg4',
        pgn: '1.d4 d5 2.Bf4 Nf6 3.e3 c6 4.Nf3 Bg4 5.Nbd2 e6 6.c3 Bd6 7.h3',
        notes: {
          '4...Bg4': 'Black pins the knight.',
          '5.Nbd2': 'Back up the f3 knight, so a trade on f3 never spoils your pawns.',
          '5...e6': 'Solid.',
          '6.c3': 'The pyramid.',
          '6...Bd6': 'Black offers the bishop trade.',
          '7.h3': 'Ask the g4 bishop first. If ...Bxf4, exf4 gives you a grip on e5.',
        } },
      { id: 'g6-3', ch: 'Black\'s other third moves', name: '3...g6: Grunfeld-style setup',
        pgn: '1.d4 d5 2.Bf4 Nf6 3.e3 g6 4.Nf3 Bg7 5.Be2 O-O 6.O-O c5 7.c3 Nc6 8.h3',
        notes: {
          '3...g6': 'Black fianchettoes the bishop.',
          '4.Nf3': 'Develop.',
          '4...Bg7': 'The bishop eyes d4 and b2.',
          '5.Be2': 'Against ...g6 the bishop is better on e2: on d3 it would hit the solid g6 pawn.',
          '5...O-O': 'Black castles.',
          '6.O-O': 'You castle too.',
          '6...c5': 'Black hits d4.',
          '7.c3': 'The pyramid holds d4.',
          '7...Nc6': 'More pressure.',
          '8.h3': 'Give your bishop h2, so ...Nh5 can\'t trade it. Next: Nbd2 and a queenside plan with Qb3 or a4.',
        } },
      { id: 'bg4-3', ch: 'Black\'s other third moves', name: '3...Bg4',
        pgn: '1.d4 d5 2.Bf4 Nf6 3.e3 Bg4 4.Nf3 e6 5.Nbd2 Bd6 6.h3',
        notes: {
          '3...Bg4': 'Black brings out the bishop with a pin in mind.',
          '4.Nf3': 'Develop. If the bishop takes on f3, you get the bishop pair.',
          '4...e6': 'Solid.',
          '5.Nbd2': 'Back up f3, so a trade there doesn\'t spoil your pawns.',
          '5...Bd6': 'Black offers the bishop trade.',
          '6.h3': 'Ask the bishop on g4 to decide first. Next: c3, Bd3 or Be2 and castle.',
        } },
      { id: 'bf5', ch: 'Black copies with ...Bf5', name: 'Black copies you with ...Bf5',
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
      { id: 'bf5-qb6', ch: 'Black copies with ...Bf5', name: '...Qb6: lock the queenside with c5',
        pgn: '1.d4 d5 2.Bf4 Bf5 3.e3 e6 4.c4 Nf6 5.Nc3 c6 6.Qb3 Qb6 7.c5 Qxb3 8.axb3 Nbd7 9.b4',
        notes: {
          '6...Qb6': 'Black offers a queen trade.',
          '7.c5': 'Gain space with tempo. After the trade your a-rook gets the open a-file.',
          '7...Qxb3': 'Black trades.',
          '8.axb3': 'Take toward the centre: your rook on a1 is now active.',
          '8...Nbd7': 'Black aims for ...e5.',
          '9.b4': 'Push on the queenside with b5. Your extra space makes this endgame pleasant.',
        } },
      { id: 'bf5-qc8', ch: 'Black copies with ...Bf5', name: '...Qc8: defend b7',
        pgn: '1.d4 d5 2.Bf4 Bf5 3.e3 e6 4.c4 Nf6 5.Nc3 c6 6.Qb3 Qc8 7.Nf3 Nbd7 8.Be2',
        notes: {
          '6...Qc8': 'Black guards b7 but the queen is passive on c8.',
          '7.Nf3': 'Develop.',
          '7...Nbd7': 'Black develops.',
          '8.Be2': 'Castle next. Later h3 and g4 or Nh4 can chase Black\'s bishop.',
        } },
      { id: 'bf5-dxc4', ch: 'Black copies with ...Bf5', name: 'Black takes on c4',
        pgn: '1.d4 d5 2.Bf4 Bf5 3.e3 e6 4.c4 dxc4 5.Bxc4 Nd7 6.Nf3',
        notes: {
          '4...dxc4': 'Black gives up the centre.',
          '5.Bxc4': 'Take back with a developing move.',
          '5...Nd7': 'Black develops.',
          '6.Nf3': 'You have more space and easy development. Next: Nc3, O-O and Qe2.',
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
      { id: 'c5-2-e6', ch: 'Against ...c5 and ...Qb6', name: '2...c5 with ...e6',
        pgn: '1.d4 d5 2.Bf4 c5 3.e3 Nc6 4.c3 e6 5.Nd2 Nf6 6.Ngf3',
        notes: {
          '4...e6': 'Solid, but the light-squared bishop is shut in.',
          '5.Nd2': 'Knight to d2, keeping Qb3 possible.',
          '5...Nf6': 'Development.',
          '6.Ngf3': 'The main line position again.',
        } },
      { id: 'c5-2-bf5', ch: 'Against ...c5 and ...Qb6', name: '2...c5 with ...Bf5',
        pgn: '1.d4 d5 2.Bf4 c5 3.e3 Nc6 4.c3 Bf5 5.Nd2 Nf6 6.Qb3',
        notes: {
          '4...Bf5': 'Black copies your bishop.',
          '5.Nd2': 'Develop, and keep d2 for the knight rather than c3.',
          '5...Nf6': 'Development.',
          '6.Qb3': 'Hit b7, which the bishop left behind.',
        } },
      { id: 'c5-2-c4', ch: 'Against ...c5 and ...Qb6', name: '...Qb6 and ...c4',
        pgn: '1.d4 d5 2.Bf4 c5 3.e3 Nc6 4.c3 Qb6 5.Qc2 c4 6.Nd2 Nf6 7.e4',
        notes: {
          '5...c4': 'Black grabs queenside space but takes the pressure off d4.',
          '6.Nd2': 'Prepare e4.',
          '6...Nf6': 'Development.',
          '7.e4': 'Now the centre opens and your pieces are ready. Black\'s ...c4 gave you a free hand in the middle.',
        } },
      { id: 'c5-2-qb6', ch: 'Against ...c5 and ...Qb6', name: 'Early ...Qb6: Nc3 and Nb5',
        pgn: '1.d4 d5 2.Bf4 c5 3.e3 Qb6 4.Nc3 e6 5.Nb5 Na6 6.Nf3',
        notes: {
          '3...Qb6': 'Black goes for b2 before developing.',
          '4.Nc3': 'Here the knight goes to c3 on purpose: if ...Qxb2, the knight jumps to b5 or d5 with big threats.',
          '4...e6': 'Black declines the pawn.',
          '5.Nb5': 'Threatens Nc7+. Black must cover c7.',
          '5...Na6': 'Black defends c7.',
          '6.Nf3': 'Develop. Black\'s knight on a6 is clumsy and you are ahead in development.',
        } },
      { id: 'c5-2-qxb2', ch: 'Against ...c5 and ...Qb6', name: 'Trap: ...Qxb2 after Nc3',
        pgn: '1.d4 d5 2.Bf4 c5 3.e3 Qb6 4.Nc3 Qxb2 5.Nxd5',
        notes: {
          '4...Qxb2': 'Greedy.',
          '5.Nxd5': 'Threatens Nc7+ forking king and rook, and Rb1 hitting the queen. Black can\'t meet everything.',
        } },
      { id: 'e6-2', ch: 'Black\'s other second moves', name: '2...e6 and ...c5',
        pgn: '1.d4 d5 2.Bf4 e6 3.e3 c5 4.c3 Nc6 5.Nd2 Nf6 6.Ngf3',
        notes: {
          '2...e6': 'Solid: Black shuts in the light-squared bishop.',
          '3.e3': 'Same setup as always.',
          '3...c5': 'The strike at d4.',
          '4.c3': 'The pyramid.',
          '4...Nc6': 'More pressure.',
          '6.Ngf3': 'Back to the main line.',
        } },
      { id: 'e6-2-bd6', ch: 'Black\'s other second moves', name: '2...e6 and ...Bd6',
        pgn: '1.d4 d5 2.Bf4 e6 3.e3 Bd6 4.Bg3 Nf6 5.Nf3 O-O 6.Bd3',
        notes: {
          '3...Bd6': 'Black challenges the bishop at once.',
          '4.Bg3': 'Keep it, as always.',
          '4...Nf6': 'Development.',
          '5.Nf3': 'Develop.',
          '6.Bd3': 'This is the early ...Bd6 line from the main chapter.',
        } },
      { id: 'nc6-2', ch: 'Black\'s other second moves', name: '2...Nc6 with ...Bf5',
        pgn: '1.d4 d5 2.Bf4 Nc6 3.e3 Bf5 4.c4 e6 5.Nc3 Nf6 6.a3',
        notes: {
          '2...Nc6': 'An unusual move that blocks Black\'s c-pawn.',
          '3.e3': 'Normal development.',
          '3...Bf5': 'Black copies your bishop.',
          '4.c4': 'With the bishop gone from c8 and the c-pawn blocked, c4 gives you the initiative.',
          '4...e6': 'Black supports d5.',
          '5.Nc3': 'Pressure on d5.',
          '5...Nf6': 'Development.',
          '6.a3': 'Takes b4 away from Black\'s knight and bishop. Next: Nf3, and c5 or cxd5 when it suits you.',
        } },
      { id: 'nc6-2-nf6', ch: 'Black\'s other second moves', name: '2...Nc6 and ...Nf6',
        pgn: '1.d4 d5 2.Bf4 Nc6 3.e3 Nf6 4.Nf3 Bf5 5.Bb5',
        notes: {
          '3...Nf6': 'Development.',
          '4.Nf3': 'Develop.',
          '4...Bf5': 'The bishop comes out.',
          '5.Bb5': 'Pin the knight on c6. Ne5 next puts real pressure on it.',
        } },
      { id: 'g6-2', ch: 'Black\'s other second moves', name: '2...g6',
        pgn: '1.d4 d5 2.Bf4 g6 3.e3 Bg7 4.Nf3 Nf6 5.Be2 O-O 6.O-O c5 7.c3 Nc6 8.h3',
        notes: {
          '2...g6': 'Black fianchettoes the bishop.',
          '3.e3': 'Normal development.',
          '3...Bg7': 'The bishop aims at d4 and b2.',
          '4.Nf3': 'Develop.',
          '4...Nf6': 'This is the 3...g6 line from the chapter before.',
        } },
      { id: 'c6-2', ch: 'Black\'s other second moves', name: '2...c6 with ...Bf5',
        pgn: '1.d4 d5 2.Bf4 c6 3.e3 Bf5 4.c4 e6 5.Nc3 Nf6 6.Qb3',
        notes: {
          '2...c6': 'A Slav-style setup.',
          '3.e3': 'Normal development.',
          '3...Bf5': 'The bishop comes out.',
          '4.c4': 'Once the bishop leaves c8, c4 is strong: b7 gets weak.',
          '4...e6': 'Black supports d5.',
          '5.Nc3': 'Pressure on d5.',
          '5...Nf6': 'Development.',
          '6.Qb3': 'Hits b7, as in the ...Bf5 chapter.',
        } },
      { id: 'bg4-2', ch: 'Black\'s other second moves', name: '2...Bg4',
        pgn: '1.d4 d5 2.Bf4 Bg4 3.f3 Bf5 4.c4',
        notes: {
          '2...Bg4': 'Black aims the bishop at your queen.',
          '3.f3': 'Push it back with a pawn. f3 also prepares e4.',
          '3...Bf5': 'The bishop retreats.',
          '4.c4': 'Hit the centre. Black\'s queenside is light without the bishop, and Qb3 can follow.',
        } },
      { id: 'e5-2', ch: 'Black\'s other second moves', name: '2...e5 gambit',
        pgn: '1.d4 d5 2.Bf4 e5 3.Bxe5 Nc6 4.Bg3',
        notes: {
          '2...e5': 'A gambit: Black gives a pawn for quick development.',
          '3.Bxe5': 'Take it. The pawn is free.',
          '3...Nc6': 'Black develops with tempo on your bishop.',
          '4.Bg3': 'A safe square. Next: e3, c3 and Nf3. You are a clean pawn up.',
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
      { id: 'nf6-e6-c5', ch: 'Against 1...Nf6', name: '1...Nf6, ...e6 and ...c5',
        pgn: '1.d4 Nf6 2.Bf4 e6 3.e3 c5 4.c3 Nc6 5.Nd2 d5 6.Ngf3',
        notes: {
          '2...e6': 'Black keeps ...d5 and ...b6 in reserve.',
          '3.e3': 'Normal development.',
          '3...c5': 'Black hits d4.',
          '4.c3': 'The pyramid.',
          '4...Nc6': 'More pressure.',
          '5.Nd2': 'Knight to d2.',
          '5...d5': 'Black settles for ...d5.',
          '6.Ngf3': 'The main line position, by a different road.',
        } },
      { id: 'nf6-be7', ch: 'Against 1...Nf6', name: '1...Nf6 2.Bf4 e6 3.e3 Be7',
        pgn: '1.d4 Nf6 2.Bf4 e6 3.e3 Be7 4.Nf3 O-O 5.h3 d5 6.Bd3 c5 7.c3 Nc6 8.Nbd2',
        notes: {
          '3...Be7': 'A quiet bishop move.',
          '4.Nf3': 'Develop.',
          '4...O-O': 'Black castles.',
          '5.h3': 'Give your bishop h2 first, so ...Nh5 never troubles it.',
          '5...d5': 'Black takes the centre.',
          '6.Bd3': 'Develop toward the kingside.',
          '6...c5': 'The strike at d4.',
          '7.c3': 'The pyramid.',
          '7...Nc6': 'More pressure on d4.',
          '8.Nbd2': 'This is the ...Be7 line from the main chapter.',
        } },
      { id: 'nf6-c5', ch: 'Against 1...Nf6', name: '1...Nf6 2.Bf4 c5: push d5',
        pgn: '1.d4 Nf6 2.Bf4 c5 3.d5 d6 4.Nc3 g6 5.e4',
        notes: {
          '2...c5': 'Black hits d4 before you play c3.',
          '3.d5': 'Push past. Your bishop is already out, so the closed centre suits you.',
          '3...d6': 'Black holds e5 and c5.',
          '4.Nc3': 'Develop and prepare e4.',
          '4...g6': 'Black fianchettoes.',
          '5.e4': 'A big centre. Next: Nf3, Be2 and O-O. Your bishop on f4 stops ...e5 ideas.',
        } },
      { id: 'nf6-d6', ch: 'Against 1...Nf6', name: '1...Nf6 2.Bf4 d6',
        pgn: '1.d4 Nf6 2.Bf4 d6 3.Nf3 g6 4.Nc3 Bg7 5.e4',
        notes: {
          '2...d6': 'Black prepares ...e5 to hit your bishop.',
          '3.Nf3': 'Stop ...e5 with a piece.',
          '3...g6': 'A King\'s Indian setup.',
          '4.Nc3': 'Against ...d6 and ...g6 the knight goes to c3, so you can take the centre with e4.',
          '4...Bg7': 'The fianchetto.',
          '5.e4': 'A big centre with your bishop already outside it. Next: Qd2, Be2 or h3, and castle.',
        } },
      { id: 'kid-c5', ch: 'Against 1...Nf6', name: 'King\'s Indian: ...c5',
        pgn: '1.d4 Nf6 2.Bf4 g6 3.e3 Bg7 4.Nf3 O-O 5.Be2 d6 6.h3 Nbd7 7.O-O c5 8.c3',
        notes: {
          '7...c5': 'Black hits d4 instead of preparing ...e5.',
          '8.c3': 'Hold d4 with the pyramid. Next: Nbd2 and a4 or Qb3.',
        } },
      { id: 'kid-e5', ch: 'Against 1...Nf6', name: 'King\'s Indian trap: ...e5 too soon',
        pgn: '1.d4 Nf6 2.Bf4 g6 3.e3 Bg7 4.Nf3 O-O 5.Be2 d6 6.h3 Nbd7 7.O-O e5 8.dxe5 dxe5 9.Nxe5',
        notes: {
          '7...e5': 'Black pushes too early.',
          '8.dxe5': 'Take: e5 is attacked three times and defended only twice after the swap.',
          '8...dxe5': 'Black takes back.',
          '9.Nxe5': 'You win a pawn: if ...Nxe5, Bxe5 and your bishop is safe.',
        } },
      { id: 'kid-c5-early', ch: 'Against 1...Nf6', name: 'King\'s Indian: early ...c5',
        pgn: '1.d4 Nf6 2.Bf4 g6 3.e3 Bg7 4.Nf3 c5 5.c3 O-O 6.Be2',
        notes: {
          '4...c5': 'Black hits d4 before castling.',
          '5.c3': 'The pyramid.',
          '5...O-O': 'Black castles.',
          '6.Be2': 'Bishop to e2 against ...g6. Next: O-O, h3 and Nbd2.',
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
      { id: 'leningrad', ch: 'Against 1...f5', name: 'Leningrad Dutch: ...g6',
        pgn: '1.d4 f5 2.Bf4 Nf6 3.e3 g6 4.h4 Bg7 5.h5',
        notes: {
          '3...g6': 'The Leningrad Dutch: bishop to g7.',
          '4.h4': 'Go straight for the fianchetto with the h-pawn.',
          '4...Bg7': 'Black carries on.',
          '5.h5': 'Hit g6. If it opens, your rook on h1 points straight at Black\'s king.',
        } },
      { id: 'dutch-d6', ch: 'Against 1...f5', name: 'Dutch with ...d6 and ...g6',
        pgn: '1.d4 f5 2.Bf4 Nf6 3.e3 d6 4.Nf3 g6 5.h4',
        notes: {
          '3...d6': 'Black prepares ...e5.',
          '4.Nf3': 'Stop ...e5 with a piece.',
          '4...g6': 'Black wants a fianchetto.',
          '5.h4': 'The same h-pawn attack as against the Leningrad.',
        } },
      { id: 'stonewall', ch: 'Against 1...f5', name: 'Stonewall Dutch: ...d5',
        pgn: '1.d4 f5 2.Bf4 Nf6 3.e3 e6 4.Nf3 d5 5.c4 c6 6.Nc3',
        notes: {
          '4...d5': 'The Stonewall: Black fixes e4 but leaves a big hole on e5.',
          '5.c4': 'Hit the d5 pawn.',
          '5...c6': 'Black completes the stonewall.',
          '6.Nc3': 'Develop. Your bishop already controls e5, the key square. Next: Bd3, O-O and Ne5.',
        } },
      { id: 'benoni', ch: 'Other first moves', name: '1...c5: push past with d5',
        pgn: '1.d4 c5 2.d5 e5 3.e4 d6 4.Nf3',
        notes: {
          '1...c5': 'The Benoni idea: hit d4 at once.',
          '2.d5': 'Push past. Taking on c5 or playing the London here gives Black an easy game.',
          '2...e5': 'Black locks the centre.',
          '3.e4': 'Take your share of the centre.',
          '3...d6': 'Black holds e5.',
          '4.Nf3': 'Develop. Next: Be2 and O-O, then a3 and b4 to open the queenside.',
        } },
      { id: 'englund', ch: 'Other first moves', name: '1...e5: the Englund trap',
        pgn: '1.d4 e5 2.dxe5 Nc6 3.Nf3 Qe7 4.Bf4 Qb4+ 5.Bd2 Qxb2 6.Nc3',
        notes: {
          '1...e5': 'The Englund Gambit, full of traps.',
          '2.dxe5': 'Take the pawn.',
          '2...Nc6': 'Black attacks e5.',
          '3.Nf3': 'Defend it.',
          '3...Qe7': 'More pressure on e5.',
          '4.Bf4': 'Defend again.',
          '4...Qb4+': 'Check, and a hit on b2.',
          '5.Bd2': 'Block.',
          '5...Qxb2': 'Black grabs the pawn.',
          '6.Nc3': 'Not 6.Bc3?? Bb4!, which ends in mate on c1. After Nc3 you are far ahead in development and Rb1 traps or chases the queen.',
        } },
    ],
  };

  // Decision tree: "if Black does this, play that". Each option: if (Black's choice), pgn (the moves up to and
  // including it), play (your move, which the test checks is the course's move there), why, line (a course line
  // to drill), next (the following question). Shown as a flowchart on the Learn tab.
  const opt = (iff, pgn, play, why, line, next) => ({ if: iff, pgn, play, why, line, next });
  const L1 = '1.d4 d5 2.Bf4 Nf6 3.e3 e6 4.Nf3 c5 5.c3 Nc6 6.Nbd2 Bd6 7.Bg3';
  LONDON.tree = { q: 'How does Black answer 1.d4?', opts: [
    opt('1...d5', '1.d4 d5', 'Bf4', 'The London bishop comes out first, before e3 shuts it in.', 'main', { q: 'What is Black\'s second move?', opts: [
      opt('...Nf6 (most common)', '1.d4 d5 2.Bf4 Nf6', 'e3', 'Build the pyramid: e3 backs up d4 and frees your other bishop.', 'main', { q: 'And Black\'s third move?', opts: [
        opt('...e6 (main line)', '1.d4 d5 2.Bf4 Nf6 3.e3 e6', 'Nf3', 'Develop and watch e5, the square your knight wants later.', 'main', { q: 'What does Black do on move 4?', opts: [
          opt('...c5, hitting d4', '1.d4 d5 2.Bf4 Nf6 3.e3 e6 4.Nf3 c5', 'c3', 'c3 adds a second guard to d4: the pyramid is complete.', 'main', { q: 'Black\'s fifth move?', opts: [
            opt('...Nc6', '1.d4 d5 2.Bf4 Nf6 3.e3 e6 4.Nf3 c5 5.c3 Nc6', 'Nbd2', 'The knight goes to d2, not c3, so it backs up e4 and keeps c3 for the pawn.', 'main', { q: 'How does Black carry on?', opts: [
              opt('...Bd6, offering a bishop trade', '1.d4 d5 2.Bf4 Nf6 3.e3 e6 4.Nf3 c5 5.c3 Nc6 6.Nbd2 Bd6', 'Bg3', 'Keep your good bishop: step back instead of trading on d6.', 'main', { q: 'Did Black castle before taking on g3?', opts: [
                opt('Yes: Black castles (7...O-O)', L1 + ' O-O', 'Bd3', 'Black\'s king is committed to the kingside, so aim at h7. Next comes Ne5, then Qf3, Qh5 or a pawn storm.', 'main', { q: 'Black\'s eighth move?', opts: [
                  opt('...b6, to fianchetto', L1 + ' O-O 8.Bd3 b6', 'e4', 'Strike in the centre while Black\'s bishop is still on c8.', 'main-b6'),
                  opt('...Re8, preparing ...e5', L1 + ' O-O 8.Bd3 Re8', 'Ne5', 'Jump into e5 first, so ...e5 never comes.', 'main-re8'),
                  opt('...Bxg3, after castling', L1 + ' O-O 8.Bd3 Bxg3', 'hxg3', 'Take toward the centre: the h-file opens straight at the castled king.', 'main-bxg3', { q: 'Black hits b2 with ...Qb6. Now?', opts: [
                    opt('...Qb6', L1 + ' O-O 8.Bd3 Bxg3 9.hxg3 Qb6', 'Ne5', 'Ignore b2: ...Qxb2 runs into Rb1 and the queen is out of play while you attack.', 'main-bxg3-trap'),
                  ] }),
                ] }),
                opt('No: Black takes first (7...Bxg3)', L1 + ' Bxg3', 'hxg3', 'Recapture with the h-pawn. With Black\'s king still in the middle, keep yours flexible: the rook already works on the h-file.', 'early-trade', { q: 'Black hits b2 with ...Qb6. Now?', opts: [
                  opt('...Qb6, before castling', L1 + ' Bxg3 8.hxg3 Qb6', 'Qc2', 'Guard b2 with the queen. You can castle queenside later and use the open h-file.', 'early-trade'),
                ] }),
              ] }),
              opt('...cxd4, opening the c-file', '1.d4 d5 2.Bf4 Nf6 3.e3 e6 4.Nf3 c5 5.c3 Nc6 6.Nbd2 cxd4', 'exd4', 'Take back with the e-pawn: you get the e5 outpost and a half-open e-file.', 'main-cxd4'),
              opt('...Be7, no trade offer', '1.d4 d5 2.Bf4 Nf6 3.e3 e6 4.Nf3 c5 5.c3 Nc6 6.Nbd2 Be7', 'h3', 'Give the bishop a retreat on h2, so ...Nh5 can\'t trade it off.', 'main-be7'),
              opt('...Qb6, hitting b2 early', '1.d4 d5 2.Bf4 Nf6 3.e3 e6 4.Nf3 c5 5.c3 Nc6 6.Nbd2 Qb6', 'Rb1', 'The rook guards b2, and Black\'s queen is out of play on b6.', 'qb6-trap'),
            ] }),
            opt('...Qb6 at once', '1.d4 d5 2.Bf4 Nf6 3.e3 e6 4.Nf3 c5 5.c3 Qb6', 'Qc2', 'Guard b2 with the queen; it also eyes h7 later.', 'qb6-early'),
            opt('...Nbd7', '1.d4 d5 2.Bf4 Nf6 3.e3 e6 4.Nf3 c5 5.c3 Nbd7', 'Nbd2', 'Same setup. If Black offers ...Bd6 here, you can take on d6.', 'nbd7-trap'),
          ] }),
          opt('...Bd6 early', '1.d4 d5 2.Bf4 Nf6 3.e3 e6 4.Nf3 Bd6', 'Bg3', 'Keep the bishop. If Black castles, Bd3 next; if Black takes, hxg3.', 'early-bd6', { q: 'Did Black castle before taking on g3?', opts: [
            opt('Yes: Black castles (5...O-O)', '1.d4 d5 2.Bf4 Nf6 3.e3 e6 4.Nf3 Bd6 5.Bg3 O-O', 'Bd3', 'Aim at the castled king, then c3, Nbd2 and Ne5.', 'early-bd6'),
            opt('No: Black takes first (5...Bxg3)', '1.d4 d5 2.Bf4 Nf6 3.e3 e6 4.Nf3 Bd6 5.Bg3 Bxg3', 'hxg3', 'The h-file opens for your rook while Black\'s king is still in the middle.', 'bxg3'),
          ] }),
          opt('...Be7', '1.d4 d5 2.Bf4 Nf6 3.e3 e6 4.Nf3 Be7', 'Bd3', 'Develop toward the kingside; after ...O-O, c3, Nbd2 and Ne5.', 'be7-early'),
          opt('...b6', '1.d4 d5 2.Bf4 Nf6 3.e3 e6 4.Nf3 b6', 'Ne5', 'Take e5 before the b7 bishop can control it.', 'b6-early'),
        ] }),
        opt('...c5', '1.d4 d5 2.Bf4 Nf6 3.e3 c5', 'c3', 'Hold d4 with a pawn. Then Nd2 and Ngf3.', 'c5-3', { q: 'Black\'s next move?', opts: [
          opt('...Nc6', '1.d4 d5 2.Bf4 Nf6 3.e3 c5 4.c3 Nc6', 'Nd2', 'Knight to d2 first, so ...Qb6 can be met calmly.', 'c5-3'),
          opt('...Qb6', '1.d4 d5 2.Bf4 Nf6 3.e3 c5 4.c3 Qb6', 'Qc2', 'Guard b2 with the queen.', 'c5-3-qb6'),
          opt('...cxd4', '1.d4 d5 2.Bf4 Nf6 3.e3 c5 4.c3 cxd4', 'exd4', 'Recapture with the e-pawn: the e5 outpost is yours.', 'c5-3-cxd4'),
        ] }),
        opt('...Bf5, copying you', '1.d4 d5 2.Bf4 Nf6 3.e3 Bf5', 'c4', 'Black\'s bishop has left b7: c4, Nc3 and Qb3 hit it.', 'bf5-3'),
        opt('...c6', '1.d4 d5 2.Bf4 Nf6 3.e3 c6', 'Nf3', 'Develop. Against ...Bf5 play c4 and Qb3; against ...Bg4, Nbd2 and h3.', 'c6-3'),
        opt('...g6', '1.d4 d5 2.Bf4 Nf6 3.e3 g6', 'Nf3', 'Quiet setup: Be2, O-O, c3 and h3, so the bishop has h2.', 'g6-3'),
        opt('...Bg4', '1.d4 d5 2.Bf4 Nf6 3.e3 Bg4', 'Nf3', 'Develop; Nbd2 and h3 ask the bishop where it is going.', 'bg4-3'),
      ] }),
      opt('...c5, hitting d4 at once', '1.d4 d5 2.Bf4 c5', 'e3', 'Back up d4 and keep calm: c3 comes next.', 'qb6', { q: 'Black\'s third move?', opts: [
        opt('...Nc6', '1.d4 d5 2.Bf4 c5 3.e3 Nc6', 'c3', 'The pyramid. If ...Qb6 follows, Qc2 guards b2.', 'qb6'),
        opt('...Qb6 straight away', '1.d4 d5 2.Bf4 c5 3.e3 Qb6', 'Nc3', 'Counter-attack: Nb5 is coming, and ...Qxb2 runs into Nxd5.', 'c5-2-qb6'),
      ] }),
      opt('...Bf5, copying you', '1.d4 d5 2.Bf4 Bf5', 'e3', 'Then c4 and Qb3: Black\'s b7 has lost its guard.', 'bf5'),
      opt('...e6', '1.d4 d5 2.Bf4 e6', 'e3', 'Black\'s bishop is shut in. Against ...c5 play c3, Nd2, Ngf3; against ...Bd6, Bg3.', 'e6-2'),
      opt('...c6', '1.d4 d5 2.Bf4 c6', 'e3', 'Then c4, Nc3 and Qb3 if Black plays ...Bf5.', 'c6-2'),
      opt('...Nc6', '1.d4 d5 2.Bf4 Nc6', 'e3', 'Black blocks the c-pawn. c4 and Nc3 hit d5.', 'nc6-2'),
      opt('...g6', '1.d4 d5 2.Bf4 g6', 'e3', 'Nf3, Be2, O-O, c3 and h3.', 'g6-2'),
      opt('...Bg4', '1.d4 d5 2.Bf4 Bg4', 'f3', 'Kick the bishop at once; after ...Bf5, c4 hits d5.', 'bg4-2'),
      opt('...e5, a gambit', '1.d4 d5 2.Bf4 e5', 'Bxe5', 'Take it: the pawn is free.', 'e5-2'),
    ] }),
    opt('1...Nf6', '1.d4 Nf6', 'Bf4', 'Bishop first again. Many lines come back to the 1...d5 setups.', 'nf6-d5', { q: 'Black\'s second move?', opts: [
      opt('...d5', '1.d4 Nf6 2.Bf4 d5', 'e3', 'Back in the main lines after 1...d5.', 'nf6-d5'),
      opt('...g6 (King\'s Indian)', '1.d4 Nf6 2.Bf4 g6', 'e3', 'Nf3, Be2, h3 and O-O. If ...e5 comes, take twice and grab the pawn.', 'kid'),
      opt('...e6', '1.d4 Nf6 2.Bf4 e6', 'e3', 'Against ...c5: c3, Nd2, Ngf3. Against ...Be7: Nf3 and h3.', 'nf6-e6-c5'),
      opt('...c5', '1.d4 Nf6 2.Bf4 c5', 'd5', 'Push past it: you gain space, then Nc3 and e4.', 'nf6-c5'),
      opt('...d6', '1.d4 Nf6 2.Bf4 d6', 'Nf3', 'Then Nc3 and e4: take the whole centre.', 'nf6-d6'),
    ] }),
    opt('1...f5 (Dutch)', '1.d4 f5', 'Bf4', 'Same bishop, then decide by Black\'s setup.', 'dutch', { q: 'After 2...Nf6 3.e3, how does Black set up?', opts: [
      opt('...e6 (Classical)', '1.d4 f5 2.Bf4 Nf6 3.e3 e6', 'Nf3', 'Quiet development: Be7 is met by h3 and Bd3.', 'dutch'),
      opt('...g6 (Leningrad)', '1.d4 f5 2.Bf4 Nf6 3.e3 g6', 'h4', 'Attack before Black castles: h4-h5 opens the h-file.', 'leningrad'),
      opt('...d6', '1.d4 f5 2.Bf4 Nf6 3.e3 d6', 'Nf3', 'Then h4 if Black goes ...g6.', 'dutch-d6'),
    ] }),
    opt('1...c5', '1.d4 c5', 'd5', 'Grab space; after ...e5, play e4 and Nf3.', 'benoni'),
    opt('1...e5 (Englund)', '1.d4 e5', 'dxe5', 'Take it. Against ...Qe7 and ...Qb4+, block with Bd2 and develop fast.', 'englund'),
  ] };
  LONDON.rules = [
    ['If Black castles kingside', 'Aim at h7: Bd3, Ne5, then Qf3 or Qh5. With the h-file open after ...Bxg3 hxg3, your rook joins in without moving.'],
    ['If Black\'s king stays in the centre', 'Don\'t rush to castle yourself. Keep the h-file rook and consider castling queenside after Qc2.'],
    ['If Black hits b2 with ...Qb6', 'Guard it with Qc2 or Qb3 (offering a trade), or Rb1. Grabbing on b2 usually costs Black time and the queen.'],
    ['If Black offers ...Bd6', 'Step back with Bg3. Taking on d6 develops Black\'s queen for free.'],
    ['If ...Nh5 hits your bishop', 'Have a square ready: h3 earlier gives h2, otherwise Be5 or Bg5.'],
    ['If the centre opens', 'Your pieces are developed and Black\'s light bishop is often shut in: open lines favour you.'],
  ];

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
      { id: 'adv-g4', ch: 'Advance Variation (3.e5)', name: 'Advance: 4.Nc3 and 5.g4',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Nc3 e6 5.g4 Bg6 6.Nge2 c5',
        notes: {
          '4.Nc3': 'White prepares an aggressive kingside push.',
          '4...e6': 'Solid: the bishop is already out.',
          '5.g4': 'White chases the bishop.',
          '5...Bg6': 'Keep it on the good diagonal.',
          '6.Nge2': 'White plans h4-h5 to trap the bishop, or Nf4.',
          '6...c5': 'Hit the centre at once: a flank attack is best met in the middle. Next ...Nc6 and ...cxd4.',
        } },
      { id: 'adv-nc3-nf3', ch: 'Advance Variation (3.e5)', name: 'Advance: 4.Nc3 and 5.Nf3',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Nc3 e6 5.Nf3 a6',
        notes: {
          '5.Nf3': 'Quiet development.',
          '5...a6': 'Takes b5 from the knight, so ...c5 can follow without Nb5 tricks.',
        } },
      { id: 'adv-h4', ch: 'Advance Variation (3.e5)', name: 'Advance: 4.h4',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.h4 h5 5.c4 e6 6.Nc3 dxc4',
        notes: {
          '4.h4': 'White threatens g4 and h5 to trap your bishop.',
          '4...h5': 'Stop the h-pawn. g4 is no longer a threat because the h-file would open for your rook.',
          '5.c4': 'White hits the centre instead.',
          '5...e6': 'Hold d5.',
          '6.Nc3': 'More pressure on d5.',
          '6...dxc4': 'Take: Black plans ...Nd7-b6 and ...Ne7 to blockade on d5.',
        } },
      { id: 'adv-h4-bd3', ch: 'Advance Variation (3.e5)', name: 'Advance: 4.h4 h5 5.Bd3',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.h4 h5 5.Bd3 Bxd3 6.Qxd3 e6',
        notes: {
          '5.Bd3': 'White offers the bishop trade.',
          '5...Bxd3': 'Take it.',
          '6.Qxd3': 'White recaptures.',
          '6...e6': 'Solid. Next ...c5, ...Nc6 and ...Qb6.',
        } },
      { id: 'adv-c3', ch: 'Advance Variation (3.e5)', name: 'Advance: 4.c3',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.c3 e6 5.Be2 c5',
        notes: {
          '4.c3': 'White supports d4 early.',
          '4...e6': 'Your usual setup.',
          '5.Be2': 'White develops.',
          '5...c5': 'The key break, hitting d4.',
        } },
      { id: 'adv-be3', ch: 'Advance Variation (3.e5)', name: 'Advance: 4.Be3',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Be3 Qb6 5.Qc1 e6',
        notes: {
          '4.Be3': 'White guards d4 with the bishop but leaves b2.',
          '4...Qb6': 'Hit b2 straight away.',
          '5.Qc1': 'White defends b2.',
          '5...e6': 'Now the usual ...e6, ...c5 and ...Nc6.',
        } },
      { id: 'adv-g4-4', ch: 'Advance Variation (3.e5)', name: 'Advance: 4.g4',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.g4 Be4 5.f3 Bg6 6.h4 h5',
        notes: {
          '4.g4': 'White kicks the bishop at once.',
          '4...Be4': 'Step to e4 to make White spend another move.',
          '5.f3': 'White kicks it again.',
          '5...Bg6': 'Back to the h7-b1 diagonal.',
          '6.h4': 'White threatens h5, trapping the bishop.',
          '6...h5': 'Stop it. White\'s kingside pawns are now loose and the g4 pawn is under fire.',
        } },
      { id: 'adv-nd2', ch: 'Advance Variation (3.e5)', name: 'Advance: 4.Nd2',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Nd2 e6 5.Nb3 Nd7',
        notes: {
          '4.Nd2': 'White heads for b3 to control c5.',
          '4...e6': 'Your setup.',
          '5.Nb3': 'Stops ...c5 for now.',
          '5...Nd7': 'Prepare ...c5 anyway, backing it with the knight.',
        } },
      { id: 'adv-ne2', ch: 'Advance Variation (3.e5)', name: 'Advance: 4.Ne2',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Ne2 e6 5.Ng3 Bg6 6.h4 h5',
        notes: {
          '4.Ne2': 'The knight heads for g3 to chase your bishop.',
          '4...e6': 'Your setup.',
          '5.Ng3': 'Hits the bishop.',
          '5...Bg6': 'Keep it on the diagonal.',
          '6.h4': 'White threatens h5.',
          '6...h5': 'Stop the pawn. The knight on g3 now has no good squares.',
        } },
      { id: 'adv-bd3-c3', ch: 'Advance Variation (3.e5)', name: 'Advance: bishop trade, then 7.c3',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Bd3 Bxd3 5.Qxd3 e6 6.Nf3 c5 7.c3 Ne7',
        notes: {
          '7.c3': 'White holds d4.',
          '7...Ne7': 'Heading for f5 or c6, where the knight hits d4. Then ...Nbc6 and ...Qb6.',
        } },
      { id: 'adv-bd3-oo', ch: 'Advance Variation (3.e5)', name: 'Advance: bishop trade, then 7.O-O',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Bd3 Bxd3 5.Qxd3 e6 6.Nf3 c5 7.O-O cxd4 8.Nxd4 Ne7',
        notes: {
          '7.O-O': 'White castles and lets d4 go.',
          '7...cxd4': 'Take the pawn.',
          '8.Nxd4': 'White recaptures.',
          '8...Ne7': 'Develop toward c6 or f5. The e5 pawn is now a target.',
        } },
      { id: 'adv-short-c3', ch: 'Advance Variation (3.e5)', name: 'Short system: 7.c3',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Nf3 e6 5.Be2 c5 6.O-O Nc6 7.c3 Bg4',
        notes: {
          '7.c3': 'White holds d4.',
          '7...Bg4': 'Pin the f3 knight, which defends d4 and e5.',
        } },
      { id: 'adv-short-be3', ch: 'Advance Variation (3.e5)', name: 'Short system: 7.Be3',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Nf3 e6 5.Be2 c5 6.O-O Nc6 7.Be3 cxd4 8.Nxd4 Nxd4',
        notes: {
          '7.Be3': 'White defends d4 with the bishop.',
          '7...cxd4': 'Release the tension.',
          '8.Nxd4': 'White recaptures.',
          '8...Nxd4': 'Trade knights. After Bxd4, ...Ne7-c6 hits the bishop and e5.',
        } },
      { id: 'adv-short-dxc5', ch: 'Advance Variation (3.e5)', name: 'Short system: 7.dxc5',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Nf3 e6 5.Be2 c5 6.O-O Nc6 7.dxc5 Bxc5',
        notes: {
          '7.dxc5': 'White gives up the centre pawn.',
          '7...Bxc5': 'Take back with an active bishop. Now e5 is weak and you are comfortable.',
        } },
      { id: 'adv-short-be3-6', ch: 'Advance Variation (3.e5)', name: 'Short system: 6.Be3',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Nf3 e6 5.Be2 c5 6.Be3 Qb6 7.Nc3 Nc6',
        notes: {
          '6.Be3': 'White guards d4 but leaves b2 loose.',
          '6...Qb6': 'Hit b2 and d4 together.',
          '7.Nc3': 'White ignores b2.',
          '7...Nc6': 'More pressure on d4. Grabbing b2 is risky; build up first.',
        } },
      { id: 'adv-be3-5', ch: 'Advance Variation (3.e5)', name: 'Short system: 5.Be3',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Nf3 e6 5.Be3 Qb6 6.b3 Nd7',
        notes: {
          '5.Be3': 'White defends d4 with the bishop.',
          '5...Qb6': 'Hit b2.',
          '6.b3': 'White defends.',
          '6...Nd7': 'Prepare ...c5 with the knight\'s support.',
        } },
      { id: 'exch', ch: 'Exchange Variation (3.exd5)', name: 'Exchange Variation',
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
      { id: 'exch-nf3', ch: 'Exchange Variation (3.exd5)', name: 'Exchange: 6.Nf3',
        pgn: '1.e4 c6 2.d4 d5 3.exd5 cxd5 4.Bd3 Nc6 5.c3 Nf6 6.Nf3 Bg4 7.O-O Qc7',
        notes: {
          '6.Nf3': 'White develops the knight instead of the bishop.',
          '7.O-O': 'White castles.',
          '7...Qc7': 'Watch f4 and h2, so White\'s bishop can\'t go to f4 easily. Next ...e6, ...Bd6 and castle.',
        } },
      { id: 'exch-qb3-nd2', ch: 'Exchange Variation (3.exd5)', name: 'Exchange: 7.Qb3 Qd7 8.Nd2',
        pgn: '1.e4 c6 2.d4 d5 3.exd5 cxd5 4.Bd3 Nc6 5.c3 Nf6 6.Bf4 Bg4 7.Qb3 Qd7 8.Nd2 e6 9.Ngf3 Bd6',
        notes: {
          '8.Nd2': 'White develops.',
          '8...e6': 'Open the f8 bishop.',
          '9.Ngf3': 'White develops the other knight.',
          '9...Bd6': 'Challenge the f4 bishop. Next castle and ...Rab8 with ...b5, the minority attack.',
        } },
      { id: 'exch-bf4-nf3', ch: 'Exchange Variation (3.exd5)', name: 'Exchange: 7.Nf3',
        pgn: '1.e4 c6 2.d4 d5 3.exd5 cxd5 4.Bd3 Nc6 5.c3 Nf6 6.Bf4 Bg4 7.Nf3 e6 8.Nbd2 Bd6',
        notes: {
          '7.Nf3': 'White develops instead of Qb3.',
          '7...e6': 'Open the f8 bishop.',
          '8.Nbd2': 'White develops.',
          '8...Bd6': 'Swap off White\'s good bishop. Castle next.',
        } },
      { id: 'exch-f3', ch: 'Exchange Variation (3.exd5)', name: 'Exchange: 7.f3',
        pgn: '1.e4 c6 2.d4 d5 3.exd5 cxd5 4.Bd3 Nc6 5.c3 Nf6 6.Bf4 Bg4 7.f3 Bh5 8.Ne2 e6',
        notes: {
          '7.f3': 'White kicks the bishop but weakens e3 and the king.',
          '7...Bh5': 'Keep the bishop active. It can go to g6 to trade White\'s bishop.',
          '8.Ne2': 'White develops.',
          '8...e6': 'Next ...Bg6 or ...Bd6. Black is fine.',
        } },
      { id: 'exch-nf3-5', ch: 'Exchange Variation (3.exd5)', name: 'Exchange: 5.Nf3',
        pgn: '1.e4 c6 2.d4 d5 3.exd5 cxd5 4.Bd3 Nc6 5.Nf3 Bg4 6.c3 Qc7',
        notes: {
          '5.Nf3': 'White develops before c3.',
          '5...Bg4': 'Pin the knight before ...Nf6.',
          '6.c3': 'White supports d4.',
          '6...Qc7': 'Watch f4 and h2. Then ...e6 and ...Nf6.',
        } },
      { id: 'exch-nf3-4', ch: 'Exchange Variation (3.exd5)', name: 'Exchange: 4.Nf3',
        pgn: '1.e4 c6 2.d4 d5 3.exd5 cxd5 4.Nf3 Nf6 5.Bd3 Nc6 6.c3 Bg4',
        notes: {
          '4.Nf3': 'White develops the knight first.',
          '4...Nf6': 'Development.',
          '5.Bd3': 'White aims at the kingside.',
          '5...Nc6': 'Development.',
          '6.c3': 'The same position as the 6.Nf3 line.',
          '6...Bg4': 'Pin the knight, as always in this structure.',
        } },
      { id: 'exch-bb5', ch: 'Exchange Variation (3.exd5)', name: 'Exchange: 4.Bb5+',
        pgn: '1.e4 c6 2.d4 d5 3.exd5 cxd5 4.Bb5+ Bd7 5.Bxd7+ Nxd7 6.Nf3 e6',
        notes: {
          '4.Bb5+': 'White checks to trade the light-squared bishops.',
          '4...Bd7': 'Block with the bishop.',
          '5.Bxd7+': 'White trades.',
          '5...Nxd7': 'Recapture.',
          '6.Nf3': 'White develops.',
          '6...e6': 'Solid. Your bishop is gone, so pawns on light squares are fine. Next ...Ngf6 and ...Bd6.',
        } },
      { id: 'panov', ch: 'Panov Attack (4.c4)', name: 'Panov Attack (4.c4)',
        pgn: '1.e4 c6 2.d4 d5 3.exd5 cxd5 4.c4 Nf6 5.Nc3 e6 6.Nf3 Be7',
        notes: {
          '4.c4': 'The Panov: White attacks d5 and gets active pieces, at the cost of an isolated pawn later.',
          '4...Nf6': 'Defend d5 with a piece.',
          '5.Nc3': 'More pressure on d5.',
          '5...e6': 'Hold d5 solidly. Here the bishop stays home: this structure is more like a Queen\'s Gambit.',
          '6.Nf3': 'White develops.',
          '6...Be7': 'Get ready to castle. Black often takes on c4 later and aims at White\'s isolated d-pawn.',
        } },
      { id: 'panov-cxd5', ch: 'Panov Attack (4.c4)', name: 'Panov: 7.cxd5',
        pgn: '1.e4 c6 2.d4 d5 3.exd5 cxd5 4.c4 Nf6 5.Nc3 e6 6.Nf3 Be7 7.cxd5 Nxd5 8.Bd3 O-O',
        notes: {
          '7.cxd5': 'White releases the tension.',
          '7...Nxd5': 'Recapture with the knight: White is left with an isolated d-pawn.',
          '8.Bd3': 'White aims at your king.',
          '8...O-O': 'Castle. Next ...Nc6 and ...Nf6 or ...Bf6, piling up on d4.',
        } },
      { id: 'panov-bd3', ch: 'Panov Attack (4.c4)', name: 'Panov: 7.Bd3',
        pgn: '1.e4 c6 2.d4 d5 3.exd5 cxd5 4.c4 Nf6 5.Nc3 e6 6.Nf3 Be7 7.Bd3 dxc4 8.Bxc4 O-O 9.O-O Nc6',
        notes: {
          '7.Bd3': 'White develops.',
          '7...dxc4': 'Take, so the bishop moves twice.',
          '8.Bxc4': 'White recaptures.',
          '8...O-O': 'Castle.',
          '9.O-O': 'White castles.',
          '9...Nc6': 'Pressure on the isolated d4 pawn. Next ...b6 and ...Bb7.',
        } },
      { id: 'panov-c5', ch: 'Panov Attack (4.c4)', name: 'Panov: 7.c5',
        pgn: '1.e4 c6 2.d4 d5 3.exd5 cxd5 4.c4 Nf6 5.Nc3 e6 6.Nf3 Be7 7.c5 O-O 8.Bd3 b6',
        notes: {
          '7.c5': 'White grabs queenside space.',
          '7...O-O': 'Castle first.',
          '8.Bd3': 'White develops.',
          '8...b6': 'Undermine c5 straight away.',
        } },
      { id: 'panov-bg5', ch: 'Panov Attack (4.c4)', name: 'Panov: 6.Bg5',
        pgn: '1.e4 c6 2.d4 d5 3.exd5 cxd5 4.c4 Nf6 5.Nc3 e6 6.Bg5 Be7 7.Nf3 O-O',
        notes: {
          '6.Bg5': 'White pins the knight.',
          '6...Be7': 'Break the pin.',
          '7.Nf3': 'White develops.',
          '7...O-O': 'Castle. Then ...Nc6 and ...dxc4.',
        } },
      { id: 'panov-c5-5', ch: 'Panov Attack (4.c4)', name: 'Panov: 5.c5',
        pgn: '1.e4 c6 2.d4 d5 3.exd5 cxd5 4.c4 Nf6 5.c5 b6 6.b4 bxc5 7.bxc5 e5',
        notes: {
          '5.c5': 'White locks the queenside.',
          '5...b6': 'Hit the c5 pawn at once.',
          '6.b4': 'White supports it.',
          '6...bxc5': 'Take: if bxc5, the c5 pawn is cut off from the centre.',
          '7.bxc5': 'White recaptures.',
          '7...e5': 'Now hit d4. White\'s centre falls apart, because c5 no longer supports it.',
        } },
      { id: 'panov-nf3', ch: 'Panov Attack (4.c4)', name: 'Panov: 5.Nf3',
        pgn: '1.e4 c6 2.d4 d5 3.exd5 cxd5 4.c4 Nf6 5.Nf3 g6 6.Nc3 Bg7',
        notes: {
          '5.Nf3': 'White develops the king\'s knight first.',
          '5...g6': 'A fianchetto: the bishop on g7 will hit d4.',
          '6.Nc3': 'Pressure on d5.',
          '6...Bg7': 'Next castle, and ...dxc4 or ...Nc6 against d4.',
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
      { id: 'cl-bd2', ch: 'Main line (3.Nc3 or 3.Nd2)', name: 'Classical: 11.Bd2 and long castling',
        pgn: '1.e4 c6 2.d4 d5 3.Nc3 dxe4 4.Nxe4 Bf5 5.Ng3 Bg6 6.h4 h6 7.Nf3 Nd7 8.h5 Bh7 9.Bd3 Bxd3 10.Qxd3 e6 11.Bd2 Ngf6 12.O-O-O Be7 13.Kb1 O-O',
        notes: {
          '11.Bd2': 'White prepares to castle long.',
          '11...Ngf6': 'Develop.',
          '12.O-O-O': 'White castles queenside.',
          '12...Be7': 'Prepare to castle.',
          '13.Kb1': 'A safe square for White\'s king.',
          '13...O-O': 'Castle short, away from White\'s h-pawn. Next ...c5 to open lines toward White\'s king.',
        } },
      { id: 'cl-bf4', ch: 'Main line (3.Nc3 or 3.Nd2)', name: 'Classical: 11.Bf4',
        pgn: '1.e4 c6 2.d4 d5 3.Nc3 dxe4 4.Nxe4 Bf5 5.Ng3 Bg6 6.h4 h6 7.Nf3 Nd7 8.h5 Bh7 9.Bd3 Bxd3 10.Qxd3 e6 11.Bf4 Qa5+ 12.Bd2 Bb4',
        notes: {
          '11.Bf4': 'White develops actively.',
          '11...Qa5+': 'Check, to make White block.',
          '12.Bd2': 'White blocks.',
          '12...Bb4': 'Offer to trade the dark-squared bishops. Fewer pieces suits your solid position.',
        } },
      { id: 'cl-nf3-bd3', ch: 'Main line (3.Nc3 or 3.Nd2)', name: 'Classical: 6.Nf3 and 7.Bd3',
        pgn: '1.e4 c6 2.d4 d5 3.Nc3 dxe4 4.Nxe4 Bf5 5.Ng3 Bg6 6.Nf3 Nd7 7.Bd3 Ngf6 8.O-O e6',
        notes: {
          '6.Nf3': 'White develops without h4.',
          '6...Nd7': 'Stop Ne5, which would hit the g6 bishop.',
          '7.Bd3': 'White offers the bishop trade.',
          '7...Ngf6': 'Develop. If Bxg6, recapture hxg6: the open h-file is yours.',
          '8.O-O': 'White castles.',
          '8...e6': 'Solid. Next ...Be7 or ...Bd6, and castle.',
        } },
      { id: 'cl-n1e2', ch: 'Main line (3.Nc3 or 3.Nd2)', name: 'Classical: 6.N1e2',
        pgn: '1.e4 c6 2.d4 d5 3.Nc3 dxe4 4.Nxe4 Bf5 5.Ng3 Bg6 6.N1e2 Nf6 7.Nf4 e5',
        notes: {
          '6.N1e2': 'White heads for f4 to hit the bishop.',
          '6...Nf6': 'Develop.',
          '7.Nf4': 'Pressure on g6.',
          '7...e5': 'Strike in the centre while White\'s knights are busy on the kingside.',
        } },
      { id: 'cl-bc4', ch: 'Main line (3.Nc3 or 3.Nd2)', name: 'Classical: 6.Bc4',
        pgn: '1.e4 c6 2.d4 d5 3.Nc3 dxe4 4.Nxe4 Bf5 5.Ng3 Bg6 6.Bc4 e6 7.N1e2 Nf6 8.Nf4 Bd6',
        notes: {
          '6.Bc4': 'White aims at e6 and f7.',
          '6...e6': 'Block the diagonal.',
          '7.N1e2': 'White heads for f4.',
          '7...Nf6': 'Develop.',
          '8.Nf4': 'Hits the g6 bishop.',
          '8...Bd6': 'Challenge the f4 knight. Castle next.',
        } },
      { id: 'cl-f4', ch: 'Main line (3.Nc3 or 3.Nd2)', name: 'Classical: 7.f4',
        pgn: '1.e4 c6 2.d4 d5 3.Nc3 dxe4 4.Nxe4 Bf5 5.Ng3 Bg6 6.h4 h6 7.f4 e6 8.Nf3 Nf6',
        notes: {
          '7.f4': 'White plans f5 to trap the bishop.',
          '7...e6': 'Stop f5 for good.',
          '8.Nf3': 'White develops.',
          '8...Nf6': 'Develop. White\'s f4 has weakened e4 and the king; next ...c5 or ...Nbd7.',
        } },
      { id: 'cl-nh3', ch: 'Main line (3.Nc3 or 3.Nd2)', name: 'Classical: 7.Nh3',
        pgn: '1.e4 c6 2.d4 d5 3.Nc3 dxe4 4.Nxe4 Bf5 5.Ng3 Bg6 6.h4 h6 7.Nh3 Nf6 8.Nf4 Bh7',
        notes: {
          '7.Nh3': 'The knight heads for f4 to hit g6.',
          '7...Nf6': 'Develop.',
          '8.Nf4': 'Pressure on g6.',
          '8...Bh7': 'Step back. Nxg6 is no longer possible, and the bishop stays on its diagonal.',
        } },
      { id: 'cl-bd3-8', ch: 'Main line (3.Nc3 or 3.Nd2)', name: 'Classical: 8.Bd3 before h5',
        pgn: '1.e4 c6 2.d4 d5 3.Nc3 dxe4 4.Nxe4 Bf5 5.Ng3 Bg6 6.h4 h6 7.Nf3 Nd7 8.Bd3 Bxd3 9.Qxd3 e6',
        notes: {
          '8.Bd3': 'White offers the trade before h5.',
          '8...Bxd3': 'Take it: Bxg6 would wreck your pawns.',
          '9.Qxd3': 'White recaptures.',
          '9...e6': 'Solid. Next ...Ngf6, ...Be7 or ...Qc7.',
        } },
      { id: 'cl-bd3-5', ch: 'Main line (3.Nc3 or 3.Nd2)', name: 'Trap: 5.Bd3 drops a pawn',
        pgn: '1.e4 c6 2.d4 d5 3.Nc3 dxe4 4.Nxe4 Bf5 5.Bd3 Qxd4 6.Nf3 Qd8',
        notes: {
          '5.Bd3': 'A mistake: d4 is left unguarded.',
          '5...Qxd4': 'Grab the pawn.',
          '6.Nf3': 'White develops with tempo.',
          '6...Qd8': 'Bring the queen home. You are a clean pawn up.',
        } },
      { id: 'cl-ng5', ch: 'Main line (3.Nc3 or 3.Nd2)', name: 'Classical: 5.Ng5',
        pgn: '1.e4 c6 2.d4 d5 3.Nc3 dxe4 4.Nxe4 Bf5 5.Ng5 e6 6.g4 Bg6 7.h4 h5',
        notes: {
          '5.Ng5': 'White eyes e6 and f7.',
          '5...e6': 'Cover e6 and f7.',
          '6.g4': 'White chases the bishop.',
          '6...Bg6': 'Keep it on the diagonal.',
          '7.h4': 'White threatens h5.',
          '7...h5': 'Stop it. White\'s kingside pawns are overextended.',
        } },
      { id: 'cl-nc5', ch: 'Main line (3.Nc3 or 3.Nd2)', name: 'Classical: 5.Nc5',
        pgn: '1.e4 c6 2.d4 d5 3.Nc3 dxe4 4.Nxe4 Bf5 5.Nc5 b6 6.Nb3 e6',
        notes: {
          '5.Nc5': 'White hits b7.',
          '5...b6': 'Kick the knight.',
          '6.Nb3': 'It retreats.',
          '6...e6': 'Solid. Next ...Nf6, ...Bd6 and castle.',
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
      { id: 'bd3-3', ch: 'Other second moves', name: '3.Bd3',
        pgn: '1.e4 c6 2.d4 d5 3.Bd3 dxe4 4.Bxe4 Nf6 5.Bf3 Nbd7',
        notes: {
          '3.Bd3': 'White defends e4 with the bishop.',
          '3...dxe4': 'Take, so the bishop moves again.',
          '4.Bxe4': 'White recaptures.',
          '4...Nf6': 'Develop with tempo.',
          '5.Bf3': 'The bishop retreats.',
          '5...Nbd7': 'Next ...e5 to hit d4. Black is very comfortable.',
        } },
      { id: 'nf3-2', ch: 'Other second moves', name: '2.Nf3 d5 3.e5',
        pgn: '1.e4 c6 2.Nf3 d5 3.e5 Bf5 4.d4 e6',
        notes: {
          '2.Nf3': 'White develops first.',
          '2...d5': 'Challenge e4 as always.',
          '3.e5': 'White gains space.',
          '3...Bf5': 'The bishop comes out, as in the Advance.',
          '4.d4': 'Now it is the Advance Variation.',
          '4...e6': 'The short system position: carry on with ...c5.',
        } },
      { id: 'tk-d4', ch: 'Other second moves', name: 'Two Knights: 6.d4',
        pgn: '1.e4 c6 2.Nc3 d5 3.Nf3 Bg4 4.h3 Bxf3 5.Qxf3 e6 6.d4 Nf6',
        notes: {
          '6.d4': 'White takes the centre.',
          '6...Nf6': 'Develop and hit e4. Next ...Nbd7 and ...Bb4 or ...Be7.',
        } },
      { id: 'tk-exd5', ch: 'Other second moves', name: 'Two Knights: 4.exd5',
        pgn: '1.e4 c6 2.Nc3 d5 3.Nf3 Bg4 4.exd5 cxd5 5.Bb5+ Nc6',
        notes: {
          '4.exd5': 'White exchanges.',
          '4...cxd5': 'Recapture.',
          '5.Bb5+': 'White checks.',
          '5...Nc6': 'Block with a developing move. Your pin on f3 is annoying for White.',
        } },
      { id: 'c4-nc3', ch: 'Other second moves', name: '2.c4: 5.Nc3',
        pgn: '1.e4 c6 2.c4 d5 3.exd5 cxd5 4.cxd5 Nf6 5.Nc3 Nxd5',
        notes: {
          '5.Nc3': 'White defends d5.',
          '5...Nxd5': 'Win the pawn back. Next ...Nc6 and ...e5 or ...g6.',
        } },
      { id: 'c4-e5', ch: 'Other second moves', name: '2.c4 d5 3.e5',
        pgn: '1.e4 c6 2.c4 d5 3.e5 d4',
        notes: {
          '3.e5': 'White pushes past.',
          '3...d4': 'Grab space. White\'s e5 pawn can become a target.',
        } },
      { id: 'bc4-2', ch: 'Other second moves', name: '2.Bc4',
        pgn: '1.e4 c6 2.Bc4 d5 3.exd5 cxd5 4.Bb5+ Bd7',
        notes: {
          '2.Bc4': 'White develops, but ...d5 comes with tempo.',
          '2...d5': 'Hit the bishop and e4.',
          '3.exd5': 'White takes.',
          '3...cxd5': 'Recapture: now the bishop is attacked.',
          '4.Bb5+': 'White checks.',
          '4...Bd7': 'Block and offer a trade. You have the centre.',
        } },
      { id: 'f4-2', ch: 'Other second moves', name: '2.f4',
        pgn: '1.e4 c6 2.f4 d5 3.e5 Bf5',
        notes: {
          '2.f4': 'White plays aggressively.',
          '2...d5': 'Challenge e4 as always.',
          '3.e5': 'White gains space.',
          '3...Bf5': 'Bishop out, then ...e6 and ...h5 or ...c5.',
        } },
      { id: 'fantasy-a3', ch: 'Other second moves', name: 'Fantasy: 5.a3',
        pgn: '1.e4 c6 2.d4 d5 3.f3 e6 4.Nc3 Bb4 5.a3 Bxc3+',
        notes: {
          '5.a3': 'White asks the bishop.',
          '5...Bxc3+': 'Take: White\'s pawns get doubled, and then ...dxe4 and ...Nf6.',
        } },
      { id: 'fantasy-nd2', ch: 'Other second moves', name: 'Fantasy: 4.Nd2',
        pgn: '1.e4 c6 2.d4 d5 3.f3 e6 4.Nd2 c5',
        notes: {
          '4.Nd2': 'White supports e4 with the knight.',
          '4...c5': 'Hit d4 now that the knight has left c3.',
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
      { id: 'main', ch: 'Main line (4.Nc3 dxc4)', name: 'Main line: 4.Nc3 dxc4',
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
      { id: 'nc3', ch: 'Main line (4.Nc3 dxc4)', name: 'Move order: 3.Nc3 Nf6 4.Nf3',
        pgn: '1.d4 d5 2.c4 c6 3.Nc3 Nf6 4.Nf3 dxc4',
        notes: {
          '3.Nc3': 'A different order.',
          '3...Nf6': 'Develop as usual.',
          '4.Nf3': 'Back to the main line position.',
          '4...dxc4': 'Same as the main line: carry on from there.',
        } },
      { id: 'nf3', ch: 'Main line (4.Nc3 dxc4)', name: 'Move order: 2.Nf3 and 3.c4',
        pgn: '1.d4 d5 2.Nf3 Nf6 3.c4 c6',
        notes: {
          '2.Nf3': 'White delays c4.',
          '2...Nf6': 'Develop and wait for White to decide.',
          '3.c4': 'Now the Queen\'s Gambit after all.',
          '3...c6': 'The Slav, by a different order.',
        } },
      { id: 'main-ne5', ch: 'Main line (4.Nc3 dxc4)', name: 'Main line: 6.Ne5',
        pgn: '1.d4 d5 2.c4 c6 3.Nf3 Nf6 4.Nc3 dxc4 5.a4 Bf5 6.Ne5 e6 7.f3 Bb4',
        notes: {
          '6.Ne5': 'White plans f3 and e4 to build a big centre and win c4 back.',
          '6...e6': 'Open the f8 bishop.',
          '7.f3': 'White prepares e4.',
          '7...Bb4': 'Pin the knight that supports e4. Next ...O-O and ...c5 or ...Nfd7.',
        } },
      { id: 'main-nh4', ch: 'Main line (4.Nc3 dxc4)', name: 'Main line: 6.Nh4',
        pgn: '1.d4 d5 2.c4 c6 3.Nf3 Nf6 4.Nc3 dxc4 5.a4 Bf5 6.Nh4 e6 7.Nxf5 exf5',
        notes: {
          '6.Nh4': 'White goes after your bishop.',
          '6...e6': 'Let it take: you get an open e-file and good development.',
          '7.Nxf5': 'White takes the bishop.',
          '7...exf5': 'Recapture. The f5 pawn stops e4, and your other bishop is free.',
        } },
      { id: 'main-qe2', ch: 'Main line (4.Nc3 dxc4)', name: 'Main line: 9.Qe2 and e4',
        pgn: '1.d4 d5 2.c4 c6 3.Nf3 Nf6 4.Nc3 dxc4 5.a4 Bf5 6.e3 e6 7.Bxc4 Bb4 8.O-O O-O 9.Qe2 Nbd7 10.e4 Bg6',
        notes: {
          '9.Qe2': 'White prepares e4.',
          '9...Nbd7': 'Develop and support ...e5 later.',
          '10.e4': 'White takes the centre with tempo on your bishop.',
          '10...Bg6': 'Step back but stay on the diagonal. Next ...Bh5 to pin, or ...e5 to hit back.',
        } },
      { id: 'main-nh4-9', ch: 'Main line (4.Nc3 dxc4)', name: 'Main line: 9.Nh4',
        pgn: '1.d4 d5 2.c4 c6 3.Nf3 Nf6 4.Nc3 dxc4 5.a4 Bf5 6.e3 e6 7.Bxc4 Bb4 8.O-O O-O 9.Nh4 Nbd7',
        notes: {
          '9.Nh4': 'White chases the bishop.',
          '9...Nbd7': 'Develop. If Nxf5, exf5 opens the e-file for your rook.',
        } },
      { id: 'main-qb3', ch: 'Main line (4.Nc3 dxc4)', name: 'Main line: 9.Qb3',
        pgn: '1.d4 d5 2.c4 c6 3.Nf3 Nf6 4.Nc3 dxc4 5.a4 Bf5 6.e3 e6 7.Bxc4 Bb4 8.O-O O-O 9.Qb3 c5',
        notes: {
          '9.Qb3': 'White hits b7 and the bishop on b4.',
          '9...c5': 'Counterattack in the centre. Your pieces are active enough to open the game.',
        } },
      { id: 'main-e4', ch: 'Main line (4.Nc3 dxc4)', name: 'Gambit: 5.e4',
        pgn: '1.d4 d5 2.c4 c6 3.Nf3 Nf6 4.Nc3 dxc4 5.e4 b5 6.e5 Nd5',
        notes: {
          '5.e4': 'White grabs the centre instead of winning the pawn back.',
          '5...b5': 'Keep the extra pawn.',
          '6.e5': 'White kicks the knight.',
          '6...Nd5': 'A strong central square. White has to prove the gambit was worth it.',
        } },
      { id: 'main-e3', ch: 'Main line (4.Nc3 dxc4)', name: '5.e3: keep the pawn',
        pgn: '1.d4 d5 2.c4 c6 3.Nf3 Nf6 4.Nc3 dxc4 5.e3 b5 6.a4 b4 7.Na2 e6',
        notes: {
          '5.e3': 'White wants Bxc4, but has not stopped ...b5.',
          '5...b5': 'Hold on to c4.',
          '6.a4': 'White attacks b5.',
          '6...b4': 'Push past with tempo on the knight.',
          '7.Na2': 'The knight is offside here.',
          '7...e6': 'Develop. Next ...Ba6 to protect c4 and ...c5.',
        } },
      { id: 'main-g3', ch: 'Main line (4.Nc3 dxc4)', name: '5.g3',
        pgn: '1.d4 d5 2.c4 c6 3.Nf3 Nf6 4.Nc3 dxc4 5.g3 b5',
        notes: {
          '5.g3': 'White plans Bg2, giving up c4 for now.',
          '5...b5': 'Keep the pawn while White is busy with the kingside.',
        } },
      { id: 'main-ne5-5', ch: 'Main line (4.Nc3 dxc4)', name: '5.Ne5',
        pgn: '1.d4 d5 2.c4 c6 3.Nf3 Nf6 4.Nc3 dxc4 5.Ne5 Nbd7',
        notes: {
          '5.Ne5': 'The knight heads for c4.',
          '5...Nbd7': 'Challenge it straight away.',
        } },
      { id: 'exch', ch: 'Exchange Slav', name: 'Exchange Slav',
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
      { id: 'exch-nf3', ch: 'Exchange Slav', name: 'Exchange: 5.Nf3',
        pgn: '1.d4 d5 2.c4 c6 3.cxd5 cxd5 4.Nc3 Nf6 5.Nf3 Nc6 6.Bf4 Bf5',
        notes: {
          '5.Nf3': 'White develops the knight first.',
          '5...Nc6': 'Development.',
          '6.Bf4': 'White develops the bishop.',
          '6...Bf5': 'Copy it, as always in the Exchange Slav.',
        } },
      { id: 'exch-qb3', ch: 'Exchange Slav', name: 'Exchange: 8.Qb3',
        pgn: '1.d4 d5 2.c4 c6 3.cxd5 cxd5 4.Nc3 Nf6 5.Bf4 Nc6 6.e3 Bf5 7.Nf3 e6 8.Qb3 Bb4',
        notes: {
          '7.Nf3': 'White develops.',
          '7...e6': 'Open the f8 bishop.',
          '8.Qb3': 'White hits b7.',
          '8...Bb4': 'Counterattack: pin the knight. If Qxb7, ...Qa5 and White\'s queen is in danger.',
        } },
      { id: 'exch-bb5', ch: 'Exchange Slav', name: 'Exchange: 8.Bb5',
        pgn: '1.d4 d5 2.c4 c6 3.cxd5 cxd5 4.Nc3 Nf6 5.Bf4 Nc6 6.e3 Bf5 7.Nf3 e6 8.Bb5 Nd7',
        notes: {
          '8.Bb5': 'White pins the knight.',
          '8...Nd7': 'Ready for ...Be7 and ...O-O, and ...Qb6 to hit b2.',
        } },
      { id: 'exch-bd3', ch: 'Exchange Slav', name: 'Exchange: 8.Bd3',
        pgn: '1.d4 d5 2.c4 c6 3.cxd5 cxd5 4.Nc3 Nf6 5.Bf4 Nc6 6.e3 Bf5 7.Nf3 e6 8.Bd3 Bxd3',
        notes: {
          '8.Bd3': 'White offers a trade.',
          '8...Bxd3': 'Take it. Next ...Bd6 and castle: the symmetrical position is very solid.',
        } },
      { id: 'exch-bg5', ch: 'Exchange Slav', name: 'Exchange: 5.Bg5',
        pgn: '1.d4 d5 2.c4 c6 3.cxd5 cxd5 4.Nc3 Nf6 5.Bg5 Ne4',
        notes: {
          '5.Bg5': 'White pins the knight.',
          '5...Ne4': 'Jump in: the knight hits c3 and g5.',
        } },
      { id: 'e3', ch: 'Quiet 4.e3', name: 'Quiet 4.e3',
        pgn: '1.d4 d5 2.c4 c6 3.Nf3 Nf6 4.e3 Bf5 5.Nc3 e6 6.Nh4 Bg6',
        notes: {
          '4.e3': 'White blocks the c1 bishop but defends c4.',
          '4...Bf5': 'Your bishop gets out before ...e6.',
          '5.Nc3': 'Development.',
          '5...e6': 'Solid.',
          '6.Nh4': 'White chases the bishop.',
          '6...Bg6': 'Keep it. If Nxg6, take back with the h-pawn: the h-file opens for your rook.',
        } },
      { id: 'e3-bd3', ch: 'Quiet 4.e3', name: '4.e3: Nxg6 and Bd3',
        pgn: '1.d4 d5 2.c4 c6 3.Nf3 Nf6 4.e3 Bf5 5.Nc3 e6 6.Nh4 Bg6 7.Nxg6 hxg6 8.Bd3 dxc4 9.Bxc4 Nbd7',
        notes: {
          '7.Nxg6': 'White takes the bishop pair.',
          '7...hxg6': 'Recapture toward the centre: the h-file is now yours.',
          '8.Bd3': 'White develops.',
          '8...dxc4': 'Take, so the bishop moves again.',
          '9.Bxc4': 'White recaptures.',
          '9...Nbd7': 'Develop. Next ...Bd6 or ...Bb4, ...Qc7 and ...e5.',
        } },
      { id: 'e3-g3', ch: 'Quiet 4.e3', name: '4.e3: Nxg6 and g3',
        pgn: '1.d4 d5 2.c4 c6 3.Nf3 Nf6 4.e3 Bf5 5.Nc3 e6 6.Nh4 Bg6 7.Nxg6 hxg6 8.g3 Nbd7',
        notes: {
          '8.g3': 'White plans Bg2.',
          '8...Nbd7': 'Develop. Your h-file pressure makes White\'s castling short less attractive.',
        } },
      { id: 'e3-bd3-5', ch: 'Quiet 4.e3', name: '4.e3 Bf5 5.Bd3',
        pgn: '1.d4 d5 2.c4 c6 3.Nf3 Nf6 4.e3 Bf5 5.Bd3 Bxd3 6.Qxd3 e6',
        notes: {
          '5.Bd3': 'White offers a bishop trade.',
          '5...Bxd3': 'Take.',
          '6.Qxd3': 'White recaptures.',
          '6...e6': 'Solid. Next ...Nbd7, ...Bd6 or ...Be7, and castle.',
        } },
      { id: 'e3-cxd5', ch: 'Quiet 4.e3', name: '4.e3 Bf5 5.cxd5',
        pgn: '1.d4 d5 2.c4 c6 3.Nf3 Nf6 4.e3 Bf5 5.cxd5 cxd5 6.Qb3 Qc8',
        notes: {
          '5.cxd5': 'White exchanges.',
          '5...cxd5': 'Recapture.',
          '6.Qb3': 'White hits b7.',
          '6...Qc8': 'Defend it and keep the bishop on f5.',
        } },
      { id: 'e3-qb3', ch: 'Quiet 4.e3', name: '4.e3 Bf5 5.Qb3',
        pgn: '1.d4 d5 2.c4 c6 3.Nf3 Nf6 4.e3 Bf5 5.Qb3 Qb6',
        notes: {
          '5.Qb3': 'White hits b7 at once.',
          '5...Qb6': 'Offer a queen trade. If Qxb6, axb6 opens the a-file for your rook.',
        } },
      { id: 'e3-nc3-bd3', ch: 'Quiet 4.e3', name: '4.e3 Bf5 5.Nc3 e6 6.Bd3',
        pgn: '1.d4 d5 2.c4 c6 3.Nf3 Nf6 4.e3 Bf5 5.Nc3 e6 6.Bd3 Bxd3 7.Qxd3 Nbd7',
        notes: {
          '6.Bd3': 'White offers a trade.',
          '6...Bxd3': 'Take.',
          '7.Qxd3': 'White recaptures.',
          '7...Nbd7': 'Develop. Next ...Bb4 or ...Bd6, and castle.',
        } },
      { id: 'e3-nc3-qb3', ch: 'Quiet 4.e3', name: '4.e3 Bf5 5.Nc3 e6 6.Qb3',
        pgn: '1.d4 d5 2.c4 c6 3.Nf3 Nf6 4.e3 Bf5 5.Nc3 e6 6.Qb3 Qb6',
        notes: {
          '6.Qb3': 'White hits b7.',
          '6...Qb6': 'Offer the trade. After Qxb6 axb6 you have the a-file.',
        } },
      { id: 'e3-be2', ch: 'Quiet 4.e3', name: '4.e3 Bf5 5.Nc3 e6 6.Be2',
        pgn: '1.d4 d5 2.c4 c6 3.Nf3 Nf6 4.e3 Bf5 5.Nc3 e6 6.Be2 h6',
        notes: {
          '6.Be2': 'White plans Nh4 next.',
          '6...h6': 'Give your bishop h7. If Nh4, ...Bh7 and the bishop is safe.',
        } },
      { id: 'e3-nbd2', ch: 'Quiet 4.e3', name: '4.e3 Bf5 5.Nbd2',
        pgn: '1.d4 d5 2.c4 c6 3.Nf3 Nf6 4.e3 Bf5 5.Nbd2 e6',
        notes: {
          '5.Nbd2': 'White plans Nh4 to chase the bishop.',
          '5...e6': 'Solid. If Nh4, ...Bg6.',
        } },
      { id: 'nc3-e3', ch: 'Semi-Slav setup (4.e3 e6)', name: '3.Nc3 Nf6 4.e3',
        pgn: '1.d4 d5 2.c4 c6 3.Nc3 Nf6 4.e3 e6',
        notes: {
          '4.e3': 'Here ...Bf5 would leave b7 weak after Qb3.',
          '4...e6': 'So go for a Semi-Slav setup: ...Nbd7, ...Bd6 and castle, with ...dxc4 and ...b5 or ...e5 later.',
        } },
      { id: 'meran', ch: 'Semi-Slav setup (4.e3 e6)', name: 'Meran: 6.Bd3 dxc4',
        pgn: '1.d4 d5 2.c4 c6 3.Nc3 Nf6 4.e3 e6 5.Nf3 Nbd7 6.Bd3 dxc4 7.Bxc4 b5 8.Bd3 b4',
        notes: {
          '5.Nf3': 'White develops.',
          '5...Nbd7': 'Prepare ...dxc4 and ...b5, or ...e5.',
          '6.Bd3': 'White develops.',
          '6...dxc4': 'Take, so the bishop moves twice.',
          '7.Bxc4': 'White recaptures.',
          '7...b5': 'Gain space with tempo.',
          '8.Bd3': 'The bishop retreats.',
          '8...b4': 'Kick the knight off c3, then ...Bb7 and ...c5.',
        } },
      { id: 'anti-meran', ch: 'Semi-Slav setup (4.e3 e6)', name: 'Anti-Meran: 6.Qc2',
        pgn: '1.d4 d5 2.c4 c6 3.Nc3 Nf6 4.e3 e6 5.Nf3 Nbd7 6.Qc2 Bd6 7.Bd3 O-O 8.O-O dxc4',
        notes: {
          '6.Qc2': 'White prepares e4.',
          '6...Bd6': 'Develop and prepare ...e5.',
          '7.Bd3': 'White develops.',
          '7...O-O': 'Castle.',
          '8.O-O': 'White castles.',
          '8...dxc4': 'Take, then ...b5 or ...e5 to free your game.',
        } },
      { id: 'ss-be2', ch: 'Semi-Slav setup (4.e3 e6)', name: 'Semi-Slav: 6.Be2',
        pgn: '1.d4 d5 2.c4 c6 3.Nc3 Nf6 4.e3 e6 5.Nf3 Nbd7 6.Be2 Bd6',
        notes: {
          '6.Be2': 'A quieter bishop move.',
          '6...Bd6': 'Develop and aim for ...e5.',
        } },
      { id: 'ss-b3', ch: 'Semi-Slav setup (4.e3 e6)', name: 'Semi-Slav: 6.b3',
        pgn: '1.d4 d5 2.c4 c6 3.Nc3 Nf6 4.e3 e6 5.Nf3 Nbd7 6.b3 Bb4',
        notes: {
          '6.b3': 'White supports c4.',
          '6...Bb4': 'Pin the knight; ...Ne4 can follow.',
        } },
      { id: 'ss-qc2', ch: 'Semi-Slav setup (4.e3 e6)', name: 'Semi-Slav: 5.Qc2',
        pgn: '1.d4 d5 2.c4 c6 3.Nc3 Nf6 4.e3 e6 5.Qc2 Nbd7',
        notes: {
          '5.Qc2': 'White prepares e4 early.',
          '5...Nbd7': 'Develop. Next ...Bd6 and castle.',
        } },
      { id: 'ss-bd3', ch: 'Semi-Slav setup (4.e3 e6)', name: 'Semi-Slav: 5.Bd3',
        pgn: '1.d4 d5 2.c4 c6 3.Nc3 Nf6 4.e3 e6 5.Bd3 Nbd7 6.Nf3 dxc4 7.Bxc4 b5 8.Bd3 b4',
        notes: {
          '5.Bd3': 'White develops the bishop first.',
          '5...Nbd7': 'Develop.',
          '6.Nf3': 'This is the Meran position by another road.',
        } },
      { id: 'qc2', ch: 'Other Queen\'s Gambit tries', name: 'Early 4.Qc2',
        pgn: '1.d4 d5 2.c4 c6 3.Nf3 Nf6 4.Qc2 dxc4 5.Qxc4 Bf5',
        notes: {
          '4.Qc2': 'White guards c4 with the queen and stops ...Bf5.',
          '4...dxc4': 'Take anyway: the queen has to spend another move.',
          '5.Qxc4': 'White recaptures.',
          '5...Bf5': 'Now the bishop comes out with tempo ideas against c2. Next ...e6 and ...Nbd7.',
        } },
      { id: 'nc3-bg5', ch: 'Other Queen\'s Gambit tries', name: '3.Nc3 Nf6 4.Bg5',
        pgn: '1.d4 d5 2.c4 c6 3.Nc3 Nf6 4.Bg5 dxc4',
        notes: {
          '4.Bg5': 'White pins before playing Nf3.',
          '4...dxc4': 'Take: with e4 not covered, ...b5 holds the pawn.',
        } },
      { id: 'nc3-qc2', ch: 'Other Queen\'s Gambit tries', name: '3.Nc3 Nf6 4.Qc2',
        pgn: '1.d4 d5 2.c4 c6 3.Nc3 Nf6 4.Qc2 dxc4',
        notes: {
          '4.Qc2': 'White guards c4 with the queen.',
          '4...dxc4': 'Take anyway: the queen must move again to win it back.',
        } },
      { id: 'e3-3', ch: 'Other Queen\'s Gambit tries', name: '3.e3',
        pgn: '1.d4 d5 2.c4 c6 3.e3 Nf6 4.Nc3 e6',
        notes: {
          '3.e3': 'White blocks the c1 bishop early.',
          '3...Nf6': 'Develop.',
          '4.Nc3': 'This is the Semi-Slav setup.',
          '4...e6': 'Carry on as in the Semi-Slav chapter.',
        } },
      { id: 'qb3-3', ch: 'Other Queen\'s Gambit tries', name: '3.Qb3',
        pgn: '1.d4 d5 2.c4 c6 3.Qb3 dxc4',
        notes: {
          '3.Qb3': 'White hits d5 with the queen.',
          '3...dxc4': 'Take with tempo on the queen. After Qxc4, ...Bf5 or ...Nf6 with easy development.',
        } },
      { id: 'e4-3', ch: 'Other Queen\'s Gambit tries', name: '3.e4',
        pgn: '1.d4 d5 2.c4 c6 3.e4 dxe4',
        notes: {
          '3.e4': 'A gambit.',
          '3...dxe4': 'Take the pawn. White has no quick way to win it back.',
        } },
      { id: 'bf4-3', ch: 'Other Queen\'s Gambit tries', name: '3.Bf4',
        pgn: '1.d4 d5 2.c4 c6 3.Bf4 dxc4',
        notes: {
          '3.Bf4': 'White develops but leaves c4 loose.',
          '3...dxc4': 'Take: ...Qb6 can follow, hitting b2 and keeping the pawn.',
        } },
      { id: 'qb3-4', ch: 'Other Queen\'s Gambit tries', name: '3.Nf3 Nf6 4.Qb3',
        pgn: '1.d4 d5 2.c4 c6 3.Nf3 Nf6 4.Qb3 e6',
        notes: {
          '4.Qb3': 'White hits d5 and b7.',
          '4...e6': 'Hold d5 solidly. Here ...Bf5 would leave b7 loose.',
        } },
      { id: 'g3-4', ch: 'Other Queen\'s Gambit tries', name: '3.Nf3 Nf6 4.g3',
        pgn: '1.d4 d5 2.c4 c6 3.Nf3 Nf6 4.g3 Bf5',
        notes: {
          '4.g3': 'A Catalan-style setup.',
          '4...Bf5': 'The bishop comes out before ...e6, as always.',
        } },
      { id: 'qc2-g3', ch: 'Other Queen\'s Gambit tries', name: 'Early 4.Qc2: 6.g3',
        pgn: '1.d4 d5 2.c4 c6 3.Nf3 Nf6 4.Qc2 dxc4 5.Qxc4 Bf5 6.g3 e6',
        notes: {
          '6.g3': 'White plans a fianchetto.',
          '6...e6': 'Solid. Next ...Nbd7 and ...Be7, with ...Be4 to blunt the g2 bishop.',
        } },
      { id: 'qc2-ext', ch: 'Other Queen\'s Gambit tries', name: 'Early 4.Qc2: 6.Nc3',
        pgn: '1.d4 d5 2.c4 c6 3.Nf3 Nf6 4.Qc2 dxc4 5.Qxc4 Bf5 6.Nc3 Nbd7',
        notes: {
          '6.Nc3': 'White develops.',
          '6...Nbd7': 'Develop. Next ...e6 and ...Be7 or ...Bd6.',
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
      { id: 'london-qb3', ch: 'Systems without c4', name: 'London: 6.Qb3',
        pgn: '1.d4 d5 2.Bf4 Nf6 3.e3 c5 4.c3 Nc6 5.Nd2 Bf5 6.Qb3 Qc8',
        notes: {
          '6.Qb3': 'White hits b7.',
          '6...Qc8': 'Defend it. Next ...e6 and ...Be7.',
        } },
      { id: 'london-ngf3', ch: 'Systems without c4', name: 'London: 6.Ngf3',
        pgn: '1.d4 d5 2.Bf4 Nf6 3.e3 c5 4.c3 Nc6 5.Nd2 Bf5 6.Ngf3 Qb6',
        notes: {
          '6.Ngf3': 'White develops.',
          '6...Qb6': 'Hit b2, which the London bishop left behind.',
        } },
      { id: 'london-nf3', ch: 'Systems without c4', name: 'London: 4.Nf3',
        pgn: '1.d4 d5 2.Bf4 Nf6 3.e3 c5 4.Nf3 Nc6 5.c3 Nh5',
        notes: {
          '4.Nf3': 'White develops the king\'s knight.',
          '4...Nc6': 'More pressure on d4.',
          '5.c3': 'White supports d4.',
          '5...Nh5': 'Chase the London bishop. If it can\'t get to safety, ...Nxf4 takes White\'s best piece.',
        } },
      { id: 'london-nd2', ch: 'Systems without c4', name: 'London: 4.Nd2',
        pgn: '1.d4 d5 2.Bf4 Nf6 3.e3 c5 4.Nd2 Nc6 5.c3 Bf5',
        notes: {
          '4.Nd2': 'White develops before c3.',
          '4...Nc6': 'More pressure on d4.',
          '5.c3': 'The same position as 4.c3 Nc6 5.Nd2.',
        } },
      { id: 'colle-nf3', ch: 'Systems without c4', name: 'Colle: 6.Nf3',
        pgn: '1.d4 d5 2.e3 Nf6 3.Bd3 c5 4.c3 Nc6 5.f4 Bg4 6.Nf3 e6',
        notes: {
          '6.Nf3': 'White develops.',
          '6...e6': 'Solid. Next ...Bd6 and castle. White\'s e4 square is weak.',
        } },
      { id: 'colle-nd2', ch: 'Systems without c4', name: 'Colle: 5.Nd2',
        pgn: '1.d4 d5 2.e3 Nf6 3.Bd3 c5 4.c3 Nc6 5.Nd2 e5',
        notes: {
          '5.Nd2': 'White develops slowly.',
          '5...e5': 'Take the centre while White is passive.',
        } },
      { id: 'nf3-e3', ch: 'Systems without c4', name: '2.Nf3 Nf6 3.e3',
        pgn: '1.d4 d5 2.Nf3 Nf6 3.e3 c5 4.Bd3 Nc6 5.c3 Bg4',
        notes: {
          '3.e3': 'A Colle setup.',
          '3...c5': 'Hit d4, as against the Colle.',
          '4.Bd3': 'White develops.',
          '4...Nc6': 'More pressure on d4.',
          '5.c3': 'White supports d4.',
          '5...Bg4': 'Bishop out before ...e6.',
        } },
      { id: 'nf3-bg5', ch: 'Systems without c4', name: '2.Nf3 Nf6 3.Bg5',
        pgn: '1.d4 d5 2.Nf3 Nf6 3.Bg5 Ne4',
        notes: {
          '3.Bg5': 'White pins the knight.',
          '3...Ne4': 'Hit the bishop at once.',
        } },
      { id: 'bg5-2', ch: 'Systems without c4', name: '2.Bg5',
        pgn: '1.d4 d5 2.Bg5 h6',
        notes: {
          '2.Bg5': 'White develops the bishop early.',
          '2...h6': 'Ask the bishop at once. If Bh4, ...c6 and ...Qb6 hits b2.',
        } },
      { id: 'nc3-2', ch: 'Systems without c4', name: '2.Nc3 (Veresov)',
        pgn: '1.d4 d5 2.Nc3 Nf6 3.Bg5 h6',
        notes: {
          '2.Nc3': 'The knight blocks the c-pawn.',
          '2...Nf6': 'Develop.',
          '3.Bg5': 'White pins.',
          '3...h6': 'Ask the bishop. If Bxf6, ...exf6 gives you two bishops.',
        } },
      { id: 'g3-2', ch: 'Systems without c4', name: '2.g3',
        pgn: '1.d4 d5 2.g3 Bf5',
        notes: {
          '2.g3': 'White plans a fianchetto.',
          '2...Bf5': 'Get the bishop out before ...e6.',
        } },
      { id: 'e4-2', ch: 'Systems without c4', name: '2.e4 gambit',
        pgn: '1.d4 d5 2.e4 dxe4',
        notes: {
          '2.e4': 'A gambit (the Blackmar-Diemer).',
          '2...dxe4': 'Take the pawn. Next ...Nf6 and ...Bf5 or ...e5.',
        } },
    ],
  };
  const VSLONDON = {
    id: 'vslondon', name: 'Beat the London', color: 'b', sig: ['d5', 'c5'],
    match: ['1.d4 d5 2.Bf4', '1.d4 d5 2.Nf3 Nf6 3.Bf4'],
    tag: 'An active answer to the London System: hit d4 early and go after White\'s best bishop.',
    intro: 'Against 1.d4 and 2.Bf4 you play 2...c5 at once, before White\'s pyramid of pawns (e3, c3, d4) is ready. Then ...Nc6, ...Nf6 and the key move ...Qb6, hitting b2, which the London bishop has left without a guard. When White guards b2, chase the f4 bishop with ...Nh5 and win the bishop pair. Many natural White moves (Nbd2, Qd1) simply drop the b2 pawn. Each line below covers one of White\'s replies; the traps show the most common ways White goes wrong.',
    ideas: [
      ['Hit d4 before c3', 'Play ...c5 on move 2. With pressure on d4 straight away, White can\'t set up the London on autopilot.'],
      ['...Qb6 against b2', 'The f4 bishop has left b2 without a guard. ...Qb6 makes White spend a move on it, and natural moves like Nbd2 drop the pawn.'],
      ['Chase the London bishop', 'Once b2 is guarded, ...Nh5 hits the f4 bishop, White\'s best piece. Taking it gives you the bishop pair.'],
      ['...c4 for space', 'When White\'s queen comes to b3, ...c4 kicks it away, gains queenside space and keeps White\'s bishop off d3.'],
      ['Bishop out before ...e6', 'As in the Slav, get the c8 bishop to f5 or g4 before ...e6.'],
    ],
    lines: [
      { id: 'main', ch: 'Main line (4.Nf3 and 5.c3)', name: 'Main line: ...Qb6 and ...c4',
        pgn: '1.d4 d5 2.Bf4 c5 3.e3 Nc6 4.Nf3 Nf6 5.c3 Qb6 6.Qb3 c4 7.Qc2 Bf5 8.Qc1 e6 9.Nbd2 Nh5 10.Be5 f6 11.Bg3 g5 12.b3 cxb3',
        notes: {
          '1...d5': 'Take your share of the centre.',
          '2.Bf4': 'The London System: the bishop comes out before e3.',
          '2...c5': 'The sharpest answer to the London: hit d4 before White\'s pyramid (e3 and c3) is ready.',
          '3.e3': 'The usual London move, backing up d4.',
          '3...Nc6': 'More pressure on d4.',
          '4...Nf6': 'Develop. ...Qb6 and ...Bf5 or ...Bg4 are kept in reserve.',
          '5.c3': 'The pyramid is complete: c3 and e3 hold d4.',
          '5...Qb6': 'The key idea against the London: hit b2, which the f4 bishop no longer guards.',
          '6.Qb3': 'White offers a queen trade.',
          '6...c4': 'Kick the queen away. The c4 pawn takes queenside space and keeps White\'s bishop off d3.',
          '7.Qc2': 'The queen guards b2 and eyes f5.',
          '7...Bf5': 'Hit the queen. Qxf5 is impossible: it leaves b2 and the rook on a1 hanging.',
          '8.Qc1': 'Back to c1, guarding b2.',
          '8...e6': 'Now ...e6 is fine: your bishop is already outside the pawn chain.',
          '9...Nh5': 'Go after the London bishop, White\'s best piece.',
          '10...f6': 'Chase the bishop again: it can\'t stay in the centre.',
          '11...g5': 'Kingside space. ...Nxg3 is always there, and ...g4 can kick the f3 knight.',
          '12.b3': 'White hits c4 to break up your queenside.',
          '12...cxb3': 'Take: the c-file opens for you and White\'s queenside is loose.'
        } },
      { id: 'main-bg5', ch: 'Main line (4.Nf3 and 5.c3)', name: 'Main line: 10.Bg5',
        pgn: '1.d4 d5 2.Bf4 c5 3.e3 Nc6 4.Nf3 Nf6 5.c3 Qb6 6.Qb3 c4 7.Qc2 Bf5 8.Qc1 e6 9.Nbd2 Nh5 10.Bg5 f6',
        notes: {
          '10...f6': 'Hit the bishop again. It has to give way, and ...g5 and ...Nxg3 follow, winning the bishop pair.'
        } },
      { id: 'main-be2', ch: 'Main line (4.Nf3 and 5.c3)', name: 'Main line: 10.Be2',
        pgn: '1.d4 d5 2.Bf4 c5 3.e3 Nc6 4.Nf3 Nf6 5.c3 Qb6 6.Qb3 c4 7.Qc2 Bf5 8.Qc1 e6 9.Nbd2 Nh5 10.Be2 Nxf4 11.exf4 Bd6 12.O-O O-O',
        notes: {
          '10...Nxf4': 'Take the London bishop: the bishop pair is yours and White\'s pawns are doubled.',
          '11...Bd6': 'Aim at f4, the weak spot in White\'s structure.',
          '12...O-O': 'Castle. Black has the two bishops and an easy game.'
        } },
      { id: 'main-9be2', ch: 'Main line (4.Nf3 and 5.c3)', name: 'Main line: 9.Be2',
        pgn: '1.d4 d5 2.Bf4 c5 3.e3 Nc6 4.Nf3 Nf6 5.c3 Qb6 6.Qb3 c4 7.Qc2 Bf5 8.Qc1 e6 9.Be2 Nh5 10.Bg3 Nxg3 11.hxg3 Be7 12.Nbd2 h5',
        notes: {
          '9...Nh5': 'Same idea as always: chase the London bishop.',
          '10...Nxg3': 'Take it: the bishop pair is yours.',
          '11...Be7': 'Develop. Don\'t castle short into the open h-file yet.',
          '12...h5': 'Stop g4 and keep the h-file closed. Your king can wait in the centre.'
        } },
      { id: 'main-9nh4', ch: 'Main line (4.Nf3 and 5.c3)', name: 'Main line: 9.Nh4',
        pgn: '1.d4 d5 2.Bf4 c5 3.e3 Nc6 4.Nf3 Nf6 5.c3 Qb6 6.Qb3 c4 7.Qc2 Bf5 8.Qc1 e6 9.Nh4 Be4 10.Nd2 Be7 11.Nhf3 Bf5 12.Be2 O-O',
        notes: {
          '9...Be4': 'Step aside: on e4 the bishop is safe from the knight and blocks f3.',
          '10...Be7': 'Develop and get ready to castle.',
          '11...Bf5': 'The knight has gone back, so the bishop returns to its best diagonal.',
          '12...O-O': 'Castle. Black is comfortable, with space on the queenside.'
        } },
      { id: 'main-8qd1', ch: 'Main line (4.Nf3 and 5.c3)', name: 'Main line: 8.Qd1?! drops b2',
        pgn: '1.d4 d5 2.Bf4 c5 3.e3 Nc6 4.Nf3 Nf6 5.c3 Qb6 6.Qb3 c4 7.Qc2 Bf5 8.Qd1 Qxb2 9.Nbd2 e6 10.e4 Bxe4 11.Rc1 Ba3',
        notes: {
          '8.Qd1': 'A mistake: the queen leaves b2 without a guard.',
          '8...Qxb2': 'Take the pawn. Your queen is safe there and hits c3.',
          '9...e6': 'Develop and open the f8 bishop.',
          '10...Bxe4': 'Another pawn: e4 was defended only once.',
          '11...Ba3': 'Hit the rook. Black is two pawns up and the queenside is yours.'
        } },
      { id: 'qtrade', ch: 'Main line (4.Nf3 and 5.c3)', name: 'White trades queens on b6',
        pgn: '1.d4 d5 2.Bf4 c5 3.e3 Nc6 4.Nf3 Nf6 5.c3 Qb6 6.Qb3 c4 7.Qxb6 axb6 8.Nbd2 h6 9.Be2 Bf5 10.a3 e6 11.h3 b5',
        notes: {
          '7...axb6': 'Take toward the centre: the a-file opens for your rook.',
          '8...h6': 'Make room for the bishop on h7, so Nh4 can\'t trade it off.',
          '9...Bf5': 'Bishop out, with h7 as a retreat.',
          '10...e6': 'Now ...e6, with the bishop outside the chain.',
          '11...b5': 'Queenside space: ...b4 next opens lines where you are stronger.'
        } },
      { id: 'qtrade-na3', ch: 'Main line (4.Nf3 and 5.c3)', name: 'Queen trade, then 8.Na3',
        pgn: '1.d4 d5 2.Bf4 c5 3.e3 Nc6 4.Nf3 Nf6 5.c3 Qb6 6.Qb3 c4 7.Qxb6 axb6 8.Na3 Bf5 9.Ne5 e6 10.Nb5 Ra5 11.Nc7+ Ke7',
        notes: {
          '8...Bf5': 'Develop. The knight on a3 is heading for b5.',
          '9...e6': 'Solid: d5 is firm and the f8 bishop is free.',
          '10...Ra5': 'Take the rook out of the Nc7 fork and hit the knight on b5.',
          '11...Ke7': 'With queens off, the king is safe on e7. The knight on c7 is far from home.'
        } },
      { id: '7qd1', ch: 'Main line (4.Nf3 and 5.c3)', name: '7.Qd1?! drops b2',
        pgn: '1.d4 d5 2.Bf4 c5 3.e3 Nc6 4.Nf3 Nf6 5.c3 Qb6 6.Qb3 c4 7.Qd1 Qxb2 8.Nbd2 Bf5 9.Be2 e6 10.O-O Qxc3',
        notes: {
          '7.Qd1': 'A mistake: b2 is left hanging.',
          '7...Qxb2': 'Take the free pawn.',
          '8...Bf5': 'Develop, with an eye on c2 and b1.',
          '9...e6': 'Open the f8 bishop and get ready to castle.',
          '10...Qxc3': 'A second pawn. Black is two pawns up.'
        } },
      { id: '6qc2', ch: 'Main line (4.Nf3 and 5.c3)', name: '6.Qc2 guards b2',
        pgn: '1.d4 d5 2.Bf4 c5 3.e3 Nc6 4.Nf3 Nf6 5.c3 Qb6 6.Qc2 Nh5 7.Be5 f6 8.dxc5 Qxc5 9.Bd4 Qa5',
        notes: {
          '6.Qc2': 'White guards b2 with the queen.',
          '6...Nh5': 'With b2 guarded, go after the London bishop.',
          '7...f6': 'Chase it again.',
          '8...Qxc5': 'Take back. The bishop on e5 is still attacked.',
          '9...Qa5': 'Step aside: the queen stays active and watches the queenside.'
        } },
      { id: '6qc1', ch: 'Main line (4.Nf3 and 5.c3)', name: '6.Qc1 guards b2',
        pgn: '1.d4 d5 2.Bf4 c5 3.e3 Nc6 4.Nf3 Nf6 5.c3 Qb6 6.Qc1 Nh5 7.Be5 f6 8.dxc5 Qxc5 9.b4 Qb6',
        notes: {
          '6.Qc1': 'White guards b2 from c1.',
          '6...Nh5': 'With b2 guarded, go after the London bishop.',
          '7...f6': 'Chase it again.',
          '8...Qxc5': 'Take back. The bishop on e5 is still attacked.',
          '9...Qb6': 'Back to b6, out of the pawn\'s way, eyeing f2 and e3.'
        } },
      { id: '6b3', ch: 'Main line (4.Nf3 and 5.c3)', name: '6.b3',
        pgn: '1.d4 d5 2.Bf4 c5 3.e3 Nc6 4.Nf3 Nf6 5.c3 Qb6 6.b3 Bg4 7.dxc5 Qxc5 8.Be2 e6 9.h3 Bxf3',
        notes: {
          '6...Bg4': 'b3 has loosened c3: pin the knight and keep pressing d4.',
          '7...Qxc5': 'Take back. White\'s queenside is loose after b3.',
          '8...e6': 'Open the bishop and get ready to castle.',
          '9...Bxf3': 'Trade before the bishop gets chased. Next ...Bd6 or ...Be7 and castle.'
        } },
      { id: '6nbd2', ch: 'Main line (4.Nf3 and 5.c3)', name: '6.Nbd2?! drops b2',
        pgn: '1.d4 d5 2.Bf4 c5 3.e3 Nc6 4.Nf3 Nf6 5.c3 Qb6 6.Nbd2 Qxb2 7.Rb1 Qxc3 8.Bb5 e6 9.O-O Bd7',
        notes: {
          '6.Nbd2': 'Natural, but it drops b2.',
          '6...Qxb2': 'Take it. White gets some play, but you are a pawn up.',
          '7...Qxc3': 'A second pawn. The queen comes home later via a5 or b4.',
          '8...e6': 'Open the bishop and get ready to castle.',
          '9...Bd7': 'Break the pin on c6. Black is two pawns up.'
        } },
      { id: '5nbd2', ch: 'Other fifth moves', name: '5.Nbd2',
        pgn: '1.d4 d5 2.Bf4 c5 3.e3 Nc6 4.Nf3 Nf6 5.Nbd2 Qb6 6.dxc5 Qxb2 7.Rb1 Qc3 8.Bb5 e6',
        notes: {
          '5...Qb6': 'The usual hit on b2.',
          '6...Qxb2': 'Take: the pawn on c5 can be won back later.',
          '7...Qc3': 'Out of the rook\'s way, watching the d2 knight.',
          '8...e6': 'Open the bishop to win back c5. You are comfortable.'
        } },
      { id: '5bb5', ch: 'Other fifth moves', name: '5.Bb5',
        pgn: '1.d4 d5 2.Bf4 c5 3.e3 Nc6 4.Nf3 Nf6 5.Bb5 Qa5+ 6.Nc3 Ne4 7.O-O Nxc3 8.Bxc6+ bxc6',
        notes: {
          '5...Qa5+': 'A check that also hits the bishop on b5.',
          '6...Ne4': 'Pile up on the pinned knight on c3.',
          '7...Nxc3': 'Take it: White\'s queenside pawns get split.',
          '8...bxc6': 'Take back toward the centre. You have the two bishops, and White\'s pawns are damaged too.'
        } },
      { id: '5bd3', ch: 'Other fifth moves', name: '5.Bd3',
        pgn: '1.d4 d5 2.Bf4 c5 3.e3 Nc6 4.Nf3 Nf6 5.Bd3 Bg4 6.c3 Qb6 7.b3 e6 8.h3 Bh5',
        notes: {
          '5...Bg4': 'Develop with a pin, before ...e6 shuts the bishop in.',
          '6...Qb6': 'The usual hit on b2.',
          '7...e6': 'Open the bishop and get ready to castle.',
          '8...Bh5': 'Keep the pin.'
        } },
      { id: '5be2', ch: 'Other fifth moves', name: '5.Be2',
        pgn: '1.d4 d5 2.Bf4 c5 3.e3 Nc6 4.Nf3 Nf6 5.Be2 cxd4 6.exd4 Qb6 7.Nc3 Bg4 8.Na4 Qd8',
        notes: {
          '5...cxd4': 'Open the c-file and make White decide about d4.',
          '6...Qb6': 'Hit b2 and d4 at once.',
          '7...Bg4': 'More pressure on d4 by pinning one of its defenders.',
          '8...Qd8': 'Back to safety. White\'s knight on a4 is offside.'
        } },
      { id: '5dxc5', ch: 'Other fifth moves', name: '5.dxc5',
        pgn: '1.d4 d5 2.Bf4 c5 3.e3 Nc6 4.Nf3 Nf6 5.dxc5 e6 6.c4 Bxc5 7.Be2 Qb6 8.Nc3 dxc4',
        notes: {
          '5...e6': 'Open the f8 bishop: c5 is won back next.',
          '6...Bxc5': 'Pawn back, bishop active.',
          '7...Qb6': 'Hit b2, and line up on f2 with the c5 bishop.',
          '8...dxc4': 'Take: White\'s bishop has to spend a move on c4.'
        } },
      { id: '5nc3', ch: 'Other fifth moves', name: '5.Nc3',
        pgn: '1.d4 d5 2.Bf4 c5 3.e3 Nc6 4.Nf3 Nf6 5.Nc3 Bg4 6.Bb5 e6 7.h3 cxd4 8.exd4 Bxf3',
        notes: {
          '5...Bg4': 'Pin the knight before ...e6.',
          '6...e6': 'Open the bishop. c6 is well guarded.',
          '7...cxd4': 'Exchange in the centre before deciding about the bishop.',
          '8...Bxf3': 'Trade: d4 loses a defender.'
        } },
      { id: '5h3', ch: 'Other fifth moves', name: '5.h3',
        pgn: '1.d4 d5 2.Bf4 c5 3.e3 Nc6 4.Nf3 Nf6 5.h3 Qb6 6.Nc3 c4 7.Qc1 Qa5 8.Be2 Bf5',
        notes: {
          '5...Qb6': 'The usual hit on b2.',
          '6...c4': 'Don\'t grab b2 yet (Nb5 or Rb1 would give White play). Take queenside space instead.',
          '7...Qa5': 'Pin the knight: ...Bb4 and ...Ne4 can follow.',
          '8...Bf5': 'Bishop out before ...e6.'
        } },
      { id: '5ne5', ch: 'Other fifth moves', name: '5.Ne5',
        pgn: '1.d4 d5 2.Bf4 c5 3.e3 Nc6 4.Nf3 Nf6 5.Ne5 e6 6.Bb5 Qa5+ 7.Nc3 Bd7 8.Nxd7 Nxd7',
        notes: {
          '5...e6': 'Solid: open the bishop and keep d5 firm.',
          '6...Qa5+': 'Check, so the knight blocks on c3 and gets pinned.',
          '7...Bd7': 'Break the pin on c6.',
          '8...Nxd7': 'Take back. White\'s e5 knight is gone and you are comfortable.'
        } },
      { id: '5c4', ch: 'Other fifth moves', name: '5.c4',
        pgn: '1.d4 d5 2.Bf4 c5 3.e3 Nc6 4.Nf3 Nf6 5.c4 Bg4 6.Be2 dxc4 7.h3 Bxf3 8.Bxf3 cxd4',
        notes: {
          '5...Bg4': 'Pin the knight that defends d4.',
          '6...dxc4': 'Grab c4: now d4 is weak.',
          '7...Bxf3': 'Remove a defender of d4.',
          '8...cxd4': 'Strike again in the centre while White\'s king is still in the middle.'
        } },
      { id: '4c3', ch: '4.c3 and 3.c3', name: '4.c3 Qb6 5.Qb3 c4 6.Qc2',
        pgn: '1.d4 d5 2.Bf4 c5 3.e3 Nc6 4.c3 Qb6 5.Qb3 c4 6.Qc2 e5 7.dxe5 Bf5 8.Qc1 g5 9.Bxg5 Nxe5',
        notes: {
          '4...Qb6': 'Hit b2 straight away, before White\'s knight reaches f3.',
          '5...c4': 'Kick the queen off b3.',
          '6...e5': 'Strike in the centre at once: with White\'s knight still on g1 the break is strong.',
          '7...Bf5': 'Hit the queen with tempo. The e5 pawn can be won back.',
          '8...g5': 'Attack the bishop. If Bxg5, the e5 pawn falls and your pieces become very active.',
          '9...Nxe5': 'The knight lands in the centre. You are a pawn down for now, but your lead in development gives strong play.'
        } },
      { id: '4c3-qxb6', ch: '4.c3 and 3.c3', name: '4.c3: White trades queens',
        pgn: '1.d4 d5 2.Bf4 c5 3.e3 Nc6 4.c3 Qb6 5.Qb3 c4 6.Qxb6 axb6 7.Be2 Nf6 8.a3 Bf5 9.Nf3 e6',
        notes: {
          '6...axb6': 'Take toward the centre: the a-file opens.',
          '7...Nf6': 'Develop.',
          '8...Bf5': 'Bishop out before ...e6.',
          '9...e6': 'Solid. Queenside space is yours: ...b5 and ...b4 later.'
        } },
      { id: '4c3-qd1', ch: '4.c3 and 3.c3', name: '4.c3: 6.Qd1',
        pgn: '1.d4 d5 2.Bf4 c5 3.e3 Nc6 4.c3 Qb6 5.Qb3 c4 6.Qd1 Qxb2 7.Nd2 Qxc3 8.Be2 Nf6 9.h4 Bf5',
        notes: {
          '6.Qd1': 'A mistake: b2 is left unguarded.',
          '6...Qxb2': 'Take the pawn.',
          '7...Qxc3': 'And another.',
          '8...Nf6': 'Develop: the queen has done enough.',
          '9...Bf5': 'Bishop out. Black is two pawns up.'
        } },
      { id: '4c3-qc2', ch: '4.c3 and 3.c3', name: '4.c3 Qb6 5.Qc2',
        pgn: '1.d4 d5 2.Bf4 c5 3.e3 Nc6 4.c3 Qb6 5.Qc2 Nf6 6.Nf3 Nh5 7.Be5 f6 8.dxc5 Qxc5',
        notes: {
          '5...Nf6': 'Develop. ...Nh5 to chase the bishop comes next.'
        } },
      { id: '4c3-qc1', ch: '4.c3 and 3.c3', name: '4.c3 Qb6 5.Qc1',
        pgn: '1.d4 d5 2.Bf4 c5 3.e3 Nc6 4.c3 Qb6 5.Qc1 Nf6 6.Nf3 Nh5 7.Be5 f6 8.dxc5 Qxc5',
        notes: {
          '5...Nf6': 'Develop. ...Nh5 to chase the bishop comes next.'
        } },
      { id: '4c3-b3', ch: '4.c3 and 3.c3', name: '4.c3 Qb6 5.b3',
        pgn: '1.d4 d5 2.Bf4 c5 3.e3 Nc6 4.c3 Qb6 5.b3 Nf6 6.Nf3 Bg4 7.dxc5 Qxc5 8.Be2 e6',
        notes: {
          '5...Nf6': 'Develop. b3 has loosened c3, a target for ...Bg4 and ...Qa5 later.'
        } },
      { id: '4c3-nd2', ch: '4.c3 and 3.c3', name: '4.c3 Qb6 5.Nd2?! drops b2',
        pgn: '1.d4 d5 2.Bf4 c5 3.e3 Nc6 4.c3 Qb6 5.Nd2 Qxb2 6.Rb1 Qxc3 7.Bb5 Bd7 8.Ba4 b6',
        notes: {
          '5.Nd2': 'Natural, but it drops b2.',
          '5...Qxb2': 'Take it: b2 has no defender.',
          '6...Qxc3': 'A second pawn.',
          '7...Bd7': 'Break the pin on c6.',
          '8...b6': 'Firm up the queenside: c5 is covered. Black is two pawns up.'
        } },
      { id: '3c3', ch: '4.c3 and 3.c3', name: '3.c3',
        pgn: '1.d4 d5 2.Bf4 c5 3.c3 Nc6 4.e3 Qb6 5.Qc2 Nf6 6.Nf3 Nh5',
        notes: {
          '3...Nc6': 'Develop and press d4.'
        } },
      { id: '3c3-nf3', ch: '4.c3 and 3.c3', name: '3.c3 Nc6 4.Nf3',
        pgn: '1.d4 d5 2.Bf4 c5 3.c3 Nc6 4.Nf3 Qb6 5.Qb3 c4 6.Qc2 Bf5',
        notes: {
          '4...Qb6': 'Hit b2.',
          '5...c4': 'Kick the queen away.',
          '6...Bf5': 'Hit the queen again with a developing move.'
        } },
      { id: '3c3-nd2', ch: '4.c3 and 3.c3', name: '3.c3 Nc6 4.Nd2',
        pgn: '1.d4 d5 2.Bf4 c5 3.c3 Nc6 4.Nd2 cxd4 5.cxd4 Nxd4 6.e4 dxe4 7.Ne2 Nc6',
        notes: {
          '4...cxd4': 'Exchange: after cxd4 the d4 pawn is weak.',
          '5...Nxd4': 'Win the pawn: the knight on d2 blocks the queen from defending it.',
          '6...dxe4': 'Another pawn.',
          '7...Nc6': 'Step away from the knight. Black is two pawns up.'
        } },
      { id: '3c3-dxc5', ch: '4.c3 and 3.c3', name: '3.c3 Nc6 4.dxc5',
        pgn: '1.d4 d5 2.Bf4 c5 3.c3 Nc6 4.dxc5 e5 5.Bg3 Bxc5 6.e4 Nf6 7.exd5 Nxd5',
        notes: {
          '4...e5': 'Take the centre with a hit on the bishop.',
          '5...Bxc5': 'Pawn back, bishop active.',
          '6...Nf6': 'Develop, hitting e4.',
          '7...Nxd5': 'Take back: you lead in development.'
        } },
      { id: '4nd2', ch: 'Other fourth moves', name: '4.Nd2',
        pgn: '1.d4 d5 2.Bf4 c5 3.e3 Nc6 4.Nd2 cxd4 5.exd4 Nxd4 6.Ngf3 Nc6 7.Bb5 e6',
        notes: {
          '4...cxd4': 'Exchange now.',
          '5...Nxd4': 'Win the pawn: the knight on d2 blocks the queen from defending it.',
          '6...Nc6': 'Step back from the knight. A clean pawn up.',
          '7...e6': 'Calm: open the bishop and castle. The pin on c6 is not dangerous.'
        } },
      { id: '4nc3', ch: 'Other fourth moves', name: '4.Nc3',
        pgn: '1.d4 d5 2.Bf4 c5 3.e3 Nc6 4.Nc3 a6 5.Nf3 Bg4 6.h3 cxd4 7.exd4 Bh5',
        notes: {
          '4...a6': 'Keep White\'s knight and bishop off b5.',
          '5...Bg4': 'Pin the knight before ...e6.',
          '6...cxd4': 'Exchange first.',
          '7...Bh5': 'Keep the pin.'
        } },
      { id: '4bb5', ch: 'Other fourth moves', name: '4.Bb5',
        pgn: '1.d4 d5 2.Bf4 c5 3.e3 Nc6 4.Bb5 cxd4 5.exd4 Qa5+ 6.Nc3 Nf6 7.h3 Ne4',
        notes: {
          '4...cxd4': 'Exchange first.',
          '5...Qa5+': 'A check that also hits the bishop on b5.',
          '6...Nf6': 'Develop. ...Ne4 on the pinned knight comes next.',
          '7...Ne4': 'Pile up on c3.'
        } },
      { id: '4dxc5', ch: 'Other fourth moves', name: '4.dxc5',
        pgn: '1.d4 d5 2.Bf4 c5 3.e3 Nc6 4.dxc5 e5 5.Bg3 Bxc5 6.Nf3 e4 7.Nd4 Nxd4',
        notes: {
          '4...e5': 'Take the centre with a hit on the bishop.',
          '5...Bxc5': 'Pawn back.',
          '6...e4': 'Kick the knight off f3.',
          '7...Nxd4': 'Trade off the centralised knight. Black has more space.'
        } },
      { id: '4bd3', ch: 'Other fourth moves', name: '4.Bd3',
        pgn: '1.d4 d5 2.Bf4 c5 3.e3 Nc6 4.Bd3 cxd4 5.exd4 Nxd4 6.Nf3 Nc6 7.O-O Nf6',
        notes: {
          '4...cxd4': 'Exchange now.',
          '5...Nxd4': 'Take: the bishop on d3 blocks the queen from defending d4.',
          '6...Nc6': 'Back to safety. White has some development for the pawn.',
          '7...Nf6': 'Develop and get ready to castle.'
        } },
      { id: '4be2', ch: 'Other fourth moves', name: '4.Be2',
        pgn: '1.d4 d5 2.Bf4 c5 3.e3 Nc6 4.Be2 Nf6 5.Nf3 cxd4 6.exd4 Qb6 7.Nc3 Bg4',
        notes: {
          '4...Nf6': 'Develop.'
        } },
      { id: '3dxc5-nf3', ch: 'Other third moves', name: '3.dxc5 e6 4.Nf3',
        pgn: '1.d4 d5 2.Bf4 c5 3.dxc5 e6 4.Nf3 Nf6 5.e3 Nc6 6.c4 Bxc5 7.Be2 Qb6',
        notes: {
          '3...e6': 'Open the bishop so it can take back on c5.',
          '4...Nf6': 'Develop.',
          '5...Nc6': 'Develop. ...Bxc5 next.'
        } },
      { id: '3dxc5-e4', ch: 'Other third moves', name: '3.dxc5 e6 4.e4',
        pgn: '1.d4 d5 2.Bf4 c5 3.dxc5 e6 4.e4 Nc6 5.exd5 exd5 6.Nc3 Nf6 7.Nb5 Bxc5',
        notes: {
          '4...Nc6': 'Develop. No need to take on e4.',
          '5...exd5': 'Take back: open lines for your pieces.',
          '6...Nf6': 'Develop.',
          '7...Bxc5': 'Pawn back. Nc7+ isn\'t a threat: your queen covers c7.'
        } },
      { id: '3dxc5-e3', ch: 'Other third moves', name: '3.dxc5 e6 4.e3',
        pgn: '1.d4 d5 2.Bf4 c5 3.dxc5 e6 4.e3 Nf6 5.b4 Nc6 6.c3 a5 7.Bb5 axb4',
        notes: {
          '4...Nf6': 'Develop.',
          '5...Nc6': 'Develop and hit b4.',
          '6...a5': 'Undermine the pawns holding c5.',
          '7...axb4': 'Open the a-file for your rook.'
        } },
      { id: '3e4', ch: 'Other third moves', name: '3.e4',
        pgn: '1.d4 d5 2.Bf4 c5 3.e4 dxe4 4.d5 Nf6 5.Nc3 a6 6.Qe2 g6',
        notes: {
          '3...dxe4': 'Take the pawn.',
          '4...Nf6': 'Defend e4 with a developing move.',
          '5...a6': 'Keep the knight off b5.',
          '6...g6': 'Fianchetto: the bishop on g7 will hit the long diagonal.'
        } },
      { id: '3nc3', ch: 'Other third moves', name: '3.Nc3',
        pgn: '1.d4 d5 2.Bf4 c5 3.Nc3 Nf6 4.e3 cxd4 5.exd4 a6',
        notes: {
          '3...Nf6': 'Develop.',
          '4...cxd4': 'Exchange in the centre.',
          '5...a6': 'Keep the knight and bishop off b5.'
        } },
      { id: '3nf3', ch: 'Other third moves', name: '3.Nf3',
        pgn: '1.d4 d5 2.Bf4 c5 3.Nf3 Nc6 4.e3 Nf6',
        notes: {
          '3...Nc6': 'Develop. After 4.e3 Nf6 you are back in the main line.'
        } },
      { id: '3nf3-c3', ch: 'Other third moves', name: '3.Nf3 Nc6 4.c3',
        pgn: '1.d4 d5 2.Bf4 c5 3.Nf3 Nc6 4.c3 Qb6 5.Qb3 c4',
        notes: {

        } },
      { id: '3nf3-dxc5', ch: 'Other third moves', name: '3.Nf3 Nc6 4.dxc5',
        pgn: '1.d4 d5 2.Bf4 c5 3.Nf3 Nc6 4.dxc5 Nf6 5.e3 e6 6.c4 Bxc5 7.Be2 Qb6',
        notes: {
          '4...Nf6': 'Develop: ...e6 and ...Bxc5 come next.'
        } },
      { id: '3c4', ch: 'Other third moves', name: '3.c4',
        pgn: '1.d4 d5 2.Bf4 c5 3.c4 cxd4 4.Nf3 Nf6 5.Nxd4 Nbd7 6.cxd5 Nxd5',
        notes: {
          '3...cxd4': 'Take: White\'s centre is gone.',
          '4...Nf6': 'Develop. White has to spend time winning d4 back.',
          '5...Nbd7': 'Develop; ...e5 can come later.',
          '6...Nxd5': 'Take back: an open, equal game.'
        } },
      { id: '2nf3', ch: 'London move orders and other second moves', name: '2.Nf3 Nf6 3.Bf4',
        pgn: '1.d4 d5 2.Nf3 Nf6 3.Bf4 c5 4.e3 Nc6',
        notes: {
          '2...Nf6': 'Develop and wait for White to show the plan.',
          '3...c5': 'Same idea: hit d4 before c3.',
          '4...Nc6': 'Back in the main setup.'
        } },
      { id: '2nf3-c3', ch: 'London move orders and other second moves', name: '2.Nf3 Nf6 3.Bf4 c5 4.c3',
        pgn: '1.d4 d5 2.Nf3 Nf6 3.Bf4 c5 4.c3 Nc6 5.a3 c4',
        notes: {
          '4...Nc6': 'Develop and press d4.',
          '5...c4': 'Take queenside space and keep the bishop off d3.'
        } },
      { id: '2nf3-dxc5', ch: 'London move orders and other second moves', name: '2.Nf3 Nf6 3.Bf4 c5 4.dxc5',
        pgn: '1.d4 d5 2.Nf3 Nf6 3.Bf4 c5 4.dxc5 Nc6 5.e3 e6 6.c4 Bxc5 7.Be2 Qb6',
        notes: {
          '4...Nc6': 'Develop: ...e6 and ...Bxc5 come next.'
        } },
      { id: '2nf3-e3', ch: 'London move orders and other second moves', name: '2.Nf3 Nf6 3.e3 (Colle)',
        pgn: '1.d4 d5 2.Nf3 Nf6 3.e3 e6 4.Bd3 Be7 5.Nbd2 O-O 6.b3 a5',
        notes: {
          '3...e6': 'Solid against the Colle setup.',
          '4...Be7': 'Develop.',
          '5...O-O': 'Castle.',
          '6...a5': 'Space, and ...a4 can open the a-file.'
        } },
      { id: '2e3', ch: 'London move orders and other second moves', name: '2.e3 and the Stonewall',
        pgn: '1.d4 d5 2.e3 Nf6 3.Bd3 c5 4.dxc5 e6 5.Nf3 Bxc5 6.O-O Nc6',
        notes: {
          '2...Nf6': 'Develop.',
          '3...c5': 'Hit d4.',
          '4...e6': 'Open the bishop to take back on c5.',
          '5...Bxc5': 'Pawn back.',
          '6...Nc6': 'Develop. Black is comfortable.'
        } },
      { id: 'jobava', ch: 'London move orders and other second moves', name: 'Jobava London (2.Nc3, 3.Bf4)',
        pgn: '1.d4 d5 2.Nc3 Nf6 3.Bf4 Bf5 4.Nf3 e6 5.e3 Bd6 6.Ne5 Nbd7',
        notes: {
          '2...Nf6': 'Develop.',
          '3...Bf5': 'Your bishop comes out, mirroring White\'s.',
          '4...e6': 'Solid.',
          '5...Bd6': 'Challenge the f4 bishop.',
          '6...Nbd7': 'Challenge the knight on e5.'
        } },
      { id: 'veresov', ch: 'London move orders and other second moves', name: 'Veresov (3.Bg5)',
        pgn: '1.d4 d5 2.Nc3 Nf6 3.Bg5 h6 4.Bxf6 exf6 5.Nf3 c6',
        notes: {
          '3...h6': 'Ask the bishop.',
          '4...exf6': 'Take with the e-pawn: your bishops come out easily.',
          '5...c6': 'Solid: d5 is secure and the two bishops are yours.'
        } },
      { id: '2c4', ch: 'London move orders and other second moves', name: '2.c4: the Queen\'s Gambit',
        pgn: '1.d4 d5 2.c4 c6',
        notes: {
          '2...c6': 'The Queen\'s Gambit: answer with the Slav (see the Slav course).'
        } },
      { id: '2bg5', ch: 'London move orders and other second moves', name: '2.Bg5',
        pgn: '1.d4 d5 2.Bg5 c5 3.e3 Nc6 4.c4 cxd4 5.exd4 h6',
        notes: {
          '2...c5': 'Hit d4 at once.',
          '3...Nc6': 'More pressure on d4.',
          '4...cxd4': 'Exchange.',
          '5...h6': 'Ask the bishop to decide.'
        } },
      { id: '2e4', ch: 'London move orders and other second moves', name: '2.e4 (Blackmar-Diemer)',
        pgn: '1.d4 d5 2.e4 dxe4 3.Nc3 Nf6 4.f3 Bf5 5.fxe4 Nxe4',
        notes: {
          '2...dxe4': 'Take the gambit pawn.',
          '3...Nf6': 'Defend e4 and develop.',
          '4...Bf5': 'Develop with an eye on e4.',
          '5...Nxe4': 'Take back: the knight is strong in the centre and Black is fine.'
        } },
      { id: 'trap-qxf5', ch: 'Traps', name: 'Trap: 8.Qxf5?? Qxb2',
        pgn: '1.d4 d5 2.Bf4 c5 3.e3 Nc6 4.Nf3 Nf6 5.c3 Qb6 6.Qb3 c4 7.Qc2 Bf5 8.Qxf5 Qxb2 9.Bxc4 dxc4 10.O-O e6',
        notes: {
          '8.Qxf5': 'White grabs the bishop, but forgets b2.',
          '8...Qxb2': 'The queen hits the rook on a1 and the knight behind it: White loses more than the bishop.',
          '9...dxc4': 'Take the bishop.',
          '10...e6': 'And now ...e6 hits the queen. Black is winning.'
        } },
      { id: 'trap-b4', ch: 'Traps', name: 'Trap: 3.dxc5 e6 4.b4? Qf6!',
        pgn: '1.d4 d5 2.Bf4 c5 3.dxc5 e6 4.b4 Qf6 5.Bxb8 Qxa1 6.Bf4 Qxa2',
        notes: {
          '4.b4': 'White tries to hold c5, but loosens the long diagonal.',
          '4...Qf6': 'Hit the bishop on f4 and the rook on a1 at once.',
          '5...Qxa1': 'Take the rook.',
          '6...Qxa2': 'And a pawn. Black is up the exchange and more.'
        } },
    ],
  };

  const CAROW = {
    id: 'carow', name: 'Caro-Kann for White', color: 'w', sig: ['e4', 'e5'],
    match: ['1.e4 c6'],
    tag: 'Meet the Caro-Kann with the Advance Variation: space, a simple plan and a quick attack when Black slips.',
    intro: 'After 1.e4 c6 2.d4 d5 you push 3.e5 and keep the centre closed. Black\'s pieces get less room, especially the knight that wants f6. Against the main line (3...Bf5) you play the quiet "short" system: Nf3, Be2, castle, then Be3, c3 or c4 and Nbd2. When Black hits d4 with ...c5, back it up with Be3 or take on c5 and make Black spend time winning the pawn back. Against slow or odd moves, the e5 pawn and quick development often win outright: two of the lines win a bishop on move 4 or 5.',
    ideas: [
      ['Space with e5', 'The e5 pawn takes f6 from Black\'s knight and splits Black\'s position in two. Keep it supported (d4, f4, Be3 or Nf3).'],
      ['Develop, castle, then expand', 'Nf3, Be2, O-O first. Then c3 or c4 and Nbd2, or Be3 against ...c5.'],
      ['Chase the f5 bishop', 'Nh4 (after Be2) or Nd2-b3 and g4 make Black\'s best bishop move again. Taking it on g6 gives you the bishop pair.'],
      ['Take on c5 when it helps', 'dxc5 makes Black spend moves winning the pawn back, and your pieces use the time.'],
      ['Punish loose bishops', 'After 3...Bg4 or 3...c5 4.dxc5 Bg4, the bishop on g4 is undefended: Qxg4 wins it.'],
    ],
    lines: [
      { id: 'main', ch: 'Main line: 3...Bf5 4.Nf3 e6 5.Be2', name: 'Main line: 5...c5 6.Be3 Nd7',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Nf3 e6 5.Be2 c5 6.Be3 Nd7 7.O-O Ne7 8.Nbd2 Nc6 9.c4 Be7 10.Rc1 cxd4 11.Nxd4',
        notes: {
          '1.e4': 'Take the centre.',
          '1...c6': 'The Caro-Kann: Black prepares ...d5 with the c-pawn backing it up.',
          '2.d4': 'Take the full centre while Black is slow.',
          '2...d5': 'Black hits e4.',
          '3.e5': 'The Advance Variation: grab space and keep the centre closed. Black\'s pieces get less room.',
          '3...Bf5': 'Black gets the bishop out before ...e6.',
          '4.Nf3': 'The quiet "short" system: develop, castle, then expand.',
          '5.Be2': 'Modest but solid: the bishop guards the king, and Nh4 can chase Black\'s bishop later.',
          '6.Be3': 'Back up d4 against ...c5 and keep the e5 pawn strong.',
          '7.O-O': 'Castle and get ready for c4 or Nbd2.',
          '8.Nbd2': 'Develop and prepare c4.',
          '9.c4': 'Open the position: you are better developed.',
          '10.Rc1': 'The rook goes where the c-file will open.',
          '11.Nxd4': 'Take back with the knight: it is strong on d4 and eyes Black\'s bishop.'
        } },
      { id: 'main-qb6', ch: 'Main line: 3...Bf5 4.Nf3 e6 5.Be2', name: '5...c5 6.Be3 Qb6',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Nf3 e6 5.Be2 c5 6.Be3 Qb6 7.Nc3 Nc6 8.O-O Qxb2 9.Qe1 cxd4 10.Bxd4 Nxd4 11.Nxd4',
        notes: {
          '7.Nc3': 'Develop. The b2 pawn can wait: taking it costs Black time.',
          '8.O-O': 'Castle and let Black have b2 if they want it.',
          '9.Qe1': 'Protect the c3 knight. Black\'s queen is far from home.',
          '10.Bxd4': 'Take back with the bishop, aiming at the dark squares.',
          '11.Nxd4': 'A strong knight in the centre and a lead in development for the pawn.'
        } },
      { id: 'main-cxd4', ch: 'Main line: 3...Bf5 4.Nf3 e6 5.Be2', name: '5...c5 6.Be3 cxd4',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Nf3 e6 5.Be2 c5 6.Be3 cxd4 7.Nxd4 Ne7 8.O-O Nbc6 9.Bb5 a6 10.Bxc6+ Nxc6 11.Nxf5',
        notes: {
          '7.Nxd4': 'Take back with the knight: it hits Black\'s bishop on f5.',
          '8.O-O': 'Castle first.',
          '9.Bb5': 'Pin the knight, ready to take on c6.',
          '10.Bxc6+': 'Give the bishop for the knight to weaken Black\'s pawns.',
          '11.Nxf5': 'Take the bishop: you keep a good knight against a bad bishop.'
        } },
      { id: 'main-nc6', ch: 'Main line: 3...Bf5 4.Nf3 e6 5.Be2', name: '5...c5 6.Be3 Nc6',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Nf3 e6 5.Be2 c5 6.Be3 Nc6 7.dxc5 Nge7 8.c3 Be4 9.Nbd2 Nf5 10.b4 Bxf3 11.Nxf3',
        notes: {
          '7.dxc5': 'Take: Black has to spend time winning the pawn back.',
          '8.c3': 'Protect d4 and b4 for later.',
          '9.Nbd2': 'Develop and challenge the bishop on e4.',
          '10.b4': 'Hold the extra pawn on c5.',
          '11.Nxf3': 'Take back with the knight. You keep the pawn on c5 for now.'
        } },
      { id: 'main-ne7', ch: 'Main line: 3...Bf5 4.Nf3 e6 5.Be2', name: '5...c5 6.Be3 Ne7',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Nf3 e6 5.Be2 c5 6.Be3 Ne7 7.dxc5 Bg4 8.Nd4',
        notes: {
          '7.dxc5': 'Take: Black has to spend time winning the pawn back.',
          '8.Nd4': 'Hit the bishop and centralise the knight. Black\'s pieces are tangled.'
        } },
      { id: 'main-nh6', ch: 'Main line: 3...Bf5 4.Nf3 e6 5.Be2', name: '5...c5 6.Be3 Nh6',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Nf3 e6 5.Be2 c5 6.Be3 Nh6 7.O-O Nc6 8.dxc5 Bg6 9.Nd4 Nf5 10.Nxf5',
        notes: {
          '7.O-O': 'Castle.',
          '8.dxc5': 'Take the pawn.',
          '9.Nd4': 'Centralise: the knight takes f5 from Black.',
          '10.Nxf5': 'Trade the knight that wanted f5.'
        } },
      { id: 'main-qa5', ch: 'Main line: 3...Bf5 4.Nf3 e6 5.Be2', name: '5...c5 6.Be3 Qa5+',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Nf3 e6 5.Be2 c5 6.Be3 Qa5+ 7.Nbd2 Nc6 8.O-O Qb6 9.c3 Qxb2 10.dxc5',
        notes: {
          '7.Nbd2': 'Block the check with a developing move.',
          '8.O-O': 'Castle.',
          '9.c3': 'Firm up d4.',
          '10.dxc5': 'Take back the pawn and open lines while Black\'s queen is away.'
        } },
      { id: 'nd7', ch: 'Main line: 3...Bf5 4.Nf3 e6 5.Be2', name: '5...Nd7 6.O-O Ne7',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Nf3 e6 5.Be2 Nd7 6.O-O Ne7 7.c3 c5 8.dxc5 Nxc5 9.Be3 Nc6 10.Nd4 Bg6 11.c4',
        notes: {
          '6.O-O': 'Castle. Your plan: c3 or c4, and Nbd2.',
          '7.c3': 'Firm up d4.',
          '8.dxc5': 'Take: Black\'s knight has to recapture and lose time.',
          '9.Be3': 'Develop and hit the c5 knight.',
          '10.Nd4': 'Centralise the knight.',
          '11.c4': 'Hit d5 and open the position.'
        } },
      { id: 'nd7-h6', ch: 'Main line: 3...Bf5 4.Nf3 e6 5.Be2', name: '5...Nd7 6.O-O h6',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Nf3 e6 5.Be2 Nd7 6.O-O h6 7.Nbd2 g5 8.a4 Ne7 9.c3 Bg7 10.Ne1 c5 11.f4',
        notes: {
          '7.Nbd2': 'Develop.',
          '8.a4': 'Queenside space.',
          '9.c3': 'Firm up d4.',
          '10.Ne1': 'The knight heads for d3 or f3 again, and f4 comes next.',
          '11.f4': 'Black has pushed kingside pawns: open the f-file.'
        } },
      { id: 'nd7-c5', ch: 'Main line: 3...Bf5 4.Nf3 e6 5.Be2', name: '5...Nd7 6.O-O c5',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Nf3 e6 5.Be2 Nd7 6.O-O c5 7.c4 Ne7 8.Nc3 h6 9.Qb3 dxc4 10.Qxb7 Rb8 11.Qa6',
        notes: {
          '7.c4': 'Hit d5 at once.',
          '8.Nc3': 'More pressure on d5.',
          '9.Qb3': 'Hit b7 and d5.',
          '10.Qxb7': 'Take the pawn.',
          '11.Qa6': 'The queen is safe on a6. Material is level, and Black\'s queenside is loose.'
        } },
      { id: 'nd7-bg6', ch: 'Main line: 3...Bf5 4.Nf3 e6 5.Be2', name: '5...Nd7 6.O-O Bg6',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Nf3 e6 5.Be2 Nd7 6.O-O Bg6 7.Nbd2 a6 8.c4 Ne7 9.c5 a5 10.Nh4 b6 11.Nxg6',
        notes: {
          '7.Nbd2': 'Develop.',
          '8.c4': 'Hit d5.',
          '9.c5': 'Take queenside space.',
          '10.Nh4': 'Chase the bishop.',
          '11.Nxg6': 'Take it: you get the bishop pair.'
        } },
      { id: 'nd7-f6', ch: 'Main line: 3...Bf5 4.Nf3 e6 5.Be2', name: '5...Nd7 6.O-O f6',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Nf3 e6 5.Be2 Nd7 6.O-O f6 7.Nbd2 Nh6 8.c4 Be7 9.Nb3 O-O 10.cxd5',
        notes: {
          '7.Nbd2': 'Develop.',
          '8.c4': 'Hit d5.',
          '9.Nb3': 'More pressure on c5 and d4.',
          '10.cxd5': 'Open the c-file.'
        } },
      { id: 'ne7', ch: 'Main line: 3...Bf5 4.Nf3 e6 5.Be2', name: '5...Ne7 6.O-O c5',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Nf3 e6 5.Be2 Ne7 6.O-O c5 7.Be3 Nec6 8.dxc5 Nd7 9.c4 dxc4 10.Nbd2 c3 11.bxc3',
        notes: {
          '6.O-O': 'Castle.',
          '7.Be3': 'Back up d4.',
          '8.dxc5': 'Take: Black has to spend time winning it back.',
          '9.c4': 'Hit d5 and hold c5.',
          '10.Nbd2': 'Develop. Black\'s ...c3 thrust is coming.',
          '11.bxc3': 'Take back. Your pieces are active.'
        } },
      { id: 'ne7-h6', ch: 'Main line: 3...Bf5 4.Nf3 e6 5.Be2', name: '5...Ne7 6.O-O h6',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Nf3 e6 5.Be2 Ne7 6.O-O h6 7.c3 Nd7 8.Nbd2 a5 9.a4 Bh7 10.Nb3 Qb6 11.Bd2',
        notes: {
          '7.c3': 'Firm up d4.',
          '8.Nbd2': 'Develop.',
          '9.a4': 'Stop ...a4.',
          '10.Nb3': 'Cover c5 and a5.',
          '11.Bd2': 'Develop and protect a5 and b4.'
        } },
      { id: 'ne7-ng6', ch: 'Main line: 3...Bf5 4.Nf3 e6 5.Be2', name: '5...Ne7 6.O-O Ng6',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Nf3 e6 5.Be2 Ne7 6.O-O Ng6 7.Be3 Nd7 8.Ne1 Ne7 9.c3 Bg6 10.Nd2',
        notes: {
          '7.Be3': 'Back up d4.',
          '8.Ne1': 'Make room for f4.',
          '9.c3': 'Firm up d4.',
          '10.Nd2': 'Develop.'
        } },
      { id: 'h6', ch: 'Main line: 3...Bf5 4.Nf3 e6 5.Be2', name: '5...h6',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Nf3 e6 5.Be2 h6 6.O-O a6 7.Be3 Nd7 8.Nbd2 Ne7 9.b4 Nc8 10.c3',
        notes: {
          '6.O-O': 'Castle.',
          '7.Be3': 'Back up d4.',
          '8.Nbd2': 'Develop.',
          '9.b4': 'Queenside space: stop ...c5.',
          '10.c3': 'Back up b4 and d4.'
        } },
      { id: 'nh6', ch: 'Main line: 3...Bf5 4.Nf3 e6 5.Be2', name: '5...Nh6',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Nf3 e6 5.Be2 Nh6 6.O-O Bg6 7.c3 Be7 8.Nbd2 a5 9.Nb3 Qb6 10.Bxh6',
        notes: {
          '6.O-O': 'Castle.',
          '7.c3': 'Firm up d4.',
          '8.Nbd2': 'Develop.',
          '9.Nb3': 'Cover c5.',
          '10.Bxh6': 'Take the knight: Black\'s pawns get damaged.'
        } },
      { id: 'qb6', ch: 'Main line: 3...Bf5 4.Nf3 e6 5.Be2', name: '5...Qb6',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Nf3 e6 5.Be2 Qb6 6.O-O Nd7 7.c4 dxc4 8.Nbd2 Qc7 9.Nxc4 Nb6 10.b3',
        notes: {
          '6.O-O': 'Castle. b2 is not a real target yet.',
          '7.c4': 'Hit d5 at once.',
          '8.Nbd2': 'Develop to win back c4.',
          '9.Nxc4': 'Pawn back, and the knight is active.',
          '10.b3': 'Support the knight on c4.'
        } },
      { id: 'bb4', ch: 'Main line: 3...Bf5 4.Nf3 e6 5.Be2', name: '5...Bb4+',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Nf3 e6 5.Be2 Bb4+ 6.c3 Ba5 7.O-O Nd7 8.Nbd2 Bc7 9.Re1 h6 10.Nf1',
        notes: {
          '6.c3': 'Block the check and hit the bishop.',
          '7.O-O': 'Castle.',
          '8.Nbd2': 'Develop.',
          '9.Re1': 'Rook to the e-file.',
          '10.Nf1': 'The knight heads for g3 to chase the bishop.'
        } },
      { id: 'be7', ch: 'Main line: 3...Bf5 4.Nf3 e6 5.Be2', name: '5...Be7',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Nf3 e6 5.Be2 Be7 6.O-O Nd7 7.Nbd2 h5 8.a4 a5 9.c3 g5 10.Ne1',
        notes: {
          '6.O-O': 'Castle.',
          '7.Nbd2': 'Develop.',
          '8.a4': 'Queenside space.',
          '9.c3': 'Firm up d4.',
          '10.Ne1': 'Make room for f4 against Black\'s pushed pawns.'
        } },
      { id: 'a6', ch: 'Main line: 3...Bf5 4.Nf3 e6 5.Be2', name: '5...a6',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Nf3 e6 5.Be2 a6 6.O-O h6 7.Be3 Nd7 8.Nbd2 Ne7 9.b4',
        notes: {
          '6.O-O': 'Castle.'
        } },
      { id: 'bg4', ch: 'Main line: 3...Bf5 4.Nf3 e6 5.Be2', name: '5...Bg4',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Nf3 e6 5.Be2 Bg4 6.O-O Ne7 7.Nbd2 h6 8.b4 a5 9.bxa5',
        notes: {
          '6.O-O': 'Castle.',
          '7.Nbd2': 'Develop.',
          '8.b4': 'Queenside space.',
          '9.bxa5': 'Take: Black\'s queenside is loose.'
        } },
      { id: 'f6', ch: 'Main line: 3...Bf5 4.Nf3 e6 5.Be2', name: '5...f6',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Nf3 e6 5.Be2 f6 6.O-O Nd7 7.Nbd2 Nh6 8.c4 Be7 9.Nb3',
        notes: {
          '6.O-O': 'Castle. ...f6 weakens e6.'
        } },
      { id: 'nd7-4', ch: 'Black\'s fourth-move options', name: '4...Nd7',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Nf3 Nd7 5.Nh4 Be4 6.e6 fxe6 7.Nd2 c5 8.f3 Bg6 9.Nxg6',
        notes: {
          '5.Nh4': 'Chase the bishop at once.',
          '6.e6': 'A pawn sacrifice: Black\'s structure is ruined.',
          '7.Nd2': 'Hit the bishop again.',
          '8.f3': 'Kick the bishop off e4.',
          '9.Nxg6': 'Take the bishop: you have the bishop pair and Black\'s pawns are weak.'
        } },
      { id: 'c5-4', ch: 'Black\'s fourth-move options', name: '4...c5',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Nf3 c5 5.dxc5 a6 6.a3 Nc6 7.b4 e6 8.Bd3 Nge7 9.O-O',
        notes: {
          '5.dxc5': 'Take the pawn.',
          '6.a3': 'Stop ...Bb4 and get ready for b4.',
          '7.b4': 'Hold the extra pawn.',
          '8.Bd3': 'Trade off Black\'s good bishop.',
          '9.O-O': 'Castle.'
        } },
      { id: 'qb6-4', ch: 'Black\'s fourth-move options', name: '4...Qb6',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Nf3 Qb6 5.c3 e6 6.a4 Qc7 7.a5 Nd7 8.a6 bxa6 9.Bxa6',
        notes: {
          '5.c3': 'Guard b2 and d4.',
          '6.a4': 'Push the queen back with a4-a5.',
          '7.a5': 'Gain space.',
          '8.a6': 'Break up Black\'s queenside.',
          '9.Bxa6': 'Win back the pawn with an active bishop.'
        } },
      { id: 'h6-4', ch: 'Black\'s fourth-move options', name: '4...h6',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Nf3 h6 5.Nh4 Bh7 6.e6 Qd6 7.exf7+ Kxf7 8.Bd3 e5 9.Bxh7',
        notes: {
          '5.Nh4': 'Chase the bishop.',
          '6.e6': 'A pawn sacrifice to open Black\'s king.',
          '7.exf7+': 'Take with check.',
          '8.Bd3': 'Trade off Black\'s bishop.',
          '9.Bxh7': 'Take it: Black\'s king is exposed.'
        } },
      { id: 'nh6-4', ch: 'Black\'s fourth-move options', name: '4...Nh6',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Nf3 Nh6 5.Bd3 g6 6.Nc3 e6 7.h4 Nd7 8.Bg5 Qb6 9.a4',
        notes: {
          '5.Bd3': 'Offer the bishop trade.',
          '6.Nc3': 'Develop.',
          '7.h4': 'Kingside space.',
          '8.Bg5': 'An active bishop.',
          '9.a4': 'Push the queen back.'
        } },
      { id: 'a6-4', ch: 'Black\'s fourth-move options', name: '4...a6',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Nf3 a6 5.Bd3 Bxd3 6.Qxd3 e6 7.O-O c5 8.dxc5',
        notes: {
          '5.Bd3': 'Trade off Black\'s good bishop.',
          '6.Qxd3': 'Take back with the queen.',
          '7.O-O': 'Castle.',
          '8.dxc5': 'Take: open lines for your pieces.'
        } },
      { id: 'qc7-4', ch: 'Black\'s fourth-move options', name: '4...Qc7',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Nf3 Qc7 5.Nh4 Bg6 6.Nxg6 hxg6 7.e6 fxe6 8.Qg4',
        notes: {
          '5.Nh4': 'Chase the bishop.',
          '6.Nxg6': 'Take it: the bishop pair is yours.',
          '7.e6': 'A pawn sacrifice to break up Black\'s position.',
          '8.Qg4': 'Hit e6 and g6.'
        } },
      { id: 'na6-4', ch: 'Black\'s fourth-move options', name: '4...Na6',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Nf3 Na6 5.c3 Nc7 6.Nbd2 a5 7.Be2 e6 8.a4',
        notes: {
          '5.c3': 'Keep the knight off b4.',
          '6.Nbd2': 'Develop.',
          '7.Be2': 'Develop.',
          '8.a4': 'Queenside space.'
        } },
      { id: 'bg4-4', ch: 'Black\'s fourth-move options', name: '4...Bg4',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Nf3 Bg4 5.Be2 e6 6.O-O Ne7 7.Nbd2 h6 8.b4',
        notes: {
          '5.Be2': 'Develop, and the pin is gone.'
        } },
      { id: 'g6-4', ch: 'Black\'s fourth-move options', name: '4...g6',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Nf3 g6 5.h3 h5 6.c4 Na6 7.a3 Nc7 8.Nc3',
        notes: {
          '5.h3': 'Get ready for g4.',
          '6.c4': 'Hit d5.',
          '7.a3': 'Keep the knight off b4.',
          '8.Nc3': 'Develop with pressure on d5.'
        } },
      { id: 'c5', ch: 'Black\'s third-move options', name: '3...c5 4.dxc5 e6',
        pgn: '1.e4 c6 2.d4 d5 3.e5 c5 4.dxc5 e6 5.Be3 Nd7 6.Bb5 Ne7 7.Bd4 a6 8.Ba4 Nc6 9.Bxc6',
        notes: {
          '4.dxc5': 'Take: Black has to spend time getting the pawn back.',
          '5.Be3': 'Hold the extra pawn.',
          '6.Bb5': 'Pin the knight.',
          '7.Bd4': 'Protect e5 and c5.',
          '8.Ba4': 'Keep the pin.',
          '9.Bxc6': 'Take: Black\'s pawns are weakened.'
        } },
      { id: 'c5-nc6', ch: 'Black\'s third-move options', name: '3...c5 4.dxc5 Nc6',
        pgn: '1.e4 c6 2.d4 d5 3.e5 c5 4.dxc5 Nc6 5.a3 Nxe5 6.Bb5+ Nc6 7.b4 g6 8.Bb2 Nf6 9.h3',
        notes: {
          '5.a3': 'Get ready for b4.',
          '6.Bb5+': 'Check, and the knight has to go back.',
          '7.b4': 'Hold c5.',
          '8.Bb2': 'The bishop takes the long diagonal.',
          '9.h3': 'Keep Black\'s bishop out of g4.'
        } },
      { id: 'c5-bg4', ch: 'Black\'s third-move options', name: '3...c5 4.dxc5 Bg4',
        pgn: '1.e4 c6 2.d4 d5 3.e5 c5 4.dxc5 Bg4 5.Qxg4 Nc6 6.Nd2 Qc7 7.Bb5 e6 8.Nb3',
        notes: {
          '5.Qxg4': 'Take the bishop: it was undefended.',
          '6.Nd2': 'Develop.',
          '7.Bb5': 'Pin the knight.',
          '8.Nb3': 'Hold c5. You are a piece up.'
        } },
      { id: 'c5-qa5', ch: 'Black\'s third-move options', name: '3...c5 4.dxc5 Qa5+',
        pgn: '1.e4 c6 2.d4 d5 3.e5 c5 4.dxc5 Qa5+ 5.Nc3 e6 6.Be3 Nd7 7.a3 Nxe5 8.Bf4',
        notes: {
          '5.Nc3': 'Block the check with a developing move.',
          '6.Be3': 'Hold c5.',
          '7.a3': 'Stop ...Bb4.',
          '8.Bf4': 'Hit the knight on e5.'
        } },
      { id: 'bg4-3', ch: 'Black\'s third-move options', name: '3...Bg4',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bg4 4.Qxg4 e6 5.c3 a6 6.Bd3 Qc7 7.Be3 h5 8.Qe2',
        notes: {
          '4.Qxg4': 'Take the bishop: it was undefended.',
          '5.c3': 'Firm up d4.',
          '6.Bd3': 'Develop.',
          '7.Be3': 'Develop.',
          '8.Qe2': 'The queen steps back. You are a piece up.'
        } },
      { id: 'e6-3', ch: 'Black\'s third-move options', name: '3...e6',
        pgn: '1.e4 c6 2.d4 d5 3.e5 e6 4.c3 c5 5.Bd3 Nc6 6.Nf3 Nge7 7.O-O cxd4 8.cxd4',
        notes: {
          '4.c3': 'Firm up d4, as in the French Advance.',
          '5.Bd3': 'Develop. Black\'s light bishop is shut in.',
          '6.Nf3': 'Develop.',
          '7.O-O': 'Castle.',
          '8.cxd4': 'Take back: a firm centre.'
        } },
      { id: 'na6-3', ch: 'Black\'s third-move options', name: '3...Na6',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Na6 4.c3 Bf5 5.Nd2 Nc7 6.Be2 a5 7.a4',
        notes: {
          '4.c3': 'Keep the knight off b4.',
          '5.Nd2': 'Develop.',
          '6.Be2': 'Develop.',
          '7.a4': 'Queenside space.'
        } },
      { id: 'qb6-3', ch: 'Black\'s third-move options', name: '3...Qb6',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Qb6 4.c3 Bf5 5.a4 a5 6.Nf3 Nh6 7.Nh4',
        notes: {
          '4.c3': 'Guard b2 and d4.',
          '5.a4': 'Push the queen back.',
          '6.Nf3': 'Develop.',
          '7.Nh4': 'Chase the bishop.'
        } },
      { id: 'g6-3', ch: 'Black\'s third-move options', name: '3...g6',
        pgn: '1.e4 c6 2.d4 d5 3.e5 g6 4.Bd3 Bg7 5.Nf3 f6 6.O-O fxe5 7.Nxe5',
        notes: {
          '4.Bd3': 'Develop.',
          '5.Nf3': 'Develop.',
          '6.O-O': 'Castle.',
          '7.Nxe5': 'Take back with a strong knight.'
        } },
      { id: 'f6-3', ch: 'Black\'s third-move options', name: '3...f6',
        pgn: '1.e4 c6 2.d4 d5 3.e5 f6 4.Nf3 g6 5.c4 Bg7 6.cxd5',
        notes: {
          '4.Nf3': 'Develop and keep e5 protected.',
          '5.c4': 'Hit d5.',
          '6.cxd5': 'Open the c-file.'
        } },
      { id: 'nd7-3', ch: 'Black\'s third-move options', name: '3...Nd7',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Nd7 4.c3 f6 5.Bd3 g6 6.f4 Nh6 7.h3',
        notes: {
          '4.c3': 'Firm up d4.',
          '5.Bd3': 'Develop.',
          '6.f4': 'Hold e5.',
          '7.h3': 'Keep g4 under control.'
        } },
      { id: 'h5-3', ch: 'Black\'s third-move options', name: '3...h5',
        pgn: '1.e4 c6 2.d4 d5 3.e5 h5 4.Bd3 g6 5.Nc3 Nh6 6.h3 Bf5 7.Be2',
        notes: {
          '4.Bd3': 'Develop.',
          '5.Nc3': 'Develop.',
          '6.h3': 'Keep g4 under control.',
          '7.Be2': 'Avoid the bishop trade.'
        } },
      { id: 'g6', ch: 'Black avoids 2...d5', name: '2...g6 3.Nc3 Bg7',
        pgn: '1.e4 c6 2.d4 g6 3.Nc3 Bg7 4.Be3 b5 5.Bd3 d6 6.Qd2 Nd7 7.Nf3 Ngf6 8.Bh6',
        notes: {
          '2...g6': 'Black plays a Modern setup instead.',
          '3.Nc3': 'Develop and support e4.',
          '4.Be3': 'Develop. Qd2 and Bh6 can follow.',
          '5.Bd3': 'Develop.',
          '6.Qd2': 'Get ready for Bh6.',
          '7.Nf3': 'Develop.',
          '8.Bh6': 'Trade Black\'s best bishop.'
        } },
      { id: 'g6-d5', ch: 'Black avoids 2...d5', name: '2...g6 3.Nc3 d5',
        pgn: '1.e4 c6 2.d4 g6 3.Nc3 d5 4.e5 Nd7 5.a4 Bg7 6.a5 f6 7.f4 Nh6 8.Bd3',
        notes: {
          '4.e5': 'Grab space.',
          '5.a4': 'Queenside space.',
          '6.a5': 'Keep the queenside clamped.',
          '7.f4': 'Hold e5.',
          '8.Bd3': 'Develop.'
        } },
      { id: 'd6', ch: 'Black avoids 2...d5', name: '2...d6',
        pgn: '1.e4 c6 2.d4 d6 3.Nc3 g6 4.Be3 b5 5.Bd3 Nf6 6.h3 Bg7 7.Nf3',
        notes: {
          '3.Nc3': 'Develop.',
          '4.Be3': 'Develop.',
          '5.Bd3': 'Develop.',
          '6.h3': 'Keep Black\'s pieces off g4.',
          '7.Nf3': 'Develop.'
        } },
      { id: 'e6', ch: 'Black avoids 2...d5', name: '2...e6',
        pgn: '1.e4 c6 2.d4 e6 3.Bd3 d5 4.Nc3 dxe4 5.Nxe4 Qxd4 6.Nf3 Qd8 7.Bd2',
        notes: {
          '3.Bd3': 'Develop.',
          '4.Nc3': 'Develop and support e4.',
          '5.Nxe4': 'Take back.',
          '6.Nf3': 'Hit the queen with a developing move. Your lead in development is worth more than the d4 pawn.',
          '7.Bd2': 'Develop. You are ahead in development.'
        } },
      { id: 'nf6', ch: 'Black avoids 2...d5', name: '2...Nf6',
        pgn: '1.e4 c6 2.d4 Nf6 3.e5 Nd5 4.f4 d6 5.c4 Nc7 6.Be3 g6 7.Nc3',
        notes: {
          '3.e5': 'Kick the knight.',
          '4.f4': 'A big centre.',
          '5.c4': 'Kick the knight again.',
          '6.Be3': 'Develop.',
          '7.Nc3': 'Develop. You have a big centre.'
        } },
      { id: 'b5', ch: 'Black avoids 2...d5', name: '2...b5',
        pgn: '1.e4 c6 2.d4 b5 3.Bd3 d6 4.f4 e6 5.Nf3 Be7 6.O-O a5 7.Nbd2',
        notes: {
          '3.Bd3': 'Develop.',
          '4.f4': 'Space.',
          '5.Nf3': 'Develop.',
          '6.O-O': 'Castle.',
          '7.Nbd2': 'Develop.'
        } },
      { id: 'e5', ch: 'Black avoids 2...d5', name: '2...e5',
        pgn: '1.e4 c6 2.d4 e5 3.dxe5 d5 4.Be3 Nh6 5.Nc3 Ng4 6.Bd4 c5 7.Bb5+',
        notes: {
          '3.dxe5': 'Take the pawn.',
          '4.Be3': 'Develop.',
          '5.Nc3': 'Develop.',
          '6.Bd4': 'Protect e5.',
          '7.Bb5+': 'Check, before Black can castle.'
        } },
      { id: 'qb6-2', ch: 'Black avoids 2...d5', name: '2...Qb6',
        pgn: '1.e4 c6 2.d4 Qb6 3.Nc3 d6 4.Nf3 Bg4 5.a4 g6 6.Bc4',
        notes: {
          '3.Nc3': 'Develop. b2 is protected by the bishop.',
          '4.Nf3': 'Develop.',
          '5.a4': 'Queenside space.',
          '6.Bc4': 'An active bishop.'
        } },
      { id: 'qa5-2', ch: 'Black avoids 2...d5', name: '2...Qa5+',
        pgn: '1.e4 c6 2.d4 Qa5+ 3.c3 d5 4.e5 Bf5 5.a4 e6 6.Nf3',
        notes: {
          '3.c3': 'Block the check.',
          '4.e5': 'Grab space.',
          '5.a4': 'Space.',
          '6.Nf3': 'Develop.'
        } },
      { id: 'h6-2', ch: 'Black avoids 2...d5', name: '2...h6',
        pgn: '1.e4 c6 2.d4 h6 3.Bd3 d6 4.c3 Nf6 5.f4 e5 6.Nf3',
        notes: {
          '3.Bd3': 'Develop.',
          '4.c3': 'Firm up d4.',
          '5.f4': 'A big centre.',
          '6.Nf3': 'Develop.'
        } },
      { id: 'f5-2', ch: 'Black avoids 2...d5', name: '2...f5',
        pgn: '1.e4 c6 2.d4 f5 3.exf5 Qa5+ 4.Nc3 d6 5.g4 h5 6.Bd3',
        notes: {
          '3.exf5': 'Take the pawn.',
          '4.Nc3': 'Block the check with a developing move.',
          '5.g4': 'Hold the extra pawn.',
          '6.Bd3': 'Develop.'
        } },
      { id: 'na6-2', ch: 'Black avoids 2...d5', name: '2...Na6',
        pgn: '1.e4 c6 2.d4 Na6 3.Nc3 Nc7 4.Be3 d5 5.e5 g6 6.Bd3',
        notes: {
          '3.Nc3': 'Develop.',
          '4.Be3': 'Develop.',
          '5.e5': 'Grab space.',
          '6.Bd3': 'Develop.'
        } },
      { id: 'main-cxd4-nc6', ch: 'Main line: 3...Bf5 4.Nf3 e6 5.Be2', name: '5...c5 6.Be3 cxd4 7.Nxd4 Nc6',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Nf3 e6 5.Be2 c5 6.Be3 cxd4 7.Nxd4 Nc6 8.Nxf5 exf5 9.O-O d4 10.Bd2 Bc5 11.Bc4',
        notes: {
          '8.Nxf5': 'Take the bishop right away: Black gets doubled f-pawns.',
          '9.O-O': 'Castle. Black\'s pawns on f5 and f7 are a long-term weakness.',
          '10.Bd2': 'The bishop steps back, keeping an eye on f4.',
          '11.Bc4': 'An active bishop aimed at f7.'
        } },
      { id: 'nh6-3', ch: 'Black\'s third-move options', name: '3...Nh6',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Nh6 4.Nc3 e6 5.Bd3 c5 6.dxc5 Bxc5 7.Bxh6',
        notes: {
          '4.Nc3': 'Develop.',
          '5.Bd3': 'Develop.',
          '6.dxc5': 'Take: open lines.',
          '7.Bxh6': 'Take the knight: Black\'s pawns are damaged.'
        } },
      { id: 'nd7-a6', ch: 'Main line: 3...Bf5 4.Nf3 e6 5.Be2', name: '5...Nd7 6.O-O a6',
        pgn: '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Nf3 e6 5.Be2 Nd7 6.O-O a6 7.c3 h6 8.Nbd2 Bh7 9.Nb3 c5 10.dxc5 Bxc5 11.Nxc5',
        notes: {
          '7.c3': 'Firm up d4.',
          '8.Nbd2': 'Develop.',
          '9.Nb3': 'Cover c5.',
          '10.dxc5': 'Take.',
          '11.Nxc5': 'Take back: the knight is strong.'
        } },
    ],
  };

  // Caro-Kann decision tree: White's choice, then your reply (same format as LONDON.tree; pgn ends on White's move)
  const CA = '1.e4 c6 2.d4 d5';
  CARO.tree = { q: 'You answer 1.e4 with 1...c6. What does White play next?', opts: [
    opt('2.d4 (most common)', '1.e4 c6 2.d4', 'd5', 'Challenge e4 at once: now White has to decide what to do with it.', 'adv', { q: 'How does White deal with the attack on e4?', opts: [
      opt('3.e5, the Advance', CA + ' 3.e5', 'Bf5', 'The point of the Caro-Kann: the bishop comes out before ...e6 locks it in.', 'adv', { q: 'White\'s fourth move?', opts: [
        opt('4.Nf3, the quiet Short system', CA + ' 3.e5 Bf5 4.Nf3', 'e6', 'Now ...e6 is fine: your bishop is already outside the pawn chain.', 'adv', { q: 'White develops with 5.Be2. Now?', opts: [
          opt('5.Be2', CA + ' 3.e5 Bf5 4.Nf3 e6 5.Be2', 'c5', 'Strike at d4, the base of White\'s pawn chain.', 'adv', { q: 'White castles. Now?', opts: [
            opt('6.O-O', CA + ' 3.e5 Bf5 4.Nf3 e6 5.Be2 c5 6.O-O', 'Nc6', 'More pressure on d4. Next ...Qb6 or ...cxd4, then ...Nge7 and ...Ng6 to hit e5.', 'adv'),
          ] }),
        ] }),
        opt('4.Bd3, offering a trade', CA + ' 3.e5 Bf5 4.Bd3', 'Bxd3', 'Take it: in this structure your light bishop is the one that could turn bad.', 'adv-bd3', { q: 'White recaptures with the queen. Now?', opts: [
          opt('5.Qxd3', CA + ' 3.e5 Bf5 4.Bd3 Bxd3 5.Qxd3', 'e6', 'Solid: your pawns stand on light squares, where you no longer need a bishop.', 'adv-bd3'),
        ] }),
        opt('4.Nc3, ready for g4', CA + ' 3.e5 Bf5 4.Nc3', 'e6', 'Solid: the bishop is already out, and it has g6 and h7 if g4 comes.', 'adv-g4'),
        opt('4.h4, chasing the bishop', CA + ' 3.e5 Bf5 4.h4', 'h5', 'Stop the h-pawn. g4 is no longer a threat: the h-file would open for your rook.', 'adv-h4'),
      ] }),
      opt('3.exd5, the Exchange', CA + ' 3.exd5', 'cxd5', 'Take back with the c-pawn: this is why you played ...c6.', 'exch', { q: 'White\'s fourth move?', opts: [
        opt('4.Bd3, the quiet Exchange', CA + ' 3.exd5 cxd5 4.Bd3', 'Nc6', 'Develop and watch d4.', 'exch', { q: 'White plays 5.c3. Now?', opts: [
          opt('5.c3', CA + ' 3.exd5 cxd5 4.Bd3 Nc6 5.c3', 'Nf6', 'Natural development.', 'exch', { q: 'White develops with 6.Bf4. Now?', opts: [
            opt('6.Bf4', CA + ' 3.exd5 cxd5 4.Bd3 Nc6 5.c3 Nf6 6.Bf4', 'Bg4', 'Your bishop comes out before ...e6, as always.', 'exch'),
          ] }),
        ] }),
        opt('4.c4, the Panov Attack', CA + ' 3.exd5 cxd5 4.c4', 'Nf6', 'Defend d5 with a piece.', 'panov', { q: 'White plays 5.Nc3. Now?', opts: [
          opt('5.Nc3', CA + ' 3.exd5 cxd5 4.c4 Nf6 5.Nc3', 'e6', 'Hold d5 solidly. Here the bishop stays home: it is more like a Queen\'s Gambit.', 'panov', { q: 'White plays 6.Nf3. Now?', opts: [
            opt('6.Nf3', CA + ' 3.exd5 cxd5 4.c4 Nf6 5.Nc3 e6 6.Nf3', 'Be7', 'Get ready to castle. Later ...dxc4 and pressure on the isolated d-pawn.', 'panov'),
          ] }),
        ] }),
      ] }),
      opt('3.Nc3, defending e4', CA + ' 3.Nc3', 'dxe4', 'Take the pawn: you get a free hand to develop.', 'classical', { q: 'White takes back. Now?', opts: [
        opt('4.Nxe4', CA + ' 3.Nc3 dxe4 4.Nxe4', 'Bf5', 'The Classical: your bishop develops with a hit on the knight.', 'classical', { q: 'White moves the knight. Now?', opts: [
          opt('5.Ng3', CA + ' 3.Nc3 dxe4 4.Nxe4 Bf5 5.Ng3', 'Bg6', 'Keep the bishop on its good diagonal.', 'classical', { q: 'White pushes 6.h4 at the bishop. Now?', opts: [
            opt('6.h4', CA + ' 3.Nc3 dxe4 4.Nxe4 Bf5 5.Ng3 Bg6 6.h4', 'h6', 'Give the bishop a retreat on h7.', 'classical'),
          ] }),
        ] }),
      ] }),
      opt('3.Nd2', CA + ' 3.Nd2', 'dxe4', 'Take, just as against 3.Nc3.', 'nd2'),
      opt('3.f3, the Fantasy', CA + ' 3.f3', 'e6', 'Calm and safe: f3 has weakened White\'s dark squares.', 'fantasy', { q: 'White plays 4.Nc3. Now?', opts: [
        opt('4.Nc3', CA + ' 3.f3 e6 4.Nc3', 'Bb4', 'Pin the knight and pressure e4.', 'fantasy'),
      ] }),
    ] }),
    opt('2.Nc3, the Two Knights', '1.e4 c6 2.Nc3', 'd5', 'Still challenge e4: that is the whole idea of ...c6.', 'twoknights', { q: 'White plays 3.Nf3. Now?', opts: [
      opt('3.Nf3', '1.e4 c6 2.Nc3 d5 3.Nf3', 'Bg4', 'Pin the knight and get the bishop out.', 'twoknights', { q: 'White asks the bishop with 4.h3. Now?', opts: [
        opt('4.h3', '1.e4 c6 2.Nc3 d5 3.Nf3 Bg4 4.h3', 'Bxf3', 'Trade it: your structure stays solid and White\'s queen comes out early.', 'twoknights'),
      ] }),
    ] }),
    opt('2.c4', '1.e4 c6 2.c4', 'd5', 'Play it anyway and open the centre.', 'accpanov', { q: 'White\'s third move?', opts: [
      opt('3.exd5', '1.e4 c6 2.c4 d5 3.exd5', 'cxd5', 'Recapture.', 'accpanov', { q: 'White takes again with 4.cxd5. Now?', opts: [
        opt('4.cxd5', '1.e4 c6 2.c4 d5 3.exd5 cxd5 4.cxd5', 'Nf6', 'Don\'t rush to take back: ...Nxd5 next wins the pawn back with good development.', 'accpanov'),
      ] }),
      opt('3.e5', '1.e4 c6 2.c4 d5 3.e5', 'd4', 'Grab space. White\'s e5 pawn can become a target.', 'c4-e5'),
    ] }),
    opt('2.d3, a slow setup', '1.e4 c6 2.d3', 'd5', 'Take the centre while White is slow.', 'kia', { q: 'White plays 3.Nd2. Now?', opts: [
      opt('3.Nd2', '1.e4 c6 2.d3 d5 3.Nd2', 'e5', 'Against a slow setup, take the centre yourself.', 'kia'),
    ] }),
  ] };
  CARO.rules = [
    ['Bishop first, then ...e6', 'Your light bishop comes out (...Bf5 or ...Bg4) before ...e6 shuts it in. The exception is the Panov, where it is more like a Queen\'s Gambit.'],
    ['If White plays e5', 'Hit the base of the chain with ...c5, then pile on d4 with ...Nc6 and ...Qb6.'],
    ['If White chases your bishop with pawns', 'Meet h4 with ...h5 or ...h6, and keep the bishop on the h7-b1 diagonal. Pushed pawns leave holes behind them.'],
    ['If White offers a bishop trade', 'Take it: in the Caro-Kann structure, your light bishop is the one that can turn bad.'],
    ['If e4 is defended by a knight', 'Take on e4: ...dxe4 gives you a free hand to develop and a sound position.'],
    ['If White plays slowly', 'Take the centre yourself with ...d5 and ...e5.'],
  ];

  // Slav decision tree: White's choice, then your reply
  const SL = '1.d4 d5 2.c4 c6';
  SLAV.tree = { q: 'You answer 1.d4 with 1...d5. What does White play next?', opts: [
    opt('2.c4, the Queen\'s Gambit', '1.d4 d5 2.c4', 'c6', 'The Slav: d5 is defended and your c8 bishop stays free.', 'main', { q: 'White\'s third move?', opts: [
      opt('3.Nf3 (main line)', SL + ' 3.Nf3', 'Nf6', 'Develop and watch e4.', 'main', { q: 'White\'s fourth move?', opts: [
        opt('4.Nc3', SL + ' 3.Nf3 Nf6 4.Nc3', 'dxc4', 'Take the pawn: White wins it back, but you gain time.', 'main', { q: 'How does White go after c4?', opts: [
          opt('5.a4, stopping ...b5', SL + ' 3.Nf3 Nf6 4.Nc3 dxc4 5.a4', 'Bf5', 'Your bishop comes out: the point of the Slav.', 'main', { q: 'White plays 6.e3. Now?', opts: [
            opt('6.e3', SL + ' 3.Nf3 Nf6 4.Nc3 dxc4 5.a4 Bf5 6.e3', 'e6', 'Now ...e6 is fine, with the bishop already out.', 'main'),
          ] }),
          opt('5.e4, grabbing the centre', SL + ' 3.Nf3 Nf6 4.Nc3 dxc4 5.e4', 'b5', 'Hold on to c4 while White builds a centre.', 'main-e4'),
          opt('5.e3, without a4', SL + ' 3.Nf3 Nf6 4.Nc3 dxc4 5.e3', 'b5', 'White hasn\'t stopped ...b5: keep the pawn.', 'main-e3'),
        ] }),
        opt('4.e3, quiet', SL + ' 3.Nf3 Nf6 4.e3', 'Bf5', 'Your bishop gets out before ...e6.', 'e3', { q: 'White plays 5.Nc3. Now?', opts: [
          opt('5.Nc3', SL + ' 3.Nf3 Nf6 4.e3 Bf5 5.Nc3', 'e6', 'Solid.', 'e3', { q: 'White\'s sixth move?', opts: [
            opt('6.Nh4, chasing the bishop', SL + ' 3.Nf3 Nf6 4.e3 Bf5 5.Nc3 e6 6.Nh4', 'Bg6', 'Keep the bishop: if Nxg6, hxg6 opens your h-file.', 'e3'),
            opt('6.Qb3, hitting b7', SL + ' 3.Nf3 Nf6 4.e3 Bf5 5.Nc3 e6 6.Qb3', 'Qb6', 'Meet the queen with yours.', 'e3-nc3-qb3'),
          ] }),
        ] }),
        opt('4.Qc2', SL + ' 3.Nf3 Nf6 4.Qc2', 'dxc4', 'Take anyway: the queen has to spend another move.', 'qc2', { q: 'White takes back. Now?', opts: [
          opt('5.Qxc4', SL + ' 3.Nf3 Nf6 4.Qc2 dxc4 5.Qxc4', 'Bf5', 'Now the bishop comes out, with ideas against c2.', 'qc2'),
        ] }),
      ] }),
      opt('3.Nc3', SL + ' 3.Nc3', 'Nf6', 'Develop as usual.', 'nc3', { q: 'White\'s fourth move?', opts: [
        opt('4.e3', SL + ' 3.Nc3 Nf6 4.e3', 'e6', 'Here ...Bf5 would leave b7 weak after Qb3: go for a Semi-Slav setup.', 'nc3-e3', { q: 'White plays 5.Nf3. Now?', opts: [
          opt('5.Nf3', SL + ' 3.Nc3 Nf6 4.e3 e6 5.Nf3', 'Nbd7', 'Prepare ...dxc4 and ...b5, or ...e5.', 'meran'),
        ] }),
        opt('4.Nf3', SL + ' 3.Nc3 Nf6 4.Nf3', 'dxc4', 'Back to the main line.', 'nc3'),
      ] }),
      opt('3.cxd5, the Exchange', SL + ' 3.cxd5', 'cxd5', 'Recapture: a symmetrical, solid position.', 'exch', { q: 'White plays 4.Nc3. Now?', opts: [
        opt('4.Nc3', SL + ' 3.cxd5 cxd5 4.Nc3', 'Nf6', 'Development.', 'exch', { q: 'White plays 5.Bf4. Now?', opts: [
          opt('5.Bf4', SL + ' 3.cxd5 cxd5 4.Nc3 Nf6 5.Bf4', 'Nc6', 'Develop and watch d4.', 'exch', { q: 'White plays 6.e3. Now?', opts: [
            opt('6.e3', SL + ' 3.cxd5 cxd5 4.Nc3 Nf6 5.Bf4 Nc6 6.e3', 'Bf5', 'Copy White\'s best piece: a comfortable, equal game.', 'exch'),
          ] }),
        ] }),
      ] }),
    ] }),
    opt('2.Bf4, the London', '1.d4 d5 2.Bf4', 'Nf6', 'Development.', 'london', { q: 'White plays 3.e3. Now?', opts: [
      opt('3.e3', '1.d4 d5 2.Bf4 Nf6 3.e3', 'c5', 'Hit d4 at once: no need for ...c6 when White hasn\'t played c4.', 'london', { q: 'White supports d4 with 4.c3. Now?', opts: [
        opt('4.c3', '1.d4 d5 2.Bf4 Nf6 3.e3 c5 4.c3', 'Nc6', 'More pressure on d4.', 'london', { q: 'White plays 5.Nd2. Now?', opts: [
          opt('5.Nd2', '1.d4 d5 2.Bf4 Nf6 3.e3 c5 4.c3 Nc6 5.Nd2', 'Bf5', 'Copy White\'s London bishop. Next ...e6, ...Bd6 and castle.', 'london'),
        ] }),
      ] }),
    ] }),
    opt('2.Nf3, delaying c4', '1.d4 d5 2.Nf3', 'Nf6', 'Develop and wait for White to decide.', 'nf3'),
    opt('2.e3, the Colle', '1.d4 d5 2.e3', 'Nf6', 'Develop and keep your options open.', 'colle', { q: 'White plays 3.Bd3. Now?', opts: [
      opt('3.Bd3', '1.d4 d5 2.e3 Nf6 3.Bd3', 'c5', 'Hit the centre.', 'colle'),
    ] }),
  ] };
  SLAV.rules = [
    ['Bishop out before ...e6', 'Against c4 and Nf3, ...Bf5 (or ...Bg4) comes first, then ...e6. Then your pawns and bishop work together.'],
    ['If White plays e3 and Nc3 early', 'Skip ...Bf5: Qb3 would hit b7. Go for the Semi-Slav with ...e6 and ...Nbd7.'],
    ['If White leaves c4 loose', 'Take it with ...dxc4 and, if White hasn\'t played a4, hold it with ...b5.'],
    ['If Nh4 hits your bishop', 'Keep it on g6 and take back hxg6 if it is taken: the h-file opens for your rook.'],
    ['If White skips c4 (London, Colle)', 'No need for ...c6: hit d4 with ...c5 and ...Nc6, and copy White\'s bishop with ...Bf5.'],
    ['If White plays Qb3', 'Meet it with ...Qb6 or ...Qc7; a queen trade on b6 is fine for you.'],
  ];

  // Beat the London decision tree: White's choice, then your reply
  const VL = '1.d4 d5 2.Bf4 c5 3.e3 Nc6', VM = VL + ' 4.Nf3 Nf6 5.c3 Qb6 6.Qb3 c4 7.Qc2 Bf5';
  VSLONDON.tree = { q: 'You answer 1.d4 with 1...d5. What does White play next?', opts: [
    opt('2.Bf4, the London', '1.d4 d5 2.Bf4', 'c5', 'Hit d4 before White\'s pyramid (e3 and c3) is ready.', 'main', { q: 'White\'s third move?', opts: [
      opt('3.e3 (most common)', '1.d4 d5 2.Bf4 c5 3.e3', 'Nc6', 'More pressure on d4.', 'main', { q: 'White\'s fourth move?', opts: [
        opt('4.Nf3', VL + ' 4.Nf3', 'Nf6', 'Develop and keep ...Qb6 ready.', 'main', { q: 'White\'s fifth move?', opts: [
          opt('5.c3, the pyramid', VL + ' 4.Nf3 Nf6 5.c3', 'Qb6', 'The key move: b2 has lost its guard.', 'main', { q: 'How does White deal with the threat to b2?', opts: [
            opt('6.Qb3, offering a trade', VL + ' 4.Nf3 Nf6 5.c3 Qb6 6.Qb3', 'c4', 'Kick the queen away and take queenside space.', 'main', { q: 'Where does the queen go?', opts: [
              opt('7.Qc2', VL + ' 4.Nf3 Nf6 5.c3 Qb6 6.Qb3 c4 7.Qc2', 'Bf5', 'Hit the queen again. Qxf5 would drop b2 and the rook.', 'main', { q: 'The queen has to move again. Where?', opts: [
                opt('8.Qc1, guarding b2', VM + ' 8.Qc1', 'e6', 'Now ...e6, with the bishop outside. ...Nh5 comes next.', 'main', { q: 'White plays 9.Nbd2 and you chase the bishop with ...Nh5. Where does it go?', opts: [
                  opt('10.Be5', VM + ' 8.Qc1 e6 9.Nbd2 Nh5 10.Be5', 'f6', 'Chase it again: it can\'t stay in the centre.', 'main'),
                  opt('10.Bg5', VM + ' 8.Qc1 e6 9.Nbd2 Nh5 10.Bg5', 'f6', 'Hit it again: ...g5 and ...Nxg3 follow.', 'main-bg5'),
                  opt('10.Be2, leaving it', VM + ' 8.Qc1 e6 9.Nbd2 Nh5 10.Be2', 'Nxf4', 'Take the bishop: the pair is yours and White\'s pawns are doubled.', 'main-be2'),
                ] }),
                opt('8.Qd1?! (b2 hangs)', VM + ' 8.Qd1', 'Qxb2', 'Take the pawn: your queen is safe there.', 'main-8qd1'),
                opt('8.Qxf5?? grabbing the bishop', VM + ' 8.Qxf5', 'Qxb2', 'The rook and knight are hit: White loses more than the bishop.', 'trap-qxf5'),
              ] }),
              opt('7.Qxb6, trading', VL + ' 4.Nf3 Nf6 5.c3 Qb6 6.Qb3 c4 7.Qxb6', 'axb6', 'Take toward the centre: the a-file opens for your rook.', 'qtrade'),
              opt('7.Qd1?! (b2 hangs)', VL + ' 4.Nf3 Nf6 5.c3 Qb6 6.Qb3 c4 7.Qd1', 'Qxb2', 'Take the free pawn.', '7qd1'),
            ] }),
            opt('6.Qc2', VL + ' 4.Nf3 Nf6 5.c3 Qb6 6.Qc2', 'Nh5', 'b2 is guarded, so chase the London bishop.', '6qc2'),
            opt('6.Qc1', VL + ' 4.Nf3 Nf6 5.c3 Qb6 6.Qc1', 'Nh5', 'b2 is guarded, so chase the London bishop.', '6qc1'),
            opt('6.b3', VL + ' 4.Nf3 Nf6 5.c3 Qb6 6.b3', 'Bg4', 'b3 loosened c3: pin the knight and press d4.', '6b3'),
            opt('6.Nbd2?! (b2 hangs)', VL + ' 4.Nf3 Nf6 5.c3 Qb6 6.Nbd2', 'Qxb2', 'Take it: you are a pawn up.', '6nbd2'),
          ] }),
          opt('5.Nbd2', VL + ' 4.Nf3 Nf6 5.Nbd2', 'Qb6', 'The usual hit on b2.', '5nbd2'),
          opt('5.Bd3', VL + ' 4.Nf3 Nf6 5.Bd3', 'Bg4', 'Pin the knight before ...e6.', '5bd3'),
          opt('5.dxc5', VL + ' 4.Nf3 Nf6 5.dxc5', 'e6', 'Open the bishop: c5 is won back next.', '5dxc5'),
          opt('5.Bb5', VL + ' 4.Nf3 Nf6 5.Bb5', 'Qa5+', 'A check that also hits the b5 bishop.', '5bb5'),
          opt('5.c4', VL + ' 4.Nf3 Nf6 5.c4', 'Bg4', 'Pin the knight that defends d4.', '5c4'),
        ] }),
        opt('4.c3', VL + ' 4.c3', 'Qb6', 'Hit b2 before the knight reaches f3.', '4c3', { q: 'How does White guard b2?', opts: [
          opt('5.Qb3', VL + ' 4.c3 Qb6 5.Qb3', 'c4', 'Kick the queen off b3.', '4c3', { q: 'Where does the queen go?', opts: [
            opt('6.Qc2', VL + ' 4.c3 Qb6 5.Qb3 c4 6.Qc2', 'e5', 'Strike in the centre while White\'s knight is on g1.', '4c3'),
            opt('6.Qxb6', VL + ' 4.c3 Qb6 5.Qb3 c4 6.Qxb6', 'axb6', 'Take toward the centre.', '4c3-qxb6'),
            opt('6.Qd1?! (b2 hangs)', VL + ' 4.c3 Qb6 5.Qb3 c4 6.Qd1', 'Qxb2', 'Take the pawn.', '4c3-qd1'),
          ] }),
          opt('5.Nd2?! (b2 hangs)', VL + ' 4.c3 Qb6 5.Nd2', 'Qxb2', 'Take it: b2 has no defender.', '4c3-nd2'),
        ] }),
        opt('4.Nd2', VL + ' 4.Nd2', 'cxd4', 'Exchange: after exd4 the pawn on d4 can be won.', '4nd2'),
        opt('4.Nc3', VL + ' 4.Nc3', 'a6', 'Keep White\'s pieces off b5.', '4nc3'),
        opt('4.dxc5', VL + ' 4.dxc5', 'e5', 'Take the centre with a hit on the bishop.', '4dxc5'),
        opt('4.Bd3', VL + ' 4.Bd3', 'cxd4', 'Exchange: the bishop on d3 blocks the queen from guarding d4.', '4bd3'),
      ] }),
      opt('3.dxc5', '1.d4 d5 2.Bf4 c5 3.dxc5', 'e6', 'Open the bishop to take back on c5.', '3dxc5-nf3', { q: 'White\'s fourth move?', opts: [
        opt('4.b4?, holding c5', '1.d4 d5 2.Bf4 c5 3.dxc5 e6 4.b4', 'Qf6', 'Hit the bishop and the rook on a1 at once.', 'trap-b4'),
        opt('4.e4', '1.d4 d5 2.Bf4 c5 3.dxc5 e6 4.e4', 'Nc6', 'Develop; no need to take on e4.', '3dxc5-e4'),
        opt('4.Nf3', '1.d4 d5 2.Bf4 c5 3.dxc5 e6 4.Nf3', 'Nf6', 'Develop. ...Bxc5 follows.', '3dxc5-nf3'),
      ] }),
      opt('3.c3', '1.d4 d5 2.Bf4 c5 3.c3', 'Nc6', 'Develop and press d4.', '3c3'),
      opt('3.Nc3', '1.d4 d5 2.Bf4 c5 3.Nc3', 'Nf6', 'Develop.', '3nc3'),
      opt('3.e4', '1.d4 d5 2.Bf4 c5 3.e4', 'dxe4', 'Take the pawn.', '3e4'),
      opt('3.c4', '1.d4 d5 2.Bf4 c5 3.c4', 'cxd4', 'Take: White\'s centre is gone.', '3c4'),
    ] }),
    opt('2.Nf3', '1.d4 d5 2.Nf3', 'Nf6', 'Develop and wait for White to show the plan.', '2nf3', { q: 'White\'s third move?', opts: [
      opt('3.Bf4, the London', '1.d4 d5 2.Nf3 Nf6 3.Bf4', 'c5', 'Same idea: hit d4 before c3.', '2nf3'),
      opt('3.e3, the Colle', '1.d4 d5 2.Nf3 Nf6 3.e3', 'e6', 'Solid against the Colle.', '2nf3-e3'),
    ] }),
    opt('2.Nc3', '1.d4 d5 2.Nc3', 'Nf6', 'Develop.', 'jobava', { q: 'White\'s third move?', opts: [
      opt('3.Bf4, the Jobava London', '1.d4 d5 2.Nc3 Nf6 3.Bf4', 'Bf5', 'Your bishop comes out, mirroring White\'s.', 'jobava'),
      opt('3.Bg5, the Veresov', '1.d4 d5 2.Nc3 Nf6 3.Bg5', 'h6', 'Ask the bishop.', 'veresov'),
    ] }),
    opt('2.c4, the Queen\'s Gambit', '1.d4 d5 2.c4', 'c6', 'Answer with the Slav (see the Slav course).', '2c4'),
    opt('2.e3', '1.d4 d5 2.e3', 'Nf6', 'Develop.', '2e3'),
    opt('2.Bg5', '1.d4 d5 2.Bg5', 'c5', 'Hit d4 at once.', '2bg5'),
    opt('2.e4, the Blackmar-Diemer', '1.d4 d5 2.e4', 'dxe4', 'Take the gambit pawn.', '2e4'),
  ] };
  VSLONDON.rules = [
    ['Against the London bishop: ...c5 first', 'Hit d4 on move 2, before c3 and e3 are in place.'],
    ['If b2 is unguarded', '...Qb6 hits it. If White ignores it (Nbd2, Qd1), take the pawn: your queen is not in danger.'],
    ['If White guards b2', 'Go after the f4 bishop with ...Nh5. Taking it gives you the bishop pair.'],
    ['If the queen comes to b3', 'Kick it with ...c4: queenside space, and White\'s bishop can\'t use d3.'],
    ['If the bishop sits on e5', 'Chase it with ...f6. The London bishop has few safe squares.'],
    ['If White plays c4', 'It is a Queen\'s Gambit: play the Slav with ...c6.'],
  ];

  const ITALIAN = {
    id: 'italian', name: 'Italian Game', color: 'w', sig: ['e4', 'Bc4'],
    match: ['1.e4 e5 2.Nf3'],
    tag: 'The Italian Game as White: quick development, a bishop on f7\'s diagonal and the slow, safe build-up with c3 and d3.',
    intro: 'After 1.e4 e5 2.Nf3 Nc6 3.Bc4 your bishop aims at f7, the weakest point in Black\'s camp. Against the main replies (3...Bc5 and 3...Nf6) you play the quiet Italian: c3 and d3, castle, then Re1, h3, Bb3 and a4, and bring the queen\'s knight round by Nbd2-f1-g3. d4 comes when it is strong, usually when Black has wasted time. Against weaker third moves and Black\'s other second moves (Philidor, Petrov, Latvian, Elephant) you take the centre or the free pawn. Several lines are traps where a natural Black move loses material.',
    ideas: [
      ['The bishop on c4', 'It aims at f7. Keep it safe from ...Na5 and ...d5 by dropping it back to b3 in time.'],
      ['c3 and d3 first', 'c3 prepares d4 and gives the bishop a home; d3 guards e4. Push d4 only when it gains something.'],
      ['The slow build-up', 'Castle, Re1, h3 (no ...Ng4 or ...Bg4), a4 (no ...b5), then Nbd2-f1-g3.'],
      ['Punish slow moves', 'When Black wastes time (...h6, ...Qe7, ...Nge7, ...Nd4), strike with d4 at once.'],
      ['Take free material', 'In the Petrov, Latvian and Elephant, Nxe5 or exd5 wins a pawn; after 3...Nd4 take the knight, never the e5 pawn.'],
    ],
    lines: [
      { id: 'main', ch: 'Giuoco Piano: 3...Bc5 4.c3 Nf6 5.d3', name: 'Main line: 5...d6 6.O-O O-O',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.c3 Nf6 5.d3 d6 6.O-O O-O 7.Re1 h6 8.h3 a5 9.Bb3 Re8 10.a4 Ba7 11.Nbd2',
        notes: {
          '1.e4': 'Take the centre and open lines for your bishop and queen.',
          '1...e5': 'Black takes an equal share of the centre.',
          '2.Nf3': 'Develop with an attack on e5.',
          '2...Nc6': 'Black defends e5 with a developing move.',
          '3.Bc4': 'The Italian Game: the bishop aims at f7, the weakest point in Black\'s camp.',
          '3...Bc5': 'The Giuoco Piano: Black copies you.',
          '4.c3': 'Prepare d4 and give the bishop a retreat on b3 or c2 later.',
          '4...Nf6': 'Black develops and hits e4.',
          '5.d3': 'The quiet Italian: guard e4 and keep the tension. d4 can come later, when it is stronger.',
          '6.O-O': 'Castle first.',
          '7.Re1': 'The rook backs up e4 and gets ready for d4.',
          '8.h3': 'Keep Black\'s pieces off g4.',
          '9.Bb3': 'Step back before ...Na5 or ...d5 can hit the bishop.',
          '10.a4': 'Queenside space: stop ...a4 and keep b5 for your bishop.',
          '11.Nbd2': 'The knight heads for f1 and g3, the classic manoeuvre in this structure.'
        } },
      { id: 'd6-a6', ch: 'Giuoco Piano: 3...Bc5 4.c3 Nf6 5.d3', name: '5...d6 6.O-O a6',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.c3 Nf6 5.d3 d6 6.O-O a6 7.a4 h6 8.Re1 O-O 9.h3 Re8 10.Nbd2 Be6 11.Bxe6',
        notes: {
          '7.a4': 'Stop ...b5, which would chase your bishop.',
          '8.Re1': 'Back up e4.',
          '9.h3': 'Keep g4 free of Black\'s pieces.',
          '10.Nbd2': 'Develop toward f1 and g3.',
          '11.Bxe6': 'Take: Black\'s pawns get doubled.'
        } },
      { id: 'd6-h6', ch: 'Giuoco Piano: 3...Bc5 4.c3 Nf6 5.d3', name: '5...d6 6.O-O h6',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.c3 Nf6 5.d3 d6 6.O-O h6 7.Bb3 O-O 8.a4 a5 9.Re1 Re8 10.h3 Ba7 11.Nbd2',
        notes: {
          '7.Bb3': 'Step back before ...Na5 can hit the bishop.',
          '8.a4': 'Queenside space.',
          '9.Re1': 'Back up e4.',
          '10.h3': 'Keep g4 free.'
        } },
      { id: 'd6-bb6', ch: 'Giuoco Piano: 3...Bc5 4.c3 Nf6 5.d3', name: '5...d6 6.O-O Bb6',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.c3 Nf6 5.d3 d6 6.O-O Bb6 7.Bb3 a5 8.Re1 O-O 9.a4 Ng4 10.d4 exd4 11.Bg5',
        notes: {
          '7.Bb3': 'Step back before ...Na5 can hit the bishop.',
          '8.Re1': 'Back up e4.',
          '9.a4': 'Queenside space.',
          '10.d4': 'Now strike in the centre: Black\'s knight has wandered to g4.',
          '11.Bg5': 'Develop with a hit on the queen.'
        } },
      { id: 'd6-bg4', ch: 'Giuoco Piano: 3...Bc5 4.c3 Nf6 5.d3', name: '5...d6 6.O-O Bg4',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.c3 Nf6 5.d3 d6 6.O-O Bg4 7.h3 Be6 8.Bxe6 fxe6 9.Re1 Bb6 10.Nbd2 a5 11.d4',
        notes: {
          '7.h3': 'Ask the bishop.',
          '8.Bxe6': 'Take: Black\'s pawns get doubled.',
          '9.Re1': 'Back up e4.',
          '10.Nbd2': 'Develop.',
          '11.d4': 'Now strike in the centre.'
        } },
      { id: 'd6-qe7', ch: 'Giuoco Piano: 3...Bc5 4.c3 Nf6 5.d3', name: '5...d6 6.O-O Qe7',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.c3 Nf6 5.d3 d6 6.O-O Qe7 7.b4 Bb6 8.a4 a6 9.Bb3 O-O 10.Nbd2',
        notes: {
          '7.b4': 'Gain space with a tempo on the bishop.',
          '8.a4': 'More queenside space.',
          '9.Bb3': 'Keep the bishop safe from ...b5.',
          '10.Nbd2': 'Develop.'
        } },
      { id: 'd6-ne7', ch: 'Giuoco Piano: 3...Bc5 4.c3 Nf6 5.d3', name: '5...d6 6.O-O Ne7',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.c3 Nf6 5.d3 d6 6.O-O Ne7 7.a4 a5 8.d4 exd4 9.cxd4 Bb4 10.Nc3',
        notes: {
          '7.a4': 'Queenside space.',
          '8.d4': 'Strike now: Black\'s knight left c6.',
          '9.cxd4': 'Take back: a big centre.',
          '10.Nc3': 'Develop.'
        } },
      { id: 'a6', ch: 'Giuoco Piano: 3...Bc5 4.c3 Nf6 5.d3', name: '5...a6 6.O-O d6',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.c3 Nf6 5.d3 a6 6.O-O d6 7.a4 h6 8.Re1 O-O 9.h3 Re8 10.Nbd2 Be6 11.Bxe6',
        notes: {
          '6.O-O': 'Castle.'
        } },
      { id: 'a6-ba7', ch: 'Giuoco Piano: 3...Bc5 4.c3 Nf6 5.d3', name: '5...a6 6.O-O Ba7',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.c3 Nf6 5.d3 a6 6.O-O Ba7 7.a4 d6 8.Bb3 O-O 9.h3 h6 10.Re1 Kh8 11.Nbd2',
        notes: {
          '7.a4': 'Queenside space.',
          '8.Bb3': 'Keep the bishop safe.',
          '9.h3': 'Keep g4 free.',
          '10.Re1': 'Back up e4.',
          '11.Nbd2': 'Develop.'
        } },
      { id: 'a6-oo', ch: 'Giuoco Piano: 3...Bc5 4.c3 Nf6 5.d3', name: '5...a6 6.O-O O-O',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.c3 Nf6 5.d3 a6 6.O-O O-O 7.d4 Bb6 8.Nxe5 Nxe5 9.dxe5 Nxe4 10.Bd5 Nxf2 11.Rxf2',
        notes: {
          '7.d4': 'Strike in the centre now that Black has castled.',
          '8.Nxe5': 'Take the pawn.',
          '9.dxe5': 'Take back.',
          '10.Bd5': 'Hit the knight on e4 and the rook behind it.',
          '11.Rxf2': 'Take back. You have more pieces in play.'
        } },
      { id: 'oo', ch: 'Giuoco Piano: 3...Bc5 4.c3 Nf6 5.d3', name: '5...O-O 6.O-O d5',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.c3 Nf6 5.d3 O-O 6.O-O d5 7.exd5 Nxd5 8.a4 a5 9.Re1 Nb6 10.Bb5 Bd6 11.Nbd2',
        notes: {
          '6.O-O': 'Castle.',
          '7.exd5': 'Take: Black has to recapture with the knight.',
          '8.a4': 'Queenside space.',
          '9.Re1': 'Hit e5.',
          '10.Bb5': 'Pin the knight and pressure e5.',
          '11.Nbd2': 'Develop.'
        } },
      { id: 'oo-d6', ch: 'Giuoco Piano: 3...Bc5 4.c3 Nf6 5.d3', name: '5...O-O 6.O-O d6',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.c3 Nf6 5.d3 O-O 6.O-O d6 7.Re1 h6 8.h3 a5 9.Bb3 Re8 10.a4',
        notes: {

        } },
      { id: 'oo-a6', ch: 'Giuoco Piano: 3...Bc5 4.c3 Nf6 5.d3', name: '5...O-O 6.O-O a6',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.c3 Nf6 5.d3 O-O 6.O-O a6 7.d4 Bb6 8.Nxe5 Nxe5 9.dxe5 Nxe4 10.Bd5',
        notes: {

        } },
      { id: 'oo-re8', ch: 'Giuoco Piano: 3...Bc5 4.c3 Nf6 5.d3', name: '5...O-O 6.O-O Re8',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.c3 Nf6 5.d3 O-O 6.O-O Re8 7.b4 Bb6 8.a4 a6 9.Re1 d6 10.h3',
        notes: {
          '7.b4': 'Gain space with a tempo on the bishop.',
          '8.a4': 'More space.',
          '9.Re1': 'Back up e4.',
          '10.h3': 'Keep g4 free.'
        } },
      { id: 'h6', ch: 'Giuoco Piano: 3...Bc5 4.c3 Nf6 5.d3', name: '5...h6',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.c3 Nf6 5.d3 h6 6.O-O d6 7.Bb3 O-O 8.a4 a5 9.Re1 Re8 10.h3',
        notes: {
          '6.O-O': 'Castle.'
        } },
      { id: 'qe7', ch: 'Giuoco Piano: 3...Bc5 4.c3 Nf6 5.d3', name: '5...Qe7',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.c3 Nf6 5.d3 Qe7 6.Bb3 a6 7.O-O d6 8.Re1 Ng4 9.Re2 Ba7 10.Nbd2',
        notes: {
          '6.Bb3': 'Keep the bishop safe from ...d5 and ...Na5.',
          '7.O-O': 'Castle.',
          '8.Re1': 'Back up e4.',
          '9.Re2': 'Guard f2 against the knight and bishop.',
          '10.Nbd2': 'Develop.'
        } },
      { id: 'd5', ch: 'Giuoco Piano: 3...Bc5 4.c3 Nf6 5.d3', name: '5...d5',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.c3 Nf6 5.d3 d5 6.exd5 Nxd5 7.Qb3 Nf6 8.d4 exd4 9.Bxf7+ Kf8 10.O-O',
        notes: {
          '6.exd5': 'Take.',
          '7.Qb3': 'Hit the knight on d5 and the pawn on f7.',
          '8.d4': 'Open the centre.',
          '9.Bxf7+': 'Take with check: Black\'s king can\'t castle.',
          '10.O-O': 'Castle. Black\'s king is stuck in the middle.'
        } },
      { id: 'a5', ch: 'Giuoco Piano: 3...Bc5 4.c3 Nf6 5.d3', name: '5...a5',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.c3 Nf6 5.d3 a5 6.O-O Ba7 7.Re1 d6 8.h3 h6 9.Nbd2 g5 10.Nf1',
        notes: {
          '6.O-O': 'Castle.',
          '7.Re1': 'Back up e4.',
          '8.h3': 'Keep g4 free.',
          '9.Nbd2': 'Develop.',
          '10.Nf1': 'On to g3: the classic regrouping.'
        } },
      { id: 'bb6', ch: 'Giuoco Piano: 3...Bc5 4.c3 Nf6 5.d3', name: '5...Bb6',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.c3 Nf6 5.d3 Bb6 6.Bb3 d5 7.Qe2 dxe4 8.dxe4 h6 9.O-O a5 10.Nbd2',
        notes: {
          '6.Bb3': 'Keep the bishop safe.',
          '7.Qe2': 'Back up e4.',
          '8.dxe4': 'Take back.',
          '9.O-O': 'Castle.',
          '10.Nbd2': 'Develop.'
        } },
      { id: 'ng4', ch: 'Giuoco Piano: 3...Bc5 4.c3 Nf6 5.d3', name: '5...Ng4?!',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.c3 Nf6 5.d3 Ng4 6.d4 exd4 7.cxd4 Bb6 8.Nc3 d6 9.Bg5',
        notes: {
          '5...Ng4': 'Black moves a piece twice to hit f2.',
          '6.d4': 'Hit back in the centre: the bishop on c5 is attacked.',
          '7.cxd4': 'Take back: a big centre.',
          '8.Nc3': 'Develop.',
          '9.Bg5': 'Develop with a hit on the queen.'
        } },
      { id: 'd6-4', ch: 'Giuoco Piano: other fourth moves', name: '4...d6',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.c3 d6 5.d4 exd4 6.cxd4 Bb6 7.O-O Nf6 8.h3 O-O 9.Re1',
        notes: {
          '5.d4': 'Without ...Nf6, d4 at once is strong.',
          '6.cxd4': 'A big centre.',
          '7.O-O': 'Castle.',
          '8.h3': 'Keep g4 free.',
          '9.Re1': 'Back up e4.'
        } },
      { id: 'qe7-4', ch: 'Giuoco Piano: other fourth moves', name: '4...Qe7',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.c3 Qe7 5.O-O Bb6 6.Re1 d6 7.d4 Bg4 8.Bb5 a6 9.Ba4',
        notes: {
          '5.O-O': 'Castle.',
          '6.Re1': 'Back up e4.',
          '7.d4': 'Strike in the centre.',
          '8.Bb5': 'Pin the knight.',
          '9.Ba4': 'Keep the pin.'
        } },
      { id: 'bb6-4', ch: 'Giuoco Piano: other fourth moves', name: '4...Bb6',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.c3 Bb6 5.d4 exd4 6.cxd4 d6 7.O-O Nf6 8.h3 O-O 9.Re1',
        notes: {
          '5.d4': 'Strike in the centre at once.',
          '6.cxd4': 'A big centre.'
        } },
      { id: 'nge7-4', ch: 'Giuoco Piano: other fourth moves', name: '4...Nge7',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.c3 Nge7 5.O-O O-O 6.d4 Bb6 7.d5 Nb8 8.a4',
        notes: {
          '5.O-O': 'Castle.',
          '6.d4': 'Strike in the centre.',
          '7.d5': 'Gain space with a tempo on the knight.',
          '8.a4': 'Queenside space.'
        } },
      { id: 'qf6-4', ch: 'Giuoco Piano: other fourth moves', name: '4...Qf6',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.c3 Qf6 5.d4 Bb6 6.O-O d6 7.Bb5 a6 8.Bg5',
        notes: {
          '5.d4': 'Strike: the queen on f6 blocks Black\'s knight.',
          '6.O-O': 'Castle.',
          '7.Bb5': 'Pin the knight.',
          '8.Bg5': 'Develop with a hit on the queen.'
        } },
      { id: 'd5-4', ch: 'Giuoco Piano: other fourth moves', name: '4...d5?!',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.c3 d5 5.exd5 Nce7 6.Nxe5 Bd6 7.d4 Nf6 8.Bb5+',
        notes: {
          '5.exd5': 'Take.',
          '6.Nxe5': 'Take another pawn.',
          '7.d4': 'A big centre.',
          '8.Bb5+': 'Develop with check.'
        } },
      { id: 'tk', ch: 'Two Knights: 3...Nf6 4.d3', name: '4...Bc5 5.c3',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Nf6 4.d3 Bc5 5.c3 d6 6.O-O a6 7.a4 h6 8.Re1 O-O 9.h3 Re8 10.Nbd2',
        notes: {
          '3...Nf6': 'The Two Knights: Black hits e4 at once.',
          '4.d3': 'Guard e4. The quiet way, with the same plans as against ...Bc5.',
          '5.c3': 'Prepare d4 and make room for the bishop.'
        } },
      { id: 'tk-be7', ch: 'Two Knights: 3...Nf6 4.d3', name: '4...Be7',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Nf6 4.d3 Be7 5.O-O O-O 6.a4 d5 7.exd5 Nxd5 8.h3 Kh8 9.c3',
        notes: {
          '5.O-O': 'Castle.',
          '6.a4': 'Queenside space.',
          '7.exd5': 'Take.',
          '8.h3': 'Keep g4 free.',
          '9.c3': 'Prepare d4.'
        } },
      { id: 'tk-be7-d5', ch: 'Two Knights: 3...Nf6 4.d3', name: '4...Be7 5.O-O d5',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Nf6 4.d3 Be7 5.O-O d5 6.exd5 Nxd5 7.Re1 f6 8.d4 Nb6 9.Bb3',
        notes: {
          '6.exd5': 'Take.',
          '7.Re1': 'Hit e5.',
          '8.d4': 'Open the centre.',
          '9.Bb3': 'Keep the bishop safe.'
        } },
      { id: 'tk-h6', ch: 'Two Knights: 3...Nf6 4.d3', name: '4...h6',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Nf6 4.d3 h6 5.c3 g5 6.d4 d6 7.d5 Ne7 8.Bd3 c6 9.c4',
        notes: {
          '5.c3': 'Prepare d4.',
          '6.d4': 'Strike in the centre.',
          '7.d5': 'Gain space with a tempo on the knight.',
          '8.Bd3': 'Keep the bishop safe.',
          '9.c4': 'Clamp the queenside.'
        } },
      { id: 'tk-d6', ch: 'Two Knights: 3...Nf6 4.d3', name: '4...d6',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Nf6 4.d3 d6 5.Ng5 d5 6.exd5 b5 7.dxc6 bxc4 8.dxc4 Qxd1+ 9.Kxd1',
        notes: {
          '5.Ng5': 'Hit f7 twice.',
          '6.exd5': 'Take.',
          '7.dxc6': 'Take the knight.',
          '8.dxc4': 'Take back.',
          '9.Kxd1': 'Take back. You are a pawn up in the endgame.'
        } },
      { id: 'tk-d5', ch: 'Two Knights: 3...Nf6 4.d3', name: '4...d5',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Nf6 4.d3 d5 5.exd5 Nxd5 6.O-O Be7 7.Re1 f6 8.d4 Nb6 9.Bb3',
        notes: {
          '5.exd5': 'Take.',
          '6.O-O': 'Castle.'
        } },
      { id: 'tk-na5', ch: 'Two Knights: 3...Nf6 4.d3', name: '4...Na5',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Nf6 4.d3 Na5 5.Nxe5 Nxc4 6.Nxc4 d5 7.exd5 Qe7+ 8.Ne3',
        notes: {
          '5.Nxe5': 'Take the pawn while the knight hits your bishop.',
          '6.Nxc4': 'Take back.',
          '7.exd5': 'Take.',
          '8.Ne3': 'Block the check. You are a pawn up.'
        } },
      { id: 'tk-a6', ch: 'Two Knights: 3...Nf6 4.d3', name: '4...a6',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Nf6 4.d3 a6 5.O-O Bc5 6.c3 d6 7.a4 h6 8.Re1',
        notes: {
          '5.O-O': 'Castle.',
          '6.c3': 'Prepare d4.'
        } },
      { id: 'tk-bb4', ch: 'Two Knights: 3...Nf6 4.d3', name: '4...Bb4+',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Nf6 4.d3 Bb4+ 5.c3 Bc5 6.O-O Bb6 7.a4 d6 8.Nbd2',
        notes: {
          '5.c3': 'Block with a pawn that hits the bishop.',
          '6.O-O': 'Castle.',
          '7.a4': 'Queenside space.',
          '8.Nbd2': 'Develop.'
        } },
      { id: 'tk-d6-be6', ch: 'Two Knights: 3...Nf6 4.d3', name: '4...d6 5.Ng5 Be6',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Nf6 4.d3 d6 5.Ng5 Be6 6.Nxe6 fxe6 7.Bxe6 Qe7 8.Bh3 g6 9.O-O',
        notes: {
          '6.Nxe6': 'Take the bishop: Black\'s pawns get doubled.',
          '7.Bxe6': 'Take the pawn with the bishop.',
          '8.Bh3': 'The bishop is safe here, a clean pawn up.',
          '9.O-O': 'Castle.'
        } },
      { id: 'be7', ch: 'Black\'s third-move options', name: '3...Be7',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Be7 4.d4 exd4 5.O-O d6 6.Nxd4 Nf6 7.Re1 Nxd4 8.Qxd4',
        notes: {
          '3...Be7': 'The Hungarian Defence: solid but passive.',
          '4.d4': 'Strike in the centre at once.',
          '5.O-O': 'Castle: win the pawn back later.',
          '6.Nxd4': 'Take back.',
          '7.Re1': 'Back up e4.',
          '8.Qxd4': 'Take back: a strong queen in the centre.'
        } },
      { id: 'd6', ch: 'Black\'s third-move options', name: '3...d6',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 d6 4.c3 f5 5.d3 fxe4 6.dxe4 Nf6 7.O-O Qe7 8.Re1',
        notes: {
          '4.c3': 'Prepare d4.',
          '5.d3': 'Guard e4.',
          '6.dxe4': 'Take back.',
          '7.O-O': 'Castle.',
          '8.Re1': 'Back up e4.'
        } },
      { id: 'nd4', ch: 'Black\'s third-move options', name: '3...Nd4: don\'t grab e5',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Nd4 4.Nxd4 exd4 5.O-O c6 6.d3 Nf6 7.Re1 d6 8.Nd2',
        notes: {
          '3...Nd4': 'A trap: if you take on e5, ...Qg5 hits the knight and g2.',
          '4.Nxd4': 'Take the knight instead.',
          '5.O-O': 'Castle.',
          '6.d3': 'Guard e4.',
          '7.Re1': 'Back up e4.',
          '8.Nd2': 'Develop. Black has moved the same piece twice.'
        } },
      { id: 'f5', ch: 'Black\'s third-move options', name: '3...f5',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 f5 4.d3 d6 5.O-O Na5 6.Bxg8 Rxg8 7.d4 fxe4 8.Nfd2',
        notes: {
          '3...f5': 'The Rousseau Gambit.',
          '4.d3': 'Guard e4.',
          '5.O-O': 'Castle.',
          '6.Bxg8': 'Take: Black can\'t castle soon.',
          '7.d4': 'Open the centre.',
          '8.Nfd2': 'Hit e4 again.'
        } },
      { id: 'g6', ch: 'Black\'s third-move options', name: '3...g6',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 g6 4.d3 h6 5.c3 Bg7 6.d4 d6 7.O-O',
        notes: {
          '4.d3': 'Guard e4.',
          '5.c3': 'Prepare d4.',
          '6.d4': 'Strike in the centre.',
          '7.O-O': 'Castle.'
        } },
      { id: 'h6-3', ch: 'Black\'s third-move options', name: '3...h6',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 h6 4.d4 exd4 5.Nxd4 Nf6 6.Nc3 Bb4 7.Nxc6',
        notes: {
          '4.d4': 'Strike in the centre: Black is slow.',
          '5.Nxd4': 'Take back.',
          '6.Nc3': 'Develop.',
          '7.Nxc6': 'Take: Black\'s pawns are damaged.'
        } },
      { id: 'a6-3', ch: 'Black\'s third-move options', name: '3...a6',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 a6 4.O-O Be7 5.Re1 d6 6.d4 Bg4 7.c3',
        notes: {
          '4.O-O': 'Castle.',
          '5.Re1': 'Back up e4.',
          '6.d4': 'Strike in the centre.',
          '7.c3': 'Firm up d4.'
        } },
      { id: 'qf6-3', ch: 'Black\'s third-move options', name: '3...Qf6',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Qf6 4.O-O d6 5.Nc3 Qd8 6.d4 Bg4 7.h3',
        notes: {
          '4.O-O': 'Castle.',
          '5.Nc3': 'Develop.',
          '6.d4': 'Strike in the centre.',
          '7.h3': 'Ask the bishop.'
        } },
      { id: 'bb4-3', ch: 'Black\'s third-move options', name: '3...Bb4',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Bb4 4.c3 Ba5 5.O-O Bb6 6.d4 exd4 7.a4',
        notes: {
          '4.c3': 'Hit the bishop.',
          '5.O-O': 'Castle.',
          '6.d4': 'Strike in the centre.',
          '7.a4': 'Hit the bishop again.'
        } },
      { id: 'nge7-3', ch: 'Black\'s third-move options', name: '3...Nge7',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Nge7 4.O-O Ng6 5.d4 h6 6.Nc3 d6 7.dxe5',
        notes: {
          '4.O-O': 'Castle.',
          '5.d4': 'Strike in the centre.',
          '6.Nc3': 'Develop.',
          '7.dxe5': 'Take.'
        } },
      { id: 'qe7-3', ch: 'Black\'s third-move options', name: '3...Qe7',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Qe7 4.O-O Nf6 5.d4 d6 6.Nc3 Bg4 7.Bb5',
        notes: {
          '4.O-O': 'Castle.',
          '5.d4': 'Strike in the centre.',
          '6.Nc3': 'Develop.',
          '7.Bb5': 'Pin the knight.'
        } },
      { id: 'nd4-bc5', ch: 'Black\'s third-move options', name: '3...Nd4 4.Nxd4 exd4 5.O-O Bc5',
        pgn: '1.e4 e5 2.Nf3 Nc6 3.Bc4 Nd4 4.Nxd4 exd4 5.O-O Bc5 6.Bxf7+ Kf8 7.Bb3 c6 8.c3 d5 9.d3',
        notes: {
          '6.Bxf7+': 'Take with check: Black\'s king loses the right to castle.',
          '7.Bb3': 'Back to safety. You are a pawn up.',
          '8.c3': 'Challenge the d4 pawn.',
          '9.d3': 'Open the bishop and guard e4.'
        } },
      { id: 'd6-2', ch: 'Black avoids 2...Nc6', name: '2...d6 (Philidor)',
        pgn: '1.e4 e5 2.Nf3 d6 3.d4 Nf6 4.Nc3 exd4 5.Nxd4 Be7 6.Bf4 Nc6 7.Qd2',
        notes: {
          '2...d6': 'The Philidor Defence.',
          '3.d4': 'Take the centre.',
          '4.Nc3': 'Develop.',
          '5.Nxd4': 'Take back: a strong knight.',
          '6.Bf4': 'Develop.',
          '7.Qd2': 'Connect the rooks: queenside castling is possible.'
        } },
      { id: 'nf6-2', ch: 'Black avoids 2...Nc6', name: '2...Nf6 (Petrov)',
        pgn: '1.e4 e5 2.Nf3 Nf6 3.Nxe5 d6 4.Nf3 Nxe4 5.d4 d5 6.Bd3 Be7 7.O-O',
        notes: {
          '2...Nf6': 'The Petrov Defence: Black hits e4.',
          '3.Nxe5': 'Take the pawn.',
          '4.Nf3': 'Back out of attack.',
          '5.d4': 'Take the centre.',
          '6.Bd3': 'Hit the knight.',
          '7.O-O': 'Castle.'
        } },
      { id: 'f5-2', ch: 'Black avoids 2...Nc6', name: '2...f5 (Latvian)',
        pgn: '1.e4 e5 2.Nf3 f5 3.Nxe5 Qf6 4.d4 d6 5.Nd3 fxe4 6.Nf4 Nc6 7.d5',
        notes: {
          '2...f5': 'The Latvian Gambit.',
          '3.Nxe5': 'Take the pawn.',
          '4.d4': 'Take the centre.',
          '5.Nd3': 'Retreat the knight to safety. It goes to f4 next.',
          '6.Nf4': 'Hit the queen with the knight.',
          '7.d5': 'Gain space with a tempo.'
        } },
      { id: 'qe7-2', ch: 'Black avoids 2...Nc6', name: '2...Qe7',
        pgn: '1.e4 e5 2.Nf3 Qe7 3.d4 Nf6 4.dxe5 Nxe4 5.Bc4 Qb4+ 6.Nbd2',
        notes: {
          '3.d4': 'Take the centre.',
          '4.dxe5': 'Take.',
          '5.Bc4': 'Develop.',
          '6.Nbd2': 'Block the check with a developing move.'
        } },
      { id: 'qf6-2', ch: 'Black avoids 2...Nc6', name: '2...Qf6',
        pgn: '1.e4 e5 2.Nf3 Qf6 3.Nc3 Nc6 4.Bc4 d6 5.O-O Qd8 6.d4',
        notes: {
          '3.Nc3': 'Develop.',
          '4.Bc4': 'Develop.',
          '5.O-O': 'Castle.'
        } },
      { id: 'd5-2', ch: 'Black avoids 2...Nc6', name: '2...d5 (Elephant)',
        pgn: '1.e4 e5 2.Nf3 d5 3.exd5 e4 4.Qe2 Nf6 5.d3 Qxd5 6.Nc3',
        notes: {
          '2...d5': 'The Elephant Gambit.',
          '3.exd5': 'Take.',
          '4.Qe2': 'Hit e4.',
          '5.d3': 'Open lines.',
          '6.Nc3': 'Develop with a hit on the queen.'
        } },
      { id: 'bc5-2', ch: 'Black avoids 2...Nc6', name: '2...Bc5',
        pgn: '1.e4 e5 2.Nf3 Bc5 3.Nxe5 d6 4.Nf3 Nf6 5.d3 h6 6.c3',
        notes: {
          '3.Nxe5': 'Take the pawn.',
          '4.Nf3': 'Step back.',
          '5.d3': 'Guard e4.',
          '6.c3': 'Prepare d4.'
        } },
      { id: 'nf6-2-nc6', ch: 'Black avoids 2...Nc6', name: '2...Nf6 3.Nxe5 Nc6',
        pgn: '1.e4 e5 2.Nf3 Nf6 3.Nxe5 Nc6 4.Nxc6 dxc6 5.d3 Be6 6.c3 Qe7 7.Qa4',
        notes: {
          '4.Nxc6': 'Take the knight.',
          '5.d3': 'Guard e4.',
          '6.c3': 'Firm up d4.',
          '7.Qa4': 'Pin and develop.'
        } },
      { id: 'nf6-2-nxe4', ch: 'Black avoids 2...Nc6', name: '2...Nf6 3.Nxe5 Nxe4?',
        pgn: '1.e4 e5 2.Nf3 Nf6 3.Nxe5 Nxe4 4.Qe2 Qe7 5.Qxe4 d6 6.d4 dxe5 7.dxe5',
        notes: {
          '3...Nxe4': 'A mistake: Black copies your capture.',
          '4.Qe2': 'Hit the knight on e4.',
          '5.Qxe4': 'Take it.',
          '6.d4': 'Protect the knight.',
          '7.dxe5': 'Take back. You are a pawn up.'
        } },
      { id: 'd6-2-bg4', ch: 'Black avoids 2...Nc6', name: '2...d6 3.d4 Bg4',
        pgn: '1.e4 e5 2.Nf3 d6 3.d4 Bg4 4.Nc3 exd4 5.Qxd4 Nc6 6.Bb5 Bd7 7.Bxc6',
        notes: {
          '4.Nc3': 'Develop.',
          '5.Qxd4': 'Take back with the queen.',
          '6.Bb5': 'Pin the knight.',
          '7.Bxc6': 'Take: Black\'s pawns are damaged.'
        } },
      { id: 'd6-2-nd7', ch: 'Black avoids 2...Nc6', name: '2...d6 3.d4 Nd7',
        pgn: '1.e4 e5 2.Nf3 d6 3.d4 Nd7 4.Bc4 Ngf6 5.dxe5 Nxe5 6.Nxe5 dxe5 7.Bxf7+',
        notes: {
          '4.Bc4': 'Aim at f7.',
          '5.dxe5': 'Take.',
          '6.Nxe5': 'Take again.',
          '7.Bxf7+': 'Take with check: Black\'s king is exposed.'
        } },
      { id: 'd6-2-nc6', ch: 'Black avoids 2...Nc6', name: '2...d6 3.d4 Nc6',
        pgn: '1.e4 e5 2.Nf3 d6 3.d4 Nc6 4.d5 Nce7 5.c4 f5 6.Nc3 Nf6 7.exf5',
        notes: {
          '4.d5': 'Gain space with a tempo on the knight.',
          '5.c4': 'Clamp the centre.',
          '6.Nc3': 'Develop.',
          '7.exf5': 'Take: Black\'s kingside is loosened.'
        } },
    ],
  };

  const VSFLANK = {
    id: 'vsflank', name: 'Vs English and Reti', color: 'b', sig: ['c6', 'd5'],
    match: ['1.c4', '1.Nf3', '1.f4', '1.b3', '1.g3', '1.Nc3', '1.b4', '1.e3', '1.d3', '1.g4', '1.a3'],
    tag: 'Black against everything except 1.e4 and 1.d4: the same ...c6 and ...d5 structures as your Caro-Kann and Slav.',
    intro: 'Against 1.c4 you play 1...c6 and ...d5, and against 1.Nf3 1...d5 and ...c6, so most games turn into the Slav or Caro-Kann structures you already know. When White plays d4, it is simply a Slav. Without d4, develop with ...Nf6, ...Bf5 or ...Bg4 (before ...e6, so the bishop isn\'t shut in), ...e6 and ...Be7 or ...Bd6. Two changes to remember: when White\'s knight sits on c3 before d4, ...d4 gains space with a tempo, and against an early fianchetto (Bg2 before Nf3) ...e5 takes the whole centre. Odd first moves (1.b3, 1.f4, 1.g3, 1.b4, 1.g4) get simple, sound answers.',
    ideas: [
      ['c6 and d5', 'Your Caro-Kann and Slav structure: d5 is firm, and the light bishop gets out before ...e6.'],
      ['Bishop out first', '...Bf5 or ...Bg4 before ...e6. If White chases it with Nh4, step aside to e4, g4 or g6.'],
      ['...d4 against Nc3', 'When the c3 knight blocks White\'s c-pawn and d4 is not played, ...d4 kicks the knight and takes space.'],
      ['...e5 against a fianchetto', 'Against Bg2 without Nf3 (1.g3 d5 2.Bg2, 1.c4 c6 2.g3 d5 3.Bg2) or 1.b3 d5 2.e3, take the full centre with ...e5.'],
      ['If White plays d4, it is a Slav', 'Many lines transpose: 1.c4 c6 2.d4, 1.Nf3 d5 2.d4 Nf6 3.c4 c6 and so on.'],
    ],
    lines: [
      { id: 'eng-main', ch: '1.c4: ...c6 and ...d5', name: '1.c4 c6 2.Nf3 d5 3.e3 Nf6',
        pgn: '1.c4 c6 2.Nf3 d5 3.e3 Nf6 4.d4 Bf5 5.Nc3 e6 6.Nh4 Be4 7.f3 Bg6',
        notes: {
          '1.c4': 'The English Opening: White fights for d5 from the side.',
          '1...c6': 'Your Slav and Caro-Kann setup: c6 first, then ...d5. You get the same structures you already know.',
          '2.Nf3': 'The most common reply. White keeps d4 in reserve.',
          '2...d5': 'Take the centre.',
          '3.e3': 'Solid: White backs up c4 and d4.',
          '3...Nf6': 'Develop and guard d5.',
          '4.d4': 'Now a Slav with e3: you know this one.',
          '4...Bf5': 'The bishop comes out before ...e6 shuts it in.',
          '5.Nc3': 'Develop.',
          '5...e6': 'Solid: back up d5 and open the dark bishop.',
          '6.Nh4': 'White chases your bishop.',
          '6...Be4': 'Step aside: f3 would weaken White\'s king and block the knight.',
          '7.f3': 'White kicks the bishop.',
          '7...Bg6': 'Back to g6. If Nxg6, hxg6 opens the h-file for your rook.'
        } },
      { id: 'eng-g3', ch: '1.c4: ...c6 and ...d5', name: '2.Nf3 d5 3.g3 Nf6',
        pgn: '1.c4 c6 2.Nf3 d5 3.g3 Nf6 4.d4 Bf5 5.Nc3 e6 6.Nh4 dxc4 7.Nxf5 exf5',
        notes: {
          '3.g3': 'White wants a fianchetto.',
          '3...Nf6': 'Develop.',
          '4.d4': 'A Slav with g3.',
          '4...Bf5': 'The bishop comes out before ...e6.',
          '5.Nc3': 'Develop.',
          '5...e6': 'Back up d5.',
          '6.Nh4': 'White chases the bishop.',
          '6...dxc4': 'Take the pawn while the knight is on the rim.',
          '7.Nxf5': 'White takes the bishop.',
          '7...exf5': 'Take back. You won the c4 pawn for the bishop pair.'
        } },
      { id: 'eng-b3', ch: '1.c4: ...c6 and ...d5', name: '2.Nf3 d5 3.b3 Nf6',
        pgn: '1.c4 c6 2.Nf3 d5 3.b3 Nf6 4.e3 Bg4 5.Nc3 e6 6.Bb2 Nbd7 7.Be2 Be7',
        notes: {
          '3.b3': 'A double fianchetto setup.',
          '3...Nf6': 'Develop.',
          '4.e3': 'Quiet.',
          '4...Bg4': 'Pin the knight, outside the pawn chain.',
          '5.Nc3': 'Develop.',
          '5...e6': 'Solid.',
          '6.Bb2': 'Develop.',
          '6...Nbd7': 'Develop, ready for ...e5.',
          '7.Be2': 'Develop.',
          '7...Be7': 'Develop and castle next.'
        } },
      { id: 'eng-cxd5', ch: '1.c4: ...c6 and ...d5', name: '2.Nf3 d5 3.cxd5 cxd5',
        pgn: '1.c4 c6 2.Nf3 d5 3.cxd5 cxd5 4.Nc3 Nf6 5.d4 e6 6.Bg5 Nc6 7.e3 h6 8.Bh4 Be7 9.Bd3 Ne4',
        notes: {
          '3.cxd5': 'White exchanges.',
          '3...cxd5': 'Take back: an Exchange Slav. The position is level and symmetric.',
          '4.Nc3': 'Develop.',
          '4...Nf6': 'Develop.',
          '5.d4': 'Centre.',
          '5...e6': 'Solid.',
          '6.Bg5': 'Pin the knight.',
          '6...Nc6': 'Develop first: the bishop can go to e7 later.',
          '7.e3': 'Develop.',
          '7...h6': 'Ask the bishop.',
          '8.Bh4': 'It keeps the pin.',
          '8...Be7': 'Break the pin.',
          '9.Bd3': 'Develop.',
          '9...Ne4': 'Trade pieces with an active knight.'
        } },
      { id: 'eng-d4', ch: '1.c4: ...c6 and ...d5', name: '2.Nf3 d5 3.d4: a Slav',
        pgn: '1.c4 c6 2.Nf3 d5 3.d4 Nf6 4.Nc3 e6 5.Bg5 Nbd7 6.cxd5 exd5',
        notes: {
          '3.d4': 'Now it is a Slav.',
          '3...Nf6': 'Develop.',
          '4.Nc3': 'Develop.',
          '4...e6': 'The Semi-Slav setup.',
          '5.Bg5': 'Pin the knight.',
          '5...Nbd7': 'Develop and support f6.',
          '6.cxd5': 'White exchanges.',
          '6...exd5': 'Take back with the e-pawn: your light bishop gets free.'
        } },
      { id: 'eng-qc2', ch: '1.c4: ...c6 and ...d5', name: '2.Nf3 d5 3.Qc2',
        pgn: '1.c4 c6 2.Nf3 d5 3.Qc2 Nf6 4.d4 g6 5.e3 Bf5 6.Qb3 Qb6',
        notes: {
          '3.Qc2': 'White keeps d4 back.',
          '3...Nf6': 'Develop.',
          '4.d4': 'A Slav after all.',
          '4...g6': 'With the queen on c2, ...g6 and ...Bg7 is a good setup.',
          '5.e3': 'Solid.',
          '5...Bf5': 'Develop with a hit on the queen.',
          '6.Qb3': 'The queen moves on.',
          '6...Qb6': 'Offer a queen trade.'
        } },
      { id: 'eng-nc3', ch: '1.c4: ...c6 and ...d5', name: '2.Nc3 d5 3.cxd5 cxd5',
        pgn: '1.c4 c6 2.Nc3 d5 3.cxd5 cxd5 4.d4 Nf6 5.Bf4 Nc6 6.e3 Bf5 7.Qb3 Na5',
        notes: {
          '2.Nc3': 'Develop.',
          '2...d5': 'Take the centre.',
          '3.cxd5': 'White exchanges.',
          '3...cxd5': 'Take back.',
          '4.d4': 'An Exchange Slav.',
          '4...Nf6': 'Develop.',
          '5.Bf4': 'An active bishop.',
          '5...Nc6': 'Develop.',
          '6.e3': 'Solid.',
          '6...Bf5': 'Copy White: the bishop is good on f5.',
          '7.Qb3': 'White hits b7.',
          '7...Na5': 'Hit the queen and keep b7 safe.'
        } },
      { id: 'eng-nc3-d4', ch: '1.c4: ...c6 and ...d5', name: '2.Nc3 d5 3.d4',
        pgn: '1.c4 c6 2.Nc3 d5 3.d4 Nf6 4.Nf3 e6 5.Bg5 Nbd7 6.cxd5 exd5',
        notes: {
          '3.d4': 'A Slav.',
          '3...Nf6': 'Develop.'
        } },
      { id: 'eng-nc3-e3', ch: '1.c4: ...c6 and ...d5', name: '2.Nc3 d5 3.e3',
        pgn: '1.c4 c6 2.Nc3 d5 3.e3 Nf6 4.d4 Bf5 5.cxd5 cxd5 6.Qb3 Nc6 7.Qxb7 Bd7',
        notes: {
          '3.e3': 'Quiet.',
          '3...Nf6': 'Develop.',
          '4.d4': 'A Slav with e3.',
          '4...Bf5': 'The bishop comes out.',
          '5.cxd5': 'White exchanges.',
          '5...cxd5': 'Take back.',
          '6.Qb3': 'White hits b7.',
          '6...Nc6': 'Develop and let b7 go: after Qxb7, ...Bd7, ...Rb8 and ...Nb4 chase the queen and win time.',
          '7.Qxb7': 'White takes.',
          '7...Bd7': 'Next ...Rb8 and ...Nb4: the queen is in danger and White falls behind.'
        } },
      { id: 'eng-nc3-g3', ch: '1.c4: ...c6 and ...d5', name: '2.Nc3 d5 3.g3',
        pgn: '1.c4 c6 2.Nc3 d5 3.g3 d4 4.Nb1 e5 5.d3 Nf6 6.Nf3 Bd6 7.Bg2 O-O',
        notes: {
          '3.g3': 'A fianchetto.',
          '3...d4': 'Gain space with a tempo on the knight.',
          '4.Nb1': 'The knight goes back.',
          '4...e5': 'A big centre.',
          '5.d3': 'Quiet.',
          '5...Nf6': 'Develop.',
          '6.Nf3': 'Develop.',
          '6...Bd6': 'Protect e5.',
          '7.Bg2': 'Develop.',
          '7...O-O': 'Castle.'
        } },
      { id: 'eng-nc3-e4', ch: '1.c4: ...c6 and ...d5', name: '2.Nc3 d5 3.e4 d4',
        pgn: '1.c4 c6 2.Nc3 d5 3.e4 d4 4.Nce2 e5 5.d3 Nf6 6.g3 Bb4+ 7.Bd2 c5',
        notes: {
          '3.e4': 'White grabs the centre.',
          '3...d4': 'Gain space with a tempo on the knight.',
          '4.Nce2': 'The knight steps back.',
          '4...e5': 'A big centre.',
          '5.d3': 'Quiet.',
          '5...Nf6': 'Develop.',
          '6.g3': 'A fianchetto.',
          '6...Bb4+': 'Check: trade off White\'s good bishop.',
          '7.Bd2': 'Block.',
          '7...c5': 'Hold d4.'
        } },
      { id: 'eng-g3-2', ch: '1.c4: ...c6 and ...d5', name: '2.g3 d5 3.Bg2 e5',
        pgn: '1.c4 c6 2.g3 d5 3.Bg2 e5 4.cxd5 cxd5 5.d4 e4 6.Nc3 Nf6 7.Qb3 h6',
        notes: {
          '2.g3': 'A fianchetto.',
          '2...d5': 'Take the centre.',
          '3.Bg2': 'Develop.',
          '3...e5': 'With the bishop on g2, take the full centre at once.',
          '4.cxd5': 'White exchanges.',
          '4...cxd5': 'Take back: a big centre.',
          '5.d4': 'White hits e5.',
          '5...e4': 'Gain space.',
          '6.Nc3': 'Develop.',
          '6...Nf6': 'Develop and guard d5.',
          '7.Qb3': 'White hits d5 and b7.',
          '7...h6': 'Keep the bishop off g5 so the knight keeps guarding d5.'
        } },
      { id: 'eng-g3-2-cxd5', ch: '1.c4: ...c6 and ...d5', name: '2.g3 d5 3.cxd5',
        pgn: '1.c4 c6 2.g3 d5 3.cxd5 cxd5 4.Bg2 Nf6 5.d4 Bf5 6.Nf3 e6',
        notes: {
          '3.cxd5': 'White exchanges.',
          '3...cxd5': 'Take back.',
          '4.Bg2': 'Develop.',
          '4...Nf6': 'Develop.',
          '5.d4': 'Centre.',
          '5...Bf5': 'The bishop comes out.',
          '6.Nf3': 'Develop.',
          '6...e6': 'Solid.'
        } },
      { id: 'eng-b3-2', ch: '1.c4: ...c6 and ...d5', name: '2.b3 d5 3.Bb2',
        pgn: '1.c4 c6 2.b3 d5 3.Bb2 Bf5 4.g3 Nf6 5.Bg2 e6 6.Nf3 Nbd7 7.d3 h6',
        notes: {
          '2.b3': 'A fianchetto.',
          '2...d5': 'Take the centre.',
          '3.Bb2': 'Develop.',
          '3...Bf5': 'The bishop comes out.',
          '4.g3': 'A double fianchetto.',
          '4...Nf6': 'Develop.',
          '5.Bg2': 'Develop.',
          '5...e6': 'Solid.',
          '6.Nf3': 'Develop.',
          '6...Nbd7': 'Develop.',
          '7.d3': 'Quiet.',
          '7...h6': 'A home for the bishop on h7.'
        } },
      { id: 'eng-e3-2', ch: '1.c4: ...c6 and ...d5', name: '2.e3 d5',
        pgn: '1.c4 c6 2.e3 d5 3.d4 Nf6 4.Nf3 Bf5 5.Nc3 e6 6.Nh4 Be4',
        notes: {
          '2.e3': 'Quiet.',
          '2...d5': 'Take the centre.',
          '3.d4': 'A Slav with e3.',
          '3...Nf6': 'Develop.'
        } },
      { id: 'eng-d4-2', ch: '1.c4: ...c6 and ...d5', name: '2.d4 d5: a Slav',
        pgn: '1.c4 c6 2.d4 d5 3.Nc3 Nf6 4.Nf3 e6 5.Bg5 Nbd7',
        notes: {
          '2.d4': 'A Slav.',
          '2...d5': 'Take the centre.'
        } },
      { id: 'eng-qb3', ch: '1.c4: ...c6 and ...d5', name: '2.Nf3 d5 3.e3 Nf6 4.Nc3 e6',
        pgn: '1.c4 c6 2.Nf3 d5 3.e3 Nf6 4.Nc3 e6 5.d4 Nbd7 6.Qc2 Bd6 7.Bd3 O-O',
        notes: {
          '4.Nc3': 'Develop.',
          '4...e6': 'The Semi-Slav setup.',
          '5.d4': 'Centre.',
          '5...Nbd7': 'Develop.',
          '6.Qc2': 'White eyes e4.',
          '6...Bd6': 'An active bishop.',
          '7.Bd3': 'Develop.',
          '7...O-O': 'Castle.'
        } },
      { id: 'eng-e4', ch: '1.c4 c6 2.e4 and other tries', name: '2.e4 d5 3.exd5 cxd5',
        pgn: '1.c4 c6 2.e4 d5 3.exd5 cxd5 4.d4 Nf6 5.Nc3 e6 6.Nf3 Be7 7.cxd5 Nxd5',
        notes: {
          '2.e4': 'White grabs the centre.',
          '2...d5': 'Hit e4.',
          '3.exd5': 'White takes.',
          '3...cxd5': 'Take back.',
          '4.d4': 'A Caro-Kann Panov structure.',
          '4...Nf6': 'Develop.',
          '5.Nc3': 'Develop.',
          '5...e6': 'Solid.',
          '6.Nf3': 'Develop.',
          '6...Be7': 'Develop.',
          '7.cxd5': 'White exchanges.',
          '7...Nxd5': 'Take back with the knight.'
        } },
      { id: 'eng-e4-cxd5', ch: '1.c4 c6 2.e4 and other tries', name: '2.e4 d5 3.cxd5 cxd5',
        pgn: '1.c4 c6 2.e4 d5 3.cxd5 cxd5 4.exd5 Nf6 5.Bb5+ Nbd7 6.Nc3 a6 7.Be2 Nb6',
        notes: {
          '3.cxd5': 'White exchanges first.',
          '3...cxd5': 'Take back.',
          '4.exd5': 'White takes again.',
          '4...Nf6': 'Win the pawn back soon.',
          '5.Bb5+': 'Check.',
          '5...Nbd7': 'Block.',
          '6.Nc3': 'Develop.',
          '6...a6': 'Push the bishop away.',
          '7.Be2': 'Back.',
          '7...Nb6': 'Win back d5.'
        } },
      { id: 'eng-e4-e5', ch: '1.c4 c6 2.e4 and other tries', name: '2.e4 d5 3.e5',
        pgn: '1.c4 c6 2.e4 d5 3.e5 d4 4.f4 Nh6 5.Nf3 d3 6.Qb3 Bf5',
        notes: {
          '3.e5': 'White pushes.',
          '3...d4': 'Gain space.',
          '4.f4': 'White supports e5.',
          '4...Nh6': 'The knight heads for f5.',
          '5.Nf3': 'Develop.',
          '5...d3': 'Cramp White: the pawn ties up the queenside.',
          '6.Qb3': 'The queen comes out.',
          '6...Bf5': 'Develop.'
        } },
      { id: 'eng-e4-d4', ch: '1.c4 c6 2.e4 and other tries', name: '2.e4 d5 3.d4',
        pgn: '1.c4 c6 2.e4 d5 3.d4 dxe4 4.Nc3 Nf6 5.Nge2 Bf5 6.Ng3 e6 7.Be2 Bg6',
        notes: {
          '3.d4': 'A Caro-Kann with c4.',
          '3...dxe4': 'Take: e4 is hard to win back.',
          '4.Nc3': 'Develop.',
          '4...Nf6': 'Develop and hold e4.',
          '5.Nge2': 'White goes for g3.',
          '5...Bf5': 'Protect e4.',
          '6.Ng3': 'White hits the bishop.',
          '6...e6': 'Solid.',
          '7.Be2': 'Develop.',
          '7...Bg6': 'Keep e4.'
        } },
      { id: 'eng-qc2-g3', ch: '1.c4 c6 2.e4 and other tries', name: '2.Nf3 d5 3.Qc2 Nf6 4.g3',
        pgn: '1.c4 c6 2.Qc2 d5 3.Nf3 Nf6 4.g3 d4 5.Bg2 c5 6.e3 Nc6 7.exd4 cxd4',
        notes: {
          '2.Qc2': 'Unusual.',
          '2...d5': 'Take the centre.',
          '4.g3': 'A fianchetto.',
          '4...d4': 'Gain space.',
          '5.Bg2': 'Develop.',
          '5...c5': 'Hold d4.',
          '6.e3': 'White hits d4.',
          '6...Nc6': 'Protect d4.',
          '7.exd4': 'White takes.',
          '7...cxd4': 'Take back: a strong pawn on d4.'
        } },
      { id: 'eng-f4', ch: '1.c4 c6 2.e4 and other tries', name: '2.f4 Nf6',
        pgn: '1.c4 c6 2.f4 Nf6 3.e3 d5 4.Nc3 e6 5.Nf3 Be7 6.b3 O-O',
        notes: {
          '2.f4': 'Unusual.',
          '2...Nf6': 'Develop first.',
          '3.e3': 'Solid.',
          '3...d5': 'Take the centre.',
          '4.Nc3': 'Develop.',
          '4...e6': 'Solid.',
          '5.Nf3': 'Develop.',
          '5...Be7': 'Develop.',
          '6.b3': 'A fianchetto.',
          '6...O-O': 'Castle.'
        } },
      { id: 'eng-a3', ch: '1.c4 c6 2.e4 and other tries', name: '2.a3',
        pgn: '1.c4 c6 2.a3 d5 3.cxd5 cxd5 4.Nf3 Nf6 5.d4 e6',
        notes: {
          '2.a3': 'Unusual.',
          '2...d5': 'Take the centre.',
          '3.cxd5': 'White exchanges.',
          '3...cxd5': 'Take back.',
          '4.Nf3': 'Develop.',
          '4...Nf6': 'Develop.',
          '5.d4': 'Centre.',
          '5...e6': 'Solid.'
        } },
      { id: 'reti', ch: '1.Nf3: ...d5', name: '1.Nf3 d5 2.c4 c6 3.e3 Nf6',
        pgn: '1.Nf3 d5 2.c4 c6 3.e3 Nf6 4.d4 Bf5 5.Nc3 e6 6.Nh4 Be4 7.f3 Bg6',
        notes: {
          '1.Nf3': 'The Reti: White develops and waits.',
          '1...d5': 'Take the centre.',
          '2.c4': 'White hits d5.',
          '2...c6': 'Back up d5: your Slav setup. 2...e6 is just as good.'
        } },
      { id: 'reti-g3', ch: '1.Nf3: ...d5', name: '2.g3 Nf6 3.Bg2',
        pgn: '1.Nf3 d5 2.g3 Nf6 3.Bg2 c6 4.c4 dxc4 5.O-O e6 6.a4 Nbd7 7.Qc2 e5',
        notes: {
          '2.g3': 'A fianchetto.',
          '2...Nf6': 'Develop.',
          '3.Bg2': 'Develop.',
          '3...c6': 'Back up d5.',
          '4.c4': 'White hits d5.',
          '4...dxc4': 'Take: White must spend time winning it back.',
          '5.O-O': 'Castle.',
          '5...e6': 'Open the bishop.',
          '6.a4': 'White stops ...b5.',
          '6...Nbd7': 'Develop.',
          '7.Qc2': 'White hits c4.',
          '7...e5': 'A big centre while White wins back the pawn.'
        } },
      { id: 'reti-g3-oo', ch: '1.Nf3: ...d5', name: '2.g3 Nf6 3.Bg2 c6 4.O-O Bg4',
        pgn: '1.Nf3 d5 2.g3 Nf6 3.Bg2 c6 4.O-O Bg4 5.d3 e6 6.h3 Bh5 7.Nc3 Nbd7 8.Qe1 Be7',
        notes: {
          '4.O-O': 'Castle.',
          '4...Bg4': 'Pin the knight.',
          '5.d3': 'Quiet.',
          '5...e6': 'Solid.',
          '6.h3': 'Ask the bishop.',
          '6...Bh5': 'Keep the pin.',
          '7.Nc3': 'Develop.',
          '7...Nbd7': 'Develop.',
          '8.Qe1': 'White prepares e4.',
          '8...Be7': 'Develop and castle next.'
        } },
      { id: 'reti-g3-d3', ch: '1.Nf3: ...d5', name: '2.g3 Nf6 3.Bg2 c6 4.d3',
        pgn: '1.Nf3 d5 2.g3 Nf6 3.Bg2 c6 4.d3 Bg4 5.h3 Bxf3 6.Bxf3 e6 7.Bg2 Nbd7',
        notes: {
          '4.d3': 'Quiet.',
          '4...Bg4': 'Pin the knight.',
          '5.h3': 'Ask the bishop.',
          '5...Bxf3': 'Take: White\'s bishop goes to f3, away from its diagonal.',
          '6.Bxf3': 'Take back.',
          '6...e6': 'Solid.',
          '7.Bg2': 'Back.',
          '7...Nbd7': 'Develop.'
        } },
      { id: 'reti-g3-b3', ch: '1.Nf3: ...d5', name: '2.g3 Nf6 3.Bg2 c6 4.b3',
        pgn: '1.Nf3 d5 2.g3 Nf6 3.Bg2 c6 4.b3 Bf5 5.d3 e6 6.Nh4 Bg4 7.h3 Bh5 8.Bb2 Nbd7',
        notes: {
          '4.b3': 'A double fianchetto.',
          '4...Bf5': 'The bishop comes out.',
          '5.d3': 'Quiet.',
          '5...e6': 'Solid.',
          '6.Nh4': 'White chases the bishop.',
          '6...Bg4': 'Step out of the knight\'s reach.',
          '7.h3': 'Ask again.',
          '7...Bh5': 'Keep it active.',
          '8.Bb2': 'Develop.',
          '8...Nbd7': 'Develop.'
        } },
      { id: 'reti-d4', ch: '1.Nf3: ...d5', name: '2.d4 Nf6 3.c4 c6: a Slav',
        pgn: '1.Nf3 d5 2.d4 Nf6 3.c4 c6 4.Nc3 e6 5.Bg5 Nbd7 6.cxd5 exd5',
        notes: {
          '2.d4': 'A queen\'s pawn game.',
          '2...Nf6': 'Develop.',
          '3.c4': 'A Queen\'s Gambit.',
          '3...c6': 'The Slav.'
        } },
      { id: 'reti-d4-bf4', ch: '1.Nf3: ...d5', name: '2.d4 Nf6 3.Bf4',
        pgn: '1.Nf3 d5 2.d4 Nf6 3.Bf4 c5 4.e3 e6 5.Nbd2 Nc6 6.Bb5 Bd6',
        notes: {
          '3.Bf4': 'A London.',
          '3...c5': 'Hit the centre, as in Beat the London.',
          '4.e3': 'Solid.',
          '4...e6': 'Open the bishop.',
          '5.Nbd2': 'Develop.',
          '5...Nc6': 'Develop.',
          '6.Bb5': 'Pin the knight.',
          '6...Bd6': 'Challenge the London bishop.'
        } },
      { id: 'reti-d4-e3', ch: '1.Nf3: ...d5', name: '2.d4 Nf6 3.e3',
        pgn: '1.Nf3 d5 2.d4 Nf6 3.e3 e6 4.Bd3 Nbd7 5.O-O Be7 6.c4 O-O',
        notes: {
          '3.e3': 'A Colle.',
          '3...e6': 'Solid.',
          '4.Bd3': 'Develop.',
          '4...Nbd7': 'Develop.',
          '5.O-O': 'Castle.',
          '5...Be7': 'Develop.',
          '6.c4': 'Centre.',
          '6...O-O': 'Castle.'
        } },
      { id: 'reti-d4-bg5', ch: '1.Nf3: ...d5', name: '2.d4 Nf6 3.Bg5',
        pgn: '1.Nf3 d5 2.d4 Nf6 3.Bg5 Ne4 4.Be3 Bf5 5.Nh4 e6 6.Nxf5 exf5',
        notes: {
          '3.Bg5': 'Pin the knight.',
          '3...Ne4': 'Hit the bishop.',
          '4.Be3': 'Back.',
          '4...Bf5': 'Support the knight.',
          '5.Nh4': 'White hits the bishop.',
          '5...e6': 'Solid.',
          '6.Nxf5': 'White takes.',
          '6...exf5': 'Take back: e4 is firm.'
        } },
      { id: 'reti-b3', ch: '1.Nf3: ...d5', name: '2.b3 Nf6',
        pgn: '1.Nf3 d5 2.b3 Nf6 3.e3 Bf5 4.Be2 e6 5.Nh4 c5 6.Nxf5 exf5',
        notes: {
          '2.b3': 'A fianchetto.',
          '2...Nf6': 'Develop.',
          '3.e3': 'Quiet.',
          '3...Bf5': 'The bishop comes out.',
          '4.Be2': 'Develop.',
          '4...e6': 'Solid.',
          '5.Nh4': 'White hits the bishop.',
          '5...c5': 'Gain space.',
          '6.Nxf5': 'White takes.',
          '6...exf5': 'Take back.'
        } },
      { id: 'reti-e3', ch: '1.Nf3: ...d5', name: '2.e3 Nf6',
        pgn: '1.Nf3 d5 2.e3 Nf6 3.d4 e6 4.Bd3 Nbd7 5.O-O Be7 6.c4 O-O',
        notes: {
          '2.e3': 'Quiet.',
          '2...Nf6': 'Develop.'
        } },
      { id: 'reti-d3', ch: '1.Nf3: ...d5', name: '2.d3 Nf6',
        pgn: '1.Nf3 d5 2.d3 Nf6 3.g3 Nc6 4.d4 Bf5 5.Bg2 e6 6.O-O Be7',
        notes: {
          '2.d3': 'Quiet.',
          '2...Nf6': 'Develop.',
          '3.g3': 'A fianchetto.',
          '3...Nc6': 'Develop, ready for ...e5.',
          '4.d4': 'White changes plans.',
          '4...Bf5': 'The bishop comes out.',
          '5.Bg2': 'Develop.',
          '5...e6': 'Solid.',
          '6.O-O': 'Castle.',
          '6...Be7': 'Develop.'
        } },
      { id: 'reti-c4-cxd5', ch: '1.Nf3: ...d5', name: '2.c4 c6 3.cxd5',
        pgn: '1.Nf3 d5 2.c4 c6 3.cxd5 cxd5 4.Nc3 Nf6 5.d4 e6 6.Bg5 Nc6 7.e3 h6 8.Bh4 Be7 9.Bd3 Ne4',
        notes: {

        } },
      { id: 'reti-c4-b3', ch: '1.Nf3: ...d5', name: '2.c4 c6 3.b3',
        pgn: '1.Nf3 d5 2.c4 c6 3.b3 Nf6 4.e3 Bg4 5.Nc3 e6 6.Bb2 Nbd7 7.Be2 Be7',
        notes: {

        } },
      { id: 'reti-c4-g3', ch: '1.Nf3: ...d5', name: '2.c4 c6 3.g3',
        pgn: '1.Nf3 d5 2.c4 c6 3.g3 Nf6 4.d4 Bf5 5.Nc3 e6 6.Nh4 dxc4 7.Nxf5 exf5',
        notes: {

        } },
      { id: 'reti-c4-d4', ch: '1.Nf3: ...d5', name: '2.c4 c6 3.d4: a Slav',
        pgn: '1.Nf3 d5 2.c4 c6 3.d4 Nf6 4.Nc3 e6 5.Bg5 Nbd7 6.cxd5 exd5',
        notes: {

        } },
      { id: 'reti-c4-qc2', ch: '1.Nf3: ...d5', name: '2.c4 c6 3.Qc2',
        pgn: '1.Nf3 d5 2.c4 c6 3.Qc2 Nf6 4.d4 g6 5.e3 Bf5 6.Qb3 Qb6',
        notes: {

        } },
      { id: 'reti-c4-nc3', ch: '1.Nf3: ...d5', name: '2.c4 c6 3.Nc3 d4',
        pgn: '1.Nf3 d5 2.c4 c6 3.Nc3 d4 4.Na4 Nf6 5.e3 dxe3 6.fxe3 Nbd7 7.d4 e5',
        notes: {
          '3.Nc3': 'Develop.',
          '3...d4': 'Gain space with a tempo on the knight.',
          '4.Na4': 'The knight goes to the rim.',
          '4...Nf6': 'Develop.',
          '5.e3': 'White hits d4.',
          '5...dxe3': 'Take.',
          '6.fxe3': 'Take back.',
          '6...Nbd7': 'Develop, ready for ...e5.',
          '7.d4': 'Centre.',
          '7...e5': 'Hit back in the centre.'
        } },
      { id: 'reti-c4-e3-nc3', ch: '1.Nf3: ...d5', name: '2.c4 c6 3.e3 Nf6 4.Nc3',
        pgn: '1.Nf3 d5 2.c4 c6 3.e3 Nf6 4.Nc3 e6 5.d4 Nbd7 6.Qc2 Bd6 7.Bd3 O-O',
        notes: {

        } },
      { id: 'reti-c4-e3-qc2', ch: '1.Nf3: ...d5', name: '2.c4 c6 3.e3 Nf6 4.Qc2',
        pgn: '1.Nf3 d5 2.c4 c6 3.e3 Nf6 4.Qc2 Bg4 5.Ne5 Bh5 6.cxd5 Nxd5 7.Nc3 e6 8.g4 Bg6',
        notes: {
          '4.Qc2': 'White keeps d4 back.',
          '4...Bg4': 'Pin the knight.',
          '5.Ne5': 'White hits the bishop.',
          '5...Bh5': 'Keep the bishop active.',
          '6.cxd5': 'White exchanges.',
          '6...Nxd5': 'Take back with the knight.',
          '7.Nc3': 'Develop.',
          '7...e6': 'Solid.',
          '8.g4': 'White chases the bishop.',
          '8...Bg6': 'Back to safety.'
        } },
      { id: 'reti-nc3', ch: '1.Nf3: ...d5', name: '2.Nc3?!',
        pgn: '1.Nf3 d5 2.Nc3 Nf6 3.e3 e6 4.d4 Be7 5.Bd3 O-O',
        notes: {
          '2.Nc3': 'Unusual.',
          '2...Nf6': 'Develop.',
          '3.e3': 'Quiet.',
          '3...e6': 'Solid.',
          '4.d4': 'Centre.',
          '4...Be7': 'Develop.',
          '5.Bd3': 'Develop.',
          '5...O-O': 'Castle.'
        } },
      { id: 'reti-e4', ch: '1.Nf3: ...d5', name: '2.e4?! gambit',
        pgn: '1.Nf3 d5 2.e4 dxe4 3.Ng5 Bf5 4.Nc3 Nf6 5.d3 exd3 6.Qf3 Qc8 7.Bxd3 Bxd3',
        notes: {
          '2.e4': 'A gambit.',
          '2...dxe4': 'Take the pawn.',
          '3.Ng5': 'White hits e4.',
          '3...Bf5': 'Protect e4.',
          '4.Nc3': 'White hits e4 again.',
          '4...Nf6': 'Protect it once more.',
          '5.d3': 'White hits it a third time.',
          '5...exd3': 'Take: you stay a pawn up.',
          '6.Qf3': 'White hits b7 and f5.',
          '6...Qc8': 'Protect both.',
          '7.Bxd3': 'Take back.',
          '7...Bxd3': 'Trade bishops. You are a pawn up.'
        } },
      { id: 'bird', ch: 'Other first moves', name: '1.f4 d5 (Bird)',
        pgn: '1.f4 d5 2.Nf3 Nf6 3.e3 Bf5 4.Nc3 e6 5.d3 Be7 6.g3 O-O',
        notes: {
          '1.f4': 'The Bird.',
          '1...d5': 'Take the centre.',
          '2.Nf3': 'Develop.',
          '2...Nf6': 'Develop.',
          '3.e3': 'Solid.',
          '3...Bf5': 'The bishop comes out.',
          '4.Nc3': 'Develop.',
          '4...e6': 'Solid.',
          '5.d3': 'Quiet.',
          '5...Be7': 'Develop.',
          '6.g3': 'A fianchetto.',
          '6...O-O': 'Castle.'
        } },
      { id: 'bird-e3', ch: 'Other first moves', name: '1.f4 d5 2.e3',
        pgn: '1.f4 d5 2.e3 Nf6 3.Nf3 Bf5 4.Nc3 e6 5.d3 Be7',
        notes: {
          '2.e3': 'Quiet.',
          '2...Nf6': 'Develop.'
        } },
      { id: 'bird-b3', ch: 'Other first moves', name: '1.f4 d5 2.b3',
        pgn: '1.f4 d5 2.b3 Nf6 3.Bb2 Bf5 4.e3 e6 5.Nf3 Be7',
        notes: {
          '2.b3': 'A fianchetto.',
          '2...Nf6': 'Develop.',
          '3.Bb2': 'Develop.',
          '3...Bf5': 'The bishop comes out.',
          '4.e3': 'Solid.',
          '4...e6': 'Solid.',
          '5.Nf3': 'Develop.',
          '5...Be7': 'Develop.'
        } },
      { id: 'b3', ch: 'Other first moves', name: '1.b3 d5',
        pgn: '1.b3 d5 2.Bb2 Nf6 3.Nf3 Bf5 4.Nh4 Bg4 5.h3 Be6 6.d4 c5',
        notes: {
          '1.b3': 'A fianchetto.',
          '1...d5': 'Take the centre.',
          '2.Bb2': 'Develop.',
          '2...Nf6': 'Develop.',
          '3.Nf3': 'Develop.',
          '3...Bf5': 'The bishop comes out.',
          '4.Nh4': 'White hits the bishop.',
          '4...Bg4': 'Step out of the knight\'s reach.',
          '5.h3': 'Ask the bishop.',
          '5...Be6': 'Back: the knight on h4 is offside.',
          '6.d4': 'Centre.',
          '6...c5': 'Hit d4.'
        } },
      { id: 'b3-e3', ch: 'Other first moves', name: '1.b3 d5 2.e3 e5',
        pgn: '1.b3 d5 2.e3 e5 3.Bb2 Bd6 4.c4 c6 5.cxd5 cxd5 6.Nc3 Ne7',
        notes: {
          '2.e3': 'Quiet.',
          '2...e5': 'Take the full centre.',
          '3.Bb2': 'White hits e5.',
          '3...Bd6': 'Protect e5.',
          '4.c4': 'White hits d5.',
          '4...c6': 'Back up d5.',
          '5.cxd5': 'White exchanges.',
          '5...cxd5': 'Take back: a big centre.',
          '6.Nc3': 'Develop.',
          '6...Ne7': 'Develop and keep f7-f6 possible.'
        } },
      { id: 'g3', ch: 'Other first moves', name: '1.g3 d5 2.Bg2 e5',
        pgn: '1.g3 d5 2.Bg2 e5 3.c4 d4 4.d3 Nf6 5.Nf3 Bd6 6.O-O O-O',
        notes: {
          '1.g3': 'A fianchetto.',
          '1...d5': 'Take the centre.',
          '2.Bg2': 'Develop.',
          '2...e5': 'Take the full centre.',
          '3.c4': 'White hits d5.',
          '3...d4': 'Gain space.',
          '4.d3': 'Quiet.',
          '4...Nf6': 'Develop.',
          '5.Nf3': 'White hits e5.',
          '5...Bd6': 'Protect e5.',
          '6.O-O': 'Castle.',
          '6...O-O': 'Castle.'
        } },
      { id: 'g3-nf3', ch: 'Other first moves', name: '1.g3 d5 2.Nf3',
        pgn: '1.g3 d5 2.Nf3 Nf6 3.Bg2 c6 4.c4 dxc4 5.O-O e6',
        notes: {

        } },
      { id: 'nc3', ch: 'Other first moves', name: '1.Nc3 d5',
        pgn: '1.Nc3 d5 2.e4 d4 3.Nb1 Nf6 4.e5 Nd5 5.c4 Nb4',
        notes: {
          '1.Nc3': 'The Van Geet.',
          '1...d5': 'Take the centre.',
          '2.e4': 'White hits d5.',
          '2...d4': 'Gain space with a tempo.',
          '3.Nb1': 'Back.',
          '3...Nf6': 'Develop.',
          '4.e5': 'White kicks the knight.',
          '4...Nd5': 'Centralise.',
          '5.c4': 'White kicks it again.',
          '5...Nb4': 'The knight eyes c2 and d3.'
        } },
      { id: 'nc3-d4', ch: 'Other first moves', name: '1.Nc3 d5 2.d4',
        pgn: '1.Nc3 d5 2.d4 Nf6 3.Bf4 Bf5 4.Nf3 c6 5.e3 e6',
        notes: {
          '2.d4': 'Centre.',
          '2...Nf6': 'Develop.',
          '3.Bf4': 'A Jobava London.',
          '3...Bf5': 'The bishop comes out.',
          '4.Nf3': 'Develop.',
          '4...c6': 'Back up d5.',
          '5.e3': 'Solid.',
          '5...e6': 'Solid.'
        } },
      { id: 'b4', ch: 'Other first moves', name: '1.b4 (Polish)',
        pgn: '1.b4 e5 2.Bb2 Bxb4 3.Bxe5 Nf6 4.c3 Be7 5.e3 d5',
        notes: {
          '1.b4': 'The Polish.',
          '1...e5': 'Hit b4 with the bishop coming.',
          '2.Bb2': 'White hits e5.',
          '2...Bxb4': 'Take the pawn.',
          '3.Bxe5': 'White takes back a pawn.',
          '3...Nf6': 'Develop.',
          '4.c3': 'White hits the bishop.',
          '4...Be7': 'Back.',
          '5.e3': 'Solid.',
          '5...d5': 'Take the centre.'
        } },
      { id: 'e3', ch: 'Other first moves', name: '1.e3 d5',
        pgn: '1.e3 d5 2.d4 Nf6 3.Nf3 e6 4.Bd3 Nbd7 5.O-O Be7',
        notes: {
          '1.e3': 'Quiet.',
          '1...d5': 'Take the centre.',
          '2.d4': 'Centre.',
          '2...Nf6': 'Develop.'
        } },
      { id: 'd3', ch: 'Other first moves', name: '1.d3 d5',
        pgn: '1.d3 d5 2.Nf3 Nf6 3.g3 Nc6 4.d4 Bf5 5.Bg2 e6',
        notes: {
          '1.d3': 'Quiet.',
          '1...d5': 'Take the centre.'
        } },
      { id: 'g4', ch: 'Other first moves', name: '1.g4?! (Grob)',
        pgn: '1.g4 d5 2.Bg2 Bxg4 3.c4 c6 4.cxd5 cxd5 5.Nc3 Nf6',
        notes: {
          '1.g4': 'The Grob.',
          '1...d5': 'Take the centre.',
          '2.Bg2': 'White hits d5.',
          '2...Bxg4': 'Take the pawn.',
          '3.c4': 'White hits d5.',
          '3...c6': 'Back up d5.',
          '4.cxd5': 'White exchanges.',
          '4...cxd5': 'Take back.',
          '5.Nc3': 'Develop.',
          '5...Nf6': 'Develop. You are a clean pawn up.'
        } },
      { id: 'a3', ch: 'Other first moves', name: '1.a3 d5',
        pgn: '1.a3 d5 2.d4 Nf6 3.Nf3 e6 4.c4 dxc4 5.e3 b5',
        notes: {
          '1.a3': 'Unusual.',
          '1...d5': 'Take the centre.',
          '2.d4': 'Centre.',
          '2...Nf6': 'Develop.',
          '3.Nf3': 'Develop.',
          '3...e6': 'Solid.',
          '4.c4': 'Centre.',
          '4...dxc4': 'Take.',
          '5.e3': 'White wants c4 back.',
          '5...b5': 'Keep the pawn: White needs a4 to challenge it.'
        } },
    ],
  };

  // Caro-Kann for White decision tree: Black's choice, then your move
  const CW = '1.e4 c6 2.d4 d5 3.e5', CWM = CW + ' Bf5 4.Nf3 e6 5.Be2';
  CAROW.tree = { q: 'You open 1.e4 and Black answers 1...c6, the Caro-Kann. What now?', opts: [
    opt('1...c6', '1.e4 c6', 'd4', 'Take the full centre while Black is slow.', 'main', { q: 'Black\'s second move?', opts: [
      opt('2...d5 (almost always)', '1.e4 c6 2.d4 d5', 'e5', 'The Advance: grab space and keep the centre closed.', 'main', { q: 'Black\'s third move?', opts: [
        opt('3...Bf5 (main line)', CW + ' Bf5', 'Nf3', 'The quiet short system: develop, castle, then expand.', 'main', { q: 'Black\'s fourth move?', opts: [
          opt('4...e6', CW + ' Bf5 4.Nf3 e6', 'Be2', 'Solid: the bishop guards the king and Nh4 becomes possible.', 'main', { q: 'Black\'s fifth move?', opts: [
            opt('5...c5, hitting d4', CWM + ' c5', 'Be3', 'Back up d4 and keep e5 strong.', 'main', { q: 'Black\'s sixth move?', opts: [
              opt('6...Nd7', CWM + ' c5 6.Be3 Nd7', 'O-O', 'Castle, then Nbd2 and c4.', 'main'),
              opt('6...Qb6, hitting b2', CWM + ' c5 6.Be3 Qb6', 'Nc3', 'Develop and let b2 go: taking it costs Black time.', 'main-qb6'),
              opt('6...cxd4', CWM + ' c5 6.Be3 cxd4', 'Nxd4', 'Take back with the knight: it hits the f5 bishop.', 'main-cxd4'),
              opt('6...Nc6', CWM + ' c5 6.Be3 Nc6', 'dxc5', 'Take: Black spends time winning it back.', 'main-nc6'),
              opt('6...Ne7', CWM + ' c5 6.Be3 Ne7', 'dxc5', 'Take: Black spends time winning it back.', 'main-ne7'),
            ] }),
            opt('5...Nd7', CWM + ' Nd7', 'O-O', 'Castle. Then c3 or c4 and Nbd2.', 'nd7', { q: 'Black\'s sixth move?', opts: [
              opt('6...Ne7', CWM + ' Nd7 6.O-O Ne7', 'c3', 'Firm up d4.', 'nd7'),
              opt('6...h6', CWM + ' Nd7 6.O-O h6', 'Nbd2', 'Develop. If Black pushes on the kingside, Ne1 and f4.', 'nd7-h6'),
              opt('6...c5', CWM + ' Nd7 6.O-O c5', 'c4', 'Hit d5 at once.', 'nd7-c5'),
              opt('6...Bg6', CWM + ' Nd7 6.O-O Bg6', 'Nbd2', 'Develop, then c4 and Nh4.', 'nd7-bg6'),
            ] }),
            opt('5...Ne7', CWM + ' Ne7', 'O-O', 'Castle first.', 'ne7', { q: 'Black\'s sixth move?', opts: [
              opt('6...c5', CWM + ' Ne7 6.O-O c5', 'Be3', 'Back up d4.', 'ne7'),
              opt('6...h6', CWM + ' Ne7 6.O-O h6', 'c3', 'Firm up d4.', 'ne7-h6'),
              opt('6...Ng6', CWM + ' Ne7 6.O-O Ng6', 'Be3', 'Back up d4. Ne1 and f4 can follow.', 'ne7-ng6'),
            ] }),
            opt('5...Qb6', CWM + ' Qb6', 'O-O', 'Castle: b2 is not a real target yet.', 'qb6'),
            opt('5...Bb4+', CWM + ' Bb4+', 'c3', 'Block with a pawn that hits the bishop.', 'bb4'),
            opt('5...Nh6', CWM + ' Nh6', 'O-O', 'Castle. Bxh6 can come later.', 'nh6'),
          ] }),
          opt('4...Nd7', CW + ' Bf5 4.Nf3 Nd7', 'Nh4', 'Chase the bishop at once.', 'nd7-4'),
          opt('4...h6', CW + ' Bf5 4.Nf3 h6', 'Nh4', 'Chase the bishop: e6 is coming.', 'h6-4'),
          opt('4...Qc7', CW + ' Bf5 4.Nf3 Qc7', 'Nh4', 'Chase the bishop and take it on g6.', 'qc7-4'),
          opt('4...c5', CW + ' Bf5 4.Nf3 c5', 'dxc5', 'Take the pawn.', 'c5-4'),
          opt('4...Qb6', CW + ' Bf5 4.Nf3 Qb6', 'c3', 'Guard b2 and d4.', 'qb6-4'),
          opt('4...a6', CW + ' Bf5 4.Nf3 a6', 'Bd3', 'Trade off Black\'s good bishop.', 'a6-4'),
        ] }),
        opt('3...c5', CW + ' c5', 'dxc5', 'Take: Black has to spend time getting it back.', 'c5', { q: 'Black\'s fourth move?', opts: [
          opt('4...e6', CW + ' c5 4.dxc5 e6', 'Be3', 'Hold the extra pawn.', 'c5'),
          opt('4...Nc6', CW + ' c5 4.dxc5 Nc6', 'a3', 'Get ready for b4.', 'c5-nc6'),
          opt('4...Bg4?', CW + ' c5 4.dxc5 Bg4', 'Qxg4', 'The bishop is undefended: take it.', 'c5-bg4'),
          opt('4...Qa5+', CW + ' c5 4.dxc5 Qa5+', 'Nc3', 'Block with a developing move.', 'c5-qa5'),
        ] }),
        opt('3...Bg4?', CW + ' Bg4', 'Qxg4', 'The bishop is undefended: take it.', 'bg4-3'),
        opt('3...e6', CW + ' e6', 'c3', 'A French Advance where Black\'s bishop is shut in.', 'e6-3'),
        opt('3...Qb6', CW + ' Qb6', 'c3', 'Guard b2 and d4.', 'qb6-3'),
        opt('3...Na6', CW + ' Na6', 'c3', 'Keep the knight off b4.', 'na6-3'),
        opt('3...g6', CW + ' g6', 'Bd3', 'Develop.', 'g6-3'),
      ] }),
      opt('2...g6', '1.e4 c6 2.d4 g6', 'Nc3', 'Develop and support e4.', 'g6'),
      opt('2...d6', '1.e4 c6 2.d4 d6', 'Nc3', 'Develop.', 'd6'),
      opt('2...e6', '1.e4 c6 2.d4 e6', 'Bd3', 'Develop and support e4.', 'e6'),
      opt('2...Nf6', '1.e4 c6 2.d4 Nf6', 'e5', 'Kick the knight.', 'nf6'),
      opt('2...e5', '1.e4 c6 2.d4 e5', 'dxe5', 'Take the pawn.', 'e5'),
      opt('2...b5', '1.e4 c6 2.d4 b5', 'Bd3', 'Develop.', 'b5'),
    ] }),
  ] };
  CAROW.rules = [
    ['If Black plays ...c5', 'Back up d4 with Be3 or c3, or take on c5 and make Black win the pawn back.'],
    ['If Black\'s bishop sits on f5 or g6', 'Chase it with Nh4 (after Be2). Taking on g6 gives you the bishop pair.'],
    ['If a bishop lands on g4 with nothing defending it', 'Qxg4: after 3...Bg4 or 4.dxc5 Bg4 it simply hangs.'],
    ['If Black pushes kingside pawns', 'Ne1 and f4 open the f-file against them.'],
    ['If Black hits b2 with ...Qb6', 'c3 guards it, or develop with Nc3 and let it go: Black falls behind in development.'],
    ['Keep e5', 'Support it with d4, f4, Nf3 or Be3. If e5 falls, Black\'s pieces get free.'],
  ];

  // Italian Game decision tree: Black's choice, then your move
  const IT3 = '1.e4 e5 2.Nf3 Nc6 3.Bc4', ITG = IT3 + ' Bc5 4.c3 Nf6 5.d3', ITK = IT3 + ' Nf6 4.d3';
  ITALIAN.tree = { q: 'You open 1.e4 e5 2.Nf3. What does Black play?', opts: [
    opt('2...Nc6 (most common)', '1.e4 e5 2.Nf3 Nc6', 'Bc4', 'The Italian: the bishop aims at f7.', 'main', { q: 'Black\'s third move?', opts: [
      opt('3...Bc5 (Giuoco Piano)', IT3 + ' Bc5', 'c3', 'Prepare d4 and give the bishop a retreat.', 'main', { q: 'Black\'s fourth move?', opts: [
        opt('4...Nf6', IT3 + ' Bc5 4.c3 Nf6', 'd3', 'The quiet Italian: guard e4, d4 later.', 'main', { q: 'Black\'s fifth move?', opts: [
          opt('5...d6', ITG + ' d6', 'O-O', 'Castle first.', 'main', { q: 'Black\'s sixth move?', opts: [
            opt('6...O-O', ITG + ' d6 6.O-O O-O', 'Re1', 'Back up e4, then h3, Bb3, a4 and Nbd2.', 'main'),
            opt('6...a6', ITG + ' d6 6.O-O a6', 'a4', 'Stop ...b5 chasing your bishop.', 'd6-a6'),
            opt('6...h6', ITG + ' d6 6.O-O h6', 'Bb3', 'Step back before ...Na5.', 'd6-h6'),
            opt('6...Bb6', ITG + ' d6 6.O-O Bb6', 'Bb3', 'Step back before ...Na5.', 'd6-bb6'),
            opt('6...Bg4', ITG + ' d6 6.O-O Bg4', 'h3', 'Ask the bishop.', 'd6-bg4'),
            opt('6...Qe7', ITG + ' d6 6.O-O Qe7', 'b4', 'Space with a tempo on the bishop.', 'd6-qe7'),
            opt('6...Ne7', ITG + ' d6 6.O-O Ne7', 'a4', 'Space first; d4 next, now that c6 is empty.', 'd6-ne7'),
          ] }),
          opt('5...O-O', ITG + ' O-O', 'O-O', 'Castle too.', 'oo', { q: 'Black\'s sixth move?', opts: [
            opt('6...d5', ITG + ' O-O 6.O-O d5', 'exd5', 'Take: Black recaptures with the knight.', 'oo'),
            opt('6...d6', ITG + ' O-O 6.O-O d6', 'Re1', 'Back to the main line.', 'oo-d6'),
            opt('6...a6', ITG + ' O-O 6.O-O a6', 'd4', 'Strike in the centre: Nxe5 and Bd5 follow.', 'oo-a6'),
            opt('6...Re8', ITG + ' O-O 6.O-O Re8', 'b4', 'Space with a tempo on the bishop.', 'oo-re8'),
          ] }),
          opt('5...a6', ITG + ' a6', 'O-O', 'Castle.', 'a6'),
          opt('5...h6', ITG + ' h6', 'O-O', 'Castle.', 'h6'),
          opt('5...d5', ITG + ' d5', 'exd5', 'Take, then Qb3 hits d5 and f7.', 'd5'),
          opt('5...Ng4', ITG + ' Ng4', 'd4', 'Hit back in the centre with a tempo on the bishop.', 'ng4'),
          opt('5...Qe7', ITG + ' Qe7', 'Bb3', 'Keep the bishop safe.', 'qe7'),
          opt('5...Bb6', ITG + ' Bb6', 'Bb3', 'Keep the bishop safe.', 'bb6'),
        ] }),
        opt('4...d6', IT3 + ' Bc5 4.c3 d6', 'd4', 'Without ...Nf6, d4 at once is strong.', 'd6-4'),
        opt('4...Bb6', IT3 + ' Bc5 4.c3 Bb6', 'd4', 'Strike in the centre at once.', 'bb6-4'),
        opt('4...Qf6', IT3 + ' Bc5 4.c3 Qf6', 'd4', 'The queen blocks Black\'s knight: strike.', 'qf6-4'),
        opt('4...Qe7', IT3 + ' Bc5 4.c3 Qe7', 'O-O', 'Castle, then Re1 and d4.', 'qe7-4'),
        opt('4...d5', IT3 + ' Bc5 4.c3 d5', 'exd5', 'Take: the gambit is unsound.', 'd5-4'),
      ] }),
      opt('3...Nf6 (Two Knights)', IT3 + ' Nf6', 'd3', 'Guard e4: the same quiet plans as against ...Bc5.', 'tk', { q: 'Black\'s fourth move?', opts: [
        opt('4...Bc5', ITK + ' Bc5', 'c3', 'Back into the main line.', 'tk'),
        opt('4...Be7', ITK + ' Be7', 'O-O', 'Castle.', 'tk-be7'),
        opt('4...d6', ITK + ' d6', 'Ng5', 'Hit f7 twice.', 'tk-d6'),
        opt('4...d5', ITK + ' d5', 'exd5', 'Take, then castle.', 'tk-d5'),
        opt('4...Na5', ITK + ' Na5', 'Nxe5', 'Take the pawn while the knight hits your bishop.', 'tk-na5'),
        opt('4...h6', ITK + ' h6', 'c3', 'Prepare d4.', 'tk-h6'),
        opt('4...Bb4+', ITK + ' Bb4+', 'c3', 'Block with a pawn that hits the bishop.', 'tk-bb4'),
      ] }),
      opt('3...Nd4 (a trap)', IT3 + ' Nd4', 'Nxd4', 'Take the knight. Nxe5? walks into ...Qg5.', 'nd4'),
      opt('3...Be7', IT3 + ' Be7', 'd4', 'Strike in the centre at once.', 'be7'),
      opt('3...d6', IT3 + ' d6', 'c3', 'Prepare d4.', 'd6'),
      opt('3...h6', IT3 + ' h6', 'd4', 'Black is slow: strike.', 'h6-3'),
      opt('3...f5', IT3 + ' f5', 'd3', 'Guard e4; Bxg8 and d4 follow.', 'f5'),
      opt('3...Qe7', IT3 + ' Qe7', 'O-O', 'Castle, then d4.', 'qe7-3'),
    ] }),
    opt('2...d6 (Philidor)', '1.e4 e5 2.Nf3 d6', 'd4', 'Take the centre.', 'd6-2'),
    opt('2...Nf6 (Petrov)', '1.e4 e5 2.Nf3 Nf6', 'Nxe5', 'Take the pawn.', 'nf6-2', { q: 'Black\'s third move?', opts: [
      opt('3...d6', '1.e4 e5 2.Nf3 Nf6 3.Nxe5 d6', 'Nf3', 'Back out of attack, then d4.', 'nf6-2'),
      opt('3...Nxe4?', '1.e4 e5 2.Nf3 Nf6 3.Nxe5 Nxe4', 'Qe2', 'Pin and win: the copycat capture loses a pawn.', 'nf6-2-nxe4'),
      opt('3...Nc6', '1.e4 e5 2.Nf3 Nf6 3.Nxe5 Nc6', 'Nxc6', 'Take the knight: you stay a pawn up.', 'nf6-2-nc6'),
    ] }),
    opt('2...f5 (Latvian)', '1.e4 e5 2.Nf3 f5', 'Nxe5', 'Take the pawn.', 'f5-2'),
    opt('2...d5 (Elephant)', '1.e4 e5 2.Nf3 d5', 'exd5', 'Take the pawn.', 'd5-2'),
    opt('2...Bc5', '1.e4 e5 2.Nf3 Bc5', 'Nxe5', 'The pawn is free.', 'bc5-2'),
    opt('2...Qe7', '1.e4 e5 2.Nf3 Qe7', 'd4', 'Take the centre.', 'qe7-2'),
  ] };
  ITALIAN.rules = [
    ['If Black can play ...Na5 or ...d5', 'Drop the bishop back to b3 first, so it isn\'t traded or chased for free.'],
    ['If Black wastes time', 'After ...h6, ...Qe7, ...Qf6 or ...Nge7, strike with d4 at once.'],
    ['Keep g4 covered', 'After castling, h3 stops ...Ng4 and ...Bg4. If ...Bg4 already came, h3 asks the bishop.'],
    ['If Black plays ...a6', 'a4 stops ...b5, which would chase your bishop.'],
    ['If Black plays 3...Nd4', 'Take the knight. Never Nxe5?: ...Qg5 hits the knight and g2.'],
    ['If the knight on d2 is free', 'Bring it round by f1 to g3: from there it eyes f5 and h5.'],
  ];

  // Vs English and Reti decision tree: White's choice, then your move
  const EN2 = '1.c4 c6 2.Nf3 d5', ENC = '1.c4 c6 2.Nc3 d5', EE4 = '1.c4 c6 2.e4 d5', RC4 = '1.Nf3 d5 2.c4 c6';
  VSFLANK.tree = { q: 'White doesn\'t open 1.e4 or 1.d4. What does White play?', opts: [
    opt('1.c4 (English)', '1.c4', 'c6', 'Your Slav and Caro-Kann setup: ...d5 comes next.', 'eng-main', { q: 'White\'s second move?', opts: [
      opt('2.Nf3', '1.c4 c6 2.Nf3', 'd5', 'Take the centre.', 'eng-main', { q: 'White\'s third move?', opts: [
        opt('3.e3', EN2 + ' 3.e3', 'Nf6', 'Develop and guard d5.', 'eng-main', { q: 'White\'s fourth move?', opts: [
          opt('4.d4', EN2 + ' 3.e3 Nf6 4.d4', 'Bf5', 'A Slav: the bishop comes out before ...e6.', 'eng-main'),
          opt('4.Nc3', EN2 + ' 3.e3 Nf6 4.Nc3', 'e6', 'The Semi-Slav setup: ...Nbd7 and ...Bd6.', 'eng-qb3'),
        ] }),
        opt('3.g3', EN2 + ' 3.g3', 'Nf6', 'Develop, then ...Bf5.', 'eng-g3'),
        opt('3.b3', EN2 + ' 3.b3', 'Nf6', 'Develop, then ...Bg4.', 'eng-b3'),
        opt('3.cxd5', EN2 + ' 3.cxd5', 'cxd5', 'Take back: an Exchange Slav.', 'eng-cxd5'),
        opt('3.d4', EN2 + ' 3.d4', 'Nf6', 'It is a Slav now.', 'eng-d4'),
        opt('3.Qc2', EN2 + ' 3.Qc2', 'Nf6', 'Develop; ...g6 is good if d4 follows.', 'eng-qc2'),
      ] }),
      opt('2.Nc3', '1.c4 c6 2.Nc3', 'd5', 'Take the centre.', 'eng-nc3', { q: 'White\'s third move?', opts: [
        opt('3.cxd5', ENC + ' 3.cxd5', 'cxd5', 'Take back.', 'eng-nc3'),
        opt('3.d4', ENC + ' 3.d4', 'Nf6', 'A Slav.', 'eng-nc3-d4'),
        opt('3.e3', ENC + ' 3.e3', 'Nf6', 'Develop, then ...Bf5.', 'eng-nc3-e3'),
        opt('3.Nf3', ENC + ' 3.Nf3', 'd4', 'Gain space with a tempo on the knight.', 'reti-c4-nc3'),
        opt('3.g3', ENC + ' 3.g3', 'd4', 'Gain space with a tempo on the knight.', 'eng-nc3-g3'),
        opt('3.e4', ENC + ' 3.e4', 'd4', 'Gain space with a tempo on the knight.', 'eng-nc3-e4'),
      ] }),
      opt('2.e4', '1.c4 c6 2.e4', 'd5', 'Hit e4: a Caro-Kann with c4.', 'eng-e4', { q: 'White\'s third move?', opts: [
        opt('3.exd5', EE4 + ' 3.exd5', 'cxd5', 'Take back: a Panov structure.', 'eng-e4'),
        opt('3.cxd5', EE4 + ' 3.cxd5', 'cxd5', 'Take back; win d5 back with ...Nf6.', 'eng-e4-cxd5'),
        opt('3.e5', EE4 + ' 3.e5', 'd4', 'Gain space.', 'eng-e4-e5'),
        opt('3.d4', EE4 + ' 3.d4', 'dxe4', 'Take: e4 is hard to win back.', 'eng-e4-d4'),
        opt('3.Nc3', EE4 + ' 3.Nc3', 'd4', 'Gain space with a tempo on the knight.', 'eng-nc3-e4'),
      ] }),
      opt('2.g3', '1.c4 c6 2.g3', 'd5', 'Take the centre.', 'eng-g3-2', { q: 'White\'s third move?', opts: [
        opt('3.Bg2', '1.c4 c6 2.g3 d5 3.Bg2', 'e5', 'Before Nf3, take the full centre.', 'eng-g3-2'),
        opt('3.cxd5', '1.c4 c6 2.g3 d5 3.cxd5', 'cxd5', 'Take back.', 'eng-g3-2-cxd5'),
      ] }),
      opt('2.d4', '1.c4 c6 2.d4', 'd5', 'A Slav.', 'eng-d4-2'),
      opt('2.e3', '1.c4 c6 2.e3', 'd5', 'Take the centre.', 'eng-e3-2'),
      opt('2.b3', '1.c4 c6 2.b3', 'd5', 'Take the centre, then ...Bf5.', 'eng-b3-2'),
      opt('2.f4', '1.c4 c6 2.f4', 'Nf6', 'Develop first, ...d5 next.', 'eng-f4'),
    ] }),
    opt('1.Nf3 (Reti)', '1.Nf3', 'd5', 'Take the centre.', 'reti', { q: 'White\'s second move?', opts: [
      opt('2.c4', '1.Nf3 d5 2.c4', 'c6', 'Back up d5: your Slav setup.', 'reti', { q: 'White\'s third move?', opts: [
        opt('3.e3', RC4 + ' 3.e3', 'Nf6', 'Develop.', 'reti', { q: 'White\'s fourth move?', opts: [
          opt('4.d4', RC4 + ' 3.e3 Nf6 4.d4', 'Bf5', 'A Slav: the bishop comes out before ...e6.', 'reti'),
          opt('4.Nc3', RC4 + ' 3.e3 Nf6 4.Nc3', 'e6', 'The Semi-Slav setup.', 'reti-c4-e3-nc3'),
          opt('4.Qc2', RC4 + ' 3.e3 Nf6 4.Qc2', 'Bg4', 'Pin the knight.', 'reti-c4-e3-qc2'),
        ] }),
        opt('3.Nc3', RC4 + ' 3.Nc3', 'd4', 'Gain space with a tempo on the knight.', 'reti-c4-nc3'),
        opt('3.cxd5', RC4 + ' 3.cxd5', 'cxd5', 'Take back.', 'reti-c4-cxd5'),
        opt('3.g3', RC4 + ' 3.g3', 'Nf6', 'Develop, then ...Bf5.', 'reti-c4-g3'),
        opt('3.b3', RC4 + ' 3.b3', 'Nf6', 'Develop, then ...Bg4.', 'reti-c4-b3'),
        opt('3.d4', RC4 + ' 3.d4', 'Nf6', 'A Slav.', 'reti-c4-d4'),
      ] }),
      opt('2.g3', '1.Nf3 d5 2.g3', 'Nf6', 'Develop.', 'reti-g3', { q: 'White\'s third move?', opts: [
        opt('3.Bg2', '1.Nf3 d5 2.g3 Nf6 3.Bg2', 'c6', 'Back up d5.', 'reti-g3', { q: 'White\'s fourth move?', opts: [
          opt('4.c4', '1.Nf3 d5 2.g3 Nf6 3.Bg2 c6 4.c4', 'dxc4', 'Take: White spends time winning it back.', 'reti-g3'),
          opt('4.O-O', '1.Nf3 d5 2.g3 Nf6 3.Bg2 c6 4.O-O', 'Bg4', 'Pin the knight.', 'reti-g3-oo'),
          opt('4.d3', '1.Nf3 d5 2.g3 Nf6 3.Bg2 c6 4.d3', 'Bg4', 'Pin the knight.', 'reti-g3-d3'),
          opt('4.b3', '1.Nf3 d5 2.g3 Nf6 3.Bg2 c6 4.b3', 'Bf5', 'The bishop comes out.', 'reti-g3-b3'),
        ] }),
      ] }),
      opt('2.d4', '1.Nf3 d5 2.d4', 'Nf6', 'Develop.', 'reti-d4', { q: 'White\'s third move?', opts: [
        opt('3.c4', '1.Nf3 d5 2.d4 Nf6 3.c4', 'c6', 'The Slav.', 'reti-d4'),
        opt('3.Bf4 (London)', '1.Nf3 d5 2.d4 Nf6 3.Bf4', 'c5', 'Hit the centre, as in Beat the London.', 'reti-d4-bf4'),
        opt('3.e3', '1.Nf3 d5 2.d4 Nf6 3.e3', 'e6', 'Solid.', 'reti-d4-e3'),
        opt('3.Bg5', '1.Nf3 d5 2.d4 Nf6 3.Bg5', 'Ne4', 'Hit the bishop.', 'reti-d4-bg5'),
      ] }),
      opt('2.b3', '1.Nf3 d5 2.b3', 'Nf6', 'Develop, then ...Bf5.', 'reti-b3'),
      opt('2.e3', '1.Nf3 d5 2.e3', 'Nf6', 'Develop.', 'reti-e3'),
      opt('2.d3', '1.Nf3 d5 2.d3', 'Nf6', 'Develop.', 'reti-d3'),
      opt('2.e4 (gambit)', '1.Nf3 d5 2.e4', 'dxe4', 'Take the pawn and keep it with ...Bf5 and ...Nf6.', 'reti-e4'),
    ] }),
    opt('1.f4 (Bird)', '1.f4', 'd5', 'Take the centre, then ...Nf6, ...Bf5 and ...e6.', 'bird'),
    opt('1.b3', '1.b3', 'd5', 'Take the centre.', 'b3', { q: 'White\'s second move?', opts: [
      opt('2.Bb2', '1.b3 d5 2.Bb2', 'Nf6', 'Develop.', 'b3'),
      opt('2.e3', '1.b3 d5 2.e3', 'e5', 'Take the full centre.', 'b3-e3'),
    ] }),
    opt('1.g3', '1.g3', 'd5', 'Take the centre.', 'g3', { q: 'White\'s second move?', opts: [
      opt('2.Bg2', '1.g3 d5 2.Bg2', 'e5', 'Before Nf3, take the full centre.', 'g3'),
      opt('2.Nf3', '1.g3 d5 2.Nf3', 'Nf6', 'Develop: it becomes a Reti.', 'g3-nf3'),
    ] }),
    opt('1.Nc3', '1.Nc3', 'd5', 'Take the centre.', 'nc3'),
    opt('1.b4 (Polish)', '1.b4', 'e5', 'Hit b4 with the bishop coming.', 'b4'),
    opt('1.g4 (Grob)', '1.g4', 'd5', 'Take the centre; the g4 pawn often falls.', 'g4'),
    opt('1.e3, 1.d3 or 1.a3', '1.e3', 'd5', 'Take the centre and develop normally.', 'e3'),
  ] };
  VSFLANK.rules = [
    ['If White plays d4', 'It is a Slav: play as in your Slav course.'],
    ['Bishop out before ...e6', '...Bf5 or ...Bg4 first, so the light bishop isn\'t shut in behind the pawns.'],
    ['If White\'s knight is on c3 and d4 hasn\'t been played', '...d4 gains space with a tempo on the knight.'],
    ['If White fianchettoes before Nf3', 'Against Bg2 (or 1.b3 and e3) take the full centre with ...e5.'],
    ['If White chases your bishop with Nh4', 'Step aside to e4, g4 or g6, or take on c4 while the knight is on the rim.'],
    ['If White plays Qb3 against b7', 'Offer a queen trade with ...Qb6, or hit the queen with ...Na5.'],
  ];

  const ALAPIN = {
    id: 'alapin', name: 'Sicilian: Alapin (2.c3)', color: 'w', sig: ['e4', 'c3'],
    match: ['1.e4 c5 2.c3'],
    tag: 'Meet the Sicilian with 2.c3: prepare d4, build a full pawn centre and skip the heavy Open Sicilian theory.',
    intro: 'After 1.e4 c5 2.c3 you prepare d4, so that a pawn can take back on d4 and you keep a strong centre. Black\'s best answers hit e4 at once. Against 2...d5 you take, and after 3...Qxd5 4.d4 Black\'s queen is out early: develop with Nf3 and Be2, castle, and hit the queen with Nc3. Against 2...Nf6 you chase the knight with 3.e5 Nd5 4.d4, then play Nf3, Bc4 and castle. Against slower moves (2...e6, 2...d6, 2...Nc6, 2...g6 and the rest) you simply take the centre with d4. Several lines are traps where a natural Black move loses material.',
    ideas: [
      ['Why 2.c3', 'It prepares d4. After ...cxd4 you take back with the c-pawn and keep a pawn in the centre.'],
      ['Hit the early queen', 'After 2...d5 3.exd5 Qxd5 the queen stands in the middle. Develop with Nf3 and Be2, castle, then Nc3 gains a move on it.'],
      ['The isolated d-pawn', 'After ...cxd4 cxd4 your d-pawn may stand alone. It gives you space and open lines: use e5 and b5 for your knights and keep pieces on the board.'],
      ['Chase the knight', 'After 2...Nf6 3.e5 Nd5 the knight gets pushed around. Bc4 and Bb3 keep your bishop aimed at f7.'],
      ['Watch g4', 'With your e-pawn gone, the d1-g4 diagonal is open: a bishop on g4 with nothing guarding it can simply be taken by your queen.'],
    ],
    lines: [
      { id: 'main', ch: '2...d5: 3.exd5', name: 'Main line: 4...Nf6 5.Nf3 e6',
        pgn: '1.e4 c5 2.c3 d5 3.exd5 Qxd5 4.d4 Nf6 5.Nf3 e6 6.Be2 Nc6 7.O-O cxd4 8.cxd4 Be7 9.Nc3 Qd6 10.Nb5 Qd8 11.Bf4',
        notes: {
          '1.e4': 'Take the centre and open lines for your bishop and queen.',
          '1...c5': 'The Sicilian: Black fights for d4 from the side.',
          '2.c3': 'The Alapin: prepare d4, so that you can take back on d4 with a pawn and keep a strong centre.',
          '2...d5': 'Black hits e4 at once, the most direct answer.',
          '3.exd5': 'Take: Black has to bring the queen out to win the pawn back at once.',
          '3...Qxd5': 'The queen comes out early. Your c3 pawn takes c3 away from your knight, so it cannot be chased at once.',
          '4.d4': 'Take the centre. If Black swaps on d4, you take back with the pawn.',
          '4...Nf6': 'Black develops.',
          '5.Nf3': 'Develop and guard d4.',
          '5...e6': 'Black opens the way for the dark-squared bishop.',
          '6.Be2': 'A safe square for the bishop. You castle next, and a later ...Bg4 no longer pins your knight to the queen.',
          '7.O-O': 'Castle before the centre opens.',
          '7...cxd4': 'Black swaps in the centre.',
          '8.cxd4': 'Take back with the pawn: an isolated d-pawn, but it gives you space and open lines for your pieces.',
          '9.Nc3': 'Develop with a tempo on the queen.',
          '10.Nb5': 'Hit the queen again. The knight eyes c7 and d6.',
          '11.Bf4': 'The bishop joins the knight against c7, and Black has to defend carefully.'
        } },
      { id: 'bg4', ch: '2...d5: 3.exd5', name: '4...Nf6 5.Nf3 Bg4: break the pin',
        pgn: '1.e4 c5 2.c3 d5 3.exd5 Qxd5 4.d4 Nf6 5.Nf3 Bg4 6.Be2 e6 7.h3 Bh5 8.O-O Nc6 9.Be3 cxd4 10.cxd4 Be7 11.Nc3',
        notes: {
          '5...Bg4': 'Black pins your knight to the queen.',
          '6.Be2': 'Break the pin: the bishop stands between knight and queen, and you can castle.',
          '7.h3': 'Ask the bishop: it must give itself up for the knight or keep stepping back.',
          '8.O-O': 'Castle.',
          '9.Be3': 'Guard d4 and develop your last minor piece.',
          '10.cxd4': 'Take back with the pawn and keep a pawn on d4.',
          '11.Nc3': 'Develop with a tempo on the queen.'
        } },
      { id: 'nc6', ch: '2...d5: 3.exd5', name: '4...Nc6 5.Nf3 Bg4: pressure on d4',
        pgn: '1.e4 c5 2.c3 d5 3.exd5 Qxd5 4.d4 Nc6 5.Nf3 Bg4 6.Be2 cxd4 7.cxd4 e6 8.Nc3 Bb4 9.O-O Qa5 10.a3',
        notes: {
          '4...Nc6': 'Black adds a second attacker to d4.',
          '5.Nf3': 'Develop and defend d4 again.',
          '5...Bg4': 'Black pins the knight that guards d4.',
          '6.Be2': 'Break the pin, so that the knight really guards d4.',
          '7.cxd4': 'Take back. Your d4 pawn is guarded by the knight and the queen.',
          '8.Nc3': 'Develop with a tempo on the queen.',
          '8...Bb4': 'Black pins your knight to the king, so the queen can stay on d5 for now.',
          '9.O-O': 'Castle: the pin is gone, and your knight now attacks the queen.',
          '9...Qa5': 'The queen steps away and keeps an eye on c3.',
          '10.a3': 'Ask the bishop. If it takes on c3, you get the two bishops.'
        } },
      { id: 'nc6-trap', ch: '2...d5: 3.exd5', name: 'Trap: ...Nf6 forgets the queen',
        pgn: '1.e4 c5 2.c3 d5 3.exd5 Qxd5 4.d4 Nc6 5.Nf3 Bg4 6.Be2 cxd4 7.cxd4 e6 8.Nc3 Bb4 9.O-O Nf6 10.Nxd5',
        notes: {
          '9...Nf6': 'A natural developing move, but the queen on d5 is attacked by your knight.',
          '10.Nxd5': 'Take the queen: castling ended the pin on your knight.'
        } },
      { id: 'bxf3-trap', ch: '2...d5: 3.exd5', name: 'Trap: ...Qxd4 grabs a poisoned pawn',
        pgn: '1.e4 c5 2.c3 d5 3.exd5 Qxd5 4.d4 Nc6 5.Nf3 Bg4 6.Be2 cxd4 7.cxd4 Bxf3 8.Bxf3 Qxd4 9.Bxc6+ bxc6 10.Qxd4',
        notes: {
          '7...Bxf3': 'Black gives up the bishop to remove the knight that guards d4.',
          '8.Bxf3': 'Take back with the bishop, which hits the queen.',
          '8...Qxd4': 'Greedy: the d4 pawn looks free.',
          '9.Bxc6+': 'Take with check. Your queen now sees d4 down the open file.',
          '10.Qxd4': 'You win the queen for a bishop.'
        } },
      { id: 'cxd4', ch: '2...d5: 3.exd5', name: '4...cxd4 5.cxd4 Nc6 6.Nf3 e6',
        pgn: '1.e4 c5 2.c3 d5 3.exd5 Qxd5 4.d4 cxd4 5.cxd4 Nc6 6.Nf3 e6 7.Nc3 Qd6 8.Bc4 Nf6 9.O-O',
        notes: {
          '4...cxd4': 'Black swaps at once.',
          '5.cxd4': 'Take back with the pawn. Your knight now gets the c3 square.',
          '6.Nf3': 'Develop and guard d4.',
          '7.Nc3': 'Develop with a tempo on the queen.',
          '8.Bc4': 'An active square, aiming at e6 and f7.',
          '9.O-O': 'Castle. Your pieces are out and the d-pawn gives you space.'
        } },
      { id: 'cxd4-bg4', ch: '2...d5: 3.exd5', name: '4...cxd4 5.cxd4 Nc6 6.Nf3 Bg4',
        pgn: '1.e4 c5 2.c3 d5 3.exd5 Qxd5 4.d4 cxd4 5.cxd4 Nc6 6.Nf3 Bg4 7.Be2',
        notes: {
          '6...Bg4': 'Black pins the knight that guards d4.',
          '7.Be2': 'Break the pin. This is the same position as 4...Nc6 5.Nf3 Bg4 6.Be2 cxd4 7.cxd4.'
        } },
      { id: 'cxd4-e5', ch: '2...d5: 3.exd5', name: '4...cxd4 5.cxd4 Nc6 6.Nf3 e5',
        pgn: '1.e4 c5 2.c3 d5 3.exd5 Qxd5 4.d4 cxd4 5.cxd4 Nc6 6.Nf3 e5 7.Nc3 Bb4 8.Bd2 Bxc3 9.Bxc3 e4 10.Ne5 Nxe5 11.dxe5',
        notes: {
          '6...e5': 'Black strikes in the centre.',
          '7.Nc3': 'Hit the queen first, before taking anything.',
          '8.Bd2': 'Break the pin with a developing move.',
          '9.Bxc3': 'Take back with the bishop: it rules the long diagonal.',
          '10.Ne5': 'Jump forward into the centre instead of retreating.',
          '11.dxe5': 'Take back. You have the two bishops in an open position.'
        } },
      { id: 'bg4-trap', ch: '2...d5: 3.exd5', name: 'Trap: 4...Bg4 hangs the bishop',
        pgn: '1.e4 c5 2.c3 d5 3.exd5 Qxd5 4.d4 Bg4 5.Qxg4 Nc6 6.Nf3',
        notes: {
          '4...Bg4': 'A mistake: with your e-pawn gone, your queen sees g4 and nothing guards the bishop.',
          '5.Qxg4': 'Take the free bishop.',
          '6.Nf3': 'Develop and guard d4. You are a piece up.'
        } },
      { id: 'e5', ch: '2...d5: 3.exd5', name: '4...e5: take and trade queens',
        pgn: '1.e4 c5 2.c3 d5 3.exd5 Qxd5 4.d4 e5 5.dxe5 Qxd1+ 6.Kxd1 Nc6 7.Nf3 Bg4 8.h3 Bxf3+ 9.gxf3 Nxe5 10.Kc2',
        notes: {
          '4...e5': 'Black tries to open the centre at once, but it costs time.',
          '5.dxe5': 'Take: you win a pawn for now.',
          '6.Kxd1': 'Take back. With the queens gone your king is safe in the middle.',
          '7.Nf3': 'Develop and guard e5.',
          '8.h3': 'Ask the bishop. If it takes on f3, you get the two bishops.',
          '9.gxf3': 'Take back. The doubled pawns don\'t matter much: both bishops are yours.',
          '10.Kc2': 'Tuck the king away. The two bishops give you the better endgame.'
        } },
      { id: 'nf6-3', ch: '2...d5: 3.exd5', name: '3...Nf6 4.Bb5+ Bd7: keep the pawn',
        pgn: '1.e4 c5 2.c3 d5 3.exd5 Nf6 4.Bb5+ Bd7 5.Bxd7+ Qxd7 6.c4 e6 7.Qe2 Bd6 8.dxe6 fxe6 9.Nf3',
        notes: {
          '3...Nf6': 'Black leaves the pawn for a moment and plans to win it back.',
          '4.Bb5+': 'A check that makes Black block with a piece.',
          '5.Bxd7+': 'Trade the bishops.',
          '6.c4': 'Hold on to the extra pawn on d5.',
          '7.Qe2': 'Pin the e6 pawn to the king: it cannot take on d5.',
          '8.dxe6': 'Take: you stay a pawn up.',
          '9.Nf3': 'Develop and castle next. Black has some play, but you have an extra pawn.'
        } },
      { id: 'nf6-3-nbd7', ch: '2...d5: 3.exd5', name: '3...Nf6 4.Bb5+ Nbd7',
        pgn: '1.e4 c5 2.c3 d5 3.exd5 Nf6 4.Bb5+ Nbd7 5.c4 a6 6.Bxd7+ Qxd7 7.Nf3 e6 8.Qe2',
        notes: {
          '5.c4': 'Hold on to the extra pawn on d5.',
          '6.Bxd7+': 'Trade rather than retreat.',
          '7.Nf3': 'Develop.',
          '8.Qe2': 'Pin the e6 pawn to the king, so it cannot take on d5.'
        } },
      { id: 'nf6', ch: '2...Nf6: 3.e5', name: 'Main line: 4...cxd4 5.Nf3 Nc6',
        pgn: '1.e4 c5 2.c3 Nf6 3.e5 Nd5 4.d4 cxd4 5.Nf3 Nc6 6.Bc4 Nb6 7.Bb3 d5 8.exd6 Qxd6 9.O-O Be6 10.Bxe6 Qxe6 11.Nxd4',
        notes: {
          '2...Nf6': 'Black hits e4 at once.',
          '3.e5': 'Push with a tempo: the knight has to leave f6.',
          '4.d4': 'Take the centre.',
          '4...cxd4': 'Black swaps first.',
          '5.Nf3': 'Develop first. The pawn on d4 can be taken back later.',
          '6.Bc4': 'Hit the knight on d5.',
          '7.Bb3': 'Keep the bishop on the diagonal toward f7.',
          '8.exd6': 'Take en passant and open the game while you are ahead in development.',
          '9.O-O': 'Castle. Black\'s pawn on d4 will fall soon.',
          '10.Bxe6': 'Trade off Black\'s active bishop.',
          '11.Nxd4': 'Win the pawn back with a strong knight in the centre.'
        } },
      { id: 'nf6-d6', ch: '2...Nf6: 3.e5', name: '4...cxd4 5.Nf3 d6',
        pgn: '1.e4 c5 2.c3 Nf6 3.e5 Nd5 4.d4 cxd4 5.Nf3 d6 6.Bc4 Nb6 7.Bb3 dxe5 8.Nxe5 e6 9.O-O Nc6 10.Nxc6',
        notes: {
          '5...d6': 'Black attacks your e5 pawn.',
          '6.Bc4': 'Hit the knight on d5.',
          '7.Bb3': 'Keep the bishop on the diagonal toward f7.',
          '8.Nxe5': 'Take back with the knight, which eyes f7.',
          '9.O-O': 'Castle.',
          '10.Nxc6': 'Trade knights, then win back the d4 pawn.'
        } },
      { id: 'nf6-be6-trap', ch: '2...Nf6: 3.e5', name: 'Trap: ...Be6 and Qh5+',
        pgn: '1.e4 c5 2.c3 Nf6 3.e5 Nd5 4.d4 cxd4 5.Nf3 d6 6.Bc4 Nb6 7.Bb3 dxe5 8.Nxe5 Be6 9.Bxe6 fxe6 10.Qh5+ g6 11.Nxg6 hxg6 12.Qxh8',
        notes: {
          '8...Be6': 'It looks natural to offer a bishop trade, but it opens Black\'s king.',
          '9.Bxe6': 'Take: after ...fxe6 the diagonal from h5 to e8 is open.',
          '10.Qh5+': 'Check. Black has to block with ...g6.',
          '11.Nxg6': 'Sacrifice the knight: the rook on h8 falls.',
          '12.Qxh8': 'You win the rook, and Black\'s king is still open.'
        } },
      { id: 'nf6-d6-nc6', ch: '2...Nf6: 3.e5', name: '5...d6 6.Bc4 Nb6 7.Bb3 Nc6',
        pgn: '1.e4 c5 2.c3 Nf6 3.e5 Nd5 4.d4 cxd4 5.Nf3 d6 6.Bc4 Nb6 7.Bb3 Nc6 8.exd6 Qxd6 9.O-O',
        notes: {
          '8.exd6': 'Take. After ...Qxd6 you are back in the main line.'
        } },
      { id: 'nf6-e6', ch: '2...Nf6: 3.e5', name: '4...cxd4 5.Nf3 e6',
        pgn: '1.e4 c5 2.c3 Nf6 3.e5 Nd5 4.d4 cxd4 5.Nf3 e6 6.cxd4 d6 7.Bc4 Nc6 8.O-O Be7 9.Qe2 O-O 10.Nc3',
        notes: {
          '6.cxd4': 'Take back: a full pawn centre on d4 and e5.',
          '7.Bc4': 'Hit the knight on d5.',
          '8.O-O': 'Castle.',
          '9.Qe2': 'Guard the bishop and the e5 pawn at once.',
          '10.Nc3': 'Develop, and challenge the knight on d5.'
        } },
      { id: 'nf6-4d6', ch: '2...Nf6: 3.e5', name: '4...d6 5.Nf3 cxd4',
        pgn: '1.e4 c5 2.c3 Nf6 3.e5 Nd5 4.d4 d6 5.Nf3 cxd4 6.Bc4',
        notes: {
          '4...d6': 'Black hits e5 before taking on d4.',
          '5.Nf3': 'Develop and defend e5.',
          '5...cxd4': 'The same position as 4...cxd4 5.Nf3 d6.'
        } },
      { id: 'nf6-4e6', ch: '2...Nf6: 3.e5', name: '4...e6 5.dxc5',
        pgn: '1.e4 c5 2.c3 Nf6 3.e5 Nd5 4.d4 e6 5.dxc5 Bxc5 6.Nf3 Nc6 7.a3',
        notes: {
          '4...e6': 'Black keeps the tension and frees the bishop.',
          '5.dxc5': 'Take: the bishop has to spend a move taking back.',
          '6.Nf3': 'Develop and guard e5.',
          '7.a3': 'Prepare b4, gaining space with a tempo on the bishop.'
        } },
      { id: 'ne4-trap', ch: '2...Nf6: 3.e5', name: 'Trap: 3...Ne4 and the knight is lost',
        pgn: '1.e4 c5 2.c3 Nf6 3.e5 Ne4 4.d3 Ng5 5.Bxg5',
        notes: {
          '3...Ne4': 'A mistake: the knight has no safe way back.',
          '4.d3': 'Kick the knight. Every retreat is covered: e5 guards d6 and f6, your bishop now guards g5, and c5 holds Black\'s own pawn.',
          '5.Bxg5': 'Take the knight. If Black had played 4...Nxf2 instead, 5.Kxf2 leaves Black with only a pawn for it.'
        } },
      { id: 'e6', ch: '2...e6 and 2...d6', name: '2...e6 3.d4 d5 4.e5: ...Qb6',
        pgn: '1.e4 c5 2.c3 e6 3.d4 d5 4.e5 Nc6 5.Nf3 Qb6 6.a3 c4 7.Nbd2 Bd7 8.b3 cxb3 9.Nxb3',
        notes: {
          '2...e6': 'Black prepares ...d5.',
          '3.d4': 'Take the centre at once.',
          '4.e5': 'Push: a French Advance where c3 already supports d4.',
          '5.Nf3': 'Develop and defend d4.',
          '6.a3': 'Prepare b4 for space, and keep Black\'s pieces off b4.',
          '7.Nbd2': 'Develop, and get ready for b3 against the pawn on c4.',
          '8.b3': 'Hit the pawn chain at its head.',
          '9.Nxb3': 'Take back with the knight: it eyes a5 and c5.'
        } },
      { id: 'e6-bd7', ch: '2...e6 and 2...d6', name: '2...e6 3.d4 d5 4.e5: ...Bd7',
        pgn: '1.e4 c5 2.c3 e6 3.d4 d5 4.e5 Nc6 5.Nf3 Bd7 6.Be2 Nge7 7.O-O Ng6 8.g3',
        notes: {
          '6.Be2': 'Develop and get ready to castle.',
          '7.O-O': 'Castle.',
          '8.g3': 'Keep the knight out of f4 and h4.'
        } },
      { id: 'e6-cxd4', ch: '2...e6 and 2...d6', name: '2...e6 3.d4 cxd4',
        pgn: '1.e4 c5 2.c3 e6 3.d4 cxd4 4.cxd4 d5 5.e5 Nc6 6.Nf3 Nge7 7.Nc3',
        notes: {
          '4.cxd4': 'Take back: a full pawn centre.',
          '5.e5': 'Push for space.',
          '6.Nf3': 'Develop and defend d4.',
          '7.Nc3': 'Develop. Bd3 and castling come next.'
        } },
      { id: 'd6', ch: '2...e6 and 2...d6', name: '2...d6 3.d4 Nf6 4.Bd3',
        pgn: '1.e4 c5 2.c3 d6 3.d4 Nf6 4.Bd3 cxd4 5.cxd4 g6 6.Nf3 Bg7 7.O-O O-O 8.h3',
        notes: {
          '2...d6': 'A slow move: you can take the whole centre.',
          '3.d4': 'Take the centre.',
          '4.Bd3': 'Guard e4 with the bishop.',
          '5.cxd4': 'Take back: two pawns in the centre.',
          '6.Nf3': 'Develop, then castle.',
          '7.O-O': 'Castle.',
          '8.h3': 'Keep Black\'s bishop and knight off g4.'
        } },
      { id: 'd6-nc6', ch: '2...e6 and 2...d6', name: '2...d6 3.d4 Nf6 4.Bd3 Nc6',
        pgn: '1.e4 c5 2.c3 d6 3.d4 Nf6 4.Bd3 Nc6 5.d5 Ne5 6.Bc2 g6 7.f4',
        notes: {
          '4...Nc6': 'Black hits d4 with a piece.',
          '5.d5': 'Push with a tempo on the knight.',
          '6.Bc2': 'Keep the bishop: here the knight cannot take it.',
          '7.f4': 'Chase the knight again, gaining space and time.'
        } },
      { id: 'd6-cxd4', ch: '2...e6 and 2...d6', name: '2...d6 3.d4 cxd4',
        pgn: '1.e4 c5 2.c3 d6 3.d4 cxd4 4.cxd4 Nf6 5.Nc3 g6 6.Nf3 Bg7 7.h3 O-O 8.Bd3',
        notes: {
          '4.cxd4': 'Take back: a big centre.',
          '5.Nc3': 'Develop and defend e4.',
          '6.Nf3': 'Develop.',
          '7.h3': 'Keep the bishop off g4, where it would pin your knight.',
          '8.Bd3': 'Develop. Castle next.'
        } },
      { id: 'nc6-2', ch: '2...Nc6, 2...g6 and 2...e5', name: '2...Nc6 3.d4 d5',
        pgn: '1.e4 c5 2.c3 Nc6 3.d4 d5 4.exd5 Qxd5 5.Nf3 Bg4 6.Be2',
        notes: {
          '2...Nc6': 'Black develops and watches d4.',
          '3.d4': 'Take the centre.',
          '4.exd5': 'Take. After ...Qxd5 you are in the 4...Nc6 line of 2...d5.'
        } },
      { id: 'nc6-2-cxd4', ch: '2...Nc6, 2...g6 and 2...e5', name: '2...Nc6 3.d4 cxd4',
        pgn: '1.e4 c5 2.c3 Nc6 3.d4 cxd4 4.cxd4 d5 5.exd5 Qxd5 6.Nf3',
        notes: {
          '4.cxd4': 'Take back: a full centre.',
          '5.exd5': 'Take. After ...Qxd5 you are in the 4...cxd4 line of 2...d5.'
        } },
      { id: 'g6', ch: '2...Nc6, 2...g6 and 2...e5', name: '2...g6 3.d4 cxd4 4.cxd4 d5',
        pgn: '1.e4 c5 2.c3 g6 3.d4 cxd4 4.cxd4 d5 5.e5 Nc6 6.Nc3 Bg7 7.h3',
        notes: {
          '2...g6': 'Black prepares ...Bg7 against your centre.',
          '3.d4': 'Take the centre.',
          '4.cxd4': 'Take back with the pawn: a full centre.',
          '5.e5': 'Push: this blunts the bishop on g7 and gains space.',
          '6.Nc3': 'Develop and press on d5.',
          '7.h3': 'Stop ...Bg4, which would pin your knight once it comes to f3.'
        } },
      { id: 'g6-bg7', ch: '2...Nc6, 2...g6 and 2...e5', name: '2...g6 3.d4 cxd4 4.cxd4 Bg7',
        pgn: '1.e4 c5 2.c3 g6 3.d4 cxd4 4.cxd4 Bg7 5.Nc3 d6 6.Nf3 Nf6 7.h3',
        notes: {
          '5.Nc3': 'Develop and guard e4.',
          '6.Nf3': 'Develop.'
        } },
      { id: 'e5-2', ch: '2...Nc6, 2...g6 and 2...e5', name: '2...e5 3.Nf3 Nc6 4.Bc4 Be7',
        pgn: '1.e4 c5 2.c3 e5 3.Nf3 Nc6 4.Bc4 Be7 5.d4 cxd4 6.cxd4 exd4 7.Nxd4',
        notes: {
          '2...e5': 'Black stops d4 for now, but leaves a hole on d5.',
          '3.Nf3': 'Develop with a hit on e5.',
          '4.Bc4': 'Aim at f7 and the d5 square.',
          '5.d4': 'Strike in the centre anyway.',
          '6.cxd4': 'Take back and open lines.',
          '7.Nxd4': 'Take back: an open centre and a lead in development.'
        } },
      { id: 'e5-2-nf6', ch: '2...Nc6, 2...g6 and 2...e5', name: '2...e5 3.Nf3 Nc6 4.Bc4 Nf6',
        pgn: '1.e4 c5 2.c3 e5 3.Nf3 Nc6 4.Bc4 Nf6 5.Ng5 d5 6.exd5 Nxd5 7.d4',
        notes: {
          '5.Ng5': 'Hit f7 twice: Black has to block with ...d5.',
          '6.exd5': 'Take.',
          '7.d4': 'Open the centre: your pieces get active and e5 comes under fire.'
        } },
      { id: 'b6', ch: 'Other second moves', name: '2...b6',
        pgn: '1.e4 c5 2.c3 b6 3.d4 Bb7 4.Bd3 Nf6 5.Nd2',
        notes: {
          '2...b6': 'Black aims the bishop at e4.',
          '3.d4': 'Take the centre.',
          '4.Bd3': 'Guard e4.',
          '5.Nd2': 'Guard e4 again and keep your centre solid.'
        } },
      { id: 'a6', ch: 'Other second moves', name: '2...a6',
        pgn: '1.e4 c5 2.c3 a6 3.d4 cxd4 4.cxd4 d5 5.exd5 Qxd5 6.Nf3',
        notes: {
          '3.d4': 'Take the centre.',
          '4.cxd4': 'Take back with the pawn.',
          '5.exd5': 'Take: Black has spent a move on ...a6.',
          '6.Nf3': 'Develop, then Nc3 with a tempo on the queen.'
        } },
      { id: 'qa5', ch: 'Other second moves', name: '2...Qa5',
        pgn: '1.e4 c5 2.c3 Qa5 3.Nf3 Nc6 4.Be2 Nf6 5.e5',
        notes: {
          '2...Qa5': 'The queen eyes c3: if you play d4 and later take back on d4 with the c-pawn, the queen gives check.',
          '3.Nf3': 'Develop first.',
          '4.Be2': 'Develop and get ready to castle.',
          '5.e5': 'Push with a tempo on the knight.'
        } },
      { id: 'qc7', ch: 'Other second moves', name: '2...Qc7',
        pgn: '1.e4 c5 2.c3 Qc7 3.d4 cxd4 4.cxd4 Nc6 5.Nc3 e6 6.d5',
        notes: {
          '2...Qc7': 'Black guards e5 but spends a move on the queen.',
          '3.d4': 'Take the centre.',
          '4.cxd4': 'Take back: a full centre.',
          '5.Nc3': 'Develop. Nb5 against the queen on c7 is in the air.',
          '6.d5': 'Push with a tempo: the knight has to move, and Nb5 comes next.'
        } },
    ],
  };

  const FRENCHW = {
    id: 'frenchw', name: 'French: Advance (3.e5)', color: 'w', sig: ['e4', 'e5'],
    match: ['1.e4 e6'],
    tag: 'Meet the French with the Advance Variation: lock the centre with e5, guard d4 and attack where you have space.',
    intro: 'After 1.e4 e6 2.d4 d5 you push 3.e5. Your pawn chain (d4 and e5) gives you space on the kingside, and Black\'s light bishop on c8 is shut in behind its own pawns. Black hits the chain at its base with ...c5, ...Nc6, ...Qb6 and a knight on f5, so your whole plan is about d4: c3 and Nf3 first, then either a3 and b4 (against ...Qb6) or Be2, Na3 and Nc2 (against ...Bd7), so d4 is guarded as often as it is attacked. Count attackers and defenders on d4 every move: several lines are traps where Black grabs d4 and loses a piece or the queen. Against slower third moves (...b6, ...Ne7, ...Nc6, ...f6) and Black\'s other second moves, you develop quickly and punish the loose squares.',
    ideas: [
      ['The chain d4-e5', 'e5 gives you kingside space and takes f6 from Black\'s knight. Its base is d4: keep it guarded with c3, Nf3, Bb2, Be3 or Nc2.'],
      ['Count on d4', 'Black lines up ...c5, ...Nc6, ...Qb6 and ...Nf5 against d4. Keep as many defenders as there are attackers, and grabbing it costs Black material.'],
      ['a3 and b4 against ...Qb6', 'a3 prepares b4 and Bb2: space on the queenside and one more guard for d4. Against ...c4, play Nbd2, Rb1 and castle.'],
      ['Be2, Na3 and Nc2 against ...Bd7', 'On e2 the bishop doesn\'t block your queen\'s guard of d4, and the knight on c2 guards it again.'],
      ['Bd3 sets traps', 'With the bishop on d3, ...Nxd4 Nxd4 Qxd4 runs into Bb5+ (the queen falls), and castling short can allow Bxh7+.'],
    ],
    lines: [
      // chapter 1
      { id: 'main', ch: 'Main line: 3...c5 4.c3 Nc6 5.Nf3 Qb6 6.a3', name: 'Main line: 6...c4 7.Nbd2 Na5 8.Rb1',
        pgn: '1.e4 e6 2.d4 d5 3.e5 c5 4.c3 Nc6 5.Nf3 Qb6 6.a3 c4 7.Nbd2 Na5 8.Rb1 Bd7 9.Be2 Ne7 10.h4',
        notes: {
          '1.e4': 'Take the centre and open lines for your bishop and queen.',
          '1...e6': 'The French Defence: Black prepares ...d5 with a solid pawn chain.',
          '2.d4': 'Take the full centre while Black is slow.',
          '2...d5': 'Black hits e4.',
          '3.e5': 'The Advance Variation: grab space and lock the centre. Black\'s light bishop on c8 is now shut in behind the e6 pawn.',
          '3...c5': 'The main reply: Black attacks d4, the base of your pawn chain.',
          '4.c3': 'Back up d4 with a pawn, so ...cxd4 can be met by cxd4 and the chain stays whole.',
          '4...Nc6': 'A second attacker on d4.',
          '5.Nf3': 'Guard d4 and e5. This knight is your key defender.',
          '5...Qb6': 'A third attacker on d4, and the queen also eyes b2.',
          '6.a3': 'The modern plan: b4 comes next, for queenside space and Bb2 to guard d4. It also keeps Black\'s pieces off b4.',
          '6...c4': 'Black closes the queenside to stop b4.',
          '7.Nbd2': 'Develop. With ...c4 played, Black no longer hits d4 with a pawn, so the pressure on your centre is much lighter.',
          '7...Na5': 'The knight eyes b3.',
          '8.Rb1': 'Guard b2 with the rook, so your bishop on c1 is free to move.',
          '9.Be2': 'Develop. Your king can stay in the centre for now: nothing is open.',
          '10.h4': 'Kingside space. The centre is closed, so play where e5 gives you the edge: h5 next cramps Black\'s pieces further.'
        } },
      { id: 'a3-nh6', ch: 'Main line: 3...c5 4.c3 Nc6 5.Nf3 Qb6 6.a3', name: '6...Nh6: the knight heads for f5',
        pgn: '1.e4 e6 2.d4 d5 3.e5 c5 4.c3 Nc6 5.Nf3 Qb6 6.a3 Nh6 7.b4 cxd4 8.cxd4 Nf5 9.Bb2 Be7 10.h4',
        notes: {
          '6...Nh6': 'The knight is on its way to f5, to hit d4 again.',
          '7.b4': 'The point of a3: queenside space, and the bishop comes to b2 to guard d4.',
          '8.cxd4': 'Take back with the pawn and keep the centre.',
          '9.Bb2': 'Guard d4 a third time: three attackers, three defenders.',
          '10.h4': 'Kingside space: it stops ...g5 and ...Nh4, and h5 or Rh3 can follow.'
        } },
      { id: 'a3-bd7', ch: 'Main line: 3...c5 4.c3 Nc6 5.Nf3 Qb6 6.a3', name: '6...Bd7 7.b4: Black uses the c-file',
        pgn: '1.e4 e6 2.d4 d5 3.e5 c5 4.c3 Nc6 5.Nf3 Qb6 6.a3 Bd7 7.b4 cxd4 8.cxd4 Rc8 9.Bb2 Na5 10.Nbd2 Nc4 11.Bxc4 dxc4 12.Rc1 Qb5 13.Qe2',
        notes: {
          '6...Bd7': 'Black develops and gets ready for ...Rc8.',
          '7.b4': 'Space on the queenside. If ...cxb4, axb4 opens the a-file for your rook.',
          '8.cxd4': 'Take back toward the centre.',
          '9.Bb2': 'Guard d4 and keep the long diagonal.',
          '10.Nbd2': 'Develop and cover c4 and b3 against the knight.',
          '11.Bxc4': 'Take the knight before it settles on c4. Black is left with a loose pawn there.',
          '12.Rc1': 'Line up against c4 and the c-file.',
          '13.Qe2': 'Hit the c4 pawn again and keep Black busy defending it.'
        } },
      { id: 'a3-cxd4', ch: 'Main line: 3...c5 4.c3 Nc6 5.Nf3 Qb6 6.a3', name: '6...cxd4 7.cxd4 Nge7 8.Nc3',
        pgn: '1.e4 e6 2.d4 d5 3.e5 c5 4.c3 Nc6 5.Nf3 Qb6 6.a3 cxd4 7.cxd4 Nge7 8.Nc3 Nf5 9.Na4 Qa5+ 10.b4 Qd8 11.Bb2',
        notes: {
          '6...cxd4': 'Black opens the c-file at once.',
          '7.cxd4': 'Take back with the pawn: your centre stays.',
          '8.Nc3': 'Now that the c-pawn is gone, c3 is free for the knight. It can jump to a4 to hit the queen.',
          '9.Na4': 'Hit the queen. It has to leave b6, and the knight eyes c5.',
          '10.b4': 'Block the check with a pawn that kicks the queen and gains space. Taking it with ...Nxb4 loses a piece (see the trap).',
          '11.Bb2': 'The bishop guards d4. Black\'s pressure on it is over.'
        } },
      { id: 'trap-nxb4', ch: 'Main line: 3...c5 4.c3 Nc6 5.Nf3 Qb6 6.a3', name: 'Trap: ...Nxb4 drops a piece',
        pgn: '1.e4 e6 2.d4 d5 3.e5 c5 4.c3 Nc6 5.Nf3 Qb6 6.a3 cxd4 7.cxd4 Nge7 8.Nc3 Nf5 9.Na4 Qa5+ 10.b4 Nxb4 11.axb4 Bxb4+ 12.Bd2',
        notes: {
          '10...Nxb4': 'Black grabs the pawn and saves the queen at the same time. It looks clever, but it doesn\'t work.',
          '11.axb4': 'Take the knight. The a-file opens, so your rook guards the knight on a4.',
          '11...Bxb4+': 'Black gets a second pawn with check.',
          '12.Bd2': 'Block with the bishop, which also hits b4. You are a knight up for two pawns.'
        } },
      { id: 'a3-a5', ch: 'Main line: 3...c5 4.c3 Nc6 5.Nf3 Qb6 6.a3', name: '6...a5: Black stops b4',
        pgn: '1.e4 e6 2.d4 d5 3.e5 c5 4.c3 Nc6 5.Nf3 Qb6 6.a3 a5 7.Bd3 Bd7 8.Bc2 Nge7 9.O-O',
        notes: {
          '6...a5': 'Black stops b4.',
          '7.Bd3': 'With b4 off the table, put the bishop on its best diagonal. d4 looks loose, but grabbing it loses the queen (see the trap).',
          '8.Bc2': 'Keep the bishop on the b1-h7 diagonal, out of reach of ...c4 and ...Nb4.',
          '9.O-O': 'Castle. The bishop on c2 and the knight on f3 point at Black\'s king.'
        } },
      { id: 'trap-a5', ch: 'Main line: 3...c5 4.c3 Nc6 5.Nf3 Qb6 6.a3', name: 'Trap: ...Nxd4 and ...Qxd4 lose the queen',
        pgn: '1.e4 e6 2.d4 d5 3.e5 c5 4.c3 Nc6 5.Nf3 Qb6 6.a3 a5 7.Bd3 cxd4 8.cxd4 Nxd4 9.Nxd4 Qxd4 10.Bb5+',
        notes: {
          '8.cxd4': 'Take back. The d4 pawn looks weak, but it is poisoned.',
          '8...Nxd4': 'Black grabs the pawn.',
          '9.Nxd4': 'Take the knight.',
          '9...Qxd4': 'It looks like Black has won a pawn.',
          '10.Bb5+': 'The bishop moves with check and uncovers your queen on the d-file. After Black deals with the check, Qxd4 wins the queen.'
        } },
      { id: 'a3-nge7', ch: 'Main line: 3...c5 4.c3 Nc6 5.Nf3 Qb6 6.a3', name: '6...Nge7 7.dxc5',
        pgn: '1.e4 e6 2.d4 d5 3.e5 c5 4.c3 Nc6 5.Nf3 Qb6 6.a3 Nge7 7.dxc5 Qxc5 8.b4',
        notes: {
          '6...Nge7': 'The knight heads for f5 or g6.',
          '7.dxc5': 'Take: Black\'s queen has to spend a move winning the pawn back, and b4 will kick it.',
          '8.b4': 'Gain space with a tempo on the queen. Next come Bd3 and castling, with d4 free for your pieces.'
        } },
      // chapter 2
      { id: 'bd7', ch: 'Main line: 5...Bd7, 4...Qb6 and other fifth moves', name: '5...Bd7 6.Be2 Nge7 7.Na3: the knight guards d4',
        pgn: '1.e4 e6 2.d4 d5 3.e5 c5 4.c3 Nc6 5.Nf3 Bd7 6.Be2 Nge7 7.Na3 cxd4 8.cxd4 Nf5 9.Nc2 Qb6 10.O-O Rc8 11.Bd3',
        notes: {
          '5...Bd7': 'Black develops and keeps ...Qb6 and ...Rc8 ready.',
          '6.Be2': 'Develop toward castling. On e2 the bishop doesn\'t block your queen\'s guard of d4, as it would on d3.',
          '6...Nge7': 'The knight heads for f5 to hit d4.',
          '7.Na3': 'The knight is on its way to c2, where it guards d4.',
          '8.cxd4': 'Take back with the pawn.',
          '9.Nc2': 'The point of Na3: d4 is now guarded by both knights and the queen.',
          '10.O-O': 'Castle. d4 is guarded three times, so ...Nfxd4 just loses a piece (see the trap).',
          '11.Bd3': 'Now the bishop takes its best diagonal and hits the f5 knight. Bxf5 can come when it helps.'
        } },
      { id: 'trap-nfxd4', ch: 'Main line: 5...Bd7, 4...Qb6 and other fifth moves', name: 'Trap: ...Nfxd4 loses a piece',
        pgn: '1.e4 e6 2.d4 d5 3.e5 c5 4.c3 Nc6 5.Nf3 Bd7 6.Be2 Nge7 7.Na3 cxd4 8.cxd4 Nf5 9.Nc2 Qb6 10.O-O Nfxd4 11.Ncxd4 Nxd4 12.Nxd4 Bc5 13.Be3',
        notes: {
          '10...Nfxd4': 'Black counts three attackers on d4, but you have three defenders.',
          '11.Ncxd4': 'Take back with the c2 knight and keep the f3 knight in place.',
          '12.Nxd4': 'Black is a piece down for a pawn.',
          '12...Bc5': 'Black piles up on the knight.',
          '13.Be3': 'Guard the knight again: two attackers, two defenders, so Black can\'t win it back.'
        } },
      { id: 'bd7-be7', ch: 'Main line: 5...Bd7, 4...Qb6 and other fifth moves', name: '5...Bd7 with ...Be7 and castling',
        pgn: '1.e4 e6 2.d4 d5 3.e5 c5 4.c3 Nc6 5.Nf3 Bd7 6.Be2 Nge7 7.Na3 cxd4 8.cxd4 Nf5 9.Nc2 Be7 10.O-O O-O 11.Bd3',
        notes: {
          '9...Be7': 'Black gets ready to castle.',
          '10.O-O': 'Castle too.',
          '11.Bd3': 'Hit the f5 knight and aim at Black\'s king. Bxf5 removes the knight that hits d4.'
        } },
      { id: 'bd7-qb6', ch: 'Main line: 5...Bd7, 4...Qb6 and other fifth moves', name: '5...Bd7 6.Be2 Qb6 7.O-O',
        pgn: '1.e4 e6 2.d4 d5 3.e5 c5 4.c3 Nc6 5.Nf3 Bd7 6.Be2 Qb6 7.O-O Nge7 8.Na3 cxd4 9.cxd4 Nf5 10.Nc2',
        notes: {
          '6...Qb6': 'The queen joins the attack on d4 and b2.',
          '7.O-O': 'Castle. b2 is guarded by the bishop on c1.',
          '8.Na3': 'Same plan: the knight goes to c2 to guard d4.',
          '9.cxd4': 'Take back with the pawn.',
          '10.Nc2': 'd4 is guarded three times. This is the same position as the main ...Bd7 line.'
        } },
      { id: 'qb6', ch: 'Main line: 5...Bd7, 4...Qb6 and other fifth moves', name: '4...Qb6 5.Nf3 Bd7: Black wants ...Bb5',
        pgn: '1.e4 e6 2.d4 d5 3.e5 c5 4.c3 Qb6 5.Nf3 Bd7 6.Be2 Bb5 7.dxc5 Bxc5 8.O-O',
        notes: {
          '4...Qb6': 'The queen comes out first, hitting d4 and b2.',
          '5.Nf3': 'Guard d4. The bishop on c1 still covers b2.',
          '5...Bd7': 'Black plans ...Bb5 to swap off the bad light bishop.',
          '6.Be2': 'Develop and get ready to castle.',
          '6...Bb5': 'Black offers to trade the bad bishop for your good one.',
          '7.dxc5': 'Take first: Black has to spend a move getting the pawn back.',
          '8.O-O': 'Castle. If ...Bxe2, Qxe2 develops your queen.'
        } },
      { id: 'nge7-5', ch: 'Main line: 5...Bd7, 4...Qb6 and other fifth moves', name: '5...Nge7 6.Na3',
        pgn: '1.e4 e6 2.d4 d5 3.e5 c5 4.c3 Nc6 5.Nf3 Nge7 6.Na3 cxd4 7.cxd4 Nf5 8.Nc2 Be7 9.Bd3',
        notes: {
          '5...Nge7': 'The knight heads for f5 to hit d4.',
          '6.Na3': 'The same idea as against ...Bd7: Nc2 will guard d4.',
          '7.cxd4': 'Take back with the pawn.',
          '8.Nc2': 'Guard d4 again.',
          '9.Bd3': 'Hit the f5 knight and get ready to castle.'
        } },
      { id: 'nh6-5', ch: 'Main line: 5...Bd7, 4...Qb6 and other fifth moves', name: '5...Nh6 6.Bxh6: break up Black\'s pawns',
        pgn: '1.e4 e6 2.d4 d5 3.e5 c5 4.c3 Nc6 5.Nf3 Nh6 6.Bxh6 gxh6 7.Bb5 Bd7 8.Bxc6 Bxc6 9.O-O',
        notes: {
          '5...Nh6': 'The knight wants f5.',
          '6.Bxh6': 'Take it before it gets there. Black\'s kingside pawns are broken.',
          '7.Bb5': 'Pin the c6 knight, the other piece that hits d4.',
          '8.Bxc6': 'Take it: Black is left with a bad bishop and weak pawns, and your knights are fine in the closed centre.',
          '9.O-O': 'Castle. Black\'s king has no safe home on the broken kingside.'
        } },
      // chapter 3
      { id: 'nc6-cxd4', ch: 'Early ...cxd4', name: '4...Nc6 5.Nf3 cxd4 6.cxd4 Bb4+',
        pgn: '1.e4 e6 2.d4 d5 3.e5 c5 4.c3 Nc6 5.Nf3 cxd4 6.cxd4 Bb4+ 7.Nc3',
        notes: {
          '5...cxd4': 'Black swaps first, to use the c-file and the b4 square.',
          '6.cxd4': 'Take back with the pawn: d4 stays strong and c3 is free for your knight.',
          '6...Bb4+': 'A check that pins your knight once it blocks.',
          '7.Nc3': 'Block with a developing move. Next Bd3 and castling, as in the 4...cxd4 lines.'
        } },
      { id: 'cxd4-bb4', ch: 'Early ...cxd4', name: '4...cxd4 5.cxd4 Bb4+ 6.Nc3',
        pgn: '1.e4 e6 2.d4 d5 3.e5 c5 4.c3 cxd4 5.cxd4 Bb4+ 6.Nc3 Nc6 7.Nf3 Nge7 8.Bd3 Bd7 9.O-O',
        notes: {
          '4...cxd4': 'Black swaps at once, to use the open c-file and the b4 square.',
          '5.cxd4': 'Take back: d4 stays a pawn, and the c3 square is free for your knight.',
          '5...Bb4+': 'A check, so you have to block it.',
          '6.Nc3': 'Block with a developing move. The knight is pinned, but Black can\'t win it.',
          '7.Nf3': 'Guard d4 and e5.',
          '8.Bd3': 'Develop with an eye on h7. If Black castles now, Bxh7+ is strong (see the trap).',
          '9.O-O': 'Castle. The bishop on d3 and the knight on f3 are ready for a kingside attack.'
        } },
      { id: 'trap-greek', ch: 'Early ...cxd4', name: 'Trap: castling into Bxh7+',
        pgn: '1.e4 e6 2.d4 d5 3.e5 c5 4.c3 cxd4 5.cxd4 Bb4+ 6.Nc3 Nc6 7.Nf3 Nge7 8.Bd3 O-O 9.Bxh7+ Kxh7 10.Ng5+ Kg8 11.Qh5',
        notes: {
          '8...O-O': 'Natural, but no knight on f6 guards h7.',
          '9.Bxh7+': 'The Greek gift: give the bishop to drag the king out.',
          '10.Ng5+': 'Check, and the queen comes to h5 next. If ...Kg6, h4 brings the rook in.',
          '11.Qh5': 'Qh7+ is coming, and Black\'s king has few defenders: you are winning.'
        } },
      { id: 'cxd4-qb6', ch: 'Early ...cxd4', name: '4...cxd4 5.cxd4 Nc6 6.Nf3 Qb6 7.Nc3',
        pgn: '1.e4 e6 2.d4 d5 3.e5 c5 4.c3 cxd4 5.cxd4 Nc6 6.Nf3 Qb6 7.Nc3 Bd7 8.a3',
        notes: {
          '5...Nc6': 'Black hits d4.',
          '6.Nf3': 'Guard d4 and e5.',
          '6...Qb6': 'Another attacker on d4.',
          '7.Nc3': 'Develop. The knight can jump to a4 to hit the queen.',
          '8.a3': 'Keep Black\'s pieces off b4 and get ready for b4 or Na4.'
        } },
      { id: 'cxd4-nge7', ch: 'Early ...cxd4', name: '4...cxd4 5.cxd4 Nc6 6.Nf3 Nge7 7.Nc3',
        pgn: '1.e4 e6 2.d4 d5 3.e5 c5 4.c3 cxd4 5.cxd4 Nc6 6.Nf3 Nge7 7.Nc3 Nf5 8.a3',
        notes: {
          '6...Nge7': 'The knight heads for f5.',
          '7.Nc3': 'Develop. With the c-pawn gone, c3 is the knight\'s best square.',
          '8.a3': 'Keep Black\'s pieces off b4. Next b4 and Bb2 guard d4.'
        } },
      // chapter 4
      { id: 'b6-trap', ch: 'Black\'s other third moves', name: 'Trap: 3...b6 4.c3 Ba6? 5.Bxa6 Nxa6 6.Qa4+',
        pgn: '1.e4 e6 2.d4 d5 3.e5 b6 4.c3 Ba6 5.Bxa6 Nxa6 6.Qa4+ Qd7 7.Qxa6',
        notes: {
          '3...b6': 'Black plans ...Ba6 to swap off the bad light bishop.',
          '4.c3': 'Firm up d4 and open the d1-a4 diagonal for your queen.',
          '4...Ba6': 'Black offers the trade at once, but it is a mistake.',
          '5.Bxa6': 'Take.',
          '6.Qa4+': 'A fork: check, and the knight on a6 is hit. Black\'s d-pawn is on d5, so nothing blocks the diagonal.',
          '7.Qxa6': 'You are a piece up.'
        } },
      { id: 'b6-qd7', ch: 'Black\'s other third moves', name: '3...b6 4.c3 Qd7: the safe way to ...Ba6',
        pgn: '1.e4 e6 2.d4 d5 3.e5 b6 4.c3 Qd7 5.Nf3 Ba6 6.Bxa6 Nxa6 7.Qe2 Nb8 8.O-O',
        notes: {
          '4...Qd7': 'Now ...Ba6 is safe: the queen covers a4.',
          '5.Nf3': 'Develop.',
          '6.Bxa6': 'Swap anyway: Black\'s knight lands on a6, a poor square.',
          '7.Qe2': 'Hit the knight and develop. It has to go back or be guarded.',
          '8.O-O': 'Castle with a lead in development.'
        } },
      { id: 'ne7-c5', ch: 'Black\'s other third moves', name: '3...Ne7 4.Nf3 c5: back to the main line',
        pgn: '1.e4 e6 2.d4 d5 3.e5 Ne7 4.Nf3 c5 5.c3 Nbc6 6.Na3',
        notes: {
          '3...Ne7': 'The knight heads for f5 before ...c5.',
          '4.Nf3': 'Develop and guard d4 and e5.',
          '4...c5': 'Black hits d4.',
          '5.c3': 'The usual support for d4. After ...Nbc6 it is the 5...Nge7 line.'
        } },
      { id: 'ne7-nf5', ch: 'Black\'s other third moves', name: '3...Ne7 4.Nf3 Nf5 5.Bd3',
        pgn: '1.e4 e6 2.d4 d5 3.e5 Ne7 4.Nf3 Nf5 5.Bd3 c5 6.dxc5 Bxc5 7.O-O',
        notes: {
          '4...Nf5': 'The knight goes straight to f5.',
          '5.Bd3': 'Hit the knight.',
          '6.dxc5': 'Take: Black spends a move getting the pawn back, and d4 is free for your pieces.',
          '7.O-O': 'Castle. Bxf5 is ready when it helps.'
        } },
      { id: 'ne7-b6', ch: 'Black\'s other third moves', name: 'Trap: 3...Ne7 4.Nf3 b6 5.c3 Ba6?',
        pgn: '1.e4 e6 2.d4 d5 3.e5 Ne7 4.Nf3 b6 5.c3 Ba6 6.Bxa6 Nxa6 7.Qa4+ Qd7 8.Qxa6',
        notes: {
          '4...b6': 'Black wants ...Ba6 again.',
          '5.c3': 'Guard d4 and open the way to a4 for your queen.',
          '5...Ba6': 'The same mistake as in the 3...b6 trap.',
          '6.Bxa6': 'Take.',
          '7.Qa4+': 'The same fork: check, and the a6 knight hangs.',
          '8.Qxa6': 'A piece up.'
        } },
      { id: 'nc6', ch: 'Black\'s other third moves', name: '3...Nc6: the knight blocks the c-pawn',
        pgn: '1.e4 e6 2.d4 d5 3.e5 Nc6 4.Nf3 Nge7 5.c3 Nf5 6.Bd3',
        notes: {
          '3...Nc6': 'Black develops, but the knight blocks the c-pawn: ...c5 isn\'t coming soon.',
          '4.Nf3': 'Develop and guard d4 and e5.',
          '5.c3': 'Firm up d4.',
          '6.Bd3': 'Hit the f5 knight and aim at Black\'s king.'
        } },
      { id: 'f6-trap', ch: 'Black\'s other third moves', name: 'Trap: 3...f6 4.Bd3 fxe5? 5.Qh5+',
        pgn: '1.e4 e6 2.d4 d5 3.e5 f6 4.Bd3 fxe5 5.Qh5+ g6 6.Bxg6+ hxg6 7.Qxh8',
        notes: {
          '3...f6': 'Black hits e5 at once, but it opens the e8-h5 diagonal to Black\'s king.',
          '4.Bd3': 'Develop with an eye on g6. If ...fxe5, Qh5+ is strong.',
          '4...fxe5': 'Natural, but now Qh5+ comes with force.',
          '5.Qh5+': 'Check.',
          '6.Bxg6+': 'Take with check. If ...hxg6, the rook on h8 falls.',
          '7.Qxh8': 'You win a rook for a bishop.'
        } },
      { id: 'f6', ch: 'Black\'s other third moves', name: '3...f6 4.Bd3 g6',
        pgn: '1.e4 e6 2.d4 d5 3.e5 f6 4.Bd3 g6 5.Nf3 c5 6.c3',
        notes: {
          '4...g6': 'Black stops Qh5+ first.',
          '5.Nf3': 'Develop and guard e5. Black\'s kingside is full of holes.',
          '6.c3': 'Support d4 as usual.'
        } },
      { id: 'bd7-3', ch: 'Black\'s other third moves', name: '3...Bd7 4.Nf3 c5 5.c3',
        pgn: '1.e4 e6 2.d4 d5 3.e5 Bd7 4.Nf3 c5 5.c3 Nc6 6.Be2',
        notes: {
          '3...Bd7': 'Black gets the bishop out first, aiming for ...Bb5 or ...c5 and ...Nc6.',
          '4.Nf3': 'Develop and guard d4.',
          '5.c3': 'The usual support for d4.',
          '6.Be2': 'This is the 5...Bd7 line: Be2, Na3 and Nc2.'
        } },
      // chapter 5
      { id: 'c5-2', ch: 'Black\'s other second moves', name: '2...c5 3.d5: push past',
        pgn: '1.e4 e6 2.d4 c5 3.d5 exd5 4.exd5 d6 5.Nc3 Nf6 6.Bd3 Be7 7.Nge2 O-O 8.O-O',
        notes: {
          '2...c5': 'Black hits d4 before playing ...d5.',
          '3.d5': 'Push past: you gain space and cramp Black\'s pieces.',
          '4.exd5': 'Take back with the e-pawn: the d5 pawn is a thorn in Black\'s position.',
          '5.Nc3': 'Support d5.',
          '6.Bd3': 'Develop toward the kingside.',
          '7.Nge2': 'On e2 the knight can head for g3, and your f-pawn stays free.',
          '8.O-O': 'Castle. You have more space and an easy game.'
        } },
      { id: 'c5-2-nf6', ch: 'Black\'s other second moves', name: '2...c5 3.d5 Nf6 4.Nc3',
        pgn: '1.e4 e6 2.d4 c5 3.d5 Nf6 4.Nc3 d6 5.Bd3 exd5 6.exd5',
        notes: {
          '3...Nf6': 'Black hits e4 first.',
          '4.Nc3': 'Guard e4. If ...exd5 now, e5 hits the knight (see the trap).',
          '4...d6': 'The safe move: Black stops e5.',
          '5.Bd3': 'Develop and guard e4.',
          '6.exd5': 'Take back with the pawn: the same position as the 3...exd5 line.'
        } },
      { id: 'trap-c5-nf6', ch: 'Black\'s other second moves', name: 'Trap: 2...c5 3.d5 Nf6 4.Nc3 exd5? 5.e5',
        pgn: '1.e4 e6 2.d4 c5 3.d5 Nf6 4.Nc3 exd5 5.e5 Ne4 6.Nxd5',
        notes: {
          '4...exd5': 'Natural, but it lets your e-pawn move with tempo.',
          '5.e5': 'Hit the knight. Black has no good square for it.',
          '5...Ne4': 'The knight looks for an active square, but it is loose.',
          '6.Nxd5': 'Win the pawn back. Black\'s knight on e4 is loose and short of squares, and you are well ahead.'
        } },
      { id: 'b6-2', ch: 'Black\'s other second moves', name: '2...b6 3.Bd3',
        pgn: '1.e4 e6 2.d4 b6 3.Bd3 Bb7 4.Nf3 c5 5.c3 Nf6 6.Qe2',
        notes: {
          '2...b6': 'Black fianchettoes the bishop to hit e4.',
          '3.Bd3': 'Guard e4 and develop.',
          '4.Nf3': 'Develop.',
          '5.c3': 'Keep a pawn on d4 if Black takes.',
          '6.Qe2': 'Guard e4 again. You keep a big centre.'
        } },
      { id: 'nf6-2', ch: 'Black\'s other second moves', name: '2...Nf6 3.e5: chase the knight',
        pgn: '1.e4 e6 2.d4 Nf6 3.e5 Nd5 4.c4 Nb6 5.Nf3 d6 6.exd6 cxd6 7.Nc3',
        notes: {
          '2...Nf6': 'Black hits e4, but the knight can be chased.',
          '3.e5': 'Kick the knight.',
          '4.c4': 'Chase it again and take more space.',
          '5.Nf3': 'Develop.',
          '6.exd6': 'Take: Black\'s pawns on d6 and e6 are passive, and you keep the space.',
          '7.Nc3': 'Develop. Black\'s knight on b6 is offside.'
        } },
      { id: 'nf6-ne4', ch: 'Black\'s other second moves', name: '2...Nf6 3.e5 Ne4',
        pgn: '1.e4 e6 2.d4 Nf6 3.e5 Ne4 4.Bd3 d5 5.Ne2',
        notes: {
          '3...Ne4': 'The knight looks active, but it has few squares.',
          '4.Bd3': 'Hit it.',
          '5.Ne2': 'Develop. The knight on e4 is short of squares, and you have the space.'
        } },
      { id: 'bb4-2', ch: 'Black\'s other second moves', name: '2...Bb4+ 3.c3',
        pgn: '1.e4 e6 2.d4 Bb4+ 3.c3 Be7 4.Bd3 d5 5.e5 c5 6.Nf3',
        notes: {
          '2...Bb4+': 'A check, but the bishop gets kicked.',
          '3.c3': 'Block with a pawn that hits the bishop.',
          '4.Bd3': 'Develop and guard e4.',
          '5.e5': 'A French Advance in which your c-pawn is already on c3.',
          '6.Nf3': 'Develop and guard d4 and e5.'
        } },
      { id: 'c6-2', ch: 'Black\'s other second moves', name: '2...c6 3.Nf3 d5 4.e5',
        pgn: '1.e4 e6 2.d4 c6 3.Nf3 d5 4.e5 c5 5.c3 Nc6 6.Be2',
        notes: {
          '2...c6': 'A slow move: Black prepares ...d5.',
          '3.Nf3': 'Develop.',
          '4.e5': 'Advance. If Black now plays ...c5, the c-pawn took two moves to get there.',
          '5.c3': 'Support d4 as usual.',
          '6.Be2': 'You are a move up on the main line: develop and castle.'
        } },
      { id: 'nc6-2', ch: 'Black\'s other second moves', name: '2...Nc6 3.Nf3',
        pgn: '1.e4 e6 2.d4 Nc6 3.Nf3 d5 4.e5 Nge7 5.c3',
        notes: {
          '2...Nc6': 'Black develops and waits.',
          '3.Nf3': 'Develop.',
          '4.e5': 'Gain space: this is the 3...Nc6 line.'
        } },
      { id: 'g6-2', ch: 'Black\'s other second moves', name: '2...g6 3.Nc3 Bg7 4.Be3',
        pgn: '1.e4 e6 2.d4 g6 3.Nc3 Bg7 4.Be3 d6 5.Qd2',
        notes: {
          '2...g6': 'Black fianchettoes. The dark squares around Black\'s king get weak.',
          '3.Nc3': 'Develop and guard e4.',
          '4.Be3': 'Guard d4.',
          '5.Qd2': 'Connect your pieces. Bh6 can swap off Black\'s best bishop, and castling long is possible.'
        } },
    ],
  };

  const SCANDW = {
    id: 'scandw', name: 'Vs the Scandinavian and others (1.e4)', color: 'w', sig: ['e4', 'd4'],
    match: ['1.e4 d5', '1.e4 Nf6', '1.e4 d6', '1.e4 g6', '1.e4 Nc6', '1.e4 b6', '1.e4 a6', '1.e4 b5', '1.e4 f5', '1.e4 g5', '1.e4 h6', '1.e4 a5', '1.e4 h5', '1.e4 f6', '1.e4 Na6', '1.e4 Nh6'],
    tag: 'White after 1.e4 against everything but 1...e5, 1...c5, 1...e6 and 1...c6: the Scandinavian, Pirc, Modern, Alekhine, Nimzowitsch and the odd first moves.',
    intro: 'When Black answers 1.e4 with something other than your main openings, you keep it simple: take the centre with d4, develop fast and punish moves that waste time. Against the Scandinavian (1...d5) you take on d5 and develop with tempo on the queen (Nc3, d4, Nf3, then Bc4 or a pin breaker like h3). Against 2...Nf6 you keep the pawn centre with d4 and Nf3. Against the Pirc and Modern (...d6 and ...g6) you play Nc3, Be3 and Qd2, then trade Black\'s dark bishop with Bh6. Against the Alekhine (1...Nf6) you chase the knight with e5 and play d4, Nf3 and Be2. Against 1...Nc6 Nf3 and d4 (d5 kicks the knight), and the rare first moves get d4 and quick development. Several lines are traps: a natural Black move that loses material or even the king.',
    ideas: [
      ['Tempo on the queen', 'In the Scandinavian, Nc3 hits the queen on d5. Every time it moves again, you gain another developing move.'],
      ['The Nd5 trick', 'With your bishop on d2 and Black\'s queen on a5, the c3 knight can jump (Nd5, Ne4) and uncover an attack on the queen.'],
      ['Ask the g4 bishop', 'When a bishop pins your f3 knight, h3 asks it to decide. Take back with the queen, or chase it with g4 when it retreats to h5.'],
      ['Be3, Qd2, Bh6', 'Against ...g6 and ...Bg7, line up the queen and bishop and trade Black\'s best defender of the king.'],
      ['Push past a knight', 'A knight on c6 or f6 that sits in front of your pawns can be kicked: d5 against ...Nc6, e5 against ...Nf6.'],
      ['Odd moves: take the centre', 'Against 1...b6, 1...a6, 1...h6 and other rare moves, play d4 and develop. Take a free pawn when it is offered (1...b5, 1...f5).'],
    ],
    lines: [
      { id: 'qa5-main', ch: 'Scandinavian: 2...Qxd5 3.Nc3 Qa5', name: 'Main line: 5...Bf5 6.Bc4 e6 7.Bd2',
        pgn: '1.e4 d5 2.exd5 Qxd5 3.Nc3 Qa5 4.d4 Nf6 5.Nf3 Bf5 6.Bc4 e6 7.Bd2 c6 8.Nd5 Qd8 9.Nxf6+ Qxf6 10.Qe2 Nd7 11.O-O-O',
        notes: {
          '1.e4': 'Take the centre and open lines for your bishop and queen.',
          '1...d5': 'The Scandinavian: Black hits e4 at once.',
          '2.exd5': 'Take. Black has to spend a move getting the pawn back.',
          '2...Qxd5': 'Black takes back with the queen, which comes out early.',
          '3.Nc3': 'Develop with an attack on the queen.',
          '3...Qa5': 'The classic square: out of reach of your pieces for now.',
          '4.d4': 'Take the centre while the queen is out of the way.',
          '5.Nf3': 'Develop and guard d4.',
          '6.Bc4': 'Put the bishop on its best diagonal, toward f7.',
          '7.Bd2': 'Unpin the knight. Now it can jump and uncover an attack on the a5 queen.',
          '8.Nd5': 'The trick: ...cxd5 loses the queen to Bxa5, so the queen must move.',
          '9.Nxf6+': 'Trade the knight for Black\'s best defender, with check.',
          '10.Qe2': 'Develop the queen and get ready to castle long.',
          '11.O-O-O': 'Castle long: your rooks are connected and the d-file is yours.'
        } },
      { id: 'qa5-c6', ch: 'Scandinavian: 2...Qxd5 3.Nc3 Qa5', name: '5...c6: Black takes back with the g-pawn',
        pgn: '1.e4 d5 2.exd5 Qxd5 3.Nc3 Qa5 4.d4 Nf6 5.Nf3 c6 6.Bc4 Bf5 7.Bd2 e6 8.Nd5 Qd8 9.Nxf6+ gxf6 10.O-O',
        notes: {
          '5...c6': 'Black makes a retreat square for the queen on c7.',
          '6.Bc4': 'The bishop goes to its best diagonal.',
          '7.Bd2': 'Unpin, so the knight can jump with an attack on the queen.',
          '9...gxf6': 'Black keeps the queen at home but breaks up the kingside pawns.',
          '10.O-O': 'Castle short: Black\'s king has no safe home on the kingside now.'
        } },
      { id: 'qa5-c6-4', ch: 'Scandinavian: 2...Qxd5 3.Nc3 Qa5', name: '4...c6 and ...Bg4: chase the bishop',
        pgn: '1.e4 d5 2.exd5 Qxd5 3.Nc3 Qa5 4.d4 c6 5.Nf3 Bg4 6.h3 Bh5 7.g4 Bg6 8.Ne5',
        notes: {
          '4...c6': 'Black keeps a retreat for the queen before developing.',
          '5.Nf3': 'Develop. Most lines come back to the main ones.',
          '6.h3': 'Ask the bishop: take on f3 or retreat.',
          '7.g4': 'Chase it again. Your kingside pawns gain space with tempo.',
          '8.Ne5': 'The knight eyes the g6 bishop, and h4-h5 threatens to trap it.'
        } },
      { id: 'qa5-bg4', ch: 'Scandinavian: 2...Qxd5 3.Nc3 Qa5', name: '5...Bg4 6.h3 Bxf3: the bishop pair',
        pgn: '1.e4 d5 2.exd5 Qxd5 3.Nc3 Qa5 4.d4 Nf6 5.Nf3 Bg4 6.h3 Bxf3 7.Qxf3 c6 8.Bd2 e6 9.Ne4 Qd8 10.Nxf6+ Qxf6 11.Qb3 Qe7 12.O-O-O',
        notes: {
          '5...Bg4': 'Black pins your knight.',
          '6.h3': 'Ask the bishop: take on f3 or retreat.',
          '7.Qxf3': 'Take back with the queen: you have the two bishops.',
          '8.Bd2': 'Unpin the knight on c3.',
          '9.Ne4': 'The knight jumps and uncovers your bishop on the a5 queen.',
          '10.Nxf6+': 'Trade with check: Black\'s queen gets pulled out again.',
          '11.Qb3': 'Hit b7 and keep the queens on.',
          '12.O-O-O': 'Castle long: the rook takes the d-file.'
        } },
      { id: 'qa5-bh5', ch: 'Scandinavian: 2...Qxd5 3.Nc3 Qa5', name: 'Trap: ...Bh5 and ...c6, h4 hunts the bishop',
        pgn: '1.e4 d5 2.exd5 Qxd5 3.Nc3 Qa5 4.d4 Nf6 5.Nf3 Bg4 6.h3 Bh5 7.g4 Bg6 8.Ne5 c6 9.h4 Be4 10.Rh3',
        notes: {
          '6...Bh5': 'Black keeps the bishop.',
          '7.g4': 'Chase it: your pawns gain space with tempo.',
          '8.Ne5': 'Hit the g6 bishop. Now h4-h5 threatens to trap it.',
          '8...c6': 'A natural move, but too slow: it does nothing for the bishop.',
          '9.h4': 'Threaten h5, which traps the bishop on g6.',
          '10.Rh3': 'The rook joins the hunt from the side (Re3 or f3 next). Black\'s bishop is short of squares.'
        } },
      { id: 'qa5-nc6', ch: 'Scandinavian: 2...Qxd5 3.Nc3 Qa5', name: 'Trap: 4...Nc6? 5.d5',
        pgn: '1.e4 d5 2.exd5 Qxd5 3.Nc3 Qa5 4.d4 Nc6 5.d5 Ne5 6.Bf4',
        notes: {
          '4...Nc6': 'A mistake: the knight stands in front of your d-pawn.',
          '5.d5': 'Kick the knight with a gain of space.',
          '6.Bf4': 'Hit the knight again. It has few squares, and Nb5 can follow.'
        } },
      { id: 'qa5-e5', ch: 'Scandinavian: 2...Qxd5 3.Nc3 Qa5', name: '4...e5: open lines favour you',
        pgn: '1.e4 d5 2.exd5 Qxd5 3.Nc3 Qa5 4.d4 e5 5.Nf3 exd4 6.Nxd4 Bb4 7.Bd2 Qe5+ 8.Qe2 Qxe2+ 9.Bxe2',
        notes: {
          '4...e5': 'Black hits d4, but opens the position while behind in development.',
          '5.Nf3': 'Develop with pressure on e5.',
          '6.Nxd4': 'Take back with the knight: it eyes b5.',
          '7.Bd2': 'Unpin. Now a knight jump would uncover an attack on the queen.',
          '8.Qe2': 'Block the check and offer a trade.',
          '9.Bxe2': 'Take back developing: you are ahead in development and Black\'s bishop is loose.'
        } },
      { id: 'qd6-a6', ch: 'Scandinavian: 3...Qd6, 3...Qd8 and 3...Qe5+', name: '3...Qd6 with ...a6: g3 and Bg2',
        pgn: '1.e4 d5 2.exd5 Qxd5 3.Nc3 Qd6 4.d4 Nf6 5.Nf3 a6 6.g3 Bg4 7.h3 Bxf3 8.Qxf3 c6 9.Be3 Nbd7 10.O-O-O',
        notes: {
          '3...Qd6': 'The modern queen move: closer to home, but your pieces can hit it (Nb5, Bf4).',
          '4.d4': 'Take the centre.',
          '5.Nf3': 'Develop and guard d4.',
          '5...a6': 'Black stops Nb5 and Bb5.',
          '6.g3': 'Fianchetto: the bishop on g2 aims at b7, and Bf4 can come later.',
          '7.h3': 'Ask the bishop.',
          '8.Qxf3': 'Take back: you have the two bishops.',
          '9.Be3': 'Develop and guard d4.',
          '10.O-O-O': 'Castle long: the rook backs up d4 and your king is safe.'
        } },
      { id: 'qd6-c6', ch: 'Scandinavian: 3...Qd6, 3...Qd8 and 3...Qe5+', name: '3...Qd6 with ...c6: Bd3 and Be3',
        pgn: '1.e4 d5 2.exd5 Qxd5 3.Nc3 Qd6 4.d4 Nf6 5.Nf3 c6 6.Bd3 Bg4 7.Be3 e6 8.h3 Bh5 9.Qe2',
        notes: {
          '6.Bd3': 'Develop and keep Black\'s bishop off f5.',
          '7.Be3': 'Develop and guard d4.',
          '8.h3': 'Ask the bishop.',
          '9.Qe2': 'Connect your pieces, ready to castle either side. g4 can chase the bishop later.'
        } },
      { id: 'qd6-g6', ch: 'Scandinavian: 3...Qd6, 3...Qd8 and 3...Qe5+', name: '3...Qd6 with ...g6: simple development',
        pgn: '1.e4 d5 2.exd5 Qxd5 3.Nc3 Qd6 4.d4 Nf6 5.Nf3 g6 6.Be2 Bg7 7.O-O O-O 8.Re1',
        notes: {
          '5...g6': 'Black puts the bishop on the long diagonal.',
          '6.Be2': 'Develop and castle.',
          '7.O-O': 'Castle.',
          '8.Re1': 'Take the half-open e-file. Bf1 or Bf4 next.'
        } },
      { id: 'qd8', ch: 'Scandinavian: 3...Qd6, 3...Qd8 and 3...Qe5+', name: '3...Qd8 with ...Bg4',
        pgn: '1.e4 d5 2.exd5 Qxd5 3.Nc3 Qd8 4.d4 Nf6 5.Nf3 Bg4 6.h3 Bxf3 7.Qxf3 c6 8.Be3 e6 9.Bd3 Nbd7 10.O-O-O',
        notes: {
          '3...Qd8': 'The queen goes all the way home: safe, but Black is behind in development.',
          '4.d4': 'Take the centre.',
          '5.Nf3': 'Develop and guard d4.',
          '6.h3': 'Ask the bishop.',
          '7.Qxf3': 'Take back: the two bishops.',
          '8.Be3': 'Develop and guard d4.',
          '9.Bd3': 'Develop toward Black\'s king.',
          '10.O-O-O': 'Castle long. g4-g5 can follow.'
        } },
      { id: 'qd8-g6', ch: 'Scandinavian: 3...Qd6, 3...Qd8 and 3...Qe5+', name: '3...Qd8 with ...g6: Bf4, Qd2, castle long',
        pgn: '1.e4 d5 2.exd5 Qxd5 3.Nc3 Qd8 4.d4 Nf6 5.Nf3 g6 6.Bf4 Bg7 7.Qd2 O-O 8.O-O-O',
        notes: {
          '6.Bf4': 'Develop the bishop outside your pawn chain.',
          '7.Qd2': 'Line up the queen and bishop: Bh6 can trade Black\'s fianchettoed bishop.',
          '8.O-O-O': 'Castle long; h4-h5 is a ready-made attack.'
        } },
      { id: 'qe5', ch: 'Scandinavian: 3...Qd6, 3...Qd8 and 3...Qe5+', name: '3...Qe5+ 4.Be2',
        pgn: '1.e4 d5 2.exd5 Qxd5 3.Nc3 Qe5+ 4.Be2 c6 5.Nf3 Qc7 6.d4 Bf5 7.O-O',
        notes: {
          '3...Qe5+': 'Black checks, hoping you block badly.',
          '4.Be2': 'Block with a developing move. Next Nf3 hits the queen again.',
          '5.Nf3': 'Develop with tempo on the queen.',
          '6.d4': 'Take the centre.',
          '7.O-O': 'Castle. You are well ahead in development.'
        } },
      { id: 'qe5-bg4', ch: 'Scandinavian: 3...Qd6, 3...Qd8 and 3...Qe5+', name: '3...Qe5+ 4.Be2 Bg4',
        pgn: '1.e4 d5 2.exd5 Qxd5 3.Nc3 Qe5+ 4.Be2 Bg4 5.d4 Bxe2 6.Ngxe2 Qa5 7.O-O',
        notes: {
          '4...Bg4': 'Black offers a bishop trade.',
          '5.d4': 'Take the centre with tempo on the queen.',
          '6.Ngxe2': 'Take back with the knight: your queen stays home and the knight can go to f4 or g3.',
          '7.O-O': 'Castle. Black has moved the queen three times; you are far ahead in development.'
        } },
      { id: 'nf6-bg4', ch: 'Scandinavian: 2...Nf6', name: '2...Nf6 3.d4 Nxd5 4.Nf3 Bg4',
        pgn: '1.e4 d5 2.exd5 Nf6 3.d4 Nxd5 4.Nf3 Bg4 5.Be2 e6 6.O-O Be7 7.c4 Nb6 8.Nc3 O-O 9.Be3 Nc6 10.b3',
        notes: {
          '2...Nf6': 'Black wins the pawn back with the knight instead of the queen.',
          '3.d4': 'Take the centre. Don\'t try to hold d5: Black gets it back.',
          '3...Nxd5': 'Black wins the pawn back.',
          '4.Nf3': 'Develop.',
          '5.Be2': 'Break the pin and get ready to castle.',
          '6.O-O': 'Castle.',
          '7.c4': 'Kick the knight and take the centre.',
          '8.Nc3': 'Develop.',
          '9.Be3': 'Develop and guard d4.',
          '10.b3': 'Guard c4 so the knight on b6 has no target.'
        } },
      { id: 'nf6-g6', ch: 'Scandinavian: 2...Nf6', name: '4...g6: c4 and c5',
        pgn: '1.e4 d5 2.exd5 Nf6 3.d4 Nxd5 4.Nf3 g6 5.Be2 Bg7 6.O-O O-O 7.c4 Nb6 8.Nc3 Bg4 9.h3 Bxf3 10.Bxf3 c6 11.c5',
        notes: {
          '4...g6': 'Black fianchettoes and aims at d4.',
          '5.Be2': 'Develop and castle.',
          '6.O-O': 'Castle.',
          '7.c4': 'Kick the knight and take the centre.',
          '8.Nc3': 'Develop.',
          '9.h3': 'Ask the bishop.',
          '10.Bxf3': 'Take back: your bishop now hits the long diagonal.',
          '11.c5': 'Kick the knight again: it has to go to d5 or d7.'
        } },
      { id: 'nf6-bf5', ch: 'Scandinavian: 2...Nf6', name: '4...Bf5: trade it with Bd3',
        pgn: '1.e4 d5 2.exd5 Nf6 3.d4 Nxd5 4.Nf3 Bf5 5.Bd3 Bxd3 6.Qxd3 e6 7.O-O Be7 8.c4 Nf6 9.Nc3',
        notes: {
          '4...Bf5': 'Black develops the bishop actively.',
          '5.Bd3': 'Offer a trade: your queen comes out with tempo.',
          '6.Qxd3': 'Take back. Your queen is active.',
          '7.O-O': 'Castle.',
          '8.c4': 'Kick the knight and take the centre.',
          '9.Nc3': 'Develop. You have more space and an easy game.'
        } },
      { id: 'nf6-nc6', ch: 'Scandinavian: 2...Nf6', name: 'Trap: 4...Nc6 5.c4 Nb6 6.d5 Ne5?',
        pgn: '1.e4 d5 2.exd5 Nf6 3.d4 Nxd5 4.Nf3 Nc6 5.c4 Nb6 6.d5 Ne5 7.Nxe5',
        notes: {
          '4...Nc6': 'Black puts pressure on d4.',
          '5.c4': 'Kick the d5 knight.',
          '6.d5': 'Kick the other knight too.',
          '6...Ne5': 'A mistake: on e5 nothing defends the knight.',
          '7.Nxe5': 'Take it: you are a knight up.'
        } },
      { id: 'pt', ch: 'Scandinavian: 2...Nf6', name: '3...Bg4 (Portuguese): f3 and g4',
        pgn: '1.e4 d5 2.exd5 Nf6 3.d4 Bg4 4.f3 Bf5 5.g4 Bg6 6.c4 e6 7.Nc3 exd5 8.g5 Nfd7 9.Nxd5',
        notes: {
          '3...Bg4': 'The Portuguese gambit: Black develops first and wins d5 back later, or never.',
          '4.f3': 'Kick the bishop.',
          '5.g4': 'Kick it again: your pawns gain space with tempo.',
          '6.c4': 'Hold the extra pawn on d5.',
          '7.Nc3': 'Develop and guard d5.',
          '8.g5': 'Kick the knight before taking back.',
          '9.Nxd5': 'Take back. Your knight is strong on d5 and Black\'s pieces are pushed back.'
        } },
      { id: 'nf6-qxd5', ch: 'Scandinavian: 2...Nf6', name: '3...Qxd5: back to the queen lines',
        pgn: '1.e4 d5 2.exd5 Nf6 3.d4 Qxd5 4.Nc3 Qa5 5.Nf3',
        notes: {
          '3...Qxd5': 'Black takes with the queen after all.',
          '4.Nc3': 'Hit the queen. After 4...Qa5 it is the main line with ...Nf6.',
          '5.Nf3': 'Develop: the same position as 3.Nc3 Qa5 4.d4 Nf6 5.Nf3.'
        } },
      { id: 'pirc-main', ch: 'Pirc and Modern (1...d6, 1...g6)', name: 'Pirc: Be3, Qd2, castle long and Bh6',
        pgn: '1.e4 d6 2.d4 Nf6 3.Nc3 g6 4.Be3 Bg7 5.Qd2 O-O 6.O-O-O c6 7.f3 Nbd7 8.Bh6 Bxh6 9.Qxh6 e5 10.Nh3',
        notes: {
          '1...d6': 'The Pirc: Black lets you build a centre and attacks it later.',
          '2.d4': 'Take the full centre.',
          '3.Nc3': 'Develop and guard e4.',
          '3...g6': 'Black prepares ...Bg7.',
          '4.Be3': 'The simple setup: Be3 and Qd2, aiming for Bh6.',
          '5.Qd2': 'Line up the queen with the bishop.',
          '6.O-O-O': 'Black castled short, so castle long and attack with your kingside pawns.',
          '7.f3': 'Guard e4 and stop ...Ng4. g4 and h4 can follow.',
          '8.Bh6': 'Trade off Black\'s best defender, the g7 bishop.',
          '9.Qxh6': 'Your queen sits next to Black\'s king.',
          '10.Nh3': 'Develop toward g5, where the knight joins the attack.'
        } },
      { id: 'pirc-c6', ch: 'Pirc and Modern (1...d6, 1...g6)', name: 'Pirc with ...c6: trade the bishop first',
        pgn: '1.e4 d6 2.d4 Nf6 3.Nc3 g6 4.Be3 c6 5.Qd2 Bg7 6.Bh6 Bxh6 7.Qxh6 e5 8.O-O-O Nbd7 9.Nf3 Qe7 10.Kb1',
        notes: {
          '4...c6': 'Black prepares ...b5 on the queenside.',
          '5.Qd2': 'Line up the queen and bishop: Bh6 comes next.',
          '6.Bh6': 'Trade the g7 bishop before Black castles.',
          '7.Qxh6': 'Your queen stops Black from castling short.',
          '8.O-O-O': 'Castle long: the rook hits d6.',
          '9.Nf3': 'Develop and hit e5.',
          '10.Kb1': 'A safe square for the king before the queenside opens.'
        } },
      { id: 'pirc-nbd7', ch: 'Pirc and Modern (1...d6, 1...g6)', name: 'Pirc with ...Nbd7',
        pgn: '1.e4 d6 2.d4 Nf6 3.Nc3 g6 4.Be3 Bg7 5.Qd2 Nbd7 6.Nf3 c6 7.Bh6 Bxh6 8.Qxh6 e5 9.h3',
        notes: {
          '6.Nf3': 'Develop and watch e5.',
          '7.Bh6': 'Trade the g7 bishop.',
          '8.Qxh6': 'Your queen keeps Black\'s king in the centre.',
          '9.h3': 'Keep Black\'s pieces off g4.'
        } },
      { id: 'pirc-g6', ch: 'Pirc and Modern (1...d6, 1...g6)', name: '2...g6: same plan, Qd2 and Bh6',
        pgn: '1.e4 d6 2.d4 g6 3.Nc3 Bg7 4.Be3 c6 5.Qd2 Nf6 6.Bh6',
        notes: {
          '2...g6': 'Black heads for the Modern setup.',
          '3.Nc3': 'Develop and guard e4.',
          '5.Qd2': 'Line up queen and bishop.',
          '6.Bh6': 'Trade the g7 bishop.'
        } },
      { id: 'modern-a6', ch: 'Pirc and Modern (1...d6, 1...g6)', name: 'Modern: 1...g6 with ...a6 and ...b5',
        pgn: '1.e4 g6 2.d4 Bg7 3.Nc3 d6 4.Be3 a6 5.Qd2 b5 6.f3 Nd7 7.h4 h5 8.Nh3 Bb7 9.Ng5',
        notes: {
          '1...g6': 'The Modern: Black fianchettoes first and keeps every option.',
          '2.d4': 'Take the full centre.',
          '3.Nc3': 'Develop and guard e4.',
          '4.Be3': 'The same setup as against the Pirc.',
          '4...a6': 'Black prepares ...b5.',
          '5.Qd2': 'Line up the queen and bishop for Bh6.',
          '6.f3': 'Guard e4 firmly.',
          '7.h4': 'Go after Black\'s king with the h-pawn.',
          '8.Nh3': 'The knight heads for g5.',
          '9.Ng5': 'A strong post: it eyes e6, f7 and h7.'
        } },
      { id: 'modern-c5', ch: 'Pirc and Modern (1...d6, 1...g6)', name: 'Modern: 3...c5',
        pgn: '1.e4 g6 2.d4 Bg7 3.Nc3 c5 4.Be3 Qa5 5.Nf3 Nf6 6.Qd2 cxd4 7.Nxd4 Nc6 8.Nb3',
        notes: {
          '3...c5': 'Black hits d4 at once.',
          '4.Be3': 'Develop and guard d4.',
          '5.Nf3': 'Develop and guard d4.',
          '6.Qd2': 'Unpin the knight on c3.',
          '7.Nxd4': 'Take back with the knight: a Sicilian-type position with an easy plan.',
          '8.Nb3': 'Gain time on the queen.'
        } },
      { id: 'modern-c6', ch: 'Pirc and Modern (1...d6, 1...g6)', name: 'Modern: 3...c6 and ...d5, push e5',
        pgn: '1.e4 g6 2.d4 Bg7 3.Nc3 c6 4.Be3 d5 5.e5 Nh6 6.f4 Qb6 7.Na4',
        notes: {
          '3...c6': 'Black prepares ...d5.',
          '4.Be3': 'Develop: the same setup as against the Pirc.',
          '5.e5': 'Push past: the g7 bishop hits a wall on d4 and Black\'s knight loses f6.',
          '6.f4': 'Support e5.',
          '7.Na4': 'Hit the queen and keep b2 safe.'
        } },
      { id: 'pirc-ng4', ch: 'Pirc and Modern (1...d6, 1...g6)', name: 'Pirc: 4...Ng4 5.Bg5',
        pgn: '1.e4 d6 2.d4 Nf6 3.Nc3 g6 4.Be3 Ng4 5.Bg5 h6 6.Bh4 g5 7.Bg3 Bg7 8.Be2 h5 9.h4',
        notes: {
          '4...Ng4': 'Black hits the bishop.',
          '5.Bg5': 'Keep the bishop: on g5 it isn\'t worth a knight move.',
          '6.Bh4': 'Stay on the diagonal.',
          '7.Bg3': 'Keep the bishop. Black\'s pawn moves have weakened the kingside.',
          '8.Be2': 'Develop with an attack on the g4 knight.',
          '9.h4': 'Break up Black\'s pawns: they are a target now.'
        } },
      { id: 'pirc-e5', ch: 'Pirc and Modern (1...d6, 1...g6)', name: '3...e5: Philidor setup, Bc4 and castle',
        pgn: '1.e4 d6 2.d4 Nf6 3.Nc3 e5 4.Nf3 Nbd7 5.Bc4 Be7 6.O-O O-O 7.a4 c6 8.Re1',
        notes: {
          '3...e5': 'Black heads for a Philidor.',
          '4.Nf3': 'Develop and hit e5.',
          '5.Bc4': 'Aim at f7.',
          '6.O-O': 'Castle.',
          '7.a4': 'Stop ...b5, which would chase your bishop.',
          '8.Re1': 'Back up e4.'
        } },
      { id: 'pirc-exd4', ch: 'Pirc and Modern (1...d6, 1...g6)', name: '3...e5 4.Nf3 exd4',
        pgn: '1.e4 d6 2.d4 Nf6 3.Nc3 e5 4.Nf3 exd4 5.Nxd4 Be7 6.Bf4 O-O 7.Qd2 Nc6 8.O-O-O',
        notes: {
          '5.Nxd4': 'Take back: your knight is centralised.',
          '6.Bf4': 'Develop with pressure on d6.',
          '7.Qd2': 'Connect your pieces.',
          '8.O-O-O': 'Castle long: the rook hits d6.'
        } },
      { id: 'philidor-nf6', ch: 'Pirc and Modern (1...d6, 1...g6)', name: '2...e5 3.Nf3 Nf6',
        pgn: '1.e4 d6 2.d4 e5 3.Nf3 Nf6 4.Nc3 Nbd7 5.Bc4',
        notes: {
          '2...e5': 'Black hits d4 straight away.',
          '3.Nf3': 'Develop and hit e5.',
          '4.Nc3': 'Guard e4: the same position as 2...Nf6 3.Nc3 e5 4.Nf3.',
          '5.Bc4': 'Aim at f7.'
        } },
      { id: 'philidor-exd4', ch: 'Pirc and Modern (1...d6, 1...g6)', name: '2...e5 3.Nf3 exd4',
        pgn: '1.e4 d6 2.d4 e5 3.Nf3 exd4 4.Nxd4 Nf6 5.Nc3',
        notes: {
          '4.Nxd4': 'Take back with a centralised knight.',
          '5.Nc3': 'Guard e4 and develop.'
        } },
      { id: 'philidor-trap', ch: 'Pirc and Modern (1...d6, 1...g6)', name: 'Trap: 3...Nd7 4.Bc4 Be7? 5.dxe5',
        pgn: '1.e4 d6 2.d4 e5 3.Nf3 Nd7 4.Bc4 Be7 5.dxe5 dxe5 6.Qd5 Nh6 7.Bxh6',
        notes: {
          '3...Nd7': 'Black guards e5 with the knight.',
          '4.Bc4': 'Aim at f7.',
          '4...Be7': 'A natural move, but it walks into a trick.',
          '5.dxe5': 'Open the d-file for your queen.',
          '6.Qd5': 'Threaten mate on f7, and the knight on g8 can\'t guard it in time.',
          '6...Nh6': 'The only way to cover f7.',
          '7.Bxh6': 'Take the defender: you win a piece.'
        } },
      { id: 'ale-main', ch: 'Alekhine (1...Nf6)', name: 'Main line: 4...Bg4 5.Be2 e6',
        pgn: '1.e4 Nf6 2.e5 Nd5 3.d4 d6 4.Nf3 Bg4 5.Be2 e6 6.O-O Be7 7.c4 Nb6 8.h3 Bh5 9.Nc3 O-O 10.Be3 d5 11.c5',
        notes: {
          '1...Nf6': 'The Alekhine: Black invites your pawns forward to attack them later.',
          '2.e5': 'Chase the knight with tempo.',
          '3.d4': 'Build the centre.',
          '3...d6': 'Black hits e5.',
          '4.Nf3': 'The modern main line: develop and guard e5.',
          '4...Bg4': 'Black pins the knight that guards e5.',
          '5.Be2': 'Break the pin and get ready to castle.',
          '6.O-O': 'Castle.',
          '7.c4': 'Kick the knight with tempo.',
          '8.h3': 'Ask the bishop.',
          '9.Nc3': 'Develop.',
          '10.Be3': 'Guard d4.',
          '11.c5': 'Kick the knight again and take queenside space.'
        } },
      { id: 'ale-c6', ch: 'Alekhine (1...Nf6)', name: '4...Bg4 5.Be2 c6: Ng5',
        pgn: '1.e4 Nf6 2.e5 Nd5 3.d4 d6 4.Nf3 Bg4 5.Be2 c6 6.Ng5 Bxe2 7.Qxe2 dxe5 8.dxe5 e6 9.O-O',
        notes: {
          '5...c6': 'Black guards the d5 knight.',
          '6.Ng5': 'Step out of the pin. The knight eyes e6, f7 and h7, and e5 stays strong.',
          '7.Qxe2': 'Take back with the queen.',
          '8.dxe5': 'Take back: the e5 pawn cramps Black.',
          '9.O-O': 'Castle. c4 and Nc3 follow.'
        } },
      { id: 'ale-nc6', ch: 'Alekhine (1...Nf6)', name: '4...Bg4 5.Be2 Nc6: e6 sacrifice',
        pgn: '1.e4 Nf6 2.e5 Nd5 3.d4 d6 4.Nf3 Bg4 5.Be2 Nc6 6.c4 Nb6 7.e6 fxe6 8.Nbd2',
        notes: {
          '5...Nc6': 'Black piles up on e5.',
          '6.c4': 'Kick the knight.',
          '7.e6': 'A pawn sacrifice: Black\'s pawns are doubled and stuck, and e6 is a target.',
          '8.Nbd2': 'Develop. Black\'s pawn on e6 is weak and the king is drafty.'
        } },
      { id: 'ale-g6', ch: 'Alekhine (1...Nf6)', name: '4...g6: Bc4 and Bb3',
        pgn: '1.e4 Nf6 2.e5 Nd5 3.d4 d6 4.Nf3 g6 5.Bc4 Nb6 6.Bb3 Bg7 7.a4 a5 8.Qe2 Nc6 9.Nc3 O-O 10.h3',
        notes: {
          '4...g6': 'Black fianchettoes to hit e5 and d4.',
          '5.Bc4': 'Hit the knight on d5.',
          '6.Bb3': 'Keep the bishop on the a2-g8 diagonal.',
          '7.a4': 'Threaten a5, which would chase the knight again.',
          '8.Qe2': 'Back up e5.',
          '9.Nc3': 'Develop.',
          '10.h3': 'Keep Black\'s bishop off g4.'
        } },
      { id: 'ale-dxe5', ch: 'Alekhine (1...Nf6)', name: '4...dxe5 5.Nxe5 g6',
        pgn: '1.e4 Nf6 2.e5 Nd5 3.d4 d6 4.Nf3 dxe5 5.Nxe5 g6 6.Bc4 c6 7.O-O Bg7 8.Re1 O-O 9.Bb3',
        notes: {
          '4...dxe5': 'Black clears your e5 pawn away.',
          '5.Nxe5': 'Take back: the knight is strong on e5.',
          '6.Bc4': 'Hit the d5 knight and aim at f7.',
          '7.O-O': 'Castle.',
          '8.Re1': 'Back up the e5 knight.',
          '9.Bb3': 'Tuck the bishop away from ...Nb6 and ...b5.'
        } },
      { id: 'ale-trap', ch: 'Alekhine (1...Nf6)', name: 'Trap: 5...Nd7? 6.Nxf7!',
        pgn: '1.e4 Nf6 2.e5 Nd5 3.d4 d6 4.Nf3 dxe5 5.Nxe5 Nd7 6.Nxf7 Kxf7 7.Qh5+ Ke6 8.c4 N5f6 9.d5+ Kd6 10.Qf7 Ne5 11.Bf4',
        notes: {
          '5...Nd7': 'A natural move to challenge the knight, but it leaves f7 short of defenders.',
          '6.Nxf7': 'Sacrifice: Black\'s king is dragged into the open.',
          '7.Qh5+': 'Check: the king has to come forward.',
          '8.c4': 'Kick the d5 knight, the king\'s last defender.',
          '9.d5+': 'Check again.',
          '10.Qf7': 'Threaten c5+, and take squares from the king.',
          '11.Bf4': 'Pin the e5 knight to the king. Black is in deep trouble.'
        } },
      { id: 'ale-nb6', ch: 'Alekhine (1...Nf6)', name: '3...Nb6: a4 and h4',
        pgn: '1.e4 Nf6 2.e5 Nd5 3.d4 Nb6 4.Nf3 d6 5.a4 a5 6.Nc3 g6 7.h4',
        notes: {
          '3...Nb6': 'Black retreats before c4 can come.',
          '4.Nf3': 'Develop and guard e5.',
          '5.a4': 'Threaten a5, which kicks the knight again.',
          '6.Nc3': 'Develop.',
          '7.h4': 'Against ...g6, h4-h5 opens the h-file.'
        } },
      { id: 'ale-ng8', ch: 'Alekhine (1...Nf6)', name: '2...Ng8: take the centre',
        pgn: '1.e4 Nf6 2.e5 Ng8 3.d4 d6 4.Nf3 Bg4 5.h3',
        notes: {
          '2...Ng8': 'The knight goes home: Black has lost two moves.',
          '3.d4': 'Take the centre.',
          '4.Nf3': 'Develop and guard e5.',
          '5.h3': 'Ask the bishop. Black is far behind in development.'
        } },
      { id: 'ale-ne4', ch: 'Alekhine (1...Nf6)', name: '2...Ne4: d3 kicks the knight',
        pgn: '1.e4 Nf6 2.e5 Ne4 3.d3 Nc5 4.d4 Ne6 5.Nf3',
        notes: {
          '2...Ne4': 'The knight goes forward, but it has no support.',
          '3.d3': 'Kick it.',
          '4.d4': 'Kick it again and take the centre.',
          '5.Nf3': 'Develop. Black\'s knight has moved four times.'
        } },
      { id: 'nim-d6', ch: 'Nimzowitsch (1...Nc6) and rare first moves', name: '1...Nc6 2.Nf3 d6 3.d4 Nf6 4.d5',
        pgn: '1.e4 Nc6 2.Nf3 d6 3.d4 Nf6 4.d5 Ne5 5.Nxe5 dxe5 6.Bb5+ Bd7 7.Qe2',
        notes: {
          '1...Nc6': 'The Nimzowitsch: Black develops and watches d4 and e5.',
          '2.Nf3': 'Develop. If Black plays 2...e5, it is your Italian.',
          '3.d4': 'Take the centre.',
          '4.d5': 'Kick the knight with a gain of space.',
          '5.Nxe5': 'Trade, so Black gets doubled pawns.',
          '6.Bb5+': 'Develop with check.',
          '7.Qe2': 'Keep the pieces on: Black\'s pawns on e5 and e7 are clumsy.'
        } },
      { id: 'nim-trap', ch: 'Nimzowitsch (1...Nc6) and rare first moves', name: 'Trap: 3...Bg4 4.d5 Ne5? 5.Nxe5! Bxd1',
        pgn: '1.e4 Nc6 2.Nf3 d6 3.d4 Bg4 4.d5 Ne5 5.Nxe5 Bxd1 6.Bb5+ c6 7.dxc6 Qc7 8.cxb7+ Kd8 9.Nxf7#',
        notes: {
          '3...Bg4': 'Black pins your knight.',
          '4.d5': 'Kick the knight.',
          '4...Ne5': 'The natural square, but it falls into a trap.',
          '5.Nxe5': 'Give up the queen!',
          '5...Bxd1': 'Black takes it.',
          '6.Bb5+': 'Check: Black\'s king is stuck in the centre.',
          '7.dxc6': 'Threaten cxb7 with a discovered check.',
          '7...Qc7': 'Black tries to cover the queenside.',
          '8.cxb7+': 'Discovered check from your b5 bishop.',
          '9.Nxf7#': 'Checkmate: the knight checks, the b7 pawn covers c8 and the b5 bishop covers d7 and e8.'
        } },
      { id: 'nim-trap2', ch: 'Nimzowitsch (1...Nc6) and rare first moves', name: 'Trap: 5...dxe5 6.Qxg4',
        pgn: '1.e4 Nc6 2.Nf3 d6 3.d4 Bg4 4.d5 Ne5 5.Nxe5 dxe5 6.Qxg4',
        notes: {
          '5...dxe5': 'Black takes the knight back instead.',
          '6.Qxg4': 'The bishop on g4 was hanging: you win a piece.'
        } },
      { id: 'nim-d5', ch: 'Nimzowitsch (1...Nc6) and rare first moves', name: '2...d5: take and develop',
        pgn: '1.e4 Nc6 2.Nf3 d5 3.exd5 Qxd5 4.Nc3 Qa5 5.d4 Bg4 6.Bb5 a6 7.Bxc6+ bxc6 8.Qd3',
        notes: {
          '2...d5': 'Black hits e4.',
          '3.exd5': 'Take.',
          '4.Nc3': 'Develop with tempo on the queen.',
          '5.d4': 'Take the centre.',
          '6.Bb5': 'Pin the knight.',
          '7.Bxc6+': 'Take: Black\'s pawns are split.',
          '8.Qd3': 'Guard f3 and d4; castle long next.'
        } },
      { id: 'nim-nf6', ch: 'Nimzowitsch (1...Nc6) and rare first moves', name: '2...Nf6: e5 and c4',
        pgn: '1.e4 Nc6 2.Nf3 Nf6 3.e5 Nd5 4.c4 Nb6 5.d4 d6 6.Nc3 e6 7.exd6 cxd6 8.Be3 Be7 9.Be2 O-O 10.O-O',
        notes: {
          '2...Nf6': 'Black hits e4.',
          '3.e5': 'Chase the knight, as in the Alekhine.',
          '4.c4': 'Kick it again.',
          '5.d4': 'A big centre.',
          '6.Nc3': 'Develop.',
          '7.exd6': 'Trade: Black\'s d6 pawn is a target.',
          '8.Be3': 'Develop and guard d4.',
          '9.Be2': 'Develop and castle.',
          '10.O-O': 'Castle. You have more space.'
        } },
      { id: 'nim-e5', ch: 'Nimzowitsch (1...Nc6) and rare first moves', name: '2...e5: your Italian',
        pgn: '1.e4 Nc6 2.Nf3 e5 3.Bc4 Bc5 4.c3 Nf6 5.d3 d6 6.O-O',
        notes: {
          '2...e5': 'Back to 1...e5 openings.',
          '3.Bc4': 'The Italian: the bishop aims at f7.',
          '4.c3': 'Prepare d4.',
          '5.d3': 'Guard e4: the quiet Italian.',
          '6.O-O': 'Castle. Play on as in your Italian course.'
        } },
      { id: 'b6', ch: 'Nimzowitsch (1...Nc6) and rare first moves', name: '1...b6: Bd3 guards e4',
        pgn: '1.e4 b6 2.d4 Bb7 3.Bd3 e6 4.Nf3 c5 5.c3 Nf6 6.Qe2',
        notes: {
          '1...b6': 'Owen\'s Defence: the bishop hits e4 from b7.',
          '2.d4': 'Take the centre.',
          '3.Bd3': 'Guard e4.',
          '4.Nf3': 'Develop.',
          '5.c3': 'Back up d4.',
          '6.Qe2': 'Guard e4 again. e5 can come next.'
        } },
      { id: 'a6', ch: 'Nimzowitsch (1...Nc6) and rare first moves', name: '1...a6 and ...b5',
        pgn: '1.e4 a6 2.d4 b5 3.Nf3 Bb7 4.Bd3 e6 5.O-O Nf6 6.e5',
        notes: {
          '1...a6': 'St George: Black prepares ...b5 and ...Bb7.',
          '2.d4': 'Take the centre.',
          '3.Nf3': 'Develop.',
          '4.Bd3': 'Guard e4.',
          '5.O-O': 'Castle.',
          '6.e5': 'Kick the knight and gain space.'
        } },
      { id: 'b5', ch: 'Nimzowitsch (1...Nc6) and rare first moves', name: '1...b5: take the pawn',
        pgn: '1.e4 b5 2.Bxb5 Bb7 3.Nc3 e6 4.Nf3 Nf6 5.e5',
        notes: {
          '1...b5': 'The Polish: Black gives a pawn for play on the long diagonal.',
          '2.Bxb5': 'Take the free pawn.',
          '3.Nc3': 'Guard e4.',
          '4.Nf3': 'Develop.',
          '5.e5': 'Kick the knight: e4 was attacked twice.'
        } },
      { id: 'f5', ch: 'Nimzowitsch (1...Nc6) and rare first moves', name: '1...f5: take it',
        pgn: '1.e4 f5 2.exf5 Nf6 3.d4 d5 4.Bd3 c5 5.c3',
        notes: {
          '1...f5': 'A gambit that weakens Black\'s king.',
          '2.exf5': 'Take the pawn.',
          '3.d4': 'Take the centre.',
          '4.Bd3': 'Guard the f5 pawn.',
          '5.c3': 'Keep d4 firm. Black is a pawn down with a loose king.'
        } },
      { id: 'g5', ch: 'Nimzowitsch (1...Nc6) and rare first moves', name: '1...g5: take on g5',
        pgn: '1.e4 g5 2.d4 Bg7 3.Bxg5 c5 4.c3',
        notes: {
          '1...g5': 'The Borg: it weakens Black\'s kingside.',
          '2.d4': 'Take the centre; your bishop hits g5.',
          '3.Bxg5': 'Take the pawn.',
          '4.c3': 'Keep d4 firm. You are a pawn up.'
        } },
      { id: 'h6', ch: 'Nimzowitsch (1...Nc6) and rare first moves', name: '1...h6 and other odd moves: d4',
        pgn: '1.e4 h6 2.d4 d5 3.exd5 Qxd5 4.Nc3 Qa5 5.Nf3',
        notes: {
          '1...h6': 'A slow move. Against any odd first move: take the centre and develop.',
          '2.d4': 'Take the centre.',
          '3.exd5': 'Take.',
          '4.Nc3': 'Develop with tempo on the queen.',
          '5.Nf3': 'Develop: a Scandinavian where ...h6 is a wasted move.'
        } },
    ],
  };

  // Alapin decision tree: Black's choice, then your move
  const AL = '1.e4 c5 2.c3', ALQ = AL + ' d5 3.exd5 Qxd5 4.d4', ALC = ALQ + ' Nc6 5.Nf3 Bg4 6.Be2 cxd4 7.cxd4';
  const ALN = AL + ' Nf6 3.e5 Nd5 4.d4 cxd4 5.Nf3', ALD = ALN + ' d6 6.Bc4 Nb6 7.Bb3';
  ALAPIN.tree = { q: 'You open 1.e4 c5 2.c3. What does Black play?', opts: [
    opt('2...d5 (most common)', AL + ' d5', 'exd5', 'Take: Black has to bring the queen out to win the pawn back.', 'main', { q: 'Black\'s third move?', opts: [
      opt('3...Qxd5', AL + ' d5 3.exd5 Qxd5', 'd4', 'Take the centre; Nf3, Be2 and Nc3 follow.', 'main', { q: 'Black\'s fourth move?', opts: [
        opt('4...Nf6', ALQ + ' Nf6', 'Nf3', 'Develop and guard d4.', 'main', { q: 'Black\'s fifth move?', opts: [
          opt('5...e6', ALQ + ' Nf6 5.Nf3 e6', 'Be2', 'Castle next, then Nc3 hits the queen.', 'main'),
          opt('5...Bg4', ALQ + ' Nf6 5.Nf3 Bg4', 'Be2', 'Break the pin, then h3 asks the bishop.', 'bg4'),
        ] }),
        opt('4...Nc6', ALQ + ' Nc6', 'Nf3', 'Develop and defend d4.', 'nc6', { q: 'Black\'s fifth move?', opts: [
          opt('5...Bg4', ALQ + ' Nc6 5.Nf3 Bg4', 'Be2', 'Break the pin so the knight really guards d4.', 'nc6', { q: 'After 6...cxd4 7.cxd4, Black\'s seventh move?', opts: [
            opt('7...e6', ALC + ' e6', 'Nc3', 'Develop with a tempo on the queen.', 'nc6', { q: 'Black\'s eighth move?', opts: [
              opt('8...Bb4', ALC + ' e6 8.Nc3 Bb4', 'O-O', 'Castle: the pin is gone and the knight hits the queen.', 'nc6', { q: 'Black\'s ninth move?', opts: [
                opt('9...Qa5', ALC + ' e6 8.Nc3 Bb4 9.O-O Qa5', 'a3', 'Ask the bishop.', 'nc6'),
                opt('9...Nf6? (a trap)', ALC + ' e6 8.Nc3 Bb4 9.O-O Nf6', 'Nxd5', 'The queen was hanging: take it.', 'nc6-trap'),
              ] }),
            ] }),
            opt('7...Bxf3', ALC + ' Bxf3', 'Bxf3', 'Take back with a hit on the queen.', 'bxf3-trap', { q: 'Black\'s eighth move?', opts: [
              opt('8...Qxd4? (a trap)', ALC + ' Bxf3 8.Bxf3 Qxd4', 'Bxc6+', 'Check, and your queen takes on d4.', 'bxf3-trap'),
            ] }),
          ] }),
        ] }),
        opt('4...cxd4', ALQ + ' cxd4', 'cxd4', 'Take back with the pawn; your knight gets c3.', 'cxd4', { q: 'After 5...Nc6 6.Nf3, Black\'s sixth move?', opts: [
          opt('6...e6', ALQ + ' cxd4 5.cxd4 Nc6 6.Nf3 e6', 'Nc3', 'Develop with a tempo on the queen.', 'cxd4'),
          opt('6...Bg4', ALQ + ' cxd4 5.cxd4 Nc6 6.Nf3 Bg4', 'Be2', 'Break the pin: the same as the 4...Nc6 line.', 'cxd4-bg4'),
          opt('6...e5', ALQ + ' cxd4 5.cxd4 Nc6 6.Nf3 e5', 'Nc3', 'Hit the queen before anything else.', 'cxd4-e5'),
        ] }),
        opt('4...e5', ALQ + ' e5', 'dxe5', 'Take; after the queen trade you keep the better endgame.', 'e5'),
        opt('4...Bg4? (a trap)', ALQ + ' Bg4', 'Qxg4', 'Nothing guards the bishop: take it.', 'bg4-trap'),
      ] }),
      opt('3...Nf6', AL + ' d5 3.exd5 Nf6', 'Bb5+', 'Check first, then hold the pawn with c4.', 'nf6-3', { q: 'Black\'s fourth move?', opts: [
        opt('4...Bd7', AL + ' d5 3.exd5 Nf6 4.Bb5+ Bd7', 'Bxd7+', 'Trade, then c4 and Qe2.', 'nf6-3'),
        opt('4...Nbd7', AL + ' d5 3.exd5 Nf6 4.Bb5+ Nbd7', 'c4', 'Hold the extra pawn.', 'nf6-3-nbd7'),
      ] }),
    ] }),
    opt('2...Nf6', AL + ' Nf6', 'e5', 'Push with a tempo on the knight.', 'nf6', { q: 'Black\'s third move?', opts: [
      opt('3...Nd5', AL + ' Nf6 3.e5 Nd5', 'd4', 'Take the centre.', 'nf6', { q: 'Black\'s fourth move?', opts: [
        opt('4...cxd4', AL + ' Nf6 3.e5 Nd5 4.d4 cxd4', 'Nf3', 'Develop first; d4 can be taken back later.', 'nf6', { q: 'Black\'s fifth move?', opts: [
          opt('5...Nc6', ALN + ' Nc6', 'Bc4', 'Hit the knight, then Bb3 and castle.', 'nf6'),
          opt('5...d6', ALN + ' d6', 'Bc4', 'Hit the knight.', 'nf6-d6', { q: 'After 6...Nb6 7.Bb3, Black\'s seventh move?', opts: [
            opt('7...dxe5', ALD + ' dxe5', 'Nxe5', 'Take back with the knight, eyeing f7.', 'nf6-d6', { q: 'Black\'s eighth move?', opts: [
              opt('8...e6', ALD + ' dxe5 8.Nxe5 e6', 'O-O', 'Castle, then win back d4.', 'nf6-d6'),
              opt('8...Be6? (a trap)', ALD + ' dxe5 8.Nxe5 Be6', 'Bxe6', 'After ...fxe6, Qh5+ and Nxg6 win the rook.', 'nf6-be6-trap'),
            ] }),
            opt('7...Nc6', ALD + ' Nc6', 'exd6', 'Take: after ...Qxd6 it is the main line.', 'nf6-d6-nc6'),
          ] }),
          opt('5...e6', ALN + ' e6', 'cxd4', 'Take back: a full centre.', 'nf6-e6'),
        ] }),
        opt('4...d6', AL + ' Nf6 3.e5 Nd5 4.d4 d6', 'Nf3', 'Defend e5; ...cxd4 transposes.', 'nf6-4d6'),
        opt('4...e6', AL + ' Nf6 3.e5 Nd5 4.d4 e6', 'dxc5', 'Take, then Nf3, a3 and b4.', 'nf6-4e6'),
      ] }),
      opt('3...Ne4? (a trap)', AL + ' Nf6 3.e5 Ne4', 'd3', 'The knight has no safe retreat.', 'ne4-trap'),
    ] }),
    opt('2...e6', AL + ' e6', 'd4', 'Take the centre.', 'e6', { q: 'Black\'s third move?', opts: [
      opt('3...d5', AL + ' e6 3.d4 d5', 'e5', 'An Advance French with c3 already played.', 'e6', { q: 'After 4...Nc6 5.Nf3, Black\'s fifth move?', opts: [
        opt('5...Qb6', AL + ' e6 3.d4 d5 4.e5 Nc6 5.Nf3 Qb6', 'a3', 'Prepare b4; after ...c4 hit the chain with b3.', 'e6'),
        opt('5...Bd7', AL + ' e6 3.d4 d5 4.e5 Nc6 5.Nf3 Bd7', 'Be2', 'Develop and castle.', 'e6-bd7'),
      ] }),
      opt('3...cxd4', AL + ' e6 3.d4 cxd4', 'cxd4', 'Take back: a full centre, then e5.', 'e6-cxd4'),
    ] }),
    opt('2...d6', AL + ' d6', 'd4', 'Take the centre.', 'd6', { q: 'Black\'s third move?', opts: [
      opt('3...Nf6', AL + ' d6 3.d4 Nf6', 'Bd3', 'Guard e4 with the bishop.', 'd6', { q: 'Black\'s fourth move?', opts: [
        opt('4...cxd4', AL + ' d6 3.d4 Nf6 4.Bd3 cxd4', 'cxd4', 'Take back: two pawns in the centre.', 'd6'),
        opt('4...Nc6', AL + ' d6 3.d4 Nf6 4.Bd3 Nc6', 'd5', 'Push with a tempo, then f4.', 'd6-nc6'),
      ] }),
      opt('3...cxd4', AL + ' d6 3.d4 cxd4', 'cxd4', 'Take back: a big centre.', 'd6-cxd4'),
    ] }),
    opt('2...Nc6', AL + ' Nc6', 'd4', 'Take the centre.', 'nc6-2', { q: 'Black\'s third move?', opts: [
      opt('3...d5', AL + ' Nc6 3.d4 d5', 'exd5', 'Take: it becomes a 2...d5 line.', 'nc6-2'),
      opt('3...cxd4', AL + ' Nc6 3.d4 cxd4', 'cxd4', 'Take back, then exd5 after ...d5.', 'nc6-2-cxd4'),
    ] }),
    opt('2...g6', AL + ' g6', 'd4', 'Take the centre.', 'g6', { q: 'After 3...cxd4 4.cxd4, Black\'s fourth move?', opts: [
      opt('4...d5', AL + ' g6 3.d4 cxd4 4.cxd4 d5', 'e5', 'Push and blunt the bishop on g7.', 'g6'),
      opt('4...Bg7', AL + ' g6 3.d4 cxd4 4.cxd4 Bg7', 'Nc3', 'Guard e4; Nf3 and h3 follow.', 'g6-bg7'),
    ] }),
    opt('2...e5', AL + ' e5', 'Nf3', 'Develop with a hit on e5.', 'e5-2', { q: 'After 3...Nc6 4.Bc4, Black\'s fourth move?', opts: [
      opt('4...Be7', AL + ' e5 3.Nf3 Nc6 4.Bc4 Be7', 'd4', 'Open the centre anyway.', 'e5-2'),
      opt('4...Nf6', AL + ' e5 3.Nf3 Nc6 4.Bc4 Nf6', 'Ng5', 'Hit f7 twice.', 'e5-2-nf6'),
    ] }),
    opt('2...b6', AL + ' b6', 'd4', 'Take the centre, then guard e4.', 'b6'),
    opt('2...a6', AL + ' a6', 'd4', 'Take the centre.', 'a6'),
    opt('2...Qa5', AL + ' Qa5', 'Nf3', 'Develop first, then Be2 and e5.', 'qa5'),
    opt('2...Qc7', AL + ' Qc7', 'd4', 'Take the centre; Nc3 and Nb5 hit the queen.', 'qc7'),
  ] };
  ALAPIN.rules = [
    ['If Black\'s queen is on d5', 'Develop with tempo: Nf3, Be2 and castle, then Nc3 hits it. Every hit on the queen gains a move.'],
    ['If a bishop lands on g4', 'With nothing guarding it, take it with the queen. If it pins your knight, Be2 breaks the pin and h3 asks it to decide.'],
    ['If Black takes on d4', 'Take back with the c-pawn to keep a pawn in the centre. The lone d-pawn gives you space and squares on e5 and b5.'],
    ['Against slow second moves', 'After 2...e6, 2...d6, 2...Nc6, 2...g6 or anything quiet, play d4: c3 was played to build that big centre.'],
  ];

  // French Advance decision tree: Black's choice, then your move
  const FW = '1.e4 e6 2.d4 d5 3.e5', FWC = FW + ' c5 4.c3', FWN = FWC + ' Nc6 5.Nf3', FWA = FWN + ' Qb6 6.a3';
  const FWB = FWN + ' Bd7 6.Be2 Nge7 7.Na3 cxd4 8.cxd4 Nf5 9.Nc2', FWX = FWC + ' cxd4 5.cxd4', FWD = FWA + ' cxd4 7.cxd4 Nge7 8.Nc3 Nf5 9.Na4 Qa5+ 10.b4';
  const FWG = FWX + ' Bb4+ 6.Nc3 Nc6 7.Nf3 Nge7 8.Bd3';
  FRENCHW.tree = { q: 'You open 1.e4 and Black answers 1...e6, the French. What now?', opts: [
    opt('1...e6', '1.e4 e6', 'd4', 'Take the full centre while Black is slow.', 'main', { q: 'Black\'s second move?', opts: [
      opt('2...d5 (almost always)', '1.e4 e6 2.d4 d5', 'e5', 'The Advance: grab space and shut in Black\'s light bishop.', 'main', { q: 'Black\'s third move?', opts: [
        opt('3...c5 (main line)', FW + ' c5', 'c3', 'Back up d4 with a pawn, so the chain survives ...cxd4.', 'main', { q: 'Black\'s fourth move?', opts: [
          opt('4...Nc6', FWC + ' Nc6', 'Nf3', 'Guard d4 and e5.', 'main', { q: 'Black\'s fifth move?', opts: [
            opt('5...Qb6 (main line)', FWN + ' Qb6', 'a3', 'b4 and Bb2 come next: space and another guard for d4.', 'main', { q: 'Black\'s sixth move?', opts: [
              opt('6...c4', FWA + ' c4', 'Nbd2', 'Develop: with ...c4 played, the pressure on d4 is gone.', 'main', { q: 'Black plays 7...Na5, eyeing b3. Now?', opts: [
                opt('7...Na5', FWA + ' c4 7.Nbd2 Na5', 'Rb1', 'Guard b2 with the rook, then Be2 and castle.', 'main'),
              ] }),
              opt('6...Nh6', FWA + ' Nh6', 'b4', 'Queenside space, then Bb2 guards d4 against ...Nf5.', 'a3-nh6'),
              opt('6...Bd7', FWA + ' Bd7', 'b4', 'Queenside space, then Bb2.', 'a3-bd7'),
              opt('6...cxd4', FWA + ' cxd4', 'cxd4', 'Take back with the pawn and keep the centre.', 'a3-cxd4', { q: 'Black plays 7...Nge7 (7...Nh6 is similar). Now?', opts: [
                opt('7...Nge7', FWA + ' cxd4 7.cxd4 Nge7', 'Nc3', 'c3 is free for the knight now; Na4 can hit the queen.', 'a3-cxd4', { q: 'After 8...Nf5 9.Na4 Qa5+ 10.b4, what does Black play?', opts: [
                  opt('10...Qd8', FWD + ' Qd8', 'Bb2', 'The bishop guards d4.', 'a3-cxd4'),
                  opt('10...Nxb4? (grabs the pawn)', FWD + ' Nxb4', 'axb4', 'Take the knight: the open a-file guards your knight on a4.', 'trap-nxb4'),
                ] }),
              ] }),
              opt('6...a5, stopping b4', FWA + ' a5', 'Bd3', 'b4 is off, so put the bishop on its best diagonal.', 'a3-a5', { q: 'Black\'s seventh move?', opts: [
                opt('7...Bd7', FWA + ' a5 7.Bd3 Bd7', 'Bc2', 'Keep the bishop on the b1-h7 diagonal, safe from ...c4.', 'a3-a5'),
                opt('7...cxd4, then grabs d4?', FWA + ' a5 7.Bd3 cxd4 8.cxd4 Nxd4 9.Nxd4 Qxd4', 'Bb5+', 'Check, and your queen sees d4: Qxd4 next.', 'trap-a5'),
              ] }),
              opt('6...Nge7', FWA + ' Nge7', 'dxc5', 'Make the queen win the pawn back, then b4 kicks it.', 'a3-nge7'),
            ] }),
            opt('5...Bd7', FWN + ' Bd7', 'Be2', 'On e2 the bishop leaves your queen\'s guard of d4 open.', 'bd7', { q: 'After 6...Nge7 7.Na3 cxd4 8.cxd4 Nf5 9.Nc2, what does Black play?', opts: [
              opt('9...Qb6', FWB + ' Qb6', 'O-O', 'Castle: d4 is guarded three times.', 'bd7', { q: 'Black\'s tenth move?', opts: [
                opt('10...Rc8', FWB + ' Qb6 10.O-O Rc8', 'Bd3', 'Hit the f5 knight.', 'bd7'),
                opt('10...Nfxd4? (grabs d4)', FWB + ' Qb6 10.O-O Nfxd4', 'Ncxd4', 'Three defenders against three attackers: Black loses a piece.', 'trap-nfxd4'),
              ] }),
              opt('9...Be7', FWB + ' Be7', 'O-O', 'Castle too, then Bd3.', 'bd7-be7'),
            ] }),
            opt('5...Nge7', FWN + ' Nge7', 'Na3', 'Nc2 will guard d4.', 'nge7-5'),
            opt('5...Nh6', FWN + ' Nh6', 'Bxh6', 'Take the knight before it reaches f5 and break up Black\'s pawns.', 'nh6-5'),
            opt('5...cxd4', FWN + ' cxd4', 'cxd4', 'Take back with the pawn; c3 is free for your knight.', 'nc6-cxd4'),
          ] }),
          opt('4...Qb6', FWC + ' Qb6', 'Nf3', 'Guard d4; the c1 bishop still covers b2.', 'qb6', { q: 'Black\'s fifth move?', opts: [
            opt('5...Bd7', FWC + ' Qb6 5.Nf3 Bd7', 'Be2', 'Develop and get ready to castle.', 'qb6', { q: 'Black\'s sixth move?', opts: [
              opt('6...Bb5, offering a trade', FWC + ' Qb6 5.Nf3 Bd7 6.Be2 Bb5', 'dxc5', 'Take first: Black must spend a move getting the pawn back.', 'qb6'),
              opt('6...Nc6', FWC + ' Qb6 5.Nf3 Bd7 6.Be2 Nc6', 'O-O', 'Castle, then Na3 and Nc2 as in the 5...Bd7 line.', 'bd7-qb6'),
            ] }),
            opt('5...Nc6', FWC + ' Qb6 5.Nf3 Nc6', 'a3', 'The main line: b4 comes next.', 'main'),
          ] }),
          opt('4...cxd4', FWC + ' cxd4', 'cxd4', 'Keep a pawn on d4 and free c3 for your knight.', 'cxd4-bb4', { q: 'Black\'s fifth move?', opts: [
            opt('5...Bb4+', FWX + ' Bb4+', 'Nc3', 'Block with a developing move.', 'cxd4-bb4', { q: 'After 6...Nc6 7.Nf3 Nge7 8.Bd3, what does Black play?', opts: [
              opt('8...Bd7', FWG + ' Bd7', 'O-O', 'Castle, ready for a kingside attack.', 'cxd4-bb4'),
              opt('8...O-O?', FWG + ' O-O', 'Bxh7+', 'The Greek gift: nothing guards h7.', 'trap-greek'),
            ] }),
            opt('5...Nc6', FWX + ' Nc6', 'Nf3', 'Guard d4 and e5.', 'cxd4-qb6', { q: 'Black\'s sixth move?', opts: [
              opt('6...Qb6', FWX + ' Nc6 6.Nf3 Qb6', 'Nc3', 'Develop; Na4 can hit the queen.', 'cxd4-qb6'),
              opt('6...Nge7', FWX + ' Nc6 6.Nf3 Nge7', 'Nc3', 'Develop, then a3 keeps Black off b4.', 'cxd4-nge7'),
              opt('6...Bb4+', FWX + ' Nc6 6.Nf3 Bb4+', 'Nc3', 'Block, then Bd3 and castle.', 'nc6-cxd4'),
            ] }),
          ] }),
        ] }),
        opt('3...b6', FW + ' b6', 'c3', 'Guard d4 and open the d1-a4 diagonal for your queen.', 'b6-trap', { q: 'Black\'s fourth move?', opts: [
          opt('4...Ba6?', FW + ' b6 4.c3 Ba6', 'Bxa6', 'Take, then Qa4+ forks the king and the knight.', 'b6-trap'),
          opt('4...Qd7', FW + ' b6 4.c3 Qd7', 'Nf3', 'Develop; Bxa6 and Qe2 when Black swaps.', 'b6-qd7'),
        ] }),
        opt('3...Ne7', FW + ' Ne7', 'Nf3', 'Develop and guard d4 and e5.', 'ne7-c5', { q: 'Black\'s fourth move?', opts: [
          opt('4...c5', FW + ' Ne7 4.Nf3 c5', 'c3', 'The usual support for d4.', 'ne7-c5'),
          opt('4...Nf5', FW + ' Ne7 4.Nf3 Nf5', 'Bd3', 'Hit the knight.', 'ne7-nf5'),
          opt('4...b6', FW + ' Ne7 4.Nf3 b6', 'c3', 'If ...Ba6, Bxa6 and Qa4+ win the knight.', 'ne7-b6'),
        ] }),
        opt('3...Nc6', FW + ' Nc6', 'Nf3', 'Develop: the knight blocks Black\'s c-pawn.', 'nc6'),
        opt('3...f6', FW + ' f6', 'Bd3', 'Develop, eyeing g6 and the opened diagonal to Black\'s king.', 'f6-trap', { q: 'Black\'s fourth move?', opts: [
          opt('4...fxe5?', FW + ' f6 4.Bd3 fxe5', 'Qh5+', 'Check, and Bxg6+ wins the rook on h8.', 'f6-trap'),
          opt('4...g6', FW + ' f6 4.Bd3 g6', 'Nf3', 'Develop and guard e5.', 'f6'),
        ] }),
        opt('3...Bd7', FW + ' Bd7', 'Nf3', 'Develop and guard d4.', 'bd7-3'),
      ] }),
      opt('2...c5', '1.e4 e6 2.d4 c5', 'd5', 'Push past and take space.', 'c5-2', { q: 'Black\'s third move?', opts: [
        opt('3...exd5', '1.e4 e6 2.d4 c5 3.d5 exd5', 'exd5', 'Take back with the pawn: d5 cramps Black.', 'c5-2'),
        opt('3...Nf6', '1.e4 e6 2.d4 c5 3.d5 Nf6', 'Nc3', 'Guard e4.', 'c5-2-nf6', { q: 'Black\'s fourth move?', opts: [
          opt('4...d6', '1.e4 e6 2.d4 c5 3.d5 Nf6 4.Nc3 d6', 'Bd3', 'Develop; after ...exd5 exd5 it is the 3...exd5 line.', 'c5-2-nf6'),
          opt('4...exd5?', '1.e4 e6 2.d4 c5 3.d5 Nf6 4.Nc3 exd5', 'e5', 'Hit the knight: it has no good square.', 'trap-c5-nf6'),
        ] }),
      ] }),
      opt('2...b6', '1.e4 e6 2.d4 b6', 'Bd3', 'Guard e4 against the b7 bishop.', 'b6-2'),
      opt('2...Nf6', '1.e4 e6 2.d4 Nf6', 'e5', 'Kick the knight.', 'nf6-2', { q: 'Where does the knight go?', opts: [
        opt('3...Nd5', '1.e4 e6 2.d4 Nf6 3.e5 Nd5', 'c4', 'Chase it again and take space.', 'nf6-2'),
        opt('3...Ne4', '1.e4 e6 2.d4 Nf6 3.e5 Ne4', 'Bd3', 'Hit it: the knight has few squares.', 'nf6-ne4'),
      ] }),
      opt('2...Bb4+', '1.e4 e6 2.d4 Bb4+', 'c3', 'Block with a pawn that hits the bishop.', 'bb4-2'),
      opt('2...c6', '1.e4 e6 2.d4 c6', 'Nf3', 'Develop; meet ...d5 with e5.', 'c6-2'),
      opt('2...Nc6', '1.e4 e6 2.d4 Nc6', 'Nf3', 'Develop; meet ...d5 with e5.', 'nc6-2'),
      opt('2...g6', '1.e4 e6 2.d4 g6', 'Nc3', 'Develop and guard e4; the dark squares are weak.', 'g6-2'),
    ] }),
  ] };
  FRENCHW.rules = [
    ['Count on d4', 'Count Black\'s attackers on d4 and your defenders before every move. Keep them level and d4 can\'t be taken: grabbing it loses material.'],
    ['If Black plays ...Qb6', 'a3 and b4, then Bb2. If ...c4 closes the queenside, Nbd2, Rb1 and play on the kingside.'],
    ['If Black plays ...Bd7 or ...Nge7 without ...Qb6', 'Be2, Na3 and Nc2: the knight guards d4 and the bishop leaves the queen\'s d-file open.'],
    ['If your bishop is on d3', 'Taking on d4 with the queen loses it to Bb5+, and castling short can allow Bxh7+. Against ...Ba6, Bxa6 and Qa4+ win the knight.'],
  ];

  // Vs the Scandinavian and others decision tree: Black's first move, then your move
  const SQ = '1.e4 d5 2.exd5 Qxd5 3.Nc3', SA = SQ + ' Qa5 4.d4', SN = SA + ' Nf6 5.Nf3', SD = SQ + ' Qd6 4.d4 Nf6 5.Nf3', SF = '1.e4 d5 2.exd5 Nf6 3.d4';
  const PC = '1.e4 d6 2.d4 Nf6 3.Nc3', PG = PC + ' g6 4.Be3', ALK = '1.e4 Nf6 2.e5 Nd5 3.d4 d6 4.Nf3', NC = '1.e4 Nc6 2.Nf3 d6 3.d4';
  SCANDW.tree = { q: 'You open 1.e4 and Black avoids 1...e5, 1...c5, 1...e6 and 1...c6. What does Black play?', opts: [
    opt('1...d5 (Scandinavian)', '1.e4 d5', 'exd5', 'Take: Black spends time winning the pawn back.', 'qa5-main', { q: 'Black\'s second move?', opts: [
      opt('2...Qxd5', '1.e4 d5 2.exd5 Qxd5', 'Nc3', 'Develop with a tempo on the queen.', 'qa5-main', { q: 'Where does the queen go?', opts: [
        opt('3...Qa5 (main line)', SQ + ' Qa5', 'd4', 'Take the centre while the queen is away.', 'qa5-main', { q: 'Black\'s fourth move?', opts: [
          opt('4...Nf6', SA + ' Nf6', 'Nf3', 'Develop and guard d4.', 'qa5-main', { q: 'Black\'s fifth move?', opts: [
            opt('5...Bf5', SN + ' Bf5', 'Bc4', 'Best diagonal; Bd2 and the Nd5 trick follow.', 'qa5-main'),
            opt('5...c6', SN + ' c6', 'Bc4', 'Same plan: Bc4, Bd2 and Nd5.', 'qa5-c6'),
            opt('5...Bg4', SN + ' Bg4', 'h3', 'Ask the bishop.', 'qa5-bg4', { q: 'Black\'s sixth move?', opts: [
              opt('6...Bxf3', SN + ' Bg4 6.h3 Bxf3', 'Qxf3', 'Take back: the two bishops.', 'qa5-bg4'),
              opt('6...Bh5', SN + ' Bg4 6.h3 Bh5', 'g4', 'Chase it: Ne5 and h4 follow.', 'qa5-bh5'),
            ] }),
          ] }),
          opt('4...c6', SA + ' c6', 'Nf3', 'Develop; most lines come back to the main ones.', 'qa5-c6-4'),
          opt('4...Nc6?', SA + ' Nc6', 'd5', 'Kick the knight with a gain of space.', 'qa5-nc6'),
          opt('4...e5', SA + ' e5', 'Nf3', 'Develop: opening the position helps you.', 'qa5-e5'),
        ] }),
        opt('3...Qd6', SQ + ' Qd6', 'd4', 'Take the centre; Nf3 next.', 'qd6-a6', { q: 'After 4...Nf6 5.Nf3, Black\'s fifth move?', opts: [
          opt('5...a6', SD + ' a6', 'g3', 'Fianchetto: the bishop aims at b7.', 'qd6-a6'),
          opt('5...c6', SD + ' c6', 'Bd3', 'Develop and keep ...Bf5 out.', 'qd6-c6'),
          opt('5...g6', SD + ' g6', 'Be2', 'Develop simply and castle.', 'qd6-g6'),
        ] }),
        opt('3...Qd8', SQ + ' Qd8', 'd4', 'Take the centre; Black is behind in development.', 'qd8', { q: 'After 4...Nf6 5.Nf3, Black\'s fifth move?', opts: [
          opt('5...Bg4', SQ + ' Qd8 4.d4 Nf6 5.Nf3 Bg4', 'h3', 'Ask the bishop.', 'qd8'),
          opt('5...g6', SQ + ' Qd8 4.d4 Nf6 5.Nf3 g6', 'Bf4', 'Bf4, Qd2 and castle long.', 'qd8-g6'),
        ] }),
        opt('3...Qe5+', SQ + ' Qe5+', 'Be2', 'Block with a developing move.', 'qe5', { q: 'Black\'s fourth move?', opts: [
          opt('4...c6', SQ + ' Qe5+ 4.Be2 c6', 'Nf3', 'Develop with tempo on the queen.', 'qe5'),
          opt('4...Bg4', SQ + ' Qe5+ 4.Be2 Bg4', 'd4', 'Take the centre with tempo on the queen.', 'qe5-bg4'),
        ] }),
      ] }),
      opt('2...Nf6', '1.e4 d5 2.exd5 Nf6', 'd4', 'Take the centre; don\'t try to hold d5.', 'nf6-bg4', { q: 'Black\'s third move?', opts: [
        opt('3...Nxd5', SF + ' Nxd5', 'Nf3', 'Develop.', 'nf6-bg4', { q: 'Black\'s fourth move?', opts: [
          opt('4...Bg4', SF + ' Nxd5 4.Nf3 Bg4', 'Be2', 'Break the pin, castle, then c4.', 'nf6-bg4'),
          opt('4...g6', SF + ' Nxd5 4.Nf3 g6', 'Be2', 'Castle, then c4 and Nc3.', 'nf6-g6'),
          opt('4...Bf5', SF + ' Nxd5 4.Nf3 Bf5', 'Bd3', 'Trade it: your queen comes out with tempo.', 'nf6-bf5'),
          opt('4...Nc6', SF + ' Nxd5 4.Nf3 Nc6', 'c4', 'Kick the knight; d5 kicks the other one.', 'nf6-nc6'),
        ] }),
        opt('3...Bg4 (Portuguese)', SF + ' Bg4', 'f3', 'Kick the bishop, then g4 and c4.', 'pt'),
        opt('3...Qxd5', SF + ' Qxd5', 'Nc3', 'Hit the queen: back to the 2...Qxd5 lines.', 'nf6-qxd5'),
      ] }),
    ] }),
    opt('1...d6 (Pirc)', '1.e4 d6', 'd4', 'Take the full centre.', 'pirc-main', { q: 'Black\'s second move?', opts: [
      opt('2...Nf6', '1.e4 d6 2.d4 Nf6', 'Nc3', 'Develop and guard e4.', 'pirc-main', { q: 'Black\'s third move?', opts: [
        opt('3...g6', PC + ' g6', 'Be3', 'The simple setup: Be3, Qd2, Bh6.', 'pirc-main', { q: 'Black\'s fourth move?', opts: [
          opt('4...Bg7', PG + ' Bg7', 'Qd2', 'Line up queen and bishop.', 'pirc-main', { q: 'Black\'s fifth move?', opts: [
            opt('5...O-O', PG + ' Bg7 5.Qd2 O-O', 'O-O-O', 'Castle long and attack, Bh6 soon.', 'pirc-main'),
            opt('5...c6', PG + ' Bg7 5.Qd2 c6', 'Bh6', 'Trade the bishop before Black castles.', 'pirc-c6'),
            opt('5...Nbd7', PG + ' Bg7 5.Qd2 Nbd7', 'Nf3', 'Develop, then Bh6.', 'pirc-nbd7'),
          ] }),
          opt('4...c6', PG + ' c6', 'Qd2', 'Same setup; Bh6 next.', 'pirc-c6'),
          opt('4...Ng4', PG + ' Ng4', 'Bg5', 'Keep the bishop on the diagonal.', 'pirc-ng4'),
        ] }),
        opt('3...e5', PC + ' e5', 'Nf3', 'Develop and hit e5.', 'pirc-e5', { q: 'Black\'s fourth move?', opts: [
          opt('4...Nbd7', PC + ' e5 4.Nf3 Nbd7', 'Bc4', 'Aim at f7, castle, then a4.', 'pirc-e5'),
          opt('4...exd4', PC + ' e5 4.Nf3 exd4', 'Nxd4', 'Take back: Bf4, Qd2 and castle long.', 'pirc-exd4'),
        ] }),
      ] }),
      opt('2...e5', '1.e4 d6 2.d4 e5', 'Nf3', 'Develop and hit e5.', 'philidor-nf6', { q: 'Black\'s third move?', opts: [
        opt('3...Nf6', '1.e4 d6 2.d4 e5 3.Nf3 Nf6', 'Nc3', 'Guard e4: back to 3...e5 lines.', 'philidor-nf6'),
        opt('3...exd4', '1.e4 d6 2.d4 e5 3.Nf3 exd4', 'Nxd4', 'Take back with the knight.', 'philidor-exd4'),
        opt('3...Nd7', '1.e4 d6 2.d4 e5 3.Nf3 Nd7', 'Bc4', 'Aim at f7: after 4...Be7? dxe5 and Qd5 win.', 'philidor-trap'),
      ] }),
      opt('2...g6', '1.e4 d6 2.d4 g6', 'Nc3', 'Then Be3 and Qd2, as against 1...g6.', 'pirc-g6'),
    ] }),
    opt('1...g6 (Modern)', '1.e4 g6', 'd4', 'Take the full centre.', 'modern-a6', { q: 'After 2...Bg7 3.Nc3, Black\'s third move?', opts: [
      opt('3...d6', '1.e4 g6 2.d4 Bg7 3.Nc3 d6', 'Be3', 'Be3 and Qd2, as against the Pirc.', 'modern-a6'),
      opt('3...c5', '1.e4 g6 2.d4 Bg7 3.Nc3 c5', 'Be3', 'Develop; Nf3 and Qd2 next.', 'modern-c5'),
      opt('3...c6', '1.e4 g6 2.d4 Bg7 3.Nc3 c6', 'Be3', 'Develop; against ...d5 push e5.', 'modern-c6'),
    ] }),
    opt('1...Nf6 (Alekhine)', '1.e4 Nf6', 'e5', 'Chase the knight with tempo.', 'ale-main', { q: 'Where does the knight go?', opts: [
      opt('2...Nd5', '1.e4 Nf6 2.e5 Nd5', 'd4', 'Build the centre.', 'ale-main', { q: 'Black\'s third move?', opts: [
        opt('3...d6', '1.e4 Nf6 2.e5 Nd5 3.d4 d6', 'Nf3', 'Develop and guard e5.', 'ale-main', { q: 'Black\'s fourth move?', opts: [
          opt('4...Bg4', ALK + ' Bg4', 'Be2', 'Break the pin and castle.', 'ale-main', { q: 'Black\'s fifth move?', opts: [
            opt('5...e6', ALK + ' Bg4 5.Be2 e6', 'O-O', 'Castle, then c4.', 'ale-main'),
            opt('5...c6', ALK + ' Bg4 5.Be2 c6', 'Ng5', 'Step out of the pin and eye f7.', 'ale-c6'),
            opt('5...Nc6', ALK + ' Bg4 5.Be2 Nc6', 'c4', 'Kick the knight; e6 follows.', 'ale-nc6'),
          ] }),
          opt('4...g6', ALK + ' g6', 'Bc4', 'Hit the knight, then Bb3 and a4.', 'ale-g6'),
          opt('4...dxe5', ALK + ' dxe5', 'Nxe5', 'Take back: the knight is strong on e5.', 'ale-dxe5', { q: 'Black\'s fifth move?', opts: [
            opt('5...g6', ALK + ' dxe5 5.Nxe5 g6', 'Bc4', 'Hit d5 and aim at f7.', 'ale-dxe5'),
            opt('5...Nd7?', ALK + ' dxe5 5.Nxe5 Nd7', 'Nxf7', 'Sacrifice: Black\'s king gets hunted.', 'ale-trap'),
          ] }),
        ] }),
        opt('3...Nb6', '1.e4 Nf6 2.e5 Nd5 3.d4 Nb6', 'Nf3', 'Develop, then a4 and h4.', 'ale-nb6'),
      ] }),
      opt('2...Ng8', '1.e4 Nf6 2.e5 Ng8', 'd4', 'Take the centre: Black lost two moves.', 'ale-ng8'),
      opt('2...Ne4', '1.e4 Nf6 2.e5 Ne4', 'd3', 'Kick it, then d4.', 'ale-ne4'),
    ] }),
    opt('1...Nc6 (Nimzowitsch)', '1.e4 Nc6', 'Nf3', 'Develop. 2...e5 is your Italian.', 'nim-d6', { q: 'Black\'s second move?', opts: [
      opt('2...d6', '1.e4 Nc6 2.Nf3 d6', 'd4', 'Take the centre.', 'nim-d6', { q: 'Black\'s third move?', opts: [
        opt('3...Nf6', NC + ' Nf6', 'd5', 'Kick the knight.', 'nim-d6'),
        opt('3...Bg4', NC + ' Bg4', 'd5', 'Kick the knight: ...Ne5 walks into a trap.', 'nim-trap', { q: 'After 4...Ne5 5.Nxe5, how does Black take?', opts: [
          opt('5...Bxd1', NC + ' Bg4 4.d5 Ne5 5.Nxe5 Bxd1', 'Bb5+', 'Check, then dxc6: mate is near.', 'nim-trap'),
          opt('5...dxe5', NC + ' Bg4 4.d5 Ne5 5.Nxe5 dxe5', 'Qxg4', 'The bishop was hanging.', 'nim-trap2'),
        ] }),
      ] }),
      opt('2...d5', '1.e4 Nc6 2.Nf3 d5', 'exd5', 'Take, then Nc3 with tempo.', 'nim-d5'),
      opt('2...Nf6', '1.e4 Nc6 2.Nf3 Nf6', 'e5', 'Chase the knight, then c4 and d4.', 'nim-nf6'),
      opt('2...e5', '1.e4 Nc6 2.Nf3 e5', 'Bc4', 'It is your Italian.', 'nim-e5'),
    ] }),
    opt('1...b6 (Owen)', '1.e4 b6', 'd4', 'Take the centre; Bd3 guards e4.', 'b6'),
    opt('1...a6 (St George)', '1.e4 a6', 'd4', 'Take the centre and develop.', 'a6'),
    opt('1...b5 (Polish)', '1.e4 b5', 'Bxb5', 'Take the free pawn.', 'b5'),
    opt('1...f5', '1.e4 f5', 'exf5', 'Take the pawn; Black\'s king is weakened.', 'f5'),
    opt('1...g5 (Borg)', '1.e4 g5', 'd4', 'Your bishop hits g5.', 'g5'),
    opt('1...h6 or another odd move', '1.e4 h6', 'd4', 'Take the centre and develop.', 'h6'),
  ] };
  SCANDW.rules = [
    ['If Black\'s queen comes out early', 'Develop with tempo: Nc3, Nf3, Bd2 and a knight jump all hit it again.'],
    ['If a bishop pins your f3 knight', 'Ask it with h3. Take back with the queen after ...Bxf3; chase it with g4 after ...Bh5.'],
    ['If Black fianchettoes with ...g6 and ...Bg7', 'Be3, Qd2 and Bh6 trade the bishop that guards Black\'s king.'],
    ['If a black knight stands in front of your pawns', 'Kick it: d5 against ...Nc6, e5 against ...Nf6, c4 against ...Nd5.'],
  ];

  // Vs 1.d4 sidelines: Black against White's second moves after 1.d4 d5 other than 2.c4, 2.Bf4 and 2.Nf3.
  // Where a position is also in the Slav or Beat the London, the move here is the same as there.
  const D4J = '1.d4 d5 2.Nc3 Nf6 3.Bf4 Bf5', D4M = D4J + ' 4.Nf3 e6 5.e3 Bd6', D4V = '1.d4 d5 2.Nc3 Nf6 3.Bg5 h6';
  const D4B = '1.d4 d5 2.e4 dxe4 3.Nc3 Nf6 4.f3 Bf5', D4E = '1.d4 d5 2.e4 dxe4 3.Nc3 Nf6 4.f3 Bf5 5.fxe4 Nxe4';
  const D4S = '1.d4 d5 2.f4 Nf6 3.Nf3 Bf5 4.e3 e6', D4C = '1.d4 d5 2.e3 Nf6 3.Bd3 c5';
  const VSD4 = {
    id: 'vsd4', name: 'Vs 1.d4 sidelines (Jobava, Veresov, Blackmar-Diemer)', color: 'b', sig: ['d5', 'Nf6'],
    match: ['1.d4 d5 2.Nc3', '1.d4 d5 2.Bg5', '1.d4 d5 2.e4', '1.d4 d5 2.e3', '1.d4 d5 2.f4', '1.d4 d5 2.g3', '1.d4 d5 2.c3',
      '1.d4 d5 2.Nd2', '1.d4 d5 2.Qd3', '1.d4 d5 2.h3', '1.d4 d5 2.a3', '1.d4 d5 2.b3', '1.d4 d5 2.f3', '1.d4 d5 2.g4', '1.d4 d5 2.h4',
      '1.d4 d5 2.a4', '1.d4 d5 2.b4', '1.d4 d5 2.Nh3', '1.d4 d5 2.Na3', '1.d4 d5 2.Bd2', '1.d4 d5 2.Be3', '1.d4 d5 2.Bh6', '1.d4 d5 2.Qd2', '1.d4 d5 2.Kd2'],
    tag: 'Everything else after 1.d4 d5: the Jobava London, the Veresov, the Blackmar-Diemer Gambit, 2.Bg5, the Colle and Stonewall, and the rare second moves.',
    intro: 'You answer 1.d4 with 1...d5. Against 2.c4 you play the Slav, against 2.Bf4 Beat the London, and the 2.Nf3 systems have their own course. This course covers every other second move. Against 2.Nc3 you develop with ...Nf6 and, after 3.Bf4 (the Jobava London), copy the bishop with ...Bf5 and offer to trade the other one with ...Bd6. Against the Veresov (3.Bg5) you ask the bishop with ...h6 and take back ...exf6, keeping the bishop pair. Against the Blackmar-Diemer Gambit (2.e4) you take the pawn, develop with ...Nf6 and ...Bf5 and keep the extra pawn safely. Against slow setups (2.e3, 2.f4, 2.g3, 2.c3) you hit d4 with ...c5 or bring the bishop out to f5 before ...e6. The last chapter shows the traps White falls into most often.',
    ideas: [
      ['Copy the London bishop', 'Against Bf4 systems (the Jobava London, 2.c3 with Bf4), ...Bf5 puts your bishop on the same good diagonal, and ...Bd6 offers to trade White\'s.'],
      ['Ask the Bg5 bishop', 'Against 2.Bg5 and the Veresov, ...h6 makes the bishop decide at once. If it takes on f6, the bishop pair is yours.'],
      ['Keep the gambit pawn', 'Against the Blackmar-Diemer, take on e4, develop with ...Nf6 and ...Bf5, and trade pieces: every trade makes the extra pawn count more.'],
      ['Hit d4 with ...c5', 'When White plays e3, Bg5 or a slow setup without c4, ...c5 hits d4 before White\'s pieces are ready, and ...Qb6 often finds b2 loose.'],
      ['Bishop out before ...e6', 'As in the Slav, bring the c8 bishop to f5 or g4 before ...e6 locks it in.'],
    ],
    lines: [
      // Chapter 1: the Jobava London
      { id: 'jobava', ch: 'Jobava London (2.Nc3 and 3.Bf4)', name: 'Jobava main line: 6.Ne5 and 7.Bd3',
        pgn: D4M + ' 6.Ne5 Nbd7 7.Bd3 O-O 8.O-O Bxd3 9.cxd3 Qe7',
        notes: {
          '1.d4': 'White opens with the queen\'s pawn.',
          '1...d5': 'Take your share of the centre.',
          '2.Nc3': 'The knight comes out before c4: the Jobava London or the Veresov.',
          '2...Nf6': 'Develop and watch e4.',
          '3.Bf4': 'The Jobava London: Bf4 with the knight on c3, aiming at Nb5 and the c7 pawn.',
          '3...Bf5': 'Copy White\'s bishop: yours is just as good on f5.',
          '4.Nf3': 'Calm development.',
          '4...e6': 'Open the f8 bishop and keep d5 solid.',
          '5.e3': 'White builds a normal London setup.',
          '5...Bd6': 'Offer to trade White\'s best bishop.',
          '6.Ne5': 'The knight jumps in and frees f3 for the queen.',
          '6...Nbd7': 'Challenge the e5 knight at once.',
          '7.Bd3': 'White offers to trade the light bishops.',
          '7...O-O': 'Castle first: your king is safe and the bishop trade can wait a move.',
          '8.O-O': 'White castles too.',
          '8...Bxd3': 'Now trade: White\'s best attacking piece is gone.',
          '9.cxd3': 'White takes back toward the centre.',
          '9...Qe7': 'Connect the rooks. Next ...c5 or ...Rfc8 to play on the c-file. Equal, with an easy plan.',
        } },
      { id: 'job-g4', ch: 'Jobava London (2.Nc3 and 3.Bf4)', name: 'Jobava: 8.g4 attack',
        pgn: D4M + ' 6.Ne5 Nbd7 7.Bd3 O-O 8.g4 Bxd3 9.cxd3 c5',
        notes: {
          '8.g4': 'An attacking push, but it loosens White\'s own king.',
          '8...Bxd3': 'Trade the bishops first, so g4-g5 has less behind it.',
          '9.cxd3': 'White takes back.',
          '9...c5': 'Strike in the centre: White\'s king is still in the middle and g4 is loose. Black is better.',
        } },
      { id: 'job-7nb5', ch: 'Jobava London (2.Nc3 and 3.Bf4)', name: 'Jobava: 7.Nb5',
        pgn: D4M + ' 6.Ne5 Nbd7 7.Nb5 Bxe5 8.dxe5 Ng4 9.c4 a6 10.Nd4 c6',
        notes: {
          '7.Nb5': 'White goes after your d6 bishop.',
          '7...Bxe5': 'Take the strong knight before White takes your bishop.',
          '8.dxe5': 'White takes back with the pawn.',
          '8...Ng4': 'Hit the e5 pawn: White has no easy way to keep it.',
          '9.c4': 'White hits your centre.',
          '9...a6': 'Push the b5 knight away.',
          '10.Nd4': 'The knight goes to the centre and hits your bishop.',
          '10...c6': 'Keep d5 solid. Next ...Ngxe5 or ...Qb6: the e5 pawn is weak.',
        } },
      { id: 'job-6nb5', ch: 'Jobava London (2.Nc3 and 3.Bf4)', name: 'Jobava: 6.Nb5',
        pgn: D4M + ' 6.Nb5 Bxf4 7.exf4 c6 8.Nc3 Qb6 9.Rb1 O-O',
        notes: {
          '6.Nb5': 'The knight goes after your d6 bishop.',
          '6...Bxf4': 'Trade on f4 first, so the knight finds nothing on d6.',
          '7.exf4': 'White takes back and gets doubled pawns.',
          '7...c6': 'Push the knight away.',
          '8.Nc3': 'The knight goes back.',
          '8...Qb6': 'Hit b2: with the bishop gone, White\'s queenside is loose.',
          '9.Rb1': 'White guards b2.',
          '9...O-O': 'Castle. The doubled f-pawns hem in White\'s pieces: Black is a little better.',
        } },
      { id: 'job-bxd6', ch: 'Jobava London (2.Nc3 and 3.Bf4)', name: 'Jobava: 6.Bxd6',
        pgn: D4M + ' 6.Bxd6 cxd6 7.Bd3 Bg6 8.O-O O-O',
        notes: {
          '6.Bxd6': 'White trades bishops at once.',
          '6...cxd6': 'Take toward the centre: the pawn controls e5 and the c-file opens for your rook.',
          '7.Bd3': 'White offers the other bishop.',
          '7...Bg6': 'Keep your bishop: if Bxg6, hxg6 opens the h-file for your rook.',
          '8.O-O': 'White castles.',
          '8...O-O': 'Castle. Next ...Nc6 and ...Rc8 on the half-open c-file.',
        } },
      { id: 'job-bd3', ch: 'Jobava London (2.Nc3 and 3.Bf4)', name: 'Jobava: 6.Bd3 and long castling',
        pgn: D4M + ' 6.Bd3 Bxd3 7.Qxd3 O-O 8.O-O-O Bb4 9.Nd2 Nbd7',
        notes: {
          '6.Bd3': 'White offers a bishop trade.',
          '6...Bxd3': 'Take: White\'s light bishop was its best attacker.',
          '7.Qxd3': 'The queen takes back and eyes the kingside.',
          '7...O-O': 'Castle.',
          '8.O-O-O': 'White castles long and plans e4 or a pawn storm.',
          '8...Bb4': 'Pin the c3 knight, so e4 is harder to play.',
          '9.Nd2': 'White prepares e4.',
          '9...Nbd7': 'Develop. Next ...c5 against White\'s king. Black is better.',
        } },
      { id: 'job-5nb5', ch: 'Jobava London (2.Nc3 and 3.Bf4)', name: 'Jobava: 5.Nb5',
        pgn: D4J + ' 4.Nf3 e6 5.Nb5 Na6 6.e3 c6 7.Nc3 Qb6',
        notes: {
          '5.Nb5': 'An early jump at c7.',
          '5...Na6': 'Guard c7 with the knight.',
          '6.e3': 'White carries on with the London setup.',
          '6...c6': 'Push the knight back.',
          '7.Nc3': 'The knight goes home.',
          '7...Qb6': 'Hit b2, which the f4 bishop left behind. Next ...Nb4 or ...Nc7 brings the a6 knight back into play.',
        } },
      { id: 'job-4nb5', ch: 'Jobava London (2.Nc3 and 3.Bf4)', name: 'Jobava: 4.Nb5',
        pgn: D4J + ' 4.Nb5 Na6 5.e3 c6 6.Nc3 e6 7.Bd3 Bxd3 8.cxd3 Be7',
        notes: {
          '4.Nb5': 'White goes for c7 at once.',
          '4...Na6': 'Guard c7.',
          '5.e3': 'White supports d4.',
          '5...c6': 'Push the knight away.',
          '6.Nc3': 'The knight goes back.',
          '6...e6': 'Solid: the a6 knight comes back via c7 or b4 later.',
          '7.Bd3': 'White offers the bishop trade.',
          '7...Bxd3': 'Take.',
          '8.cxd3': 'White takes back toward the centre.',
          '8...Be7': 'Develop and castle next. A solid, equal position.',
        } },
      { id: 'job-f3', ch: 'Jobava London (2.Nc3 and 3.Bf4)', name: 'Jobava: 4.f3 and g4',
        pgn: D4J + ' 4.f3 e6 5.g4 Bg6 6.h4 h5 7.g5 Nfd7 8.e4 dxe4 9.fxe4 Bb4',
        notes: {
          '4.f3': 'White plans g4 and e4 to chase your bishop.',
          '4...e6': 'Solid: the bishop can drop back to g6.',
          '5.g4': 'White chases the bishop.',
          '5...Bg6': 'Step back.',
          '6.h4': 'White threatens h5 to trap the bishop.',
          '6...h5': 'Stop h5. Now White\'s g- and h-pawns are loose.',
          '7.g5': 'White kicks the knight.',
          '7...Nfd7': 'The knight steps back and heads for b6 or c5.',
          '8.e4': 'White opens the centre.',
          '8...dxe4': 'Take.',
          '9.fxe4': 'White takes back.',
          '9...Bb4': 'Pin the knight and hit e4. White\'s pawns are loose: Black is better.',
        } },
      { id: 'job-e3', ch: 'Jobava London (2.Nc3 and 3.Bf4)', name: 'Jobava: 4.e3 and 5.Bd3',
        pgn: D4J + ' 4.e3 e6 5.Bd3 Bxd3 6.Qxd3 c5 7.Nf3 Nc6',
        notes: {
          '4.e3': 'A London setup with the knight on c3.',
          '4...e6': 'Solid.',
          '5.Bd3': 'White offers the bishop trade.',
          '5...Bxd3': 'Take.',
          '6.Qxd3': 'The queen takes back.',
          '6...c5': 'Hit d4: the knight on c3 can\'t back it up with c3.',
          '7.Nf3': 'White develops.',
          '7...Nc6': 'Develop and add pressure on d4. Next ...Be7 and castle.',
        } },
      // Chapter 2: the Veresov and other 2.Nc3 moves
      { id: 'veresov', ch: 'Veresov (3.Bg5) and other 2.Nc3 moves', name: 'Veresov: 4.Bxf6 and 5.Nf3',
        pgn: D4V + ' 4.Bxf6 exf6 5.Nf3 c6 6.e3 Bd6 7.Bd3 O-O',
        notes: {
          '3.Bg5': 'The Veresov: the bishop pins the knight.',
          '3...h6': 'Ask the bishop at once.',
          '4.Bxf6': 'White gives up the bishop pair.',
          '4...exf6': 'Take with the e-pawn: your bishops come out easily.',
          '5.Nf3': 'Development.',
          '5...c6': 'Solid: d5 is secure and the two bishops are yours.',
          '6.e3': 'A quiet setup.',
          '6...Bd6': 'Develop.',
          '7.Bd3': 'White develops.',
          '7...O-O': 'Castle. Next ...f5 and ...Nd7: the bishop pair gives Black the edge.',
        } },
      { id: 'ver-e4', ch: 'Veresov (3.Bg5) and other 2.Nc3 moves', name: 'Veresov: 6.e4',
        pgn: D4V + ' 4.Bxf6 exf6 5.Nf3 c6 6.e4 Bb4 7.Bd3 dxe4 8.Bxe4 O-O',
        notes: {
          '6.e4': 'White opens the centre.',
          '6...Bb4': 'Pin the knight and hit e4.',
          '7.Bd3': 'White guards e4.',
          '7...dxe4': 'Take.',
          '8.Bxe4': 'White takes back.',
          '8...O-O': 'Castle. Next ...f5 and ...Re8: the bishops are strong in an open position.',
        } },
      { id: 'ver-5e4', ch: 'Veresov (3.Bg5) and other 2.Nc3 moves', name: 'Veresov: 5.e4',
        pgn: D4V + ' 4.Bxf6 exf6 5.e4 Bb4 6.exd5 Qxd5 7.Nf3 O-O',
        notes: {
          '5.e4': 'White strikes in the centre at once.',
          '5...Bb4': 'Pin the knight: d5 and e4 lose a guard.',
          '6.exd5': 'White takes.',
          '6...Qxd5': 'Take back with the queen, hitting d4 and g2.',
          '7.Nf3': 'White guards d4.',
          '7...O-O': 'Castle. Next ...Re8+ and ...Nc6: White is behind in development.',
        } },
      { id: 'ver-bh4', ch: 'Veresov (3.Bg5) and other 2.Nc3 moves', name: 'Veresov: 4.Bh4',
        pgn: D4V + ' 4.Bh4 c5 5.e3 cxd4 6.exd4 Nc6 7.Nf3 Bg4',
        notes: {
          '4.Bh4': 'White keeps the pin.',
          '4...c5': 'Hit d4 while the bishop is away on h4.',
          '5.e3': 'White supports d4.',
          '5...cxd4': 'Exchange.',
          '6.exd4': 'White takes back.',
          '6...Nc6': 'Develop and press d4.',
          '7.Nf3': 'White guards d4.',
          '7...Bg4': 'Pin the knight that guards d4. Next ...e6 and ...Be7.',
        } },
      { id: 'ver-dxc5', ch: 'Veresov (3.Bg5) and other 2.Nc3 moves', name: 'Veresov: 4.Bh4 c5 5.dxc5',
        pgn: D4V + ' 4.Bh4 c5 5.dxc5 d4 6.Nb1 Nc6',
        notes: {
          '5.dxc5': 'White grabs a pawn.',
          '5...d4': 'Gain space with a hit on the knight.',
          '6.Nb1': 'The safe square.',
          '6...Nc6': 'Develop. ...Qa5+ wins c5 back, and White is pushed back. Black is better.',
        } },
      { id: 'ver-bf4', ch: 'Veresov (3.Bg5) and other 2.Nc3 moves', name: 'Veresov: 4.Bf4',
        pgn: D4V + ' 4.Bf4 c5 5.e3 a6 6.Nf3 e6',
        notes: {
          '4.Bf4': 'The bishop drops back to f4.',
          '4...c5': 'Hit d4.',
          '5.e3': 'White supports d4.',
          '5...a6': 'Keep the knight off b5.',
          '6.Nf3': 'White develops.',
          '6...e6': 'Solid. Next ...Nc6 and ...Be7: a good position, with ...h6 thrown in for free.',
        } },
      { id: 'nc3-nf3', ch: 'Veresov (3.Bg5) and other 2.Nc3 moves', name: '2.Nc3 Nf6 3.Nf3',
        pgn: '1.d4 d5 2.Nc3 Nf6 3.Nf3 e6 4.Bf4 c5 5.e3 a6 6.Be2 b5',
        notes: {
          '3.Nf3': 'Development.',
          '3...e6': 'Solid: open the f8 bishop. Here ...Bf5 is less good, because Nh4 or Nb5 come fast.',
          '4.Bf4': 'A Jobava-style bishop.',
          '4...c5': 'Hit d4.',
          '5.e3': 'White supports d4.',
          '5...a6': 'Keep the knight off b5.',
          '6.Be2': 'White develops.',
          '6...b5': 'Gain queenside space. Next ...Bb7 and ...Nbd7.',
        } },
      { id: 'nc3-f3', ch: 'Veresov (3.Bg5) and other 2.Nc3 moves', name: '2.Nc3 Nf6 3.f3',
        pgn: '1.d4 d5 2.Nc3 Nf6 3.f3 c5 4.e4 e6',
        notes: {
          '3.f3': 'White wants e4.',
          '3...c5': 'Hit d4: f3 did nothing for White\'s centre.',
          '4.e4': 'White pushes anyway.',
          '4...e6': 'Keep d5 solid. If exd5, exd5 and your pieces come out fast: Black is better.',
        } },
      // Chapter 3: the Blackmar-Diemer Gambit
      { id: 'bdg', ch: 'Blackmar-Diemer Gambit (2.e4)', name: 'BDG main line: 6.Qf3',
        pgn: D4E + ' 6.Qf3 Nxc3 7.Qxf5 e6 8.Qh3 Nd5 9.Nf3 Be7',
        notes: {
          '2.e4': 'The Blackmar-Diemer Gambit: White offers a pawn for quick development.',
          '2...dxe4': 'Take the pawn.',
          '3.Nc3': 'White attacks e4.',
          '3...Nf6': 'Defend e4 and develop.',
          '4.f3': 'White offers the f-pawn too, to open the f-file.',
          '4...Bf5': 'Develop with an eye on e4. You can give back a pawn later on your own terms.',
          '5.fxe4': 'White takes back the pawn.',
          '5...Nxe4': 'Take back: the knight is strong in the centre and you are still a pawn up.',
          '6.Qf3': 'White hits the knight, the bishop and b7.',
          '6...Nxc3': 'Trade the knight before it is lost.',
          '7.Qxf5': 'The queen takes the bishop.',
          '7...e6': 'Hit the queen. The c3 knight can\'t be taken yet, because the queen is attacked.',
          '8.Qh3': 'The queen steps away.',
          '8...Nd5': 'The knight comes back to the centre: you are a pawn up.',
          '9.Nf3': 'White develops.',
          '9...Be7': 'Develop and castle next. Black keeps the extra pawn.',
        } },
      { id: 'bdg-bxc3', ch: 'Blackmar-Diemer Gambit (2.e4)', name: 'BDG: 6.Qf3 Nxc3 7.bxc3',
        pgn: D4E + ' 6.Qf3 Nxc3 7.bxc3 e6 8.Qxb7 Nd7 9.Nf3 Rb8',
        notes: {
          '7.bxc3': 'White takes the knight first.',
          '7...e6': 'Protect the f5 bishop and open the f8 bishop.',
          '8.Qxb7': 'White grabs b7.',
          '8...Nd7': 'Develop: ...Rb8 next drives the queen away.',
          '9.Nf3': 'White develops.',
          '9...Rb8': 'Chase the queen. If Qxa7, ...Bxc2 wins a pawn back. Black is better.',
        } },
      { id: 'bdg-nxe4', ch: 'Blackmar-Diemer Gambit (2.e4)', name: 'BDG: 6.Nxe4',
        pgn: D4E + ' 6.Nxe4 Bxe4 7.Nf3 e6 8.Bd3 Bxd3 9.Qxd3 Nc6',
        notes: {
          '6.Nxe4': 'White trades knights.',
          '6...Bxe4': 'Take back: you are a clean pawn up.',
          '7.Nf3': 'White develops.',
          '7...e6': 'Solid.',
          '8.Bd3': 'White offers the bishop trade.',
          '8...Bxd3': 'Trade: fewer attackers for White.',
          '9.Qxd3': 'White takes back.',
          '9...Nc6': 'Develop. Next ...Qd7 or ...Bd6 and castle: a healthy extra pawn.',
        } },
      { id: 'bdg-nf3', ch: 'Blackmar-Diemer Gambit (2.e4)', name: 'BDG: 6.Nf3',
        pgn: D4E + ' 6.Nf3 Nxc3 7.bxc3 e6 8.Bd3 Bxd3 9.Qxd3 Nc6',
        notes: {
          '6.Nf3': 'White develops instead.',
          '6...Nxc3': 'Trade knights.',
          '7.bxc3': 'White takes back.',
          '7...e6': 'Solid.',
          '8.Bd3': 'White offers the bishop trade.',
          '8...Bxd3': 'Trade White\'s attacking bishop.',
          '9.Qxd3': 'White takes back.',
          '9...Nc6': 'Develop. Black is a pawn up with no weaknesses.',
        } },
      { id: 'bdg-g4', ch: 'Blackmar-Diemer Gambit (2.e4)', name: 'BDG: 5.g4',
        pgn: D4B + ' 5.g4 Bg6 6.g5 Nd5 7.Nxe4 e6 8.c4 Nb6',
        notes: {
          '5.g4': 'White chases the bishop.',
          '5...Bg6': 'Step back: the bishop stays on the diagonal to e4.',
          '6.g5': 'White kicks the knight.',
          '6...Nd5': 'A strong central square.',
          '7.Nxe4': 'White wins the pawn back.',
          '7...e6': 'Solid. Next ...Nc6 and ...Be7: White\'s pawns on f3 and g5 leave holes.',
          '8.c4': 'White kicks the knight.',
          '8...Nb6': 'Step back and hit c4. Black is better.',
        } },
      { id: 'bdg-bc4', ch: 'Blackmar-Diemer Gambit (2.e4)', name: 'BDG: 5.Bc4',
        pgn: D4B + ' 5.Bc4 e6 6.g4 Bg6 7.g5 Nd5 8.fxe4 Nxc3 9.bxc3 Bxe4 10.Nf3 Nc6',
        notes: {
          '5.Bc4': 'The bishop aims at f7 and e6.',
          '5...e6': 'Shut the bishop\'s diagonal.',
          '6.g4': 'White chases the bishop.',
          '6...Bg6': 'Step back.',
          '7.g5': 'White kicks the knight.',
          '7...Nd5': 'A strong square, and it hits c3.',
          '8.fxe4': 'White takes the e4 pawn.',
          '8...Nxc3': 'Trade knights.',
          '9.bxc3': 'White takes back.',
          '9...Bxe4': 'Take the pawn: you are a pawn up.',
          '10.Nf3': 'White develops.',
          '10...Nc6': 'Develop. Next ...Bd5 to trade White\'s bishop. Black is clearly better.',
        } },
      { id: 'bdg-3f3', ch: 'Blackmar-Diemer Gambit (2.e4)', name: 'BDG: 3.f3 e5',
        pgn: '1.d4 d5 2.e4 dxe4 3.f3 e5 4.dxe5 Qxd1+ 5.Kxd1 Nc6 6.fxe4 Bg4+ 7.Nf3 O-O-O+',
        notes: {
          '3.f3': 'White offers the pawn before Nc3.',
          '3...e5': 'Strike back in the centre, as in the Lemberger: White\'s king is airy after f3.',
          '4.dxe5': 'White takes.',
          '4...Qxd1+': 'Trade queens: White can\'t castle any more.',
          '5.Kxd1': 'Forced.',
          '5...Nc6': 'Develop and hit e5.',
          '6.fxe4': 'White takes on e4.',
          '6...Bg4+': 'Develop with check.',
          '7.Nf3': 'White blocks.',
          '7...O-O-O+': 'Castle with check. White\'s king is stuck and e5 falls: Black is better.',
        } },
      { id: 'bdg-nc3', ch: 'Blackmar-Diemer Gambit (2.e4)', name: 'Move order: 2.Nc3 Nf6 3.e4',
        pgn: '1.d4 d5 2.Nc3 Nf6 3.e4 dxe4 4.f3 Bf5',
        notes: {
          '3.e4': 'The Blackmar-Diemer by another move order.',
          '3...dxe4': 'Take the pawn.',
          '4.f3': 'Now the usual gambit position.',
          '4...Bf5': 'Same as the main line: develop with an eye on e4.',
        } },
      // Chapter 4: 2.Bg5, 2.e3 and the Stonewall
      { id: 'bg5', ch: '2.Bg5, 2.e3 and the Stonewall (2.f4)', name: '2.Bg5 h6 3.Bh4 c5',
        pgn: '1.d4 d5 2.Bg5 h6 3.Bh4 c5 4.e3 cxd4 5.exd4 Qb6 6.Nc3 e6',
        notes: {
          '2.Bg5': 'An early bishop sortie, hitting e7.',
          '2...h6': 'Ask the bishop right away.',
          '3.Bh4': 'The bishop keeps an eye on e7.',
          '3...c5': 'Hit d4: the bishop is far from the queenside.',
          '4.e3': 'White supports d4.',
          '4...cxd4': 'Exchange.',
          '5.exd4': 'White takes back.',
          '5...Qb6': 'Hit b2, which the bishop left without a guard.',
          '6.Nc3': 'White develops and offers b2.',
          '6...e6': 'Don\'t grab b2 yet: Nb5 and Rb1 would hunt your queen. Develop with ...Nc6 and ...Bd7 next.',
        } },
      { id: 'bg5-dxc5', ch: '2.Bg5, 2.e3 and the Stonewall (2.f4)', name: '2.Bg5 h6 3.Bh4 c5 4.dxc5',
        pgn: '1.d4 d5 2.Bg5 h6 3.Bh4 c5 4.dxc5 g5 5.Bg3 Bg7 6.c3 Nf6',
        notes: {
          '4.dxc5': 'White grabs the pawn.',
          '4...g5': 'Gain time on the bishop.',
          '5.Bg3': 'The bishop steps back.',
          '5...Bg7': 'The bishop hits b2, and the c5 pawn falls soon.',
          '6.c3': 'White closes the long diagonal.',
          '6...Nf6': 'Develop. Next ...Nbd7 or ...Na6 wins c5 back.',
        } },
      { id: 'bg5-bf4', ch: '2.Bg5, 2.e3 and the Stonewall (2.f4)', name: '2.Bg5 h6 3.Bf4',
        pgn: '1.d4 d5 2.Bg5 h6 3.Bf4 c5 4.e3 Nc6 5.Nf3 Nf6 6.c3 Qb6',
        notes: {
          '3.Bf4': 'A London, with ...h6 thrown in for free.',
          '3...c5': 'Hit d4, as against the London.',
          '4.e3': 'White supports d4.',
          '4...Nc6': 'More pressure on d4.',
          '5.Nf3': 'White develops.',
          '5...Nf6': 'Develop.',
          '6.c3': 'White completes the pyramid.',
          '6...Qb6': 'Hit b2, the London\'s weak spot.',
        } },
      { id: 'colle', ch: '2.Bg5, 2.e3 and the Stonewall (2.f4)', name: '2.e3: the Stonewall with f4',
        pgn: D4C + ' 4.c3 Nc6 5.f4 Bg4 6.Nf3 e6 7.O-O Bd6',
        notes: {
          '2.e3': 'A quiet move: the Colle or the Stonewall Attack.',
          '2...Nf6': 'Develop and keep your options open.',
          '3.Bd3': 'The bishop aims at h7.',
          '3...c5': 'Hit the centre.',
          '4.c3': 'White supports d4.',
          '4...Nc6': 'More pressure on d4.',
          '5.f4': 'The Stonewall Attack: White wants Nf3, Ne5 and a kingside attack.',
          '5...Bg4': 'Develop with a hit on the queen, outside the pawn chain.',
          '6.Nf3': 'White develops.',
          '6...e6': 'Solid. The light bishop is already outside the pawns.',
          '7.O-O': 'White castles.',
          '7...Bd6': 'Develop. Next ...O-O and ...Bf5 to trade White\'s best bishop: Black is better.',
        } },
      { id: 'colle-nd2', ch: '2.Bg5, 2.e3 and the Stonewall (2.f4)', name: '2.e3: 5.Nd2',
        pgn: D4C + ' 4.c3 Nc6 5.Nd2 e5 6.dxe5 Nxe5 7.Bc2 Bd6',
        notes: {
          '5.Nd2': 'A slow developing move.',
          '5...e5': 'Strike in the centre while White\'s pieces are passive.',
          '6.dxe5': 'White takes.',
          '6...Nxe5': 'Take back: the knight is active.',
          '7.Bc2': 'The bishop steps away from the knight.',
          '7...Bd6': 'Develop. Black has the freer game.',
        } },
      { id: 'e3-dxc5', ch: '2.Bg5, 2.e3 and the Stonewall (2.f4)', name: '2.e3: 4.dxc5',
        pgn: D4C + ' 4.dxc5 e6 5.Nf3 Bxc5 6.O-O Nc6 7.c4 O-O',
        notes: {
          '4.dxc5': 'White gives up the centre.',
          '4...e6': 'Open the bishop to take back.',
          '5.Nf3': 'White develops.',
          '5...Bxc5': 'Pawn back, with an active bishop.',
          '6.O-O': 'White castles.',
          '6...Nc6': 'Develop.',
          '7.c4': 'White hits d5.',
          '7...O-O': 'Castle. Equal and easy to play: your pieces are on good squares.',
        } },
      { id: 'stonewall', ch: '2.Bg5, 2.e3 and the Stonewall (2.f4)', name: '2.f4: the Stonewall',
        pgn: D4S + ' 5.Bd3 Be7 6.O-O O-O',
        notes: {
          '2.f4': 'The Stonewall: White grabs e5 for a knight.',
          '2...Nf6': 'Develop.',
          '3.Nf3': 'White develops.',
          '3...Bf5': 'The bishop goes outside the pawn chain before ...e6.',
          '4.e3': 'The Stonewall pawns: d4, e3 and f4.',
          '4...e6': 'Solid.',
          '5.Bd3': 'White offers a bishop trade.',
          '5...Be7': 'Develop: if Bxf5, exf5 and the f5 pawn guards e4.',
          '6.O-O': 'White castles.',
          '6...O-O': 'Castle. Next ...c5 and ...Nc6: the e4 square is yours.',
        } },
      { id: 'stonewall-c4', ch: '2.Bg5, 2.e3 and the Stonewall (2.f4)', name: '2.f4: 5.c4',
        pgn: D4S + ' 5.c4 c5 6.Nc3 Nc6',
        notes: {
          '5.c4': 'White hits d5.',
          '5...c5': 'Hit back at d4.',
          '6.Nc3': 'White develops.',
          '6...Nc6': 'Develop. White\'s centre is under fire: Black is better.',
        } },
      // Chapter 5: other second moves
      { id: 'g3', ch: 'Other second moves', name: '2.g3',
        pgn: '1.d4 d5 2.g3 Bf5 3.Bg2 e6 4.Nf3 Nf6',
        notes: {
          '2.g3': 'A fianchetto without c4.',
          '2...Bf5': 'The bishop comes out before ...e6, as in the Slav.',
          '3.Bg2': 'White completes the fianchetto.',
          '3...e6': 'Solid.',
          '4.Nf3': 'White develops.',
          '4...Nf6': 'Develop. Next ...Be7, ...O-O and ...c5.',
        } },
      { id: 'g3-c4', ch: 'Other second moves', name: '2.g3 with c4',
        pgn: '1.d4 d5 2.g3 Bf5 3.Bg2 e6 4.c4 c6 5.Nc3 Nf6',
        notes: {
          '4.c4': 'White hits d5.',
          '4...c6': 'Hold d5 with a Slav structure.',
          '5.Nc3': 'White develops.',
          '5...Nf6': 'Develop. Next ...Nbd7 and ...Be7.',
        } },
      { id: 'c3', ch: 'Other second moves', name: '2.c3 and Bf4',
        pgn: '1.d4 d5 2.c3 Nf6 3.Bf4 Bf5 4.e3 e6 5.Qb3 Qc8',
        notes: {
          '2.c3': 'White prepares Bf4 and Qb3.',
          '2...Nf6': 'Develop.',
          '3.Bf4': 'A London setup.',
          '3...Bf5': 'Copy White\'s bishop.',
          '4.e3': 'White supports d4.',
          '4...e6': 'Solid.',
          '5.Qb3': 'White hits b7.',
          '5...Qc8': 'Guard b7. Next ...c5 and ...Nc6.',
        } },
      { id: 'c3-bg5', ch: 'Other second moves', name: '2.c3 and Bg5',
        pgn: '1.d4 d5 2.c3 Nf6 3.Bg5 c5 4.e3 Qb6 5.Qb3 Nc6',
        notes: {
          '3.Bg5': 'The bishop pins the knight.',
          '3...c5': 'Hit d4.',
          '4.e3': 'White supports d4.',
          '4...Qb6': 'Hit b2, which the bishop left behind.',
          '5.Qb3': 'White guards b2 and offers a trade.',
          '5...Nc6': 'Develop. Next ...Bf5 or ...c4.',
        } },
      { id: 'nd2', ch: 'Other second moves', name: '2.Nd2',
        pgn: '1.d4 d5 2.Nd2 Bf5',
        notes: {
          '2.Nd2': 'A slow knight move, often heading for a London or a Colle.',
          '2...Bf5': 'Bishop out first: Black develops easily.',
        } },
      { id: 'qd3', ch: 'Other second moves', name: '2.Qd3',
        pgn: '1.d4 d5 2.Qd3 Nf6',
        notes: {
          '2.Qd3': 'White plans e4.',
          '2...Nf6': 'Develop and stop e4.',
        } },
      { id: 'h3', ch: 'Other second moves', name: '2.h3',
        pgn: '1.d4 d5 2.h3 Nf6',
        notes: {
          '2.h3': 'A waiting move that keeps your bishop off g4.',
          '2...Nf6': 'Develop: next ...Bf5 or ...c5.',
        } },
      { id: 'a3', ch: 'Other second moves', name: '2.a3',
        pgn: '1.d4 d5 2.a3 Nf6',
        notes: {
          '2.a3': 'A waiting move.',
          '2...Nf6': 'Develop and take your time.',
        } },
      { id: 'b3', ch: 'Other second moves', name: '2.b3',
        pgn: '1.d4 d5 2.b3 Nf6',
        notes: {
          '2.b3': 'White plans Bb2.',
          '2...Nf6': 'Develop: next ...c5 against the d4 pawn.',
        } },
      { id: 'f3', ch: 'Other second moves', name: '2.f3',
        pgn: '1.d4 d5 2.f3 Nf6 3.e4 dxe4 4.Nc3 Bf5',
        notes: {
          '2.f3': 'White wants e4.',
          '2...Nf6': 'Develop and watch e4.',
          '3.e4': 'A Blackmar-Diemer by another move order.',
          '3...dxe4': 'Take the pawn.',
          '4.Nc3': 'Now the usual gambit position.',
          '4...Bf5': 'Same as the Blackmar-Diemer main line.',
        } },
      { id: 'g4', ch: 'Other second moves', name: '2.g4',
        pgn: '1.d4 d5 2.g4 Bxg4',
        notes: {
          '2.g4': 'A pawn sacrifice.',
          '2...Bxg4': 'Take it: White has little for the pawn.',
        } },
      { id: 'h4', ch: 'Other second moves', name: '2.h4',
        pgn: '1.d4 d5 2.h4 c5',
        notes: {
          '2.h4': 'An odd flank move.',
          '2...c5': 'Hit d4 at once.',
        } },
      { id: 'a4', ch: 'Other second moves', name: '2.a4',
        pgn: '1.d4 d5 2.a4 Bf5',
        notes: {
          '2.a4': 'A waiting move.',
          '2...Bf5': 'Bishop out before ...e6.',
        } },
      { id: 'b4', ch: 'Other second moves', name: '2.b4',
        pgn: '1.d4 d5 2.b4 e5',
        notes: {
          '2.b4': 'A loose pawn on b4.',
          '2...e5': 'Take the centre: d4 is hit and ...Bxb4+ is ready.',
        } },
      { id: 'nh3', ch: 'Other second moves', name: '2.Nh3',
        pgn: '1.d4 d5 2.Nh3 Nf6',
        notes: {
          '2.Nh3': 'The knight heads for f4.',
          '2...Nf6': 'Develop.',
        } },
      { id: 'na3', ch: 'Other second moves', name: '2.Na3',
        pgn: '1.d4 d5 2.Na3 Nf6',
        notes: {
          '2.Na3': 'The knight heads for b5 or c2.',
          '2...Nf6': 'Develop.',
        } },
      { id: 'bd2', ch: 'Other second moves', name: '2.Bd2',
        pgn: '1.d4 d5 2.Bd2 Nf6',
        notes: {
          '2.Bd2': 'A passive bishop move.',
          '2...Nf6': 'Develop: next ...c5.',
        } },
      { id: 'be3', ch: 'Other second moves', name: '2.Be3',
        pgn: '1.d4 d5 2.Be3 Nf6',
        notes: {
          '2.Be3': 'The bishop blocks the e-pawn.',
          '2...Nf6': 'Develop: next ...Bf5.',
        } },
      { id: 'bh6', ch: 'Other second moves', name: '2.Bh6?',
        pgn: '1.d4 d5 2.Bh6 Nxh6',
        notes: {
          '2.Bh6': 'A blunder: the bishop can simply be taken.',
          '2...Nxh6': 'Take the free bishop with the knight.',
        } },
      { id: 'qd2', ch: 'Other second moves', name: '2.Qd2',
        pgn: '1.d4 d5 2.Qd2 Nf6',
        notes: {
          '2.Qd2': 'The queen blocks the c1 bishop.',
          '2...Nf6': 'Develop.',
        } },
      { id: 'kd2', ch: 'Other second moves', name: '2.Kd2?!',
        pgn: '1.d4 d5 2.Kd2 Nf6',
        notes: {
          '2.Kd2': 'A joke move that blocks White\'s own pieces.',
          '2...Nf6': 'Develop: your pieces come out much faster.',
        } },
      // Chapter 6: traps
      { id: 'trap-bdg-bxc3', ch: 'Traps', name: 'Trap: BDG 8.bxc3?? exf5',
        pgn: D4E + ' 6.Qf3 Nxc3 7.Qxf5 e6 8.bxc3 exf5',
        notes: {
          '8.bxc3': 'White takes the knight and forgets the queen is attacked.',
          '8...exf5': 'Take the queen. Black is winning.',
        } },
      { id: 'trap-bdg-g4', ch: 'Traps', name: 'Trap: BDG 6.g4? and 7.gxf5? Qh4+',
        pgn: D4E + ' 6.g4 e6 7.gxf5 Qh4+ 8.Ke2 Qf2+ 9.Kd3 Nc5+ 10.Kc4 Nc6',
        notes: {
          '6.g4': 'White chases the bishop, but it loosens the king.',
          '6...e6': 'Let White take the bishop: the check on h4 is coming.',
          '7.gxf5': 'White takes the bishop.',
          '7...Qh4+': 'Check: the king has to walk.',
          '8.Ke2': 'The only move.',
          '8...Qf2+': 'Keep checking.',
          '9.Kd3': 'Forced again.',
          '9...Nc5+': 'Another check, gaining time.',
          '10.Kc4': 'The king runs to the queenside.',
          '10...Nc6': 'Bring the last pieces in: ...b5+ or ...Qxf5 follows. Black is winning.',
        } },
      { id: 'trap-bdg-nge2', ch: 'Traps', name: 'Trap: BDG 6.Nge2? e5',
        pgn: D4E + ' 6.Nge2 e5 7.dxe5 Qxd1+ 8.Nxd1 Nc6',
        notes: {
          '6.Nge2': 'Natural, but now the d4 pawn and the e4 knight are short of guards.',
          '6...e5': 'Strike at d4: the queens face each other on the d-file.',
          '7.dxe5': 'White takes.',
          '7...Qxd1+': 'Trade queens.',
          '8.Nxd1': 'White takes back.',
          '8...Nc6': 'Develop: ...Bb4+ and ...Nxe5 follow. Black is a pawn up with the better game.',
        } },
      { id: 'trap-bdg-qh4', ch: 'Traps', name: 'Trap: 3.f3 e5 4.fxe4? Qh4+',
        pgn: '1.d4 d5 2.e4 dxe4 3.f3 e5 4.fxe4 Qh4+ 5.g3 Qxe4+',
        notes: {
          '4.fxe4': 'White takes the pawn and opens the e1-h4 diagonal.',
          '4...Qh4+': 'Check, hitting e4.',
          '5.g3': 'White blocks.',
          '5...Qxe4+': 'Win e4 with check, and the h1 rook falls next. Black is winning.',
        } },
      { id: 'trap-job-qf3', ch: 'Traps', name: 'Trap: Jobava 7.Qf3? Bxc2',
        pgn: D4M + ' 6.Ne5 Nbd7 7.Qf3 Bxc2 8.Rc1 Bf5',
        notes: {
          '7.Qf3': 'The queen comes out, leaving c2 loose.',
          '7...Bxc2': 'Take the free pawn.',
          '8.Rc1': 'White hits the bishop.',
          '8...Bf5': 'Back home, a pawn up. Black is clearly better.',
        } },
      { id: 'trap-ver-ne4', ch: 'Traps', name: 'Trap: Veresov 6.Ne4? Nxe4',
        pgn: D4V + ' 4.Bh4 c5 5.dxc5 d4 6.Ne4 Nxe4',
        notes: {
          '6.Ne4': 'The knight jumps forward, but nothing defends it.',
          '6...Nxe4': 'Take it. Your e7 pawn shields the queen from the h4 bishop: White is a piece down.',
        } },
    ],
  };

  // Vs 1.d4 sidelines decision tree: White's choice, then your reply
  VSD4.tree = { q: 'You answer 1.d4 with 1...d5. White avoids 2.c4, 2.Bf4 and 2.Nf3. What does White play?', opts: [
    opt('2.Nc3 (Jobava or Veresov)', '1.d4 d5 2.Nc3', 'Nf6', 'Develop and watch e4.', 'jobava', { q: 'White\'s third move?', opts: [
      opt('3.Bf4, the Jobava London', '1.d4 d5 2.Nc3 Nf6 3.Bf4', 'Bf5', 'Copy White\'s bishop.', 'jobava', { q: 'White\'s fourth move?', opts: [
        opt('4.Nf3', D4J + ' 4.Nf3', 'e6', 'Solid: open the f8 bishop.', 'jobava', { q: 'White\'s fifth move?', opts: [
          opt('5.e3', D4J + ' 4.Nf3 e6 5.e3', 'Bd6', 'Offer to trade White\'s best bishop.', 'jobava', { q: 'What does White do about your d6 bishop?', opts: [
            opt('6.Ne5', D4M + ' 6.Ne5', 'Nbd7', 'Challenge the knight at once.', 'jobava', { q: 'White\'s seventh move?', opts: [
              opt('7.Bd3', D4M + ' 6.Ne5 Nbd7 7.Bd3', 'O-O', 'Castle first; the bishop trade can wait.', 'jobava', { q: 'White\'s eighth move?', opts: [
                opt('8.O-O', D4M + ' 6.Ne5 Nbd7 7.Bd3 O-O 8.O-O', 'Bxd3', 'Trade the light bishops, then ...Qe7 and ...c5.', 'jobava'),
                opt('8.g4, attacking', D4M + ' 6.Ne5 Nbd7 7.Bd3 O-O 8.g4', 'Bxd3', 'Trade first, then hit back with ...c5.', 'job-g4'),
              ] }),
              opt('7.Nb5', D4M + ' 6.Ne5 Nbd7 7.Nb5', 'Bxe5', 'Take the knight before White takes your bishop.', 'job-7nb5'),
              opt('7.Qf3? (c2 hangs)', D4M + ' 6.Ne5 Nbd7 7.Qf3', 'Bxc2', 'Take the free pawn.', 'trap-job-qf3'),
            ] }),
            opt('6.Nb5', D4M + ' 6.Nb5', 'Bxf4', 'Trade on f4 so the knight finds nothing on d6.', 'job-6nb5'),
            opt('6.Bxd6', D4M + ' 6.Bxd6', 'cxd6', 'Take toward the centre: the c-file opens.', 'job-bxd6'),
            opt('6.Bd3', D4M + ' 6.Bd3', 'Bxd3', 'Take White\'s attacking bishop.', 'job-bd3'),
          ] }),
          opt('5.Nb5', D4J + ' 4.Nf3 e6 5.Nb5', 'Na6', 'Guard c7.', 'job-5nb5'),
        ] }),
        opt('4.Nb5', D4J + ' 4.Nb5', 'Na6', 'Guard c7, then ...c6 kicks the knight.', 'job-4nb5'),
        opt('4.f3, planning g4', D4J + ' 4.f3', 'e6', 'Solid: the bishop can drop back to g6.', 'job-f3'),
        opt('4.e3', D4J + ' 4.e3', 'e6', 'Solid. After Bd3, trade and hit d4 with ...c5.', 'job-e3'),
      ] }),
      opt('3.Bg5, the Veresov', '1.d4 d5 2.Nc3 Nf6 3.Bg5', 'h6', 'Ask the bishop.', 'veresov', { q: 'Where does the bishop go?', opts: [
        opt('4.Bxf6', D4V + ' 4.Bxf6', 'exf6', 'Take with the e-pawn: the bishop pair is yours.', 'veresov', { q: 'White\'s fifth move?', opts: [
          opt('5.Nf3', D4V + ' 4.Bxf6 exf6 5.Nf3', 'c6', 'Make d5 secure.', 'veresov', { q: 'White\'s sixth move?', opts: [
            opt('6.e3', D4V + ' 4.Bxf6 exf6 5.Nf3 c6 6.e3', 'Bd6', 'Develop, castle, then ...f5.', 'veresov'),
            opt('6.e4', D4V + ' 4.Bxf6 exf6 5.Nf3 c6 6.e4', 'Bb4', 'Pin the knight and hit e4.', 'ver-e4'),
          ] }),
          opt('5.e4', D4V + ' 4.Bxf6 exf6 5.e4', 'Bb4', 'Pin the knight: d5 and e4 lose a guard.', 'ver-5e4'),
        ] }),
        opt('4.Bh4', D4V + ' 4.Bh4', 'c5', 'Hit d4 while the bishop is away.', 'ver-bh4', { q: 'White\'s fifth move?', opts: [
          opt('5.e3', D4V + ' 4.Bh4 c5 5.e3', 'cxd4', 'Exchange, then ...Nc6 and ...Bg4 against d4.', 'ver-bh4'),
          opt('5.dxc5', D4V + ' 4.Bh4 c5 5.dxc5', 'd4', 'Gain space with a hit on the knight.', 'ver-dxc5', { q: 'Where does the knight go?', opts: [
            opt('6.Nb1', D4V + ' 4.Bh4 c5 5.dxc5 d4 6.Nb1', 'Nc6', 'Develop; ...Qa5+ wins c5 back.', 'ver-dxc5'),
            opt('6.Ne4?', D4V + ' 4.Bh4 c5 5.dxc5 d4 6.Ne4', 'Nxe4', 'A free knight: e7 shields your queen.', 'trap-ver-ne4'),
          ] }),
        ] }),
        opt('4.Bf4', D4V + ' 4.Bf4', 'c5', 'Hit d4, then ...a6 and ...e6.', 'ver-bf4'),
      ] }),
      opt('3.Nf3', '1.d4 d5 2.Nc3 Nf6 3.Nf3', 'e6', 'Solid; after 4.Bf4, ...c5 and ...a6.', 'nc3-nf3'),
      opt('3.e4, a Blackmar-Diemer', '1.d4 d5 2.Nc3 Nf6 3.e4', 'dxe4', 'Take the gambit pawn.', 'bdg-nc3'),
      opt('3.f3', '1.d4 d5 2.Nc3 Nf6 3.f3', 'c5', 'Hit d4: f3 did nothing for the centre.', 'nc3-f3'),
    ] }),
    opt('2.e4, the Blackmar-Diemer Gambit', '1.d4 d5 2.e4', 'dxe4', 'Take the pawn.', 'bdg', { q: 'White\'s third move?', opts: [
      opt('3.Nc3', '1.d4 d5 2.e4 dxe4 3.Nc3', 'Nf6', 'Defend e4 and develop.', 'bdg', { q: 'White plays 4.f3. Now?', opts: [
        opt('4.f3', '1.d4 d5 2.e4 dxe4 3.Nc3 Nf6 4.f3', 'Bf5', 'Develop with an eye on e4.', 'bdg', { q: 'White\'s fifth move?', opts: [
          opt('5.fxe4', D4B + ' 5.fxe4', 'Nxe4', 'Take back: you are still a pawn up.', 'bdg', { q: 'White\'s sixth move?', opts: [
            opt('6.Qf3', D4E + ' 6.Qf3', 'Nxc3', 'Trade the knight before it is lost.', 'bdg', { q: 'How does White take back?', opts: [
              opt('7.Qxf5', D4E + ' 6.Qf3 Nxc3 7.Qxf5', 'e6', 'Hit the queen; the c3 knight escapes next.', 'bdg', { q: 'White\'s eighth move?', opts: [
                opt('8.Qh3', D4E + ' 6.Qf3 Nxc3 7.Qxf5 e6 8.Qh3', 'Nd5', 'Back to the centre, a pawn up.', 'bdg'),
                opt('8.bxc3??', D4E + ' 6.Qf3 Nxc3 7.Qxf5 e6 8.bxc3', 'exf5', 'Take the queen.', 'trap-bdg-bxc3'),
              ] }),
              opt('7.bxc3', D4E + ' 6.Qf3 Nxc3 7.bxc3', 'e6', 'Guard the f5 bishop; meet Qxb7 with ...Nd7 and ...Rb8.', 'bdg-bxc3'),
            ] }),
            opt('6.Nxe4', D4E + ' 6.Nxe4', 'Bxe4', 'A clean pawn up.', 'bdg-nxe4'),
            opt('6.Nf3', D4E + ' 6.Nf3', 'Nxc3', 'Trade knights, then ...e6 and ...Bxd3.', 'bdg-nf3'),
            opt('6.g4?', D4E + ' 6.g4', 'e6', 'Let White take the bishop: ...Qh4+ is coming.', 'trap-bdg-g4'),
            opt('6.Nge2?', D4E + ' 6.Nge2', 'e5', 'Strike at d4 down the open d-file.', 'trap-bdg-nge2'),
          ] }),
          opt('5.g4', D4B + ' 5.g4', 'Bg6', 'Step back; ...Nd5 comes next.', 'bdg-g4'),
          opt('5.Bc4', D4B + ' 5.Bc4', 'e6', 'Shut the bishop\'s diagonal.', 'bdg-bc4'),
        ] }),
      ] }),
      opt('3.f3', '1.d4 d5 2.e4 dxe4 3.f3', 'e5', 'Strike back in the centre.', 'bdg-3f3', { q: 'White\'s fourth move?', opts: [
        opt('4.dxe5', '1.d4 d5 2.e4 dxe4 3.f3 e5 4.dxe5', 'Qxd1+', 'Trade queens: White\'s king loses castling.', 'bdg-3f3'),
        opt('4.fxe4?', '1.d4 d5 2.e4 dxe4 3.f3 e5 4.fxe4', 'Qh4+', 'Check, then win e4 and the h1 rook.', 'trap-bdg-qh4'),
      ] }),
    ] }),
    opt('2.Bg5', '1.d4 d5 2.Bg5', 'h6', 'Ask the bishop right away.', 'bg5', { q: 'Where does the bishop go?', opts: [
      opt('3.Bh4', '1.d4 d5 2.Bg5 h6 3.Bh4', 'c5', 'Hit d4 while the bishop is far away.', 'bg5', { q: 'White\'s fourth move?', opts: [
        opt('4.e3', '1.d4 d5 2.Bg5 h6 3.Bh4 c5 4.e3', 'cxd4', 'Exchange, then ...Qb6 hits b2.', 'bg5'),
        opt('4.dxc5', '1.d4 d5 2.Bg5 h6 3.Bh4 c5 4.dxc5', 'g5', 'Gain time on the bishop, then ...Bg7.', 'bg5-dxc5'),
      ] }),
      opt('3.Bf4', '1.d4 d5 2.Bg5 h6 3.Bf4', 'c5', 'A London with ...h6 for free: hit d4.', 'bg5-bf4'),
    ] }),
    opt('2.e3 (Colle or Stonewall)', '1.d4 d5 2.e3', 'Nf6', 'Develop and keep your options open.', 'colle', { q: 'White plays 3.Bd3. Now?', opts: [
      opt('3.Bd3', '1.d4 d5 2.e3 Nf6 3.Bd3', 'c5', 'Hit the centre.', 'colle', { q: 'White\'s fourth move?', opts: [
        opt('4.c3', D4C + ' 4.c3', 'Nc6', 'More pressure on d4.', 'colle', { q: 'White\'s fifth move?', opts: [
          opt('5.f4, the Stonewall Attack', D4C + ' 4.c3 Nc6 5.f4', 'Bg4', 'Develop with a hit on the queen.', 'colle'),
          opt('5.Nd2', D4C + ' 4.c3 Nc6 5.Nd2', 'e5', 'Strike in the centre.', 'colle-nd2'),
        ] }),
        opt('4.dxc5', D4C + ' 4.dxc5', 'e6', 'Open the bishop to take back.', 'e3-dxc5'),
      ] }),
    ] }),
    opt('2.f4, the Stonewall', '1.d4 d5 2.f4', 'Nf6', 'Develop; ...Bf5 comes next.', 'stonewall', { q: 'White plays 3.Nf3 Bf5 4.e3 e6. Then?', opts: [
      opt('5.Bd3', D4S + ' 5.Bd3', 'Be7', 'Develop and castle; ...c5 later.', 'stonewall'),
      opt('5.c4', D4S + ' 5.c4', 'c5', 'Hit back at d4.', 'stonewall-c4'),
    ] }),
    opt('2.g3', '1.d4 d5 2.g3', 'Bf5', 'Bishop out before ...e6.', 'g3', { q: 'White plays 3.Bg2 e6. Then?', opts: [
      opt('4.Nf3', '1.d4 d5 2.g3 Bf5 3.Bg2 e6 4.Nf3', 'Nf6', 'Develop; ...Be7 and ...c5 next.', 'g3'),
      opt('4.c4', '1.d4 d5 2.g3 Bf5 3.Bg2 e6 4.c4', 'c6', 'Hold d5 with a Slav structure.', 'g3-c4'),
    ] }),
    opt('2.c3', '1.d4 d5 2.c3', 'Nf6', 'Develop.', 'c3', { q: 'White\'s third move?', opts: [
      opt('3.Bf4', '1.d4 d5 2.c3 Nf6 3.Bf4', 'Bf5', 'Copy the bishop; meet Qb3 with ...Qc8.', 'c3'),
      opt('3.Bg5', '1.d4 d5 2.c3 Nf6 3.Bg5', 'c5', 'Hit d4, then ...Qb6.', 'c3-bg5'),
    ] }),
    opt('2.f3', '1.d4 d5 2.f3', 'Nf6', 'Develop; 3.e4 dxe4 4.Nc3 Bf5 is the Blackmar-Diemer.', 'f3'),
    opt('2.Nd2', '1.d4 d5 2.Nd2', 'Bf5', 'Bishop out first.', 'nd2'),
    opt('2.g4 (a gambit)', '1.d4 d5 2.g4', 'Bxg4', 'Take the pawn.', 'g4'),
    opt('2.b4', '1.d4 d5 2.b4', 'e5', 'Take the centre; ...Bxb4+ is ready.', 'b4'),
    opt('2.h4', '1.d4 d5 2.h4', 'c5', 'Hit d4 at once.', 'h4'),
    opt('2.a4', '1.d4 d5 2.a4', 'Bf5', 'Bishop out before ...e6.', 'a4'),
    opt('2.Qd3', '1.d4 d5 2.Qd3', 'Nf6', 'Develop and stop e4.', 'qd3'),
    opt('2.h3', '1.d4 d5 2.h3', 'Nf6', 'Develop.', 'h3'),
    opt('2.a3', '1.d4 d5 2.a3', 'Nf6', 'Develop.', 'a3'),
    opt('2.b3', '1.d4 d5 2.b3', 'Nf6', 'Develop; ...c5 next.', 'b3'),
    opt('2.Nh3', '1.d4 d5 2.Nh3', 'Nf6', 'Develop.', 'nh3'),
    opt('2.Na3', '1.d4 d5 2.Na3', 'Nf6', 'Develop.', 'na3'),
    opt('2.Bd2', '1.d4 d5 2.Bd2', 'Nf6', 'Develop; ...c5 next.', 'bd2'),
    opt('2.Be3', '1.d4 d5 2.Be3', 'Nf6', 'Develop; ...Bf5 next.', 'be3'),
    opt('2.Qd2', '1.d4 d5 2.Qd2', 'Nf6', 'Develop.', 'qd2'),
    opt('2.Kd2?!', '1.d4 d5 2.Kd2', 'Nf6', 'Develop.', 'kd2'),
    opt('2.Bh6?', '1.d4 d5 2.Bh6', 'Nxh6', 'Take the free bishop.', 'bh6'),
  ] };
  VSD4.rules = [
    ['If White\'s bishop comes to f4', 'Copy it with ...Bf5, then ...e6 and ...Bd6 to offer a trade. Against Nb5, guard c7 with ...Na6 and kick the knight with ...c6.'],
    ['If White\'s bishop comes to g5', 'Ask it with ...h6. If it takes on f6, take back toward the centre (...exf6 in the Veresov) and enjoy the bishop pair.'],
    ['Against the Blackmar-Diemer', 'Take on e4, develop with ...Nf6 and ...Bf5, and trade pieces. Watch for Qf3 and g4: ...e6 and ...Qh4+ punish a loose king.'],
    ['Against slow setups (e3, c3, f4)', 'Hit d4 with ...c5 and ...Nc6, and bring the c8 bishop out before ...e6. If b2 has no guard, ...Qb6.'],
    ['If White moves the queen early', 'Look for loose pawns behind it: c2 after Qf3 in the Jobava, b2 after the bishop leaves c1.'],
  ];

  const VSNF3 = {
    id: 'vsnf3', name: 'Vs 1.Nf3 (Reti and King\'s Indian Attack)', color: 'b', sig: ['d5', 'Nf6'],
    match: ['1.Nf3'],
    tag: 'Black against 1.Nf3: 1...d5, then ...c6 and ...Bg4 against the King\'s Indian Attack, your Slav against c4 and d4.',
    intro: 'Answer 1.Nf3 with 1...d5, as in all your openings. Against the King\'s Indian Attack (g3, Bg2, O-O, d3, Nbd2 and e4) build a solid wall with ...Nf6, ...c6, ...Bg4, ...e6 and ...Be7, castle, and when White pushes e5, put the knight on d7 and hit back with ...c5 and ...Nc6 on the queenside. Against 2.c4 back up d5 with 2...c6: you get the Slav and Caro-Kann structures you know, and you can take on c4 when White is slow to win it back. When White plays d4, it is simply your Slav or Beat the London. Quiet moves like 2.b3, 2.e3, 2.d3 and 2.c3 get the bishop out to f5 or g4 before ...e6, and an early knight on c3 is met by ...d4 when White has not played d4. The last chapter shows the common traps: the 2.e4 gambit, knights that wander into the centre too soon, and a London that forgets b2.',
    ideas: [
      ['1...d5 and ...c6', 'Your usual centre: d5 backed up by ...c6, exactly as in the Slav and Caro-Kann.'],
      ['Pin with ...Bg4', 'Against the fianchetto the bishop goes to g4, outside the pawn chain. After h3 keep the pin with ...Bh5, or take on f3 to spoil White\'s plan.'],
      ['If White pushes e5', 'The knight goes to d7, then ...c5 and ...Nc6: you attack on the queenside while White\'s kingside attack is still slow.'],
      ['If White plays d4, it is a Slav', '2.d4 Nf6 3.c4 c6 is your Slav; 3.Bf4 c5 is Beat the London.'],
      ['...d4 against Nc3', 'When White\'s knight comes to c3 before d4 is played, ...d4 kicks it and takes space.'],
    ],
    lines: [
      { id: 'kia', ch: 'King\'s Indian Attack (g3, d3, e4)', name: 'Main line: 8.h3 Bh5 9.Re1 and e5',
        pgn: '1.Nf3 d5 2.g3 Nf6 3.Bg2 c6 4.O-O Bg4 5.d3 e6 6.Nbd2 Be7 7.e4 O-O 8.h3 Bh5 9.Re1 h6 10.e5 Nfd7 11.g4 Bg6 12.Nf1 c5 13.N3h2 Nc6',
        notes: {
          '1.Nf3': 'The Reti: White develops first and keeps the choice of pawn moves open.',
          '1...d5': 'Take the centre, as in all your openings.',
          '2.g3': 'White wants a fianchetto: the King\'s Indian Attack or the Reti.',
          '2...Nf6': 'Develop and guard d5.',
          '3.Bg2': 'The bishop aims at d5 and the long diagonal.',
          '3...c6': 'Back up d5 and blunt the g2 bishop: your Slav and Caro-Kann wall.',
          '4.O-O': 'Castle.',
          '4...Bg4': 'Pin the knight: the bishop gets out before ...e6 shuts it in.',
          '5.d3': 'The King\'s Indian Attack: d3, Nbd2 and e4 come next.',
          '5...e6': 'Solid: back up d5 and open the way for the dark bishop.',
          '6.Nbd2': 'White prepares e4.',
          '6...Be7': 'Develop and get ready to castle.',
          '7.e4': 'White strikes in the centre.',
          '7...O-O': 'Castle first; your king is safe and the centre holds.',
          '8.h3': 'White asks the bishop.',
          '8...Bh5': 'Keep the pin: the knight on f3 stays tied down.',
          '9.Re1': 'The rook backs up e4 and e5.',
          '9...h6': 'A small escape square for your king, and Ng5 is ruled out.',
          '10.e5': 'White grabs space and kicks your knight.',
          '10...Nfd7': 'The knight steps back to d7, ready to support ...c5.',
          '11.g4': 'White chases the bishop.',
          '11...Bg6': 'It goes to g6, where it eyes d3 and stays safe.',
          '12.Nf1': 'The knight heads for the kingside.',
          '12...c5': 'Your plan: hit the centre and open the queenside.',
          '13.N3h2': 'White prepares f4.',
          '13...Nc6': 'Develop and add pressure on e5 and d4. Next ...Qb6 or ...b5.'
        } },
      { id: 'kia-e5', ch: 'King\'s Indian Attack (g3, d3, e4)', name: '8.e5: the knight goes to d7',
        pgn: '1.Nf3 d5 2.g3 Nf6 3.Bg2 c6 4.O-O Bg4 5.d3 e6 6.Nbd2 Be7 7.e4 O-O 8.e5 Nfd7 9.h3 Bh5 10.g4 Bg6 11.Nh2 c5 12.f4 h6 13.Ndf3 Nc6',
        notes: {
          '8.e5': 'Too early: it gives you a target and a free hand on the queenside.',
          '8...Nfd7': 'Step back to d7, ready for ...c5.',
          '9.h3': 'White asks the bishop.',
          '9...Bh5': 'Keep the pin.',
          '10.g4': 'White chases it.',
          '10...Bg6': 'The bishop is safe on g6.',
          '11.Nh2': 'White prepares f4 and f5.',
          '11...c5': 'Hit the centre: queenside play is faster than White\'s attack.',
          '12.f4': 'White threatens f5.',
          '12...h6': 'Give your bishop the h7 square, so f5 can be met by ...Bh7.',
          '13.Ndf3': 'White brings the other knight.',
          '13...Nc6': 'Develop and hit e5 and d4. Your pieces are ready for ...Qb6 and ...c4.'
        } },
      { id: 'kia-qe1', ch: 'King\'s Indian Attack (g3, d3, e4)', name: '8.Qe1 and Nh4',
        pgn: '1.Nf3 d5 2.g3 Nf6 3.Bg2 c6 4.O-O Bg4 5.d3 e6 6.Nbd2 Be7 7.e4 O-O 8.Qe1 Bh5 9.Nh4 dxe4 10.dxe4 Nfd7 11.f4 Bxh4 12.gxh4 c5',
        notes: {
          '8.Qe1': 'White unpins the knight and prepares e5 or Nh4 and f4.',
          '8...Bh5': 'Keep the bishop on the h5-d1 diagonal.',
          '9.Nh4': 'The knight makes way for f4.',
          '9...dxe4': 'Open the d-file before White pushes e5.',
          '10.dxe4': 'Take back.',
          '10...Nfd7': 'Free the bishop to look at h4 and get ready for ...c5 and ...Nc6.',
          '11.f4': 'White goes for the attack.',
          '11...Bxh4': 'Take the knight: White\'s kingside pawns get broken.',
          '12.gxh4': 'Take back.',
          '12...c5': 'Hit the centre and bring the knights to c6 and d4. White\'s king is open.'
        } },
      { id: 'kia-qe2', ch: 'King\'s Indian Attack (g3, d3, e4)', name: '7.h3 and 9.Qe2',
        pgn: '1.Nf3 d5 2.g3 Nf6 3.Bg2 c6 4.O-O Bg4 5.d3 e6 6.Nbd2 Be7 7.h3 Bh5 8.e4 O-O 9.Qe2 Nfd7 10.e5 Qc7 11.Re1 c5',
        notes: {
          '7.h3': 'White asks the bishop before e4.',
          '7...Bh5': 'Keep the pin.',
          '8.e4': 'The centre push.',
          '8...O-O': 'Castle.',
          '9.Qe2': 'The queen backs up e4 and unpins along the diagonal.',
          '9...Nfd7': 'Make room for the bishop to trade on f3 or go to g6, and get ready for ...e5 or ...c5.',
          '10.e5': 'White grabs space.',
          '10...Qc7': 'Hit e5 at once.',
          '11.Re1': 'White defends e5.',
          '11...c5': 'Hit the centre and start your queenside play with ...Nc6.'
        } },
      { id: 'kia-nc3', ch: 'King\'s Indian Attack (g3, d3, e4)', name: '6.h3 Bh5 7.Nc3',
        pgn: '1.Nf3 d5 2.g3 Nf6 3.Bg2 c6 4.O-O Bg4 5.d3 e6 6.h3 Bh5 7.Nc3 Nbd7 8.Qe1 Be7 9.e4 dxe4 10.dxe4 O-O 11.Nd2 e5 12.f4 exf4 13.gxf4 Re8',
        notes: {
          '6.h3': 'White asks the bishop at once.',
          '6...Bh5': 'Keep the pin.',
          '7.Nc3': 'Develop, aiming for e4.',
          '7...Nbd7': 'Develop and support e5.',
          '8.Qe1': 'White prepares e4.',
          '8...Be7': 'Develop and castle next.',
          '9.e4': 'The centre push.',
          '9...dxe4': 'Take: the d-file opens and e4 can be blocked.',
          '10.dxe4': 'Take back.',
          '10...O-O': 'Castle.',
          '11.Nd2': 'White plans f4.',
          '11...e5': 'Claim your share of the centre before f4 comes.',
          '12.f4': 'White goes for it.',
          '12...exf4': 'Take: White\'s pawns get loose.',
          '13.gxf4': 'Take back.',
          '13...Re8': 'The rook hits the open e-file and e4. White\'s king has lost its cover.'
        } },
      { id: 'kia-g4', ch: 'King\'s Indian Attack (g3, d3, e4)', name: '4.d3 Bg4 5.Nbd2: White chases with g4',
        pgn: '1.Nf3 d5 2.g3 Nf6 3.Bg2 c6 4.d3 Bg4 5.Nbd2 e6 6.h3 Bh5 7.g4 Bg6 8.Nh4 Nbd7 9.Nxg6 hxg6 10.O-O Bd6 11.e4 dxe4 12.dxe4 Qc7',
        notes: {
          '4.d3': 'White keeps castling for later.',
          '4...Bg4': 'Pin the knight, as against castling.',
          '5.Nbd2': 'White prepares e4.',
          '5...e6': 'Solid.',
          '6.h3': 'White asks the bishop.',
          '6...Bh5': 'Keep the pin.',
          '7.g4': 'White chases it.',
          '7...Bg6': 'Step back; it stays on the good diagonal.',
          '8.Nh4': 'White hits the bishop again.',
          '8...Nbd7': 'Develop: if White takes on g6, you open the h-file.',
          '9.Nxg6': 'White takes the bishop.',
          '9...hxg6': 'Take back towards the centre: your rook gets the h-file and h3 is a target.',
          '10.O-O': 'Castle.',
          '10...Bd6': 'Active bishop, aiming at the kingside.',
          '11.e4': 'White strikes in the centre.',
          '11...dxe4': 'Take and open the d-file.',
          '12.dxe4': 'Take back.',
          '12...Qc7': 'Connect your pieces. ...e5 and ...O-O-O or ...O-O follow; the h-file is yours.'
        } },
      { id: 'kia-bxf3', ch: 'King\'s Indian Attack (g3, d3, e4)', name: '4.d3 Bg4 5.h3 Bxf3',
        pgn: '1.Nf3 d5 2.g3 Nf6 3.Bg2 c6 4.d3 Bg4 5.h3 Bxf3 6.Bxf3 e6 7.Bg2 Nbd7 8.O-O Bd6 9.e4 O-O 10.Nc3 dxe4 11.dxe4 Be7 12.Qe2 e5 13.Nd1 Nc5',
        notes: {
          '5.h3': 'White asks the bishop.',
          '5...Bxf3': 'Take: White has not castled, and the bishop on f3 must go back to g2.',
          '6.Bxf3': 'Take back.',
          '6...e6': 'Solid.',
          '7.Bg2': 'The bishop goes back to its diagonal.',
          '7...Nbd7': 'Develop.',
          '8.O-O': 'Castle.',
          '8...Bd6': 'Develop.',
          '9.e4': 'The centre push.',
          '9...O-O': 'Castle.',
          '10.Nc3': 'Develop, hitting d5.',
          '10...dxe4': 'Take and open the d-file.',
          '11.dxe4': 'Take back.',
          '11...Be7': 'Step back so ...e5 can follow without the bishop being in the way.',
          '12.Qe2': 'Develop.',
          '12...e5': 'Your share of the centre.',
          '13.Nd1': 'The knight heads for e3.',
          '13...Nc5': 'The knight heads for e6 and d4. A solid position for you.'
        } },
      { id: 'kia-ne5', ch: 'King\'s Indian Attack (g3, d3, e4)', name: '4.O-O Bg4 5.Ne5',
        pgn: '1.Nf3 d5 2.g3 Nf6 3.Bg2 c6 4.O-O Bg4 5.Ne5 Bf5 6.d3 Nbd7 7.Nxd7 Qxd7 8.Nd2 e5 9.e4 dxe4 10.dxe4 Be6 11.Qe2 Be7',
        notes: {
          '5.Ne5': 'White attacks the bishop.',
          '5...Bf5': 'Step back to f5, out of reach of f3 and h3.',
          '6.d3': 'White prepares e4.',
          '6...Nbd7': 'Challenge the strong knight.',
          '7.Nxd7': 'White trades.',
          '7...Qxd7': 'Take back with the queen.',
          '8.Nd2': 'Develop, aiming at e4.',
          '8...e5': 'Take the centre.',
          '9.e4': 'White hits back.',
          '9...dxe4': 'Take.',
          '10.dxe4': 'Take back.',
          '10...Be6': 'The bishop is safe on e6.',
          '11.Qe2': 'Develop.',
          '11...Be7': 'Develop and castle next. The position is equal and easy to play.'
        } },
      { id: 'kia-h3', ch: 'King\'s Indian Attack (g3, d3, e4)', name: '4.O-O Bg4 5.h3 Bxf3',
        pgn: '1.Nf3 d5 2.g3 Nf6 3.Bg2 c6 4.O-O Bg4 5.h3 Bxf3 6.Bxf3 e5 7.d3 Bc5 8.Nc3 O-O 9.e4 dxe4 10.dxe4 Nbd7',
        notes: {
          '5...Bxf3': 'Take: without the knight White has less control of e5.',
          '6...e5': 'With the knight gone, take the full centre.',
          '7.d3': 'Quiet.',
          '7...Bc5': 'An active bishop, aiming at f2.',
          '8.Nc3': 'Develop.',
          '8...O-O': 'Castle.',
          '9.e4': 'White fixes the centre.',
          '9...dxe4': 'Take: the d-file opens.',
          '10.dxe4': 'Take back.',
          '10...Nbd7': 'Develop. You have a good grip on the dark squares.'
        } },
      { id: 'kia-nc6', ch: 'King\'s Indian Attack (g3, d3, e4)', name: '3.d3: ...Nc6 and ...e5',
        pgn: '1.Nf3 d5 2.g3 Nf6 3.d3 Nc6 4.Bg2 e5 5.O-O Be7 6.Nbd2 O-O 7.e4 dxe4 8.dxe4 Bc5 9.c3 a5 10.Qc2 Qe7 11.Nc4 Rd8',
        notes: {
          '3.d3': 'White plays d3 before Bg2.',
          '3...Nc6': 'Develop, ready for ...e5.',
          '4.Bg2': 'Develop.',
          '4...e5': 'Take the full centre.',
          '5.O-O': 'Castle.',
          '5...Be7': 'Develop and castle next.',
          '6.Nbd2': 'White prepares e4.',
          '6...O-O': 'Castle.',
          '7.e4': 'The centre push.',
          '7...dxe4': 'Take and open the d-file.',
          '8.dxe4': 'Take back.',
          '8...Bc5': 'The bishop is more active on c5, aiming at f2.',
          '9.c3': 'White prepares b4.',
          '9...a5': 'Stop b4.',
          '10.Qc2': 'Develop.',
          '10...Qe7': 'Connect the rooks.',
          '11.Nc4': 'The knight heads for e3.',
          '11...Rd8': 'The rook takes the open file.'
        } },

      { id: 'reti-qc2', ch: 'The Reti: White plays c4', name: '2.c4 c6 3.g3: take on c4',
        pgn: '1.Nf3 d5 2.c4 c6 3.g3 Nf6 4.Bg2 dxc4 5.O-O e6 6.Qc2 b5 7.b3 cxb3 8.axb3 Bb7 9.d4 a5 10.Nc3 Be7 11.Rd1 O-O',
        notes: {
          '2.c4': 'The Reti: White hits d5 from the side.',
          '2...c6': 'Back up d5: your Slav setup, the same as in your English course.',
          '3.g3': 'A fianchetto.',
          '3...Nf6': 'Develop.',
          '4.Bg2': 'Develop.',
          '4...dxc4': 'Take: White must spend time winning the pawn back.',
          '5.O-O': 'Castle.',
          '5...e6': 'Open the bishop and get ready to hold c4 with ...b5.',
          '6.Qc2': 'White hits c4.',
          '6...b5': 'Hold the pawn.',
          '7.b3': 'White attacks your pawn chain.',
          '7...cxb3': 'Take: the a-file opens, but you keep a healthy pawn.',
          '8.axb3': 'Take back.',
          '8...Bb7': 'Develop, backing up c6 and the long diagonal.',
          '9.d4': 'Centre.',
          '9...a5': 'Fix the queenside so b4 is not possible.',
          '10.Nc3': 'Develop.',
          '10...Be7': 'Develop.',
          '11.Rd1': 'The rook backs up d4.',
          '11...O-O': 'Castle. Then ...Na6 and ...Nb4 bring the knight into play.'
        } },
      { id: 'reti-qa4', ch: 'The Reti: White plays c4', name: '4.c4 dxc4 5.Qa4: hold with ...b5',
        pgn: '1.Nf3 d5 2.g3 Nf6 3.Bg2 c6 4.c4 dxc4 5.Qa4 b5 6.Qc2 Bb7 7.O-O e6 8.b3 cxb3 9.axb3 Nbd7',
        notes: {
          '4.c4': 'The Reti with c4: the same position as 2.c4 c6 3.g3 Nf6 4.Bg2.',
          '5.Qa4': 'White wants the pawn back at once.',
          '5...b5': 'Hold the pawn: the queen cannot take on b5 because of ...cxb5.',
          '6.Qc2': 'The queen steps back.',
          '6...Bb7': 'Develop and back up the pawns.',
          '7.O-O': 'Castle.',
          '7...e6': 'Open the dark bishop.',
          '8.b3': 'White attacks the pawn chain.',
          '8...cxb3': 'Take.',
          '9.axb3': 'Take back.',
          '9...Nbd7': 'Develop. You have the better pawns and easy development.'
        } },
      { id: 'reti-b3', ch: 'The Reti: White plays c4', name: '2.c4 c6 3.b3: ...Bg4',
        pgn: '1.Nf3 d5 2.c4 c6 3.b3 Nf6 4.Bb2 Bg4 5.e3 e6 6.h3 Bh5 7.Be2 Nbd7 8.O-O Bd6 9.d3 O-O 10.Nc3 h6',
        notes: {
          '3.b3': 'A double fianchetto setup.',
          '3...Nf6': 'Develop.',
          '4.Bb2': 'Develop.',
          '4...Bg4': 'Pin the knight, outside the pawn chain.',
          '5.e3': 'Quiet.',
          '5...e6': 'Solid.',
          '6.h3': 'White asks the bishop.',
          '6...Bh5': 'Keep the pin.',
          '7.Be2': 'Develop.',
          '7...Nbd7': 'Develop, ready for ...e5.',
          '8.O-O': 'Castle.',
          '8...Bd6': 'Develop, backing up ...e5.',
          '9.d3': 'Quiet.',
          '9...O-O': 'Castle.',
          '10.Nc3': 'Develop.',
          '10...h6': 'A safe square for the king and the bishop. Next ...e5 takes the centre.'
        } },
      { id: 'reti-b3g3', ch: 'The Reti: White plays c4', name: '3.b3 Nf6 4.g3: ...Bf5',
        pgn: '1.Nf3 d5 2.c4 c6 3.b3 Nf6 4.g3 Bf5 5.Bg2 e6 6.O-O Be7 7.Bb2 O-O 8.d3 h6 9.Nbd2 a5',
        notes: {
          '4.g3': 'The double fianchetto.',
          '4...Bf5': 'The bishop comes out before ...e6.',
          '5.Bg2': 'Develop.',
          '5...e6': 'Solid.',
          '6.O-O': 'Castle.',
          '6...Be7': 'Develop.',
          '7.Bb2': 'Develop.',
          '7...O-O': 'Castle.',
          '8.d3': 'Quiet.',
          '8...h6': 'A retreat square for the bishop if White plays Nh4.',
          '9.Nbd2': 'Develop.',
          '9...a5': 'Gain space on the queenside: ...a4 can open the a-file.'
        } },
      { id: 'reti-e3b3', ch: 'The Reti: White plays c4', name: '3.e3 Nf6 4.Nc3 e6 5.b3',
        pgn: '1.Nf3 d5 2.c4 c6 3.e3 Nf6 4.Nc3 e6 5.b3 Bd6 6.Bb2 Nbd7 7.Qc2 O-O 8.Be2 Qe7 9.O-O e5',
        notes: {
          '3.e3': 'Solid.',
          '3...Nf6': 'Develop.',
          '4.Nc3': 'Develop.',
          '4...e6': 'The Semi-Slav setup: ...Nbd7, ...Bd6 and ...e5.',
          '5.b3': 'White keeps d4 back.',
          '5...Bd6': 'Develop, aiming for ...e5.',
          '6.Bb2': 'Develop.',
          '6...Nbd7': 'Develop.',
          '7.Qc2': 'White stops ...e5 for now.',
          '7...O-O': 'Castle.',
          '8.Be2': 'Develop.',
          '8...Qe7': 'Back up ...e5.',
          '9.O-O': 'Castle.',
          '9...e5': 'Take the centre: your pieces are all behind it.'
        } },
      { id: 'reti-meran', ch: 'The Reti: White plays c4', name: '5.d4 Nbd7 6.Bd3: the Meran',
        pgn: '1.Nf3 d5 2.c4 c6 3.e3 Nf6 4.Nc3 e6 5.d4 Nbd7 6.Bd3 dxc4 7.Bxc4 b5 8.Bd3 b4 9.Ne4 Nxe4 10.Bxe4 Bb7 11.O-O Be7',
        notes: {
          '5.d4': 'Now it is a Semi-Slav, as in your Slav course.',
          '5...Nbd7': 'Develop, ready for ...dxc4 and ...b5.',
          '6.Bd3': 'Develop.',
          '6...dxc4': 'Take: the bishop has to move again.',
          '7.Bxc4': 'Take back.',
          '7...b5': 'Gain space with a tempo on the bishop.',
          '8.Bd3': 'The bishop steps back.',
          '8...b4': 'Kick the knight.',
          '9.Ne4': 'The knight jumps to the centre.',
          '9...Nxe4': 'Trade the strong knight.',
          '10.Bxe4': 'Take back.',
          '10...Bb7': 'Develop, backing up ...c5.',
          '11.O-O': 'Castle.',
          '11...Be7': 'Develop and castle next. ...c5 frees your game.'
        } },
      { id: 'reti-exch', ch: 'The Reti: White plays c4', name: '3.cxd5 cxd5 4.g3: ...Nc6 and ...e5',
        pgn: '1.Nf3 d5 2.c4 c6 3.cxd5 cxd5 4.g3 Nc6 5.Bg2 e5 6.O-O Nf6 7.d3 Be7 8.Nc3 O-O',
        notes: {
          '3.cxd5': 'White exchanges.',
          '3...cxd5': 'Take back: a pawn on d5 and the c-file for your rooks.',
          '4.g3': 'A fianchetto without d4.',
          '4...Nc6': 'Develop, ready for ...e5.',
          '5.Bg2': 'Develop.',
          '5...e5': 'White has no d4, so take the full centre.',
          '6.O-O': 'Castle.',
          '6...Nf6': 'Develop, backing up d5.',
          '7.d3': 'Quiet.',
          '7...Be7': 'Develop.',
          '8.Nc3': 'Develop, hitting d5.',
          '8...O-O': 'Castle. Your big centre gives you the easier game.'
        } },
      { id: 'reti-nc3', ch: 'The Reti: White plays c4', name: '3.Nc3 d4 4.Ne4',
        pgn: '1.Nf3 d5 2.c4 c6 3.Nc3 d4 4.Ne4 e5 5.e3 Nf6 6.Nxf6+ Qxf6 7.exd4 exd4 8.Be2 Bf5 9.O-O Bd6',
        notes: {
          '3.Nc3': 'Develop.',
          '3...d4': 'Gain space with a tempo on the knight.',
          '4.Ne4': 'The knight jumps to the centre.',
          '4...e5': 'Take more space.',
          '5.e3': 'White hits d4.',
          '5...Nf6': 'Challenge the knight.',
          '6.Nxf6+': 'White trades.',
          '6...Qxf6': 'Take back with the queen: it develops with a hit on b2.',
          '7.exd4': 'White takes.',
          '7...exd4': 'Take back: the d4 pawn cramps White.',
          '8.Be2': 'Develop.',
          '8...Bf5': 'Develop to a good square.',
          '9.O-O': 'Castle.',
          '9...Bd6': 'Develop and castle next. You have more space.'
        } },
      { id: 'reti-bg4c4', ch: 'The Reti: White plays c4', name: '4.O-O Bg4 5.c4 e6 6.Qb3',
        pgn: '1.Nf3 d5 2.g3 Nf6 3.Bg2 c6 4.O-O Bg4 5.c4 e6 6.Qb3 Qb6 7.d3 Qxb3 8.axb3 Nbd7 9.Nc3 Bxf3 10.Bxf3 Be7',
        notes: {
          '5.c4': 'The Reti: White hits d5.',
          '5...e6': 'Back up d5 and open the bishop.',
          '6.Qb3': 'White hits b7.',
          '6...Qb6': 'Offer a queen trade.',
          '7.d3': 'White allows it.',
          '7...Qxb3': 'Trade queens.',
          '8.axb3': 'Take back.',
          '8...Nbd7': 'Develop.',
          '9.Nc3': 'Develop.',
          '9...Bxf3': 'Trade the bishop for the knight before White plays h3 and gets the two bishops for free.',
          '10.Bxf3': 'Take back.',
          '10...Be7': 'Develop. An even endgame where your pawns are better.'
        } },
      { id: 'reti-bg4cxd5', ch: 'The Reti: White plays c4', name: '5.c4 e6 6.cxd5',
        pgn: '1.Nf3 d5 2.g3 Nf6 3.Bg2 c6 4.O-O Bg4 5.c4 e6 6.cxd5 cxd5 7.d3 Nc6 8.Nc3 Be7 9.h3 Bh5',
        notes: {
          '6.cxd5': 'White exchanges.',
          '6...cxd5': 'Take back with the c-pawn: a strong centre and the c-file.',
          '7.d3': 'Quiet.',
          '7...Nc6': 'Develop.',
          '8.Nc3': 'Develop.',
          '8...Be7': 'Develop.',
          '9.h3': 'White asks the bishop.',
          '9...Bh5': 'Keep the pin. Castle next.'
        } },

      { id: 'd4-slav', ch: '2.d4: your Slav and Beat the London', name: '2.d4 Nf6 3.c4 c6: the Slav main line',
        pgn: '1.Nf3 d5 2.d4 Nf6 3.c4 c6 4.Nc3 dxc4 5.a4 Bf5 6.e3 e6 7.Bxc4 Bb4 8.O-O O-O 9.Qe2 Nbd7 10.e4 Bg6',
        notes: {
          '2.d4': 'A queen\'s pawn game: now your Slav and Beat the London moves apply.',
          '2...Nf6': 'Develop.',
          '3.c4': 'A Queen\'s Gambit.',
          '3...c6': 'The Slav.',
          '4.Nc3': 'Develop.',
          '4...dxc4': 'Take: as in your Slav course.',
          '5.a4': 'White stops ...b5.',
          '5...Bf5': 'The bishop comes out before ...e6.',
          '6.e3': 'White prepares to win back c4.',
          '6...e6': 'Open the dark bishop.',
          '7.Bxc4': 'White wins the pawn back.',
          '7...Bb4': 'Pin the knight, so e4 is harder.',
          '8.O-O': 'Castle.',
          '8...O-O': 'Castle.',
          '9.Qe2': 'White prepares e4.',
          '9...Nbd7': 'Develop, ready for ...e5 or ...c5.',
          '10.e4': 'White takes the centre.',
          '10...Bg6': 'Step back: the bishop is safe and eyes e4.'
        } },
      { id: 'd4-slav-e3', ch: '2.d4: your Slav and Beat the London', name: '3.c4 c6 4.e3 Bf5',
        pgn: '1.Nf3 d5 2.d4 Nf6 3.c4 c6 4.e3 Bf5 5.Nc3 e6 6.Nh4 Bg6 7.Nxg6 hxg6 8.Bd3 dxc4 9.Bxc4 Nbd7',
        notes: {
          '4.e3': 'Solid: White shuts in the dark bishop.',
          '4...Bf5': 'Your light bishop gets out first.',
          '5.Nc3': 'Develop.',
          '5...e6': 'Solid.',
          '6.Nh4': 'White chases the bishop.',
          '6...Bg6': 'Step back, as in your Slav course.',
          '7.Nxg6': 'White takes.',
          '7...hxg6': 'Take back: the h-file opens for your rook.',
          '8.Bd3': 'Develop.',
          '8...dxc4': 'Take, so the bishop has to move again.',
          '9.Bxc4': 'Take back.',
          '9...Nbd7': 'Develop. ...Bd6 and ...Qc7 follow.'
        } },
      { id: 'd4-london', ch: '2.d4: your Slav and Beat the London', name: '3.Bf4: Beat the London with ...Qb6 and ...c4',
        pgn: '1.Nf3 d5 2.d4 Nf6 3.Bf4 c5 4.e3 Nc6 5.c3 Qb6 6.Qb3 c4 7.Qc2 Bf5 8.Qc1 e6 9.Nbd2 Nh5 10.Be5 f6 11.Bg3 g5 12.b3 cxb3',
        notes: {
          '3.Bf4': 'A London.',
          '3...c5': 'Hit the centre, as in Beat the London.',
          '4.e3': 'Solid.',
          '4...Nc6': 'Develop and add pressure on d4.',
          '5.c3': 'White backs up d4.',
          '5...Qb6': 'Hit b2, which the London bishop left behind.',
          '6.Qb3': 'White offers a queen trade.',
          '6...c4': 'Gain space with a tempo on the queen.',
          '7.Qc2': 'The queen steps back.',
          '7...Bf5': 'Develop with a hit on the queen.',
          '8.Qc1': 'The queen steps back again, guarding b2.',
          '8...e6': 'Solid.',
          '9.Nbd2': 'Develop.',
          '9...Nh5': 'Chase the London bishop.',
          '10.Be5': 'The bishop runs.',
          '10...f6': 'Kick it again.',
          '11.Bg3': 'It steps back.',
          '11...g5': 'Gain space, ready for ...Nxg3.',
          '12.b3': 'White attacks your pawn chain.',
          '12...cxb3': 'Take: the a-file opens for your rook.'
        } },
      { id: 'd4-colle', ch: '2.d4: your Slav and Beat the London', name: '3.e3: the Colle',
        pgn: '1.Nf3 d5 2.d4 Nf6 3.e3 e6 4.Bd3 Be7 5.O-O O-O 6.b3 c5 7.Bb2 b6 8.Nbd2 Bb7 9.Ne5 Nc6',
        notes: {
          '3.e3': 'A Colle.',
          '3...e6': 'Solid, as in Beat the London.',
          '4.Bd3': 'Develop.',
          '4...Be7': 'Develop and castle next.',
          '5.O-O': 'Castle.',
          '5...O-O': 'Castle.',
          '6.b3': 'The Colle-Zukertort: White fianchettoes.',
          '6...c5': 'Hit the centre.',
          '7.Bb2': 'Develop.',
          '7...b6': 'Your bishop goes to b7 as well.',
          '8.Nbd2': 'Develop.',
          '8...Bb7': 'Develop.',
          '9.Ne5': 'A strong knight.',
          '9...Nc6': 'Challenge it. The position is level.'
        } },
      { id: 'd4-bg5', ch: '2.d4: your Slav and Beat the London', name: '3.Bg5 Ne4',
        pgn: '1.Nf3 d5 2.d4 Nf6 3.Bg5 Ne4 4.Bf4 c5 5.e3 Qb6 6.Qc1 Nc6 7.dxc5 Qxc5 8.Nbd2 Nxd2 9.Qxd2 f6 10.c3 e5 11.Bg3 Be6',
        notes: {
          '3.Bg5': 'Pin the knight.',
          '3...Ne4': 'Hit the bishop.',
          '4.Bf4': 'It goes to f4, as in a London.',
          '4...c5': 'Hit the centre.',
          '5.e3': 'Solid.',
          '5...Qb6': 'Hit b2.',
          '6.Qc1': 'White guards b2.',
          '6...Nc6': 'Develop and add pressure on d4.',
          '7.dxc5': 'White takes.',
          '7...Qxc5': 'Take back.',
          '8.Nbd2': 'Develop.',
          '8...Nxd2': 'Trade knights.',
          '9.Qxd2': 'Take back.',
          '9...f6': 'Prepare ...e5.',
          '10.c3': 'Quiet.',
          '10...e5': 'Take the centre with a tempo on the bishop.',
          '11.Bg3': 'It steps back.',
          '11...Be6': 'Develop. Your big centre gives you the better game.'
        } },
      { id: 'd4-g3', ch: '2.d4: your Slav and Beat the London', name: '3.g3: ...c6 and ...Bf5',
        pgn: '1.Nf3 d5 2.d4 Nf6 3.g3 c6 4.Bg2 Bf5 5.O-O h6 6.c4 e6 7.Nc3 Be7 8.Nd2 O-O 9.e4 dxe4 10.Ndxe4 Nbd7',
        notes: {
          '3.g3': 'A Catalan-style setup.',
          '3...c6': 'Your Slav wall: d5 stays firm.',
          '4.Bg2': 'Develop.',
          '4...Bf5': 'The bishop comes out before ...e6.',
          '5.O-O': 'Castle.',
          '5...h6': 'A retreat square for the bishop, so Nh4 doesn\'t win it.',
          '6.c4': 'White hits d5.',
          '6...e6': 'Solid.',
          '7.Nc3': 'Develop.',
          '7...Be7': 'Develop.',
          '8.Nd2': 'White prepares e4.',
          '8...O-O': 'Castle.',
          '9.e4': 'The centre push.',
          '9...dxe4': 'Take.',
          '10.Ndxe4': 'Take back.',
          '10...Nbd7': 'Develop. Trade a pair of knights and play ...c5 or ...e5.'
        } },
      { id: 'd4-nc3', ch: '2.d4: your Slav and Beat the London', name: '3.Nc3 e6',
        pgn: '1.Nf3 d5 2.d4 Nf6 3.Nc3 e6 4.Bg5 Be7 5.e3 O-O 6.Bd3 c5 7.O-O h6 8.Bh4 c4 9.Be2 b5',
        notes: {
          '3.Nc3': 'Develop.',
          '3...e6': 'Solid: ...Be7, ...O-O and ...c5.',
          '4.Bg5': 'Pin the knight.',
          '4...Be7': 'Break the pin.',
          '5.e3': 'Solid.',
          '5...O-O': 'Castle.',
          '6.Bd3': 'Develop.',
          '6...c5': 'Hit the centre.',
          '7.O-O': 'Castle.',
          '7...h6': 'Ask the bishop.',
          '8.Bh4': 'It keeps the pin.',
          '8...c4': 'Gain space with a tempo on the bishop.',
          '9.Be2': 'It steps back.',
          '9...b5': 'Back up c4 and roll the queenside pawns.'
        } },
      { id: 'd4-nbd2', ch: '2.d4: your Slav and Beat the London', name: '3.Nbd2 Bf5',
        pgn: '1.Nf3 d5 2.d4 Nf6 3.Nbd2 Bf5 4.e3 e6 5.Bd3 Bxd3 6.cxd3 Be7 7.O-O O-O 8.Qb3 b6',
        notes: {
          '3.Nbd2': 'Quiet: the knight does not block the c-pawn.',
          '3...Bf5': 'The bishop comes out before ...e6.',
          '4.e3': 'Solid.',
          '4...e6': 'Solid.',
          '5.Bd3': 'White offers a bishop trade.',
          '5...Bxd3': 'Take: White\'s good bishop goes.',
          '6.cxd3': 'Take back towards the centre.',
          '6...Be7': 'Develop.',
          '7.O-O': 'Castle.',
          '7...O-O': 'Castle.',
          '8.Qb3': 'White hits b7.',
          '8...b6': 'Guard it. Then ...c5 and ...Nc6.'
        } },

      { id: 'b3-bb2', ch: '2.b3, 2.e3 and other quiet moves', name: '2.b3 Nf6 3.Bb2 Bf5 4.e3',
        pgn: '1.Nf3 d5 2.b3 Nf6 3.Bb2 Bf5 4.e3 e6 5.Be2 h6 6.O-O Bd6 7.d3 O-O 8.Nbd2 Nbd7 9.Re1 Re8 10.Bf1 e5',
        notes: {
          '2.b3': 'The Nimzo-Larsen setup: the bishop goes to b2.',
          '2...Nf6': 'Develop, as in your English course.',
          '3.Bb2': 'Develop.',
          '3...Bf5': 'The bishop comes out before ...e6.',
          '4.e3': 'Quiet.',
          '4...e6': 'Solid.',
          '5.Be2': 'Develop.',
          '5...h6': 'A retreat square for the bishop.',
          '6.O-O': 'Castle.',
          '6...Bd6': 'Develop, aiming for ...e5.',
          '7.d3': 'Quiet.',
          '7...O-O': 'Castle.',
          '8.Nbd2': 'Develop.',
          '8...Nbd7': 'Develop and back up ...e5.',
          '9.Re1': 'White prepares e4.',
          '9...Re8': 'Back up ...e5.',
          '10.Bf1': 'The bishop makes room.',
          '10...e5': 'Take the centre.'
        } },
      { id: 'b3-nh4', ch: '2.b3, 2.e3 and other quiet moves', name: '3.Bb2 Bf5 4.Nh4',
        pgn: '1.Nf3 d5 2.b3 Nf6 3.Bb2 Bf5 4.Nh4 Bg4 5.h3 Be6 6.d4 c5 7.e3 cxd4 8.exd4 Nc6 9.Bd3 g6',
        notes: {
          '4.Nh4': 'White chases the bishop.',
          '4...Bg4': 'Step aside with a hit on e2.',
          '5.h3': 'White asks again.',
          '5...Be6': 'Back to e6: White\'s knight is stuck on h4.',
          '6.d4': 'Centre.',
          '6...c5': 'Hit the centre.',
          '7.e3': 'Solid.',
          '7...cxd4': 'Take.',
          '8.exd4': 'Take back.',
          '8...Nc6': 'Develop.',
          '9.Bd3': 'Develop.',
          '9...g6': 'Take f5 away from the knight, then ...Bg7.'
        } },
      { id: 'b3-e3', ch: '2.b3, 2.e3 and other quiet moves', name: '2.b3 Nf6 3.e3 Bf5',
        pgn: '1.Nf3 d5 2.b3 Nf6 3.e3 Bf5 4.Be2 e6 5.Nh4 c5 6.Nxf5 exf5 7.d3 Nc6 8.Bb2 Bd6 9.O-O O-O',
        notes: {
          '3.e3': 'Quiet.',
          '3...Bf5': 'The bishop comes out.',
          '4.Be2': 'Develop.',
          '4...e6': 'Solid.',
          '5.Nh4': 'White hits the bishop.',
          '5...c5': 'Gain space; if White takes, you get open lines.',
          '6.Nxf5': 'White takes.',
          '6...exf5': 'Take back: the e-file opens and e4 is yours.',
          '7.d3': 'Quiet.',
          '7...Nc6': 'Develop.',
          '8.Bb2': 'Develop.',
          '8...Bd6': 'Develop.',
          '9.O-O': 'Castle.',
          '9...O-O': 'Castle. Your space and the e-file give you good play.'
        } },
      { id: 'b3-g3', ch: '2.b3, 2.e3 and other quiet moves', name: '2.b3 Nf6 3.g3 c5',
        pgn: '1.Nf3 d5 2.b3 Nf6 3.g3 c5 4.Bg2 Nc6 5.O-O e5 6.d3 Bd6 7.Nbd2 O-O 8.e4 d4',
        notes: {
          '3.g3': 'A double fianchetto.',
          '3...c5': 'White is slow: take a big centre.',
          '4.Bg2': 'Develop.',
          '4...Nc6': 'Develop.',
          '5.O-O': 'Castle.',
          '5...e5': 'The full centre.',
          '6.d3': 'Quiet.',
          '6...Bd6': 'Develop, guarding e5.',
          '7.Nbd2': 'White prepares e4.',
          '7...O-O': 'Castle.',
          '8.e4': 'White hits d5.',
          '8...d4': 'Close the centre: you have more space.'
        } },
      { id: 'e3', ch: '2.b3, 2.e3 and other quiet moves', name: '2.e3 Nf6 3.Be2',
        pgn: '1.Nf3 d5 2.e3 Nf6 3.Be2 e6 4.O-O Bd6 5.c4 O-O 6.Nc3 b6 7.b3 Bb7 8.Bb2 Nbd7',
        notes: {
          '2.e3': 'Quiet.',
          '2...Nf6': 'Develop.',
          '3.Be2': 'Quiet.',
          '3...e6': 'Solid.',
          '4.O-O': 'Castle.',
          '4...Bd6': 'Develop.',
          '5.c4': 'White hits d5.',
          '5...O-O': 'Castle.',
          '6.Nc3': 'Develop.',
          '6...b6': 'The bishop goes to b7.',
          '7.b3': 'White does the same.',
          '7...Bb7': 'Develop.',
          '8.Bb2': 'Develop.',
          '8...Nbd7': 'Develop. ...c5 or ...e5 next.'
        } },
      { id: 'd3', ch: '2.b3, 2.e3 and other quiet moves', name: '2.d3 Nf6 3.Nbd2 c5',
        pgn: '1.Nf3 d5 2.d3 Nf6 3.Nbd2 c5 4.e4 Nc6 5.g3 e5 6.Bg2 Be7 7.O-O O-O 8.Re1 d4',
        notes: {
          '2.d3': 'Quiet: White prepares e4.',
          '2...Nf6': 'Develop.',
          '3.Nbd2': 'White prepares e4.',
          '3...c5': 'Take space.',
          '4.e4': 'White hits d5.',
          '4...Nc6': 'Develop.',
          '5.g3': 'A King\'s Indian setup.',
          '5...e5': 'Take the full centre.',
          '6.Bg2': 'Develop.',
          '6...Be7': 'Develop.',
          '7.O-O': 'Castle.',
          '7...O-O': 'Castle.',
          '8.Re1': 'White hits e5.',
          '8...d4': 'Close the centre and gain space on the queenside.'
        } },
      { id: 'c3', ch: '2.b3, 2.e3 and other quiet moves', name: '2.c3 Nf6 3.d4 e6',
        pgn: '1.Nf3 d5 2.c3 Nf6 3.d4 e6 4.Bg5 h6 5.Bxf6 Qxf6 6.e3 Nd7 7.Nbd2 Bd6 8.Bd3 O-O',
        notes: {
          '2.c3': 'Quiet.',
          '2...Nf6': 'Develop.',
          '3.d4': 'Centre.',
          '3...e6': 'Solid.',
          '4.Bg5': 'Pin the knight.',
          '4...h6': 'Ask the bishop.',
          '5.Bxf6': 'White takes.',
          '5...Qxf6': 'Take back: you keep the two bishops.',
          '6.e3': 'Solid.',
          '6...Nd7': 'Develop, ready for ...e5.',
          '7.Nbd2': 'Develop.',
          '7...Bd6': 'Develop.',
          '8.Bd3': 'Develop.',
          '8...O-O': 'Castle. ...e5 frees your game.'
        } },
      { id: 'b4', ch: '2.b3, 2.e3 and other quiet moves', name: '2.b4 Nf6',
        pgn: '1.Nf3 d5 2.b4 Nf6 3.Bb2 e6 4.b5 Bd6 5.e3 O-O 6.c4 c6 7.a4 Nbd7',
        notes: {
          '2.b4': 'A wing move.',
          '2...Nf6': 'Develop.',
          '3.Bb2': 'Develop.',
          '3...e6': 'Solid, opening the bishop towards b4.',
          '4.b5': 'White grabs space.',
          '4...Bd6': 'Develop.',
          '5.e3': 'Quiet.',
          '5...O-O': 'Castle.',
          '6.c4': 'White hits d5.',
          '6...c6': 'Back up d5 and challenge b5.',
          '7.a4': 'White backs up b5.',
          '7...Nbd7': 'Develop. ...e5 next.'
        } },

      { id: 'nc3-g3', ch: '2.Nc3, 2.e4 and traps', name: '2.Nc3 Nf6 3.g3 d4',
        pgn: '1.Nf3 d5 2.Nc3 Nf6 3.g3 d4 4.Nb5 Nc6 5.Bg2 e5 6.d3 Bg4 7.O-O Qd7 8.a4 a6',
        notes: {
          '2.Nc3': 'The knight blocks the c-pawn.',
          '2...Nf6': 'Develop.',
          '3.g3': 'A fianchetto.',
          '3...d4': 'No d4 from White, so kick the knight and take space.',
          '4.Nb5': 'The knight goes forward.',
          '4...Nc6': 'Develop and back up ...e5.',
          '5.Bg2': 'Develop.',
          '5...e5': 'A big centre.',
          '6.d3': 'Quiet.',
          '6...Bg4': 'Pin the knight.',
          '7.O-O': 'Castle.',
          '7...Qd7': 'Connect, ready to castle long.',
          '8.a4': 'White backs up the knight.',
          '8...a6': 'Kick it back. You have more space.'
        } },
      { id: 'trap-ne4', ch: '2.Nc3, 2.e4 and traps', name: 'Trap: 4.Ne4?? Nxe4',
        pgn: '1.Nf3 d5 2.Nc3 Nf6 3.g3 d4 4.Ne4 Nxe4 5.c3 c5 6.Bg2 Nc6',
        notes: {
          '4.Ne4': 'A blunder: nothing defends e4.',
          '4...Nxe4': 'Take the free knight.',
          '5.c3': 'White hits d4.',
          '5...c5': 'Hold d4.',
          '6.Bg2': 'White hits your knight.',
          '6...Nc6': 'Develop. You are a piece up.'
        } },
      { id: 'nc3-e4', ch: '2.Nc3, 2.e4 and traps', name: '2.Nc3 Nf6 3.e4?! dxe4 4.Ng5 Bg4',
        pgn: '1.Nf3 d5 2.Nc3 Nf6 3.e4 dxe4 4.Ng5 Bg4 5.Be2 Bf5 6.d3 exd3 7.Bxd3 Bxd3 8.Qxd3 Qxd3 9.cxd3 Nc6',
        notes: {
          '3.e4': 'A gambit.',
          '3...dxe4': 'Take the pawn.',
          '4.Ng5': 'White hits e4.',
          '4...Bg4': 'Hit the queen: with the e-pawn gone, the bishop on g4 attacks d1.',
          '5.Be2': 'White blocks.',
          '5...Bf5': 'Back to f5 to guard e4. White has spent a move on Be2.',
          '6.d3': 'White hits e4 again.',
          '6...exd3': 'Take: you stay a pawn up.',
          '7.Bxd3': 'Take back.',
          '7...Bxd3': 'Trade bishops.',
          '8.Qxd3': 'Take back.',
          '8...Qxd3': 'Trade queens: a pawn up in an endgame.',
          '9.cxd3': 'Take back.',
          '9...Nc6': 'Develop. You are a healthy pawn up.'
        } },
      { id: 'e4', ch: '2.Nc3, 2.e4 and traps', name: '2.e4?! dxe4 3.Ng5 Bf5',
        pgn: '1.Nf3 d5 2.e4 dxe4 3.Ng5 Bf5 4.Nc3 Nf6 5.d3 exd3 6.Bxd3 Bxd3 7.cxd3 e6 8.O-O Be7',
        notes: {
          '2.e4': 'A gambit.',
          '2...dxe4': 'Take the pawn.',
          '3.Ng5': 'White hits e4.',
          '3...Bf5': 'Protect e4.',
          '4.Nc3': 'White hits it again.',
          '4...Nf6': 'Protect it once more.',
          '5.d3': 'White hits it a third time.',
          '5...exd3': 'Take: you stay a pawn up.',
          '6.Bxd3': 'Take back.',
          '6...Bxd3': 'Trade bishops.',
          '7.cxd3': 'Take back with the pawn.',
          '7...e6': 'Solid.',
          '8.O-O': 'Castle.',
          '8...Be7': 'Develop and castle. You are a pawn up.'
        } },
      { id: 'trap-qe2', ch: '2.Nc3, 2.e4 and traps', name: 'Trap: 5.Qe2? Nc6',
        pgn: '1.Nf3 d5 2.e4 dxe4 3.Ng5 Bf5 4.Nc3 Nf6 5.Qe2 Nc6 6.Ngxe4 Nd4 7.Qd1 Nxe4 8.Nxe4 Bxe4 9.d3 Bc6',
        notes: {
          '5.Qe2': 'A mistake: the queen can be hit.',
          '5...Nc6': 'Develop, aiming at d4.',
          '6.Ngxe4': 'White wins the pawn back.',
          '6...Nd4': 'Hit the queen and c2.',
          '7.Qd1': 'The queen goes home.',
          '7...Nxe4': 'Take the knight.',
          '8.Nxe4': 'Take back.',
          '8...Bxe4': 'Take the second knight: you are a piece up.',
          '9.d3': 'White hits the bishop.',
          '9...Bc6': 'Step back. You are a piece up.'
        } },
      { id: 'trap-g4', ch: '2.Nc3, 2.e4 and traps', name: 'Trap: 5.g4? Bxg4',
        pgn: '1.Nf3 d5 2.e4 dxe4 3.Ng5 Bf5 4.Nc3 Nf6 5.g4 Bxg4 6.Be2 Bf5 7.d3 exd3 8.cxd3 e6',
        notes: {
          '5.g4': 'A wild try to chase the bishop.',
          '5...Bxg4': 'Take: nothing guards g4, so the pawn is free.',
          '6.Be2': 'White hits the bishop.',
          '6...Bf5': 'Step back.',
          '7.d3': 'White hits e4.',
          '7...exd3': 'Take.',
          '8.cxd3': 'Take back.',
          '8...e6': 'Solid. You are two pawns up.'
        } },
      { id: 'trap-nd4', ch: '2.Nc3, 2.e4 and traps', name: 'Trap: 3.Nd4?? Qxd4',
        pgn: '1.Nf3 d5 2.e4 dxe4 3.Nd4 Qxd4 4.Nc3 Nf6 5.d3 Bg4 6.Be2 exd3',
        notes: {
          '3.Nd4': 'A blunder: the queen takes it.',
          '3...Qxd4': 'Take the free knight.',
          '4.Nc3': 'Develop.',
          '4...Nf6': 'Develop and guard e4.',
          '5.d3': 'White hits e4.',
          '5...Bg4': 'Develop with a hit on the queen.',
          '6.Be2': 'White blocks.',
          '6...exd3': 'Take another pawn and trade off pieces.'
        } },
      { id: 'trap-dxe4', ch: '2.Nc3, 2.e4 and traps', name: 'Trap: 2.d3 Nf6 3.e4?! dxe4 4.dxe4?? Qxd1+',
        pgn: '1.Nf3 d5 2.d3 Nf6 3.e4 dxe4 4.dxe4 Qxd1+ 5.Kxd1 Nxe4 6.Ke1 Nc6',
        notes: {
          '3.e4': 'It looks like a King\'s Indian Attack, but e4 is weak.',
          '3...dxe4': 'Take.',
          '4.dxe4': 'A mistake: it opens the d-file for a queen trade.',
          '4...Qxd1+': 'Trade queens with check.',
          '5.Kxd1': 'Forced.',
          '5...Nxe4': 'Take the e4 pawn: you are a pawn up and White cannot castle.',
          '6.Ke1': 'The king steps back.',
          '6...Nc6': 'Develop. You are a pawn up.'
        } },
      { id: 'trap-nxe5', ch: '2.Nc3, 2.e4 and traps', name: 'Trap: 3.Nc3 d4 4.Ne4 e5 5.Nxe5?? Qe7',
        pgn: '1.Nf3 d5 2.c4 c6 3.Nc3 d4 4.Ne4 e5 5.Nxe5 Qe7 6.Nd3 Qxe4',
        notes: {
          '5.Nxe5': 'A blunder: both knights are loose.',
          '5...Qe7': 'Hit both knights at once.',
          '6.Nd3': 'One knight moves.',
          '6...Qxe4': 'Take the other: you win a piece.'
        } },
      { id: 'trap-nbd2', ch: '2.Nc3, 2.e4 and traps', name: 'Trap: London 6.Nbd2?! Qxb2',
        pgn: '1.Nf3 d5 2.d4 Nf6 3.Bf4 c5 4.e3 Nc6 5.c3 Qb6 6.Nbd2 Qxb2 7.Rb1 Qxc3 8.Bb5 e6 9.O-O Bd7',
        notes: {
          '6.Nbd2': 'A mistake: b2 is left unprotected.',
          '6...Qxb2': 'Take the pawn.',
          '7.Rb1': 'White chases the queen.',
          '7...Qxc3': 'Take another pawn; the queen is safe on c3.',
          '8.Bb5': 'White pins the knight.',
          '8...e6': 'Open the bishop.',
          '9.O-O': 'Castle.',
          '9...Bd7': 'Break the pin. You are two pawns up.'
        } },
    ],
  };
  // Vs 1.Nf3 decision tree: White's choice, then your move
  const N3G = '1.Nf3 d5 2.g3 Nf6 3.Bg2 c6', N3K = N3G + ' 4.O-O Bg4 5.d3 e6 6.Nbd2 Be7 7.e4 O-O', N3C = '1.Nf3 d5 2.c4 c6';
  const N3D = '1.Nf3 d5 2.d4 Nf6', N3E = '1.Nf3 d5 2.e4 dxe4 3.Ng5 Bf5 4.Nc3 Nf6';
  VSNF3.tree = { q: 'White opened 1.Nf3 and you played 1...d5. What is White\'s second move?', opts: [
    opt('2.g3 (King\'s Indian Attack or Reti)', '1.Nf3 d5 2.g3', 'Nf6', 'Develop and guard d5.', 'kia', { q: 'White\'s third move?', opts: [
      opt('3.Bg2', '1.Nf3 d5 2.g3 Nf6 3.Bg2', 'c6', 'Back up d5 and blunt the g2 bishop.', 'kia', { q: 'White\'s fourth move?', opts: [
        opt('4.O-O', N3G + ' 4.O-O', 'Bg4', 'Pin the knight before ...e6.', 'kia', { q: 'White\'s fifth move?', opts: [
          opt('5.d3', N3G + ' 4.O-O Bg4 5.d3', 'e6', 'Solid: ...Be7 and ...O-O next.', 'kia', { q: 'White\'s sixth move?', opts: [
            opt('6.Nbd2', N3G + ' 4.O-O Bg4 5.d3 e6 6.Nbd2', 'Be7', 'Develop and castle.', 'kia', { q: 'White\'s seventh move?', opts: [
              opt('7.e4', N3G + ' 4.O-O Bg4 5.d3 e6 6.Nbd2 Be7 7.e4', 'O-O', 'Castle; the centre holds.', 'kia', { q: 'White\'s eighth move?', opts: [
                opt('8.h3', N3K + ' 8.h3', 'Bh5', 'Keep the pin.', 'kia', { q: 'White\'s ninth move?', opts: [
                  opt('9.Re1', N3K + ' 8.h3 Bh5 9.Re1', 'h6', 'A safe square for the king; after e5, ...Nfd7 and ...c5.', 'kia'),
                  opt('9.Qe2', N3K + ' 8.h3 Bh5 9.Qe2', 'Nfd7', 'Ready for ...e5 or ...c5.', 'kia-qe2'),
                ] }),
                opt('8.e5', N3K + ' 8.e5', 'Nfd7', 'The knight goes to d7, then ...c5.', 'kia-e5'),
                opt('8.Qe1', N3K + ' 8.Qe1', 'Bh5', 'Keep the bishop on the diagonal.', 'kia-qe1'),
              ] }),
              opt('7.h3', N3G + ' 4.O-O Bg4 5.d3 e6 6.Nbd2 Be7 7.h3', 'Bh5', 'Keep the pin.', 'kia-qe2'),
            ] }),
            opt('6.h3', N3G + ' 4.O-O Bg4 5.d3 e6 6.h3', 'Bh5', 'Keep the pin.', 'kia-nc3'),
          ] }),
          opt('5.c4', N3G + ' 4.O-O Bg4 5.c4', 'e6', 'Back up d5.', 'reti-bg4c4', { q: 'White\'s sixth move?', opts: [
            opt('6.Qb3', N3G + ' 4.O-O Bg4 5.c4 e6 6.Qb3', 'Qb6', 'Offer a queen trade.', 'reti-bg4c4'),
            opt('6.cxd5', N3G + ' 4.O-O Bg4 5.c4 e6 6.cxd5', 'cxd5', 'Take back with the c-pawn.', 'reti-bg4cxd5'),
          ] }),
          opt('5.Ne5', N3G + ' 4.O-O Bg4 5.Ne5', 'Bf5', 'Step back to f5.', 'kia-ne5'),
          opt('5.h3', N3G + ' 4.O-O Bg4 5.h3', 'Bxf3', 'Take, then ...e5.', 'kia-h3'),
        ] }),
        opt('4.d3', N3G + ' 4.d3', 'Bg4', 'Pin the knight.', 'kia-g4', { q: 'White\'s fifth move?', opts: [
          opt('5.Nbd2', N3G + ' 4.d3 Bg4 5.Nbd2', 'e6', 'Solid; after g4, ...Bg6.', 'kia-g4'),
          opt('5.h3', N3G + ' 4.d3 Bg4 5.h3', 'Bxf3', 'Take: White has not castled yet.', 'kia-bxf3'),
        ] }),
        opt('4.c4', N3G + ' 4.c4', 'dxc4', 'Take: White spends time winning it back.', 'reti-qa4', { q: 'White\'s fifth move?', opts: [
          opt('5.O-O', N3G + ' 4.c4 dxc4 5.O-O', 'e6', 'Open the bishop; ...b5 holds c4.', 'reti-qc2'),
          opt('5.Qa4', N3G + ' 4.c4 dxc4 5.Qa4', 'b5', 'Hold the pawn.', 'reti-qa4'),
        ] }),
      ] }),
      opt('3.d3', '1.Nf3 d5 2.g3 Nf6 3.d3', 'Nc6', 'Develop, then ...e5.', 'kia-nc6'),
      opt('3.d4', '1.Nf3 d5 2.g3 Nf6 3.d4', 'c6', 'Your Slav wall, then ...Bf5.', 'd4-g3'),
    ] }),
    opt('2.c4 (Reti)', '1.Nf3 d5 2.c4', 'c6', 'Back up d5: your Slav setup.', 'reti-qc2', { q: 'White\'s third move?', opts: [
      opt('3.g3', N3C + ' 3.g3', 'Nf6', 'Develop.', 'reti-qc2', { q: 'White\'s fourth move?', opts: [
        opt('4.Bg2', N3C + ' 3.g3 Nf6 4.Bg2', 'dxc4', 'Take the pawn.', 'reti-qc2'),
        opt('4.b3', N3C + ' 3.g3 Nf6 4.b3', 'Bf5', 'The bishop comes out.', 'reti-b3g3'),
      ] }),
      opt('3.b3', N3C + ' 3.b3', 'Nf6', 'Develop.', 'reti-b3', { q: 'White\'s fourth move?', opts: [
        opt('4.Bb2', N3C + ' 3.b3 Nf6 4.Bb2', 'Bg4', 'Pin the knight.', 'reti-b3'),
        opt('4.g3', N3C + ' 3.b3 Nf6 4.g3', 'Bf5', 'The bishop comes out.', 'reti-b3g3'),
      ] }),
      opt('3.e3', N3C + ' 3.e3', 'Nf6', 'Develop.', 'reti-e3b3', { q: 'White\'s fourth and fifth moves?', opts: [
        opt('4.Nc3 e6 5.b3', N3C + ' 3.e3 Nf6 4.Nc3 e6 5.b3', 'Bd6', 'Develop, aiming for ...e5.', 'reti-e3b3'),
        opt('4.Nc3 e6 5.d4', N3C + ' 3.e3 Nf6 4.Nc3 e6 5.d4', 'Nbd7', 'A Semi-Slav: ...dxc4 and ...b5.', 'reti-meran'),
      ] }),
      opt('3.cxd5', N3C + ' 3.cxd5', 'cxd5', 'Take back.', 'reti-exch'),
      opt('3.Nc3', N3C + ' 3.Nc3', 'd4', 'Gain space with a tempo on the knight.', 'reti-nc3', { q: 'After 4.Ne4 e5, White\'s fifth move?', opts: [
        opt('5.e3', N3C + ' 3.Nc3 d4 4.Ne4 e5 5.e3', 'Nf6', 'Challenge the knight.', 'reti-nc3'),
        opt('5.Nxe5?? (trap)', N3C + ' 3.Nc3 d4 4.Ne4 e5 5.Nxe5', 'Qe7', 'Hit both knights.', 'trap-nxe5'),
      ] }),
    ] }),
    opt('2.d4', N3D.replace(' Nf6', ''), 'Nf6', 'Develop: your Slav and Beat the London moves apply.', 'd4-slav', { q: 'White\'s third move?', opts: [
      opt('3.c4', N3D + ' 3.c4', 'c6', 'The Slav.', 'd4-slav', { q: 'White\'s fourth move?', opts: [
        opt('4.Nc3', N3D + ' 3.c4 c6 4.Nc3', 'dxc4', 'Take, as in your Slav.', 'd4-slav'),
        opt('4.e3', N3D + ' 3.c4 c6 4.e3', 'Bf5', 'The bishop comes out first.', 'd4-slav-e3'),
      ] }),
      opt('3.Bf4 (London)', N3D + ' 3.Bf4', 'c5', 'Hit the centre, as in Beat the London.', 'd4-london', { q: 'After 4.e3 Nc6 5.c3 Qb6, White\'s sixth move?', opts: [
        opt('6.Qb3', N3D + ' 3.Bf4 c5 4.e3 Nc6 5.c3 Qb6 6.Qb3', 'c4', 'Gain space with a tempo on the queen.', 'd4-london'),
        opt('6.Nbd2?! (trap)', N3D + ' 3.Bf4 c5 4.e3 Nc6 5.c3 Qb6 6.Nbd2', 'Qxb2', 'Take the pawn.', 'trap-nbd2'),
      ] }),
      opt('3.e3 (Colle)', N3D + ' 3.e3', 'e6', 'Solid: ...Be7, ...O-O and ...c5.', 'd4-colle'),
      opt('3.Bg5', N3D + ' 3.Bg5', 'Ne4', 'Hit the bishop.', 'd4-bg5'),
      opt('3.g3', N3D + ' 3.g3', 'c6', 'Your Slav wall, then ...Bf5.', 'd4-g3'),
      opt('3.Nc3', N3D + ' 3.Nc3', 'e6', 'Solid: ...Be7 and ...c5.', 'd4-nc3'),
      opt('3.Nbd2', N3D + ' 3.Nbd2', 'Bf5', 'The bishop comes out.', 'd4-nbd2'),
      opt('3.c3', N3D + ' 3.c3', 'e6', 'Solid, then ...Nd7 and ...e5.', 'c3'),
    ] }),
    opt('2.b3 (Nimzo-Larsen)', '1.Nf3 d5 2.b3', 'Nf6', 'Develop.', 'b3-bb2', { q: 'White\'s third move?', opts: [
      opt('3.Bb2', '1.Nf3 d5 2.b3 Nf6 3.Bb2', 'Bf5', 'The bishop comes out before ...e6.', 'b3-bb2', { q: 'White\'s fourth move?', opts: [
        opt('4.e3', '1.Nf3 d5 2.b3 Nf6 3.Bb2 Bf5 4.e3', 'e6', 'Solid, then ...h6, ...Bd6 and ...e5.', 'b3-bb2'),
        opt('4.Nh4', '1.Nf3 d5 2.b3 Nf6 3.Bb2 Bf5 4.Nh4', 'Bg4', 'Step aside with a hit on e2.', 'b3-nh4'),
      ] }),
      opt('3.e3', '1.Nf3 d5 2.b3 Nf6 3.e3', 'Bf5', 'The bishop comes out.', 'b3-e3'),
      opt('3.g3', '1.Nf3 d5 2.b3 Nf6 3.g3', 'c5', 'White is slow: take a big centre.', 'b3-g3'),
    ] }),
    opt('2.e3', '1.Nf3 d5 2.e3', 'Nf6', 'Develop.', 'e3'),
    opt('2.d3', '1.Nf3 d5 2.d3', 'Nf6', 'Develop.', 'd3', { q: 'White\'s third move?', opts: [
      opt('3.Nbd2', '1.Nf3 d5 2.d3 Nf6 3.Nbd2', 'c5', 'Take space.', 'd3'),
      opt('3.g3', '1.Nf3 d5 2.d3 Nf6 3.g3', 'Nc6', 'Develop, then ...e5.', 'kia-nc6'),
      opt('3.e4?! (trap)', '1.Nf3 d5 2.d3 Nf6 3.e4', 'dxe4', 'Take; after 4.dxe4?? Qxd1+ and ...Nxe4.', 'trap-dxe4'),
    ] }),
    opt('2.c3', '1.Nf3 d5 2.c3', 'Nf6', 'Develop.', 'c3'),
    opt('2.b4', '1.Nf3 d5 2.b4', 'Nf6', 'Develop, then ...e6 and ...Bd6.', 'b4'),
    opt('2.Nc3', '1.Nf3 d5 2.Nc3', 'Nf6', 'Develop.', 'nc3-g3', { q: 'White\'s third move?', opts: [
      opt('3.g3', '1.Nf3 d5 2.Nc3 Nf6 3.g3', 'd4', 'Kick the knight and take space.', 'nc3-g3', { q: 'Where does the knight go?', opts: [
        opt('4.Nb5', '1.Nf3 d5 2.Nc3 Nf6 3.g3 d4 4.Nb5', 'Nc6', 'Develop, then ...e5.', 'nc3-g3'),
        opt('4.Ne4?? (trap)', '1.Nf3 d5 2.Nc3 Nf6 3.g3 d4 4.Ne4', 'Nxe4', 'Take the free knight.', 'trap-ne4'),
      ] }),
      opt('3.e4?!', '1.Nf3 d5 2.Nc3 Nf6 3.e4', 'dxe4', 'Take the pawn; ...Bg4 hits the queen.', 'nc3-e4'),
      opt('3.d4', '1.Nf3 d5 2.Nc3 Nf6 3.d4', 'e6', 'Solid: ...Be7 and ...c5.', 'd4-nc3'),
    ] }),
    opt('2.e4?! (gambit)', '1.Nf3 d5 2.e4', 'dxe4', 'Take the pawn and keep it.', 'e4', { q: 'White\'s third move?', opts: [
      opt('3.Ng5', '1.Nf3 d5 2.e4 dxe4 3.Ng5', 'Bf5', 'Protect e4.', 'e4', { q: 'After 4.Nc3 Nf6, White\'s fifth move?', opts: [
        opt('5.d3', N3E + ' 5.d3', 'exd3', 'Take: you stay a pawn up.', 'e4'),
        opt('5.Qe2? (trap)', N3E + ' 5.Qe2', 'Nc6', 'Develop, aiming at d4.', 'trap-qe2'),
        opt('5.g4? (trap)', N3E + ' 5.g4', 'Bxg4', 'Take the free pawn.', 'trap-g4'),
      ] }),
      opt('3.Nd4?? (trap)', '1.Nf3 d5 2.e4 dxe4 3.Nd4', 'Qxd4', 'Take the free knight.', 'trap-nd4'),
    ] }),
  ] };
  VSNF3.rules = [
    ['Against g3 and Bg2', '...Nf6, ...c6 and ...Bg4, then ...e6, ...Be7 and castle. After h3 keep the pin with ...Bh5.'],
    ['If White pushes e5', 'The knight goes to d7, then ...c5 and ...Nc6: play on the queenside.'],
    ['If White plays d4', 'It is your Slav (3.c4 c6) or Beat the London (3.Bf4 c5).'],
    ['If White plays c4', 'Back up d5 with ...c6. If White is slow to win it back, take on c4 and hold it with ...b5.'],
    ['If White\'s knight comes to c3 before d4', '...d4 kicks it and gains space.'],
  ];

  // Vs 1.Nc3 (Van Geet): 1...d5, ...d4 against e4 and the other quiet moves, your Vs 1.d4 sidelines moves against 2.d4
  const N3EC3 = '1.Nc3 d5 2.e4 d4 3.Nce2 e5', N3GC3 = N3EC3 + ' 4.Ng3 Be6', N3B = '1.Nc3 d5 2.e4 d4 3.Nb1 Nf6', N3DC3 = '1.Nc3 d5 2.d4 Nf6', N3J = N3DC3 + ' 3.Bf4 Bf5';
  const VSNC3 = {
    id: 'vsnc3', name: 'Vs 1.Nc3 (Van Geet)', color: 'b', sig: ['d5', 'd4'],
    match: ['1.Nc3'],
    tag: 'Black against 1.Nc3: 1...d5, then ...d4 to kick the knight whenever White plays e4 or another quiet move, and your Vs 1.d4 sidelines moves against 2.d4.',
    intro: 'Against 1.Nc3 you play 1...d5, as against every other first move. The knight on c3 stands in front of White\'s c-pawn, so when White plays 2.e4 (or g3, f4, b3, d3 and Nf3 without d4), ...d4 kicks the knight and takes space. After 2.e4 d4 3.Nce2 you add ...e5 and ...Be6 for a big centre, hold it with ...f6 and ...c5, and chase a knight on g3 with ...h5 and ...h4. When White moves the c-pawn or fianchettoes first, ...d3 jams White\'s position. After 3.Nb1 the knight has gone home: ...Nf6 hits e4, and after e5 your knight jumps to d5 and b4. If White plays 2.d4, it is a Jobava London, a Veresov or a Blackmar-Diemer, and you play the same moves as in your Vs 1.d4 sidelines course. Against 2.Nf3 you play ...Nf6 and ...e6. White\'s typical slips are worth knowing: Bc4 against your bishop on e6, and knights on e4 or f4 that nothing protects.',
    ideas: [
      ['...d4 against the knight', 'While the c3 knight blocks the c-pawn and White has not played d4, ...d4 hits it and gains space.'],
      ['...e5 and ...Be6', 'After 2.e4 d4 3.Nce2 your pawns on d4 and e5 and the bishop on e6 hold the centre; ...f6 and ...c5 make it rock solid.'],
      ['...h5 against a knight on g3', 'A knight on g3 has no good square: ...h5 and ...h4 push it back.'],
      ['...d3: the wedge', 'When White moves the c-pawn or puts the bishop on g2 before playing d3, ...d3 cramps White\'s queenside and the f1 bishop.'],
      ['2.d4: your Vs 1.d4 sidelines course', '...Nf6, then ...Bf5, ...e6 and ...Bd6 against Bf4, ...h6 against Bg5, and ...dxe4 with ...Bf5 against the gambit.'],
      ['Look for loose pieces', 'With your bishop on e6, Bc4 loses a bishop: nothing takes back on c4. A white knight on e4 or f4 with no guard can just be taken.'],
    ],
    lines: [
      // Chapter 1: 2.e4 d4 3.Nce2
      { id: 'nce2-main', ch: '2.e4 d4 3.Nce2: ...e5 and ...Be6', name: 'Main line: 4.Ng3 Be6 5.Nf3 f6',
        pgn: N3GC3 + ' 5.Nf3 f6 6.Bb5+ c6 7.Be2 Qd7 8.O-O c5 9.d3 Nc6 10.c3 g6',
        notes: {
          '1.Nc3': 'The Van Geet (or Dunst) Opening: the knight comes out first and blocks the c-pawn.',
          '1...d5': 'Take the centre, as against every first move.',
          '2.e4': 'The most common second move: White hits d5.',
          '2...d4': 'Gain space with a tempo on the knight. It is the move of Vs English and Reti too.',
          '3.Nce2': 'The knight heads for g3, and c3 is free for the pawn.',
          '3...e5': 'Build the big centre: d4 and e5.',
          '4.Ng3': 'From g3 the knight eyes f5.',
          '4...Be6': 'Develop and cover f5 and c4.',
          '5.Nf3': 'White develops and hits e5.',
          '5...f6': 'Hold e5 with a pawn: your centre stands firm and the bishop on e6 is safe from Ng5.',
          '6.Bb5+': 'A check to provoke ...c6.',
          '6...c6': 'Block with a pawn: it gains time on the bishop.',
          '7.Be2': 'The bishop goes back.',
          '7...Qd7': 'Connect the pieces; the queen also guards e6 and can go long.',
          '8.O-O': 'White castles.',
          '8...c5': 'Now c5 backs up d4: the whole centre is yours.',
          '9.d3': 'White keeps it quiet.',
          '9...Nc6': 'Develop.',
          '10.c3': 'White hits d4.',
          '10...g6': 'Keep the g3 knight out of f5 and h5. Plan: ...Bd6 or ...Nh6-f7, then castle long or short. Black has more space.'
        } },
      { id: 'nce2-d3', ch: '2.e4 d4 3.Nce2: ...e5 and ...Be6', name: '5.Nf3 f6 6.d3 c5',
        pgn: N3GC3 + ' 5.Nf3 f6 6.d3 c5 7.Be2 g6 8.c3 Ne7 9.O-O Nec6 10.Nh4 Bd6',
        notes: {
          '6.d3': 'Quiet: White opens the c1 bishop.',
          '6...c5': 'Back up d4.',
          '7.Be2': 'Develop.',
          '7...g6': 'Take f5 and h5 away from the knights.',
          '8.c3': 'White hits d4.',
          '8...Ne7': 'The knight heads for c6, where it guards d4 twice.',
          '9.O-O': 'White castles.',
          '9...Nec6': 'Now d4 is held by c5, the queen and the knight.',
          '10.Nh4': 'White eyes f5 and plans f4.',
          '10...Bd6': 'Develop and guard e5. If f4, ...exf4 and ...Bxf4 or keep the tension with ...Qe7.'
        } },
      { id: 'nce2-c3', ch: '2.e4 d4 3.Nce2: ...e5 and ...Be6', name: '5.c3 Nc6 6.Nf3 d3',
        pgn: N3GC3 + ' 5.c3 Nc6 6.Nf3 d3 7.Qa4 Qd7 8.Ng5 O-O-O',
        notes: {
          '5.c3': 'White hits d4 at once.',
          '5...Nc6': 'Develop and guard d4.',
          '6.Nf3': 'Develop, hitting e5.',
          '6...d3': 'The wedge: the pawn on d3 stops d2-d4 and buries White\'s bishop on f1.',
          '7.Qa4': 'White pins the c6 knight to your king.',
          '7...Qd7': 'Break the pin and guard d3 from behind.',
          '8.Ng5': 'White hits your bishop.',
          '8...O-O-O': 'Castle: the rook backs up d3. If Nxe6, take back and White is still tied up.'
        } },
      { id: 'nce2-bb5', ch: '2.e4 d4 3.Nce2: ...e5 and ...Be6', name: '5.Bb5+ c6 6.Be2',
        pgn: N3GC3 + ' 5.Bb5+ c6 6.Be2 g6 7.Nf3 f6 8.O-O c5 9.d3 Nc6',
        notes: {
          '5.Bb5+': 'A check before developing the knight.',
          '5...c6': 'Block with a pawn and gain time on the bishop.',
          '6.Be2': 'The bishop goes back.',
          '6...g6': 'Take f5 and h5 away from the g3 knight.',
          '7.Nf3': 'Develop, hitting e5.',
          '7...f6': 'Hold e5 with a pawn.',
          '8.O-O': 'White castles.',
          '8...c5': 'Back up d4.',
          '9.d3': 'Quiet.',
          '9...Nc6': 'Develop. Plan: ...Qd7, ...Nh6-f7 and ...Bd6, with more space.'
        } },
      { id: 'nce2-nf3', ch: '2.e4 d4 3.Nce2: ...e5 and ...Be6', name: '4.Nf3 f6 5.c3 d3',
        pgn: N3EC3 + ' 4.Nf3 f6 5.c3 d3 6.Ng3 Be6',
        notes: {
          '4.Nf3': 'White hits e5 first.',
          '4...f6': 'Hold e5 with a pawn.',
          '5.c3': 'White hits d4, but the e2 knight is still in the way.',
          '5...d3': 'The wedge: the e2 knight has to move and the f1 bishop is buried.',
          '6.Ng3': 'The knight steps out.',
          '6...Be6': 'Develop. Plan: ...c5, ...Nc6 and ...Qd7; d3 holds while White\'s queenside sleeps.'
        } },
      { id: 'nce2-c3-4', ch: '2.e4 d4 3.Nce2: ...e5 and ...Be6', name: '4.c3 c5 5.Ng3 h5',
        pgn: N3EC3 + ' 4.c3 c5 5.Ng3 h5 6.Bc4 h4 7.Nf1 Nc6 8.d3 a6',
        notes: {
          '4.c3': 'White hits d4 at once.',
          '4...c5': 'Back up d4: if cxd4, ...cxd4 and your centre stays.',
          '5.Ng3': 'The knight aims at f5.',
          '5...h5': 'Chase the knight with the h-pawn.',
          '6.Bc4': 'White develops.',
          '6...h4': 'The knight has to go back.',
          '7.Nf1': 'Back to f1.',
          '7...Nc6': 'Develop.',
          '8.d3': 'White plans Nd2 or Ng3 again.',
          '8...a6': 'Stop Bb5 and get ready for ...b5, which hits the c4 bishop.'
        } },
      { id: 'nce2-d3-4', ch: '2.e4 d4 3.Nce2: ...e5 and ...Be6', name: '4.d3 c5 5.Nf3 Nc6 6.g3',
        pgn: N3EC3 + ' 4.d3 c5 5.Nf3 Nc6 6.g3 Be7 7.Bg2 Be6 8.O-O h5 9.Nd2 h4',
        notes: {
          '4.d3': 'Quiet: White keeps e4 safe.',
          '4...c5': 'Back up d4.',
          '5.Nf3': 'Develop, hitting e5.',
          '5...Nc6': 'Guard e5 and d4.',
          '6.g3': 'White plans a fianchetto.',
          '6...Be7': 'Develop.',
          '7.Bg2': 'The bishop is on g2.',
          '7...Be6': 'Develop and get ready for ...Qd7.',
          '8.O-O': 'White castles.',
          '8...h5': 'White castled into the h-pawn: attack.',
          '9.Nd2': 'White wants f4.',
          '9...h4': 'Open the h-file against White\'s king.'
        } },
      { id: 'nce2-f4', ch: '2.e4 d4 3.Nce2: ...e5 and ...Be6', name: '4.f4 exf4 5.Nxf4 Bd6',
        pgn: N3EC3 + ' 4.f4 exf4 5.Nxf4 Bd6 6.d3 c5 7.Nf3 Nc6 8.Be2 Nge7 9.O-O O-O',
        notes: {
          '4.f4': 'White hits e5 with a pawn.',
          '4...exf4': 'Take: White\'s knight has to spend a move taking back.',
          '5.Nxf4': 'White takes back.',
          '5...Bd6': 'Hit the knight. Watch it: nothing guards it.',
          '6.d3': 'White guards the knight with the bishop.',
          '6...c5': 'Back up d4.',
          '7.Nf3': 'Develop.',
          '7...Nc6': 'Develop.',
          '8.Be2': 'White gets ready to castle.',
          '8...Nge7': 'The knight can go to g6 to swap off the f4 knight.',
          '9.O-O': 'White castles.',
          '9...O-O': 'Castle. Plan: ...Ng6 and ...Re8, with the e5 square for your pieces.'
        } },
      { id: 'nce2-g3', ch: '2.e4 d4 3.Nce2: ...e5 and ...Be6', name: '4.g3 Nc6 5.Bg2 d3',
        pgn: N3EC3 + ' 4.g3 Nc6 5.Bg2 d3 6.cxd3 Qxd3 7.Nf3 Bg4 8.Nc3 Nb4',
        notes: {
          '4.g3': 'White plans Bg2 before d3.',
          '4...Nc6': 'Develop and guard e5.',
          '5.Bg2': 'The bishop is on g2, but d3 is not played.',
          '5...d3': 'The wedge: it splits White\'s pawns.',
          '6.cxd3': 'White takes.',
          '6...Qxd3': 'Take back: your queen on d3 ties up White\'s queenside.',
          '7.Nf3': 'White develops and hits e5.',
          '7...Bg4': 'Pin the knight.',
          '8.Nc3': 'White covers d5 and b5.',
          '8...Nb4': 'The knight threatens ...Nc2+. White is badly tied up.'
        } },
      // Chapter 2: 2.e4 d4, other knight moves
      { id: 'nb1-c4', ch: '2.e4 d4: 3.Nb1 and other knight moves', name: '3.Nb1 Nf6 4.e5 Nd5 5.c4',
        pgn: N3B + ' 4.e5 Nd5 5.c4 Nb4 6.d3 N4c6 7.f4 f6 8.Nf3 fxe5 9.Nxe5 Nxe5 10.fxe5 Nc6',
        notes: {
          '3.Nb1': 'The knight goes home, to come out via d2 or after c3.',
          '3...Nf6': 'Develop and hit e4.',
          '4.e5': 'White kicks the knight.',
          '4...Nd5': 'Centralise.',
          '5.c4': 'White kicks it again.',
          '5...Nb4': 'The knight eyes c2 and d3.',
          '6.d3': 'White covers d3.',
          '6...N4c6': 'Now hit e5.',
          '7.f4': 'White guards e5 with a pawn.',
          '7...f6': 'Break up White\'s centre.',
          '8.Nf3': 'Develop.',
          '8...fxe5': 'Take.',
          '9.Nxe5': 'White takes back with the knight.',
          '9...Nxe5': 'Swap knights.',
          '10.fxe5': 'White takes back.',
          '10...Nc6': 'Hit e5 again. Plan: ...e6, ...Bc5 or ...Be7 and castle; e5 is weak.'
        } },
      { id: 'nb1-nf3', ch: '2.e4 d4: 3.Nb1 and other knight moves', name: '4.e5 Nd5 5.Nf3 c5',
        pgn: N3B + ' 4.e5 Nd5 5.Nf3 c5 6.Bc4 Nc6 7.O-O Bf5 8.d3 e6',
        notes: {
          '5.Nf3': 'White develops first.',
          '5...c5': 'Back up d4 and gain space.',
          '6.Bc4': 'White hits the d5 knight.',
          '6...Nc6': 'Develop and hit e5.',
          '7.O-O': 'White castles.',
          '7...Bf5': 'The bishop comes out before ...e6.',
          '8.d3': 'White guards e4 and opens the c1 bishop.',
          '8...e6': 'Now the d5 knight is firm. Plan: ...Be7, ...O-O and ...Qc7 against e5.'
        } },
      { id: 'nb1-bc4', ch: '2.e4 d4: 3.Nb1 and other knight moves', name: '4.e5 Nd5 5.Bc4 Nb6',
        pgn: N3B + ' 4.e5 Nd5 5.Bc4 Nb6 6.Bb3 Nc6 7.Nf3 d3 8.cxd3 Bf5 9.O-O e6',
        notes: {
          '5.Bc4': 'White hits the knight.',
          '5...Nb6': 'Hit the bishop back.',
          '6.Bb3': 'The bishop steps back.',
          '6...Nc6': 'Develop and hit e5.',
          '7.Nf3': 'White guards e5.',
          '7...d3': 'The wedge: White has to take, and the d3 pawn becomes a target.',
          '8.cxd3': 'White takes.',
          '8...Bf5': 'Hit d3.',
          '9.O-O': 'White castles.',
          '9...e6': 'Open the f8 bishop. Next ...Bxd3 or ...Qxd3 wins the pawn back with a fine game.'
        } },
      { id: 'nb1-d3', ch: '2.e4 d4: 3.Nb1 and other knight moves', name: '3.Nb1 Nf6 4.d3 e5',
        pgn: N3B + ' 4.d3 e5 5.Nf3 Nc6 6.Be2 Be7 7.O-O O-O 8.c3 a5',
        notes: {
          '4.d3': 'White guards e4.',
          '4...e5': 'Take the big centre.',
          '5.Nf3': 'Develop, hitting e5.',
          '5...Nc6': 'Guard e5.',
          '6.Be2': 'Develop.',
          '6...Be7': 'Develop.',
          '7.O-O': 'White castles.',
          '7...O-O': 'Castle.',
          '8.c3': 'White hits d4.',
          '8...a5': 'Keep b4 for your pieces and stop White gaining space with b4. Black has more space.'
        } },
      { id: 'nd5', ch: '2.e4 d4: 3.Nb1 and other knight moves', name: '3.Nd5 c6',
        pgn: '1.Nc3 d5 2.e4 d4 3.Nd5 c6 4.Nf4 e5 5.Nd3 Nd7 6.c3 Ngf6',
        notes: {
          '3.Nd5': 'The knight jumps forward instead of back.',
          '3...c6': 'Kick it at once.',
          '4.Nf4': 'The knight has to go to f4.',
          '4...e5': 'Kick it again: the big centre with tempo.',
          '5.Nd3': 'The knight hits e5.',
          '5...Nd7': 'Guard e5.',
          '6.c3': 'White hits d4.',
          '6...Ngf6': 'Develop and hit e4. Plan: ...Bd6 and ...O-O; White\'s knight on d3 blocks the d-pawn.'
        } },
      { id: 'nb5', ch: '2.e4 d4: 3.Nb1 and other knight moves', name: '3.Nb5 a6',
        pgn: '1.Nc3 d5 2.e4 d4 3.Nb5 a6 4.Na3 e5 5.Nf3 Nc6 6.Bc4 Bd6 7.O-O Nf6 8.d3 O-O',
        notes: {
          '3.Nb5': 'The knight hits c7 and a7.',
          '3...a6': 'Kick it: it has to go to the edge.',
          '4.Na3': 'The knight goes to a3.',
          '4...e5': 'Take the big centre.',
          '5.Nf3': 'Develop, hitting e5.',
          '5...Nc6': 'Guard e5.',
          '6.Bc4': 'Develop.',
          '6...Bd6': 'Guard e5 and get ready to castle.',
          '7.O-O': 'White castles.',
          '7...Nf6': 'Develop.',
          '8.d3': 'Quiet.',
          '8...O-O': 'Castle. The a3 knight is offside and you have more space.'
        } },
      // Chapter 3: 2.d4
      { id: 'veresov', ch: '2.d4: Jobava, Veresov and Blackmar-Diemer', name: 'Veresov: 3.Bg5 h6 4.Bxf6',
        pgn: N3DC3 + ' 3.Bg5 h6 4.Bxf6 exf6 5.Nf3 c6 6.e3 Bd6 7.Bd3 O-O 8.O-O Re8 9.Ne2 Nd7',
        notes: {
          '2.d4': 'The same as 1.d4 d5 2.Nc3: your Vs 1.d4 sidelines course.',
          '2...Nf6': 'Develop, as in your Slav and Vs 1.d4 sidelines courses.',
          '3.Bg5': 'The Veresov: White pins the knight.',
          '3...h6': 'Ask the bishop.',
          '4.Bxf6': 'White takes.',
          '4...exf6': 'Take with the e-pawn: your bishops come out easily.',
          '5.Nf3': 'Develop.',
          '5...c6': 'Solid: d5 is secure and you have the two bishops.',
          '6.e3': 'Solid.',
          '6...Bd6': 'Develop.',
          '7.Bd3': 'Develop.',
          '7...O-O': 'Castle.',
          '8.O-O': 'White castles.',
          '8...Re8': 'The rook to the open e-file.',
          '9.Ne2': 'The knight heads for g3.',
          '9...Nd7': 'Develop. Plan: ...Nf8 and ...Qc7; your bishops are the long-term plus.'
        } },
      { id: 'veresov-bh4', ch: '2.d4: Jobava, Veresov and Blackmar-Diemer', name: 'Veresov: 4.Bh4 c5',
        pgn: N3DC3 + ' 3.Bg5 h6 4.Bh4 c5 5.e3 cxd4 6.exd4 Nc6 7.Nf3 Bg4 8.Be2 e6 9.O-O Bd6',
        notes: {
          '4.Bh4': 'White keeps the bishop.',
          '4...c5': 'Hit d4 while the bishop is away.',
          '5.e3': 'White guards d4.',
          '5...cxd4': 'Exchange.',
          '6.exd4': 'White takes back.',
          '6...Nc6': 'Hit d4.',
          '7.Nf3': 'White guards d4.',
          '7...Bg4': 'Pin the knight that guards d4.',
          '8.Be2': 'Develop.',
          '8...e6': 'Solid: open the f8 bishop.',
          '9.O-O': 'White castles.',
          '9...Bd6': 'Develop and castle next. The d4 pawn is a target for the rest of the game.'
        } },
      { id: 'jobava', ch: '2.d4: Jobava, Veresov and Blackmar-Diemer', name: 'Jobava London: 3.Bf4 Bf5',
        pgn: N3J + ' 4.Nf3 e6 5.e3 Bd6 6.Ne5 Nbd7 7.Bd3 O-O 8.O-O Bxd3 9.cxd3 Qe7',
        notes: {
          '3.Bf4': 'The Jobava London.',
          '3...Bf5': 'Your bishop comes out, mirroring White\'s.',
          '4.Nf3': 'Develop.',
          '4...e6': 'Solid, as in Beat the London and your Vs 1.d4 sidelines course.',
          '5.e3': 'Solid.',
          '5...Bd6': 'Challenge the f4 bishop.',
          '6.Ne5': 'The knight jumps in.',
          '6...Nbd7': 'Challenge the e5 knight.',
          '7.Bd3': 'White offers a bishop trade.',
          '7...O-O': 'Castle first.',
          '8.O-O': 'White castles.',
          '8...Bxd3': 'Trade bishops.',
          '9.cxd3': 'White takes back.',
          '9...Qe7': 'Connect the rooks. Plan: ...c5 or ...Ne8 and ...f6 to kick the e5 knight.'
        } },
      { id: 'jobava-nb5', ch: '2.d4: Jobava, Veresov and Blackmar-Diemer', name: 'Jobava: 4.Nb5 Na6',
        pgn: N3J + ' 4.Nb5 Na6 5.e3 c6 6.Nc3 e6 7.Bd3 Bxd3 8.cxd3 Be7',
        notes: {
          '4.Nb5': 'The knight hits c7.',
          '4...Na6': 'Guard c7.',
          '5.e3': 'Solid.',
          '5...c6': 'Kick the knight.',
          '6.Nc3': 'The knight goes back.',
          '6...e6': 'Solid.',
          '7.Bd3': 'White offers a bishop trade.',
          '7...Bxd3': 'Trade.',
          '8.cxd3': 'White takes back.',
          '8...Be7': 'Develop and castle next. The a6 knight comes back via c7 or b4.'
        } },
      { id: 'jobava-f3', ch: '2.d4: Jobava, Veresov and Blackmar-Diemer', name: 'Jobava: 4.f3 and g4',
        pgn: N3J + ' 4.f3 e6 5.g4 Bg6 6.h4 h5 7.g5 Nfd7 8.e4 dxe4 9.fxe4 Bb4',
        notes: {
          '4.f3': 'White wants g4 and e4.',
          '4...e6': 'Solid.',
          '5.g4': 'White chases the bishop.',
          '5...Bg6': 'Step back.',
          '6.h4': 'White threatens h5 to trap the bishop.',
          '6...h5': 'Stop it.',
          '7.g5': 'White kicks the knight.',
          '7...Nfd7': 'The knight steps back.',
          '8.e4': 'White takes the centre.',
          '8...dxe4': 'Take.',
          '9.fxe4': 'White takes back.',
          '9...Bb4': 'Pin the knight and hit e4: White\'s pawns are loose.'
        } },
      { id: 'jobava-e3', ch: '2.d4: Jobava, Veresov and Blackmar-Diemer', name: 'Jobava: 4.e3 e6 5.Bd3',
        pgn: N3J + ' 4.e3 e6 5.Bd3 Bxd3 6.Qxd3 c5 7.Nf3 Nc6',
        notes: {
          '4.e3': 'Solid.',
          '4...e6': 'Solid.',
          '5.Bd3': 'White offers a bishop trade.',
          '5...Bxd3': 'Trade.',
          '6.Qxd3': 'White takes back with the queen.',
          '6...c5': 'Hit d4.',
          '7.Nf3': 'Develop.',
          '7...Nc6': 'Develop. Plan: ...Be7, ...O-O and ...Rc8.'
        } },
      { id: 'd4-nf3', ch: '2.d4: Jobava, Veresov and Blackmar-Diemer', name: '2.d4 Nf6 3.Nf3 e6',
        pgn: N3DC3 + ' 3.Nf3 e6 4.Bf4 c5 5.e3 a6 6.Be2 b5',
        notes: {
          '3.Nf3': 'Develop.',
          '3...e6': 'Solid, as in your Vs 1.d4 sidelines course.',
          '4.Bf4': 'The bishop comes out.',
          '4...c5': 'Hit d4.',
          '5.e3': 'Solid.',
          '5...a6': 'Stop Nb5.',
          '6.Be2': 'Develop.',
          '6...b5': 'Gain space on the queenside. Next ...Bb7 and ...Nc6.'
        } },
      { id: 'bdg', ch: '2.d4: Jobava, Veresov and Blackmar-Diemer', name: 'Blackmar-Diemer: 3.e4 dxe4 4.f3',
        pgn: N3DC3 + ' 3.e4 dxe4 4.f3 Bf5 5.fxe4 Nxe4 6.Qf3 Nxc3 7.bxc3 e6 8.Qxb7 Nd7 9.Nf3 Rb8',
        notes: {
          '3.e4': 'The Blackmar-Diemer Gambit by another move order.',
          '3...dxe4': 'Take the pawn.',
          '4.f3': 'White offers another pawn.',
          '4...Bf5': 'Develop with an eye on e4.',
          '5.fxe4': 'White takes back.',
          '5...Nxe4': 'Take back: you are a pawn up.',
          '6.Qf3': 'White hits the knight, with b7 behind it.',
          '6...Nxc3': 'Trade the knight before it is lost.',
          '7.bxc3': 'White takes back.',
          '7...e6': 'Guard the f5 bishop.',
          '8.Qxb7': 'White takes b7.',
          '8...Nd7': 'Develop.',
          '9.Nf3': 'Develop.',
          '9...Rb8': 'Chase the queen. White\'s pawns on c2 and c3 are weak.'
        } },
      // Chapter 4: other second moves
      { id: 'nf3', ch: 'Second moves: 2.Nf3, 2.g3, 2.f4, 2.e3, 2.b3, 2.d3', name: '2.Nf3 Nf6 3.e3 e6',
        pgn: '1.Nc3 d5 2.Nf3 Nf6 3.e3 e6 4.d4 Be7 5.Bd3 O-O 6.O-O c5 7.b3 Nc6 8.Bb2 b6',
        notes: {
          '2.Nf3': 'White develops the other knight.',
          '2...Nf6': 'Develop, as in Vs English and Reti.',
          '3.e3': 'Quiet.',
          '3...e6': 'Solid.',
          '4.d4': 'Centre.',
          '4...Be7': 'Develop.',
          '5.Bd3': 'Develop.',
          '5...O-O': 'Castle.',
          '6.O-O': 'White castles.',
          '6...c5': 'Hit d4.',
          '7.b3': 'A fianchetto.',
          '7...Nc6': 'Develop.',
          '8.Bb2': 'Develop.',
          '8...b6': 'Your own fianchetto: ...Bb7, ...Rc8 and ...cxd4 when it suits you.'
        } },
      { id: 'nf3-g3', ch: 'Second moves: 2.Nf3, 2.g3, 2.f4, 2.e3, 2.b3, 2.d3', name: '2.Nf3 Nf6 3.g3 d4',
        pgn: '1.Nc3 d5 2.Nf3 Nf6 3.g3 d4 4.Nb1 c5 5.d3 Nc6 6.Bg2 e5 7.O-O Be7',
        notes: {
          '3.g3': 'A fianchetto without d4.',
          '3...d4': 'No d4 from White, so kick the knight.',
          '4.Nb1': 'The knight goes home.',
          '4...c5': 'Back up d4.',
          '5.d3': 'Quiet.',
          '5...Nc6': 'Develop.',
          '6.Bg2': 'Develop.',
          '6...e5': 'The big centre.',
          '7.O-O': 'White castles.',
          '7...Be7': 'Develop and castle next. White\'s pieces have little room.'
        } },
      { id: 'g3', ch: 'Second moves: 2.Nf3, 2.g3, 2.f4, 2.e3, 2.b3, 2.d3', name: '2.g3 d4 3.Ne4 f5',
        pgn: '1.Nc3 d5 2.g3 d4 3.Ne4 f5 4.Ng5 e5 5.d3 Bb4+ 6.Bd2 Bxd2+ 7.Qxd2 c5 8.c3 Nc6 9.Bg2 Nf6',
        notes: {
          '2.g3': 'A fianchetto first.',
          '2...d4': 'Kick the knight.',
          '3.Ne4': 'The knight goes to the centre.',
          '3...f5': 'Kick it again.',
          '4.Ng5': 'The knight eyes e6.',
          '4...e5': 'A huge centre.',
          '5.d3': 'Quiet.',
          '5...Bb4+': 'Check to trade White\'s dark bishop.',
          '6.Bd2': 'White blocks.',
          '6...Bxd2+': 'Trade.',
          '7.Qxd2': 'White takes back.',
          '7...c5': 'Back up d4.',
          '8.c3': 'White hits d4.',
          '8...Nc6': 'Guard d4.',
          '9.Bg2': 'Develop.',
          '9...Nf6': 'Develop. Next ...h6 sends the g5 knight back.'
        } },
      { id: 'g3-nb1', ch: 'Second moves: 2.Nf3, 2.g3, 2.f4, 2.e3, 2.b3, 2.d3', name: '2.g3 d4 3.Nb1 e5',
        pgn: '1.Nc3 d5 2.g3 d4 3.Nb1 e5 4.d3 c5 5.Bg2 Nc6 6.Nf3 Bd6 7.O-O Nge7',
        notes: {
          '3.Nb1': 'The knight goes home.',
          '3...e5': 'Against a fianchetto, take the full centre.',
          '4.d3': 'Quiet.',
          '4...c5': 'Back up d4.',
          '5.Bg2': 'Develop.',
          '5...Nc6': 'Develop.',
          '6.Nf3': 'Develop, hitting e5.',
          '6...Bd6': 'Guard e5.',
          '7.O-O': 'White castles.',
          '7...Nge7': 'Develop; the knight leaves f7 free for ...f6 or ...f5. Then castle.'
        } },
      { id: 'f4', ch: 'Second moves: 2.Nf3, 2.g3, 2.f4, 2.e3, 2.b3, 2.d3', name: '2.f4 Nf6 3.Nf3 d4',
        pgn: '1.Nc3 d5 2.f4 Nf6 3.Nf3 d4 4.Nb1 c5 5.e3 a6 6.Be2 g6',
        notes: {
          '2.f4': 'A Bird with Nc3.',
          '2...Nf6': 'Develop.',
          '3.Nf3': 'Develop.',
          '3...d4': 'Kick the knight. 4.Ne4? just loses it: see the traps.',
          '4.Nb1': 'The knight goes home.',
          '4...c5': 'Back up d4.',
          '5.e3': 'White hits d4.',
          '5...a6': 'Stop Bb5.',
          '6.Be2': 'Develop.',
          '6...g6': 'Your bishop goes to g7 to back up the centre. Then ...Nc6 and castle.'
        } },
      { id: 'e3', ch: 'Second moves: 2.Nf3, 2.g3, 2.f4, 2.e3, 2.b3, 2.d3', name: '2.e3 Nf6 3.Nf3 e6',
        pgn: '1.Nc3 d5 2.e3 Nf6 3.Nf3 e6 4.b3 c5 5.Bb2 Nc6 6.Bb5 Bd7 7.O-O Be7',
        notes: {
          '2.e3': 'Quiet.',
          '2...Nf6': 'Develop.',
          '4.b3': 'A fianchetto.',
          '4...c5': 'Take space.',
          '5.Bb2': 'Develop.',
          '5...Nc6': 'Develop.',
          '6.Bb5': 'White pins.',
          '6...Bd7': 'Break the pin.',
          '7.O-O': 'White castles.',
          '7...Be7': 'Develop and castle next. If Bxc6, ...Bxc6.'
        } },
      { id: 'b3', ch: 'Second moves: 2.Nf3, 2.g3, 2.f4, 2.e3, 2.b3, 2.d3', name: '2.b3 e5',
        pgn: '1.Nc3 d5 2.b3 e5 3.Bb2 Nf6 4.e3 d4 5.Nce2 c5 6.Ng3 Nc6 7.Nf3 h5 8.exd4 exd4',
        notes: {
          '2.b3': 'A fianchetto.',
          '2...e5': 'Take the full centre.',
          '3.Bb2': 'White hits e5.',
          '3...Nf6': 'Develop.',
          '4.e3': 'Quiet.',
          '4...d4': 'Kick the knight.',
          '5.Nce2': 'The knight heads for g3.',
          '5...c5': 'Back up d4.',
          '6.Ng3': 'The knight is on g3.',
          '6...Nc6': 'Develop.',
          '7.Nf3': 'White hits e5.',
          '7...h5': 'A knight on g3: chase it with the h-pawn.',
          '8.exd4': 'White swaps.',
          '8...exd4': 'Take back, keeping the pawn on c5 next to d4. Next ...h4.'
        } },
      { id: 'd3', ch: 'Second moves: 2.Nf3, 2.g3, 2.f4, 2.e3, 2.b3, 2.d3', name: '2.d3 e5 3.Nf3 Nc6',
        pgn: '1.Nc3 d5 2.d3 e5 3.Nf3 Nc6 4.g3 d4 5.Ne4 f5 6.Ned2 Nf6',
        notes: {
          '2.d3': 'Quiet.',
          '2...e5': 'Take the full centre.',
          '3.Nf3': 'White hits e5.',
          '3...Nc6': 'Guard e5.',
          '4.g3': 'A fianchetto.',
          '4...d4': 'Kick the knight.',
          '5.Ne4': 'The knight goes to the centre.',
          '5...f5': 'Kick it again.',
          '6.Ned2': 'Back.',
          '6...Nf6': 'Develop. Plan: ...Bd6, ...O-O and ...e4 when it is ready.'
        } },
      // Chapter 5: traps
      { id: 'trap-bc4', ch: 'Traps', name: 'Trap: 5.Bc4? loses a bishop',
        pgn: N3GC3 + ' 5.Bc4 Bxc4 6.d3 Be6',
        notes: {
          '5.Bc4': 'It looks like a normal bishop trade, but nothing can take back on c4.',
          '5...Bxc4': 'Take the free bishop.',
          '6.d3': 'White hits the bishop.',
          '6...Be6': 'Step back: you are a whole piece up.'
        } },
      { id: 'trap-bb5', ch: 'Traps', name: 'Trap: ...d3 and ...b5 catch the bishop',
        pgn: N3GC3 + ' 5.c3 Nc6 6.Bb5 Ne7 7.Nf3 a6 8.Ba4 d3 9.Nxe5 b5 10.Nxd3 bxa4',
        notes: {
          '6.Bb5': 'White pins the c6 knight.',
          '6...Ne7': 'Develop: the c6 knight is guarded twice.',
          '7.Nf3': 'White hits e5.',
          '7...a6': 'Ask the bishop.',
          '8.Ba4': 'The bishop keeps the pin.',
          '8...d3': 'The wedge, and a trick: if Nxe5, the bishop on a4 is caught.',
          '9.Nxe5': 'White grabs a pawn.',
          '9...b5': 'Trap the bishop.',
          '10.Nxd3': 'White takes a second pawn.',
          '10...bxa4': 'Take the bishop: a piece for two pawns.'
        } },
      { id: 'trap-nxe4', ch: 'Traps', name: 'Trap: 4.Nf3? drops e4',
        pgn: N3B + ' 4.Nf3 Nxe4 5.Qe2 Nf6 6.Nxd4 Qxd4 7.c3 Qe4 8.d4 Qxe2+ 9.Bxe2 Bf5',
        notes: {
          '4.Nf3': 'Natural, but e4 is no longer guarded.',
          '4...Nxe4': 'Take the free pawn.',
          '5.Qe2': 'White hits the knight.',
          '5...Nf6': 'Step back.',
          '6.Nxd4': 'White wants the pawn back, but forgets that your queen guards d4.',
          '6...Qxd4': 'Take the knight.',
          '7.c3': 'White hits the queen.',
          '7...Qe4': 'Offer a queen trade: when you are a piece up, trades help you.',
          '8.d4': 'White grabs space instead of trading.',
          '8...Qxe2+': 'Trade queens.',
          '9.Bxe2': 'White takes back.',
          '9...Bf5': 'Develop. You are a piece up.'
        } },
      { id: 'trap-f4', ch: 'Traps', name: 'Trap: 6.Nf3? loses the f4 knight',
        pgn: N3EC3 + ' 4.f4 exf4 5.Nxf4 Bd6 6.Nf3 Bxf4',
        notes: {
          '6.Nf3': 'Natural, but the f4 knight has no guard.',
          '6...Bxf4': 'Take the free knight.'
        } },
      { id: 'trap-ne4', ch: 'Traps', name: 'Trap: 4.Ne4? loses the knight',
        pgn: '1.Nc3 d5 2.f4 Nf6 3.Nf3 d4 4.Ne4 Nxe4 5.c3 c5',
        notes: {
          '4.Ne4': 'The knight goes to the centre, but nothing guards it.',
          '4...Nxe4': 'Take the free knight.',
          '5.c3': 'White hits d4.',
          '5...c5': 'Guard d4. You are a piece up.'
        } },
    ],
  };

  // Vs 1.Nc3 decision tree: White's choice, then your move
  VSNC3.tree = { q: 'You answer 1.Nc3 with 1...d5. What does White play next?', opts: [
    opt('2.e4', '1.Nc3 d5 2.e4', 'd4', 'Gain space with a tempo on the knight.', 'nce2-main', { q: 'Where does the knight go?', opts: [
      opt('3.Nce2', '1.Nc3 d5 2.e4 d4 3.Nce2', 'e5', 'Build the big centre.', 'nce2-main', { q: 'White\'s fourth move?', opts: [
        opt('4.Ng3', N3EC3 + ' 4.Ng3', 'Be6', 'Develop and cover f5 and c4.', 'nce2-main', { q: 'White\'s fifth move?', opts: [
          opt('5.Nf3', N3GC3 + ' 5.Nf3', 'f6', 'Hold e5 with a pawn.', 'nce2-main', { q: 'White\'s sixth move?', opts: [
            opt('6.Bb5+', N3GC3 + ' 5.Nf3 f6 6.Bb5+', 'c6', 'Block with a pawn, then ...Qd7 and ...c5.', 'nce2-main'),
            opt('6.d3', N3GC3 + ' 5.Nf3 f6 6.d3', 'c5', 'Back up d4, then ...g6 and ...Ne7-c6.', 'nce2-d3'),
          ] }),
          opt('5.c3', N3GC3 + ' 5.c3', 'Nc6', 'Develop and guard d4.', 'nce2-c3', { q: 'White\'s sixth move?', opts: [
            opt('6.Nf3', N3GC3 + ' 5.c3 Nc6 6.Nf3', 'd3', 'The wedge: d2-d4 is stopped and the f1 bishop is buried.', 'nce2-c3'),
            opt('6.Bb5', N3GC3 + ' 5.c3 Nc6 6.Bb5', 'Ne7', 'Guard c6 twice; after ...a6 and Ba4, ...d3 sets a trap.', 'trap-bb5'),
          ] }),
          opt('5.Bb5+', N3GC3 + ' 5.Bb5+', 'c6', 'Block with a pawn and gain time on the bishop.', 'nce2-bb5'),
          opt('5.Bc4?', N3GC3 + ' 5.Bc4', 'Bxc4', 'Nothing can take back: a free bishop.', 'trap-bc4'),
        ] }),
        opt('4.Nf3', N3EC3 + ' 4.Nf3', 'f6', 'Hold e5; against c3, ...d3.', 'nce2-nf3'),
        opt('4.c3', N3EC3 + ' 4.c3', 'c5', 'Back up d4, then ...h5 against Ng3.', 'nce2-c3-4'),
        opt('4.d3', N3EC3 + ' 4.d3', 'c5', 'Back up d4; after castling, ...h5-h4.', 'nce2-d3-4'),
        opt('4.f4', N3EC3 + ' 4.f4', 'exf4', 'Take: after 5.Nxf4, ...Bd6 hits the knight.', 'nce2-f4', { q: 'After 5.Nxf4 Bd6, White\'s sixth move?', opts: [
          opt('6.d3', N3EC3 + ' 4.f4 exf4 5.Nxf4 Bd6 6.d3', 'c5', 'Back up d4 and develop.', 'nce2-f4'),
          opt('6.Nf3?', N3EC3 + ' 4.f4 exf4 5.Nxf4 Bd6 6.Nf3', 'Bxf4', 'The f4 knight had no guard.', 'trap-f4'),
        ] }),
        opt('4.g3', N3EC3 + ' 4.g3', 'Nc6', 'Develop; after Bg2, ...d3.', 'nce2-g3'),
      ] }),
      opt('3.Nb1', '1.Nc3 d5 2.e4 d4 3.Nb1', 'Nf6', 'Develop and hit e4.', 'nb1-c4', { q: 'White\'s fourth move?', opts: [
        opt('4.e5', N3B + ' 4.e5', 'Nd5', 'Centralise.', 'nb1-c4', { q: 'White\'s fifth move?', opts: [
          opt('5.c4', N3B + ' 4.e5 Nd5 5.c4', 'Nb4', 'Eye c2 and d3, then ...N4c6 against e5.', 'nb1-c4'),
          opt('5.Nf3', N3B + ' 4.e5 Nd5 5.Nf3', 'c5', 'Back up d4, then ...Nc6 and ...Bf5.', 'nb1-nf3'),
          opt('5.Bc4', N3B + ' 4.e5 Nd5 5.Bc4', 'Nb6', 'Hit the bishop back.', 'nb1-bc4'),
        ] }),
        opt('4.d3', N3B + ' 4.d3', 'e5', 'Take the big centre.', 'nb1-d3'),
        opt('4.Nf3?', N3B + ' 4.Nf3', 'Nxe4', 'e4 has no guard: take it.', 'trap-nxe4'),
      ] }),
      opt('3.Nd5', '1.Nc3 d5 2.e4 d4 3.Nd5', 'c6', 'Kick it, then ...e5 kicks it again.', 'nd5'),
      opt('3.Nb5', '1.Nc3 d5 2.e4 d4 3.Nb5', 'a6', 'Send it to the edge.', 'nb5'),
    ] }),
    opt('2.d4', '1.Nc3 d5 2.d4', 'Nf6', 'Your Vs 1.d4 sidelines course.', 'veresov', { q: 'White\'s third move?', opts: [
      opt('3.Bf4, the Jobava London', N3DC3 + ' 3.Bf4', 'Bf5', 'Your bishop comes out, mirroring White\'s.', 'jobava', { q: 'White\'s fourth move?', opts: [
        opt('4.Nf3', N3J + ' 4.Nf3', 'e6', 'Solid, then ...Bd6 against the f4 bishop.', 'jobava'),
        opt('4.Nb5', N3J + ' 4.Nb5', 'Na6', 'Guard c7, then ...c6 kicks the knight.', 'jobava-nb5'),
        opt('4.f3', N3J + ' 4.f3', 'e6', 'Solid; meet g4 with ...Bg6 and h4 with ...h5.', 'jobava-f3'),
        opt('4.e3', N3J + ' 4.e3', 'e6', 'Solid; trade on d3 and hit d4 with ...c5.', 'jobava-e3'),
      ] }),
      opt('3.Bg5, the Veresov', N3DC3 + ' 3.Bg5', 'h6', 'Ask the bishop.', 'veresov', { q: 'White\'s fourth move?', opts: [
        opt('4.Bxf6', N3DC3 + ' 3.Bg5 h6 4.Bxf6', 'exf6', 'Take with the e-pawn: two bishops and open lines.', 'veresov'),
        opt('4.Bh4', N3DC3 + ' 3.Bg5 h6 4.Bh4', 'c5', 'Hit d4 while the bishop is away.', 'veresov-bh4'),
      ] }),
      opt('3.Nf3', N3DC3 + ' 3.Nf3', 'e6', 'Solid; after 4.Bf4, ...c5 and ...a6.', 'd4-nf3'),
      opt('3.e4, a Blackmar-Diemer', N3DC3 + ' 3.e4', 'dxe4', 'Take the gambit pawn.', 'bdg'),
    ] }),
    opt('2.Nf3', '1.Nc3 d5 2.Nf3', 'Nf6', 'Develop.', 'nf3', { q: 'White\'s third move?', opts: [
      opt('3.e3', '1.Nc3 d5 2.Nf3 Nf6 3.e3', 'e6', 'Solid, then ...Be7, ...O-O and ...c5.', 'nf3'),
      opt('3.g3', '1.Nc3 d5 2.Nf3 Nf6 3.g3', 'd4', 'No d4 from White: kick the knight.', 'nf3-g3'),
    ] }),
    opt('2.g3', '1.Nc3 d5 2.g3', 'd4', 'Kick the knight.', 'g3', { q: 'Where does the knight go?', opts: [
      opt('3.Ne4', '1.Nc3 d5 2.g3 d4 3.Ne4', 'f5', 'Kick it again, then ...e5.', 'g3'),
      opt('3.Nb1', '1.Nc3 d5 2.g3 d4 3.Nb1', 'e5', 'Against a fianchetto, the full centre.', 'g3-nb1'),
    ] }),
    opt('2.f4', '1.Nc3 d5 2.f4', 'Nf6', 'Develop; after 3.Nf3, ...d4.', 'f4', { q: 'After 3.Nf3 d4, where does the knight go?', opts: [
      opt('4.Nb1', '1.Nc3 d5 2.f4 Nf6 3.Nf3 d4 4.Nb1', 'c5', 'Back up d4.', 'f4'),
      opt('4.Ne4?', '1.Nc3 d5 2.f4 Nf6 3.Nf3 d4 4.Ne4', 'Nxe4', 'Nothing guards it: take the knight.', 'trap-ne4'),
    ] }),
    opt('2.e3', '1.Nc3 d5 2.e3', 'Nf6', 'Develop, then ...e6 and ...c5.', 'e3'),
    opt('2.b3', '1.Nc3 d5 2.b3', 'e5', 'Take the full centre, then ...d4.', 'b3'),
    opt('2.d3', '1.Nc3 d5 2.d3', 'e5', 'Take the full centre, then ...d4.', 'd3'),
  ] };
  VSNC3.rules = [
    ['If the c3 knight blocks the c-pawn and White has not played d4', 'Push ...d4: it gains space with a tempo on the knight.'],
    ['If a white knight lands on g3', 'Chase it with ...h5 and ...h4.'],
    ['If White plays c3, or Bg2, before d3', 'Push ...d3: a wedge that cramps White\'s queenside.'],
    ['If White plays 2.d4', 'Play your Vs 1.d4 sidelines moves: ...Nf6, then ...Bf5 against Bf4, ...h6 against Bg5, ...dxe4 against e4.'],
    ['Before every move, look for loose white pieces', 'Bc4 against your bishop on e6, a knight on e4 or f4, the e4 pawn after Nb1 and Nf3: take what is free.'],
  ];

  // Vs the Torre, Colle and Catalan setups: 1.d4 d5 2.Nf3 Nf6 and White's third moves (3.Bf4 is Beat the London's,
  // 3.c4 the Slav's; the moves there are theirs).
  const NFD = '1.d4 d5 2.Nf3 Nf6', NFT = NFD + ' 3.Bg5 Ne4', NFC = NFD + ' 3.e3 c5', NFG = NFD + ' 3.g3 Bf5';
  const VSNF3D4 = {
    id: 'vsnf3d4', name: 'Vs the Torre, Colle and Catalan setups (1.d4 d5 2.Nf3)', color: 'b', sig: ['d5', 'Nf6'],
    match: [NFD + ' 3.Bg5', NFD + ' 3.e3', NFD + ' 3.g3', NFD + ' 3.Nc3', NFD + ' 3.c3', NFD + ' 3.Nbd2', NFD + ' 3.b3',
      NFD + ' 3.h3', NFD + ' 3.a3', NFD + ' 3.Ne5', NFD + ' 3.Bd2', NFD + ' 3.Qd3', NFD + ' 3.Bd3', NFD + ' 3.e4', NFD + ' 3.g4'],
    tag: 'After 1.d4 d5 2.Nf3 Nf6: the Torre (3.Bg5), the Colle and Zukertort (3.e3), the Catalan setup without c4 (3.g3) and every other third move.',
    intro: 'You answer 1.d4 with 1...d5 and 2.Nf3 with 2...Nf6. Against 3.c4 you play the Slav and against 3.Bf4 Beat the London; this course covers the rest. Against the Torre (3.Bg5) jump into e4 at once: ...Ne4 hits the bishop, then ...c5 and ...Qb6 go after b2, which the bishop has left behind. Against the Colle (3.e3) hit d4 with ...c5, develop with ...Nc6 and bring the bishop out to g4 before ...e6. Against 3.g3 your bishop comes to f5, as in the Slav, then ...e6, ...Be7 and ...c6. Against 3.Nc3 play ...e6 and ...c5, and against the slow 3.c3, 3.Nbd2 and 3.b3, ...Bf5 or ...c5. The last chapter shows the traps White most often falls into in these systems.',
    ideas: [
      ['Hit the Torre bishop with ...Ne4', 'After 3.Bg5 the knight jumps to e4 and asks the bishop where it is going. If White lets you take on g5, ...Nxg5 wins the bishop pair.'],
      ['...c5 and ...Qb6 against b2', 'When White\'s dark bishop leaves c1 (Bg5, Bf4), b2 loses its guard. ...c5 and ...Qb6 hit it, and natural moves like Nbd2 let you take it.'],
      ['Against the Colle: ...c5, ...Nc6, ...Bg4', 'Hit d4 before White\'s e4 break is ready, and bring the c8 bishop out before ...e6 locks it in.'],
      ['Against g3: bishop to f5', 'As in the Slav, the bishop comes out first, then ...e6, ...Be7, ...c6 and castle. ...h6 keeps a retreat on h7 when Nh4 comes.'],
      ['A big centre with ...f6 and ...e5', 'When White takes on c5 or the Torre bishop gives up the centre, ...f6 and ...e5 grab it with gain of time.'],
    ],
    lines: [
      // Chapter 1: the Torre Attack
      { id: 'torre', ch: 'Torre Attack (3.Bg5)', name: 'Torre main line: 4.Bf4 c5 5.e3 Qb6 6.Qc1',
        pgn: NFT + ' 4.Bf4 c5 5.e3 Qb6 6.Qc1 Nc6 7.c3 Bf5 8.Nbd2 e6 9.Be2 Be7 10.Nxe4 Bxe4 11.O-O O-O',
        notes: {
          '1.d4': 'White opens with the queen\'s pawn.',
          '1...d5': 'Take your share of the centre.',
          '2.Nf3': 'White develops before deciding on c4, Bf4, Bg5, e3 or g3.',
          '2...Nf6': 'Develop and wait for White to show the plan, as in the Slav and Beat the London.',
          '3.Bg5': 'The Torre: the bishop hits the f6 knight.',
          '3...Ne4': 'Jump into e4 and hit the bishop at once.',
          '4.Bf4': 'The most common retreat: a London bishop.',
          '4...c5': 'Hit d4. With the bishop gone from c1, ...Qb6 against b2 comes next.',
          '5.e3': 'White backs up d4.',
          '5...Qb6': 'Hit b2, which the bishop no longer guards.',
          '6.Qc1': 'White guards b2 with the queen.',
          '6...Nc6': 'Develop and press d4 again.',
          '7.c3': 'White holds d4 with a pawn.',
          '7...Bf5': 'The bishop comes out before ...e6, as in the Slav. It also backs up the knight on e4.',
          '8.Nbd2': 'White challenges the e4 knight.',
          '8...e6': 'Now ...e6: the bishop is already outside the pawn chain.',
          '9.Be2': 'White develops.',
          '9...Be7': 'Develop and get ready to castle.',
          '10.Nxe4': 'White trades the strong knight.',
          '10...Bxe4': 'Take back with the bishop, which stays active on e4.',
          '11.O-O': 'White castles.',
          '11...O-O': 'Castle. A comfortable position: ...Rc8, ...Rfd8 and ...cxd4 come next.',
        } },
      { id: 'torre-nbd2', ch: 'Torre Attack (3.Bg5)', name: 'Torre: 6.Nbd2 drops b2',
        pgn: NFT + ' 4.Bf4 c5 5.e3 Qb6 6.Nbd2 Nxd2 7.Qxd2 Qxb2 8.Rc1 c4 9.Be2 e6 10.O-O Bb4 11.c3 Qxd2 12.Nxd2 Ba3',
        notes: {
          '6.Nbd2': 'Natural, but it leaves b2 hanging.',
          '6...Nxd2': 'Trade knights first. After the recapture, b2 still has no guard.',
          '7.Qxd2': 'White takes back with the queen.',
          '7...Qxb2': 'Take the pawn: your queen is safe on b2.',
          '8.Rc1': 'White guards c2 and hopes to chase the queen.',
          '8...c4': 'Take queenside space and keep White\'s bishop off d3.',
          '9.Be2': 'White develops.',
          '9...e6': 'Open the f8 bishop.',
          '10.O-O': 'White castles.',
          '10...Bb4': 'Pin the c-pawn and offer the queen trade on your terms.',
          '11.c3': 'White breaks the pin.',
          '11...Qxd2': 'Trade queens: you stay a pawn up in a calm position.',
          '12.Nxd2': 'White takes back.',
          '12...Ba3': 'Hit the rook. Black is a pawn up and the queenside pawns are strong.',
        } },
      { id: 'torre-c3', ch: 'Torre Attack (3.Bg5)', name: 'Torre: 5.c3',
        pgn: NFT + ' 4.Bf4 c5 5.c3 cxd4 6.cxd4 Qb6 7.Qb3 Qxb3 8.axb3 Nc6 9.e3 e6 10.Nfd2 Bb4',
        notes: {
          '5.c3': 'White supports d4 with the c-pawn first.',
          '5...cxd4': 'Exchange, so b2 and d4 both need guarding.',
          '6.cxd4': 'White takes back.',
          '6...Qb6': 'Hit b2 and d4 at once.',
          '7.Qb3': 'White offers a queen trade.',
          '7...Qxb3': 'Take: White\'s pawns are doubled on the b-file.',
          '8.axb3': 'White takes back toward the centre.',
          '8...Nc6': 'Develop and press d4.',
          '9.e3': 'White backs up d4.',
          '9...e6': 'Open the bishop.',
          '10.Nfd2': 'White challenges the e4 knight.',
          '10...Bb4': 'Pin the knight on d2. Black has the easier endgame: White\'s queenside pawns are weak.',
        } },
      { id: 'torre-dxc5', ch: 'Torre Attack (3.Bg5)', name: 'Torre: 5.dxc5',
        pgn: NFT + ' 4.Bf4 c5 5.dxc5 Nc6 6.Nbd2 Nxc5 7.e3 f6 8.Bg3 e5 9.Be2 Be6 10.O-O Be7',
        notes: {
          '5.dxc5': 'White takes the pawn and gives up the centre.',
          '5...Nc6': 'Develop: the c5 pawn can be won back later.',
          '6.Nbd2': 'White develops.',
          '6...Nxc5': 'Pawn back.',
          '7.e3': 'White develops the light bishop next.',
          '7...f6': 'Get ready for ...e5 and the whole centre.',
          '8.Bg3': 'The bishop steps back before ...e5 hits it.',
          '8...e5': 'Take the centre with gain of time.',
          '9.Be2': 'White develops.',
          '9...Be6': 'Develop, backing up d5.',
          '10.O-O': 'White castles.',
          '10...Be7': 'Develop and castle next. Your centre gives you the better game.',
        } },
      { id: 'torre-bh4', ch: 'Torre Attack (3.Bg5)', name: 'Torre: 4.Bh4',
        pgn: NFT + ' 4.Bh4 c5 5.e3 Qb6 6.Qc1 cxd4 7.exd4 Nc6 8.c3 f6 9.Nfd2 g5 10.Bg3 Nxg3 11.hxg3 Bf5',
        notes: {
          '4.Bh4': 'The bishop keeps the pin idea alive.',
          '4...c5': 'Hit d4, with ...Qb6 against b2 next.',
          '5.e3': 'White backs up d4.',
          '6.Qc1': 'White guards b2.',
          '5...Qb6': 'Hit b2, which the bishop no longer guards.',
          '6...cxd4': 'Exchange first.',
          '7.exd4': 'White takes back with the e-pawn.',
          '7...Nc6': 'Develop and press d4.',
          '8.c3': 'White holds d4.',
          '8...f6': 'Take g5 from the bishop and prepare ...g5.',
          '9.Nfd2': 'White challenges the e4 knight.',
          '9...g5': 'Chase the bishop.',
          '10.Bg3': 'The bishop retreats.',
          '10...Nxg3': 'Take it: the bishop pair is yours.',
          '11.hxg3': 'White takes back.',
          '11...Bf5': 'Develop. Black has the two bishops and the better game.',
        } },
      { id: 'torre-be3', ch: 'Torre Attack (3.Bg5)', name: 'Torre: 4.Be3 and Nh4',
        pgn: NFT + ' 4.Be3 Bf5 5.Nh4 e6 6.Nxf5 exf5 7.Nd2 Nd7 8.Nxe4 dxe4 9.g3 Bd6 10.Bg2 O-O 11.O-O Nf6',
        notes: {
          '4.Be3': 'A quieter retreat that guards d4.',
          '4...Bf5': 'Back up the knight and develop the bishop before ...e6.',
          '5.Nh4': 'White goes after the bishop.',
          '5...e6': 'Let it take: you get a strong pawn on f5 and an open e-file.',
          '6.Nxf5': 'White takes the bishop.',
          '6...exf5': 'Take back. The f5 pawn holds e4.',
          '7.Nd2': 'White challenges the e4 knight.',
          '7...Nd7': 'Develop and keep the knight\'s retreat ready.',
          '8.Nxe4': 'White trades.',
          '8...dxe4': 'Take back: the e4 pawn gains space.',
          '9.g3': 'White plans Bg2 to attack e4.',
          '9...Bd6': 'Develop the bishop to its best diagonal.',
          '10.Bg2': 'White completes the fianchetto.',
          '10...O-O': 'Castle.',
          '11.O-O': 'White castles.',
          '11...Nf6': 'The knight guards e4 and d5. An equal, easy position.',
        } },
      { id: 'torre-be3-nbd2', ch: 'Torre Attack (3.Bg5)', name: 'Torre: 4.Be3 and Nbd2',
        pgn: NFT + ' 4.Be3 Bf5 5.Nbd2 e6 6.c3 Bd6 7.Nxe4 Bxe4 8.Bg5 f6 9.Bh4 c5 10.e3 Qb6',
        notes: {
          '5.Nbd2': 'White challenges the knight.',
          '5...e6': 'Solid. ...Bd6 comes next.',
          '6.c3': 'White holds d4.',
          '6...Bd6': 'Develop to the best diagonal.',
          '7.Nxe4': 'White trades.',
          '7...Bxe4': 'Take back with the bishop, which stays active.',
          '8.Bg5': 'White hits the queen.',
          '8...f6': 'Kick the bishop.',
          '9.Bh4': 'The bishop retreats.',
          '9...c5': 'Hit d4.',
          '10.e3': 'White backs up d4.',
          '10...Qb6': 'Hit b2. Black is active and comfortable.',
        } },
      { id: 'torre-h4', ch: 'Torre Attack (3.Bg5)', name: 'Torre: 4.h4',
        pgn: NFT + ' 4.h4 c5 5.dxc5 Nc6 6.Nbd2 Nxc5 7.e3 f6 8.Bf4 e5 9.Bg3 Qb6 10.Rb1 Be6',
        notes: {
          '4.h4': 'White keeps the bishop on g5 and covers it with the h-pawn.',
          '4...c5': 'Hit d4 at once.',
          '5.dxc5': 'White takes the pawn.',
          '5...Nc6': 'Develop: c5 comes back later.',
          '6.Nbd2': 'White develops.',
          '6...Nxc5': 'Pawn back.',
          '7.e3': 'White develops.',
          '7...f6': 'Chase the bishop and prepare ...e5.',
          '8.Bf4': 'The bishop retreats.',
          '8...e5': 'Take the centre with gain of time.',
          '9.Bg3': 'The bishop retreats again.',
          '9...Qb6': 'Hit b2.',
          '10.Rb1': 'White guards b2.',
          '10...Be6': 'Develop. Your big centre gives you the better game.',
        } },
      { id: 'torre-c4', ch: 'Torre Attack (3.Bg5)', name: 'Torre: 4.c4',
        pgn: NFT + ' 4.c4 Nxg5 5.Nxg5 e5 6.Nf3 exd4 7.Qxd4 Nc6 8.Qxd5 Qxd5 9.cxd5 Nb4 10.Na3 Bf5 11.Nd4 Bg6',
        notes: {
          '4.c4': 'White leaves the bishop and hits d5.',
          '4...Nxg5': 'Take the bishop: the pair is yours.',
          '5.Nxg5': 'White takes back.',
          '5...e5': 'Hit d4 and the knight\'s retreat at once.',
          '6.Nf3': 'The knight goes back.',
          '6...exd4': 'Take the centre pawn.',
          '7.Qxd4': 'White takes back.',
          '7...Nc6': 'Develop with a hit on the queen.',
          '8.Qxd5': 'White grabs d5.',
          '8...Qxd5': 'Trade queens.',
          '9.cxd5': 'White takes back.',
          '9...Nb4': 'Hit d5 and c2.',
          '10.Na3': 'White guards c2.',
          '10...Bf5': 'Develop and hit b1.',
          '11.Nd4': 'White guards c2 again.',
          '11...Bg6': 'Keep the bishop. You win d5 back and keep the bishop pair.',
        } },
      { id: 'torre-nbd2-4', ch: 'Torre Attack (3.Bg5)', name: 'Torre: 4.Nbd2',
        pgn: NFT + ' 4.Nbd2 Nxg5 5.Nxg5 e5 6.Ngf3 e4 7.Ng1 c6 8.e3 Nd7 9.c4 Bd6 10.Qb3 Nf6',
        notes: {
          '4.Nbd2': 'White challenges the knight but leaves the bishop unguarded.',
          '4...Nxg5': 'Take the bishop: the pair is yours.',
          '5...e5': 'Hit d4. The g5 knight is loose, so dxe5 drops it.',
          '5.Nxg5': 'White takes back.',
          '6.Ngf3': 'The right retreat (6.dxe5 Qxg5 loses a piece: see the traps).',
          '6...e4': 'Gain space with a hit on the knight.',
          '7.Ng1': 'The knight has to go home.',
          '7...c6': 'Back up d5.',
          '8.e3': 'White develops.',
          '8...Nd7': 'Develop toward f6.',
          '9.c4': 'White hits d5.',
          '9...Bd6': 'Develop to the best diagonal.',
          '10.Qb3': 'White hits b7 and d5.',
          '10...Nf6': 'Guard d5. Black has space and the bishop pair.',
        } },
      { id: 'torre-e3', ch: 'Torre Attack (3.Bg5)', name: 'Torre: 4.e3 f6',
        pgn: NFT + ' 4.e3 f6 5.Bf4 g5 6.Bg3 h5 7.h3 Nxg3 8.fxg3 Qd6',
        notes: {
          '4.e3': 'White leaves the bishop on g5.',
          '4...f6': 'Hit the bishop: it has few squares left.',
          '5.Bf4': 'The bishop retreats (5.Bh4 g5 6.Bg3 h5 is the same).',
          '5...g5': 'Chase it again.',
          '6.Bg3': 'The bishop retreats.',
          '6...h5': 'Threaten ...h4, trapping the bishop.',
          '7.h3': 'White makes room on h2.',
          '7...Nxg3': 'Take the bishop now.',
          '8.fxg3': 'White takes back toward the centre.',
          '8...Qd6': 'Hit the weak g3 pawn. Black has the bishop pair and the better game.',
        } },
      // Chapter 2: the Colle and the Zukertort
      { id: 'colle', ch: 'Colle and Zukertort (3.e3)', name: 'Colle main line: 8.dxc5 and 9.e4',
        pgn: NFC + ' 4.Bd3 Nc6 5.c3 Bg4 6.Nbd2 e6 7.O-O Bd6 8.dxc5 Bxc5 9.e4 O-O 10.h3 Bxf3 11.Qxf3 Ne5',
        notes: {
          '3.e3': 'The Colle: e3, Bd3, c3, Nbd2 and then e4.',
          '3...c5': 'Hit d4 before White\'s e4 break is ready.',
          '4.Bd3': 'The Colle bishop, aimed at your kingside.',
          '4...Nc6': 'More pressure on d4.',
          '5.c3': 'White holds d4.',
          '5...Bg4': 'Bishop out before ...e6, and the pin makes d4 harder to hold.',
          '6.Nbd2': 'White gets ready for e4.',
          '6...e6': 'Now ...e6, with the bishop already outside.',
          '7.O-O': 'White castles.',
          '7...Bd6': 'Develop and watch e5.',
          '8.dxc5': 'White clears the way for e4.',
          '8...Bxc5': 'Take back.',
          '9.e4': 'The Colle break.',
          '9...O-O': 'Castle: your pieces are ready for the open centre.',
          '10.h3': 'White asks the bishop.',
          '10...Bxf3': 'Take: Nxf3 would drop a piece to ...dxe4 (see the traps).',
          '11.Qxf3': 'White takes back with the queen.',
          '11...Ne5': 'Hit the queen and the d3 bishop. Black is better.',
        } },
      { id: 'colle-oo', ch: 'Colle and Zukertort (3.e3)', name: 'Colle: 5.O-O and 6.dxc5',
        pgn: NFC + ' 4.Bd3 Nc6 5.O-O Bg4 6.dxc5 e5 7.Be2 Bxc5 8.c4 e4 9.Nd4 Bxe2 10.Qxe2 Bxd4 11.exd4 Nxd4 12.Qd2 dxc4',
        notes: {
          '5.O-O': 'White castles before c3.',
          '5...Bg4': 'Pin the knight before ...e6.',
          '6.dxc5': 'White gives up the centre.',
          '6...e5': 'Take the centre at once: ...e4 hits the knight next.',
          '7.Be2': 'White gets the bishop out of the way of ...e4.',
          '7...Bxc5': 'Pawn back.',
          '8.c4': 'White hits d5.',
          '8...e4': 'Kick the knight.',
          '9.Nd4': 'The knight goes to the centre.',
          '9...Bxe2': 'Trade the bishops.',
          '10.Qxe2': 'White takes back.',
          '10...Bxd4': 'Take the knight, the only guard of d4.',
          '11.exd4': 'White takes back.',
          '11...Nxd4': 'Take the pawn with a hit on the queen.',
          '12.Qd2': 'The queen moves.',
          '12...dxc4': 'Another pawn. Black is two pawns up.',
        } },
      { id: 'zukertort', ch: 'Colle and Zukertort (3.e3)', name: 'Zukertort: 4.b3 and Bb2',
        pgn: NFC + ' 4.b3 Nc6 5.Bb2 Bg4 6.Be2 e6 7.O-O Rc8 8.dxc5 Bxc5 9.Nbd2 O-O',
        notes: {
          '4.b3': 'The Colle-Zukertort: the bishop goes to b2.',
          '4...Nc6': 'Develop and press d4.',
          '5...Bg4': 'Bishop out before ...e6, pinning the knight.',
          '6...e6': 'Now ...e6, with the bishop outside.',
          '8...Bxc5': 'Take back: the bishop is active on c5.',
          '5.Bb2': 'White completes the setup.',
          '6.Be2': 'White breaks the pin in advance.',
          '7.O-O': 'White castles.',
          '7...Rc8': 'The rook goes to the c-file, where it will press c2 after ...cxd4.',
          '8.dxc5': 'White gives up the centre.',
          '9.Nbd2': 'White develops.',
          '9...O-O': 'Castle. Your pieces are active and d5 is solid.',
        } },
      { id: 'colle-c3', ch: 'Colle and Zukertort (3.e3)', name: 'Colle: 4.c3',
        pgn: NFC + ' 4.c3 e6 5.Bd3 b6 6.Nbd2 Bb7 7.O-O Be7 8.b3 Nc6 9.Bb2 O-O',
        notes: {
          '4.c3': 'White holds d4 at once. Here ...Nc6 is met by dxc5 and b4.',
          '4...e6': 'Solid: the f8 bishop can take back on c5.',
          '5.Bd3': 'The Colle bishop.',
          '5...b6': 'Your light bishop goes to b7 instead.',
          '6...Bb7': 'The bishop takes the long diagonal and watches e4.',
          '7.O-O': 'White castles.',
          '7...Be7': 'Develop.',
          '8.b3': 'White plans Bb2.',
          '8...Nc6': 'Develop and press d4.',
          '9.Bb2': 'White completes the setup.',
          '9...O-O': 'Castle. Your bishop on b7 watches e4, so the Colle break is hard to make.',
        } },
      { id: 'colle-dxc5', ch: 'Colle and Zukertort (3.e3)', name: 'Colle: 4.dxc5 and c4',
        pgn: NFC + ' 4.dxc5 e6 5.c4 Bxc5 6.Nc3 O-O 7.a3 Nc6 8.b4 Bd6 9.cxd5 exd5 10.Be2 a5',
        notes: {
          '4.dxc5': 'White takes at once.',
          '4...e6': 'Open the bishop to take back on c5.',
          '5.c4': 'A Queen\'s Gambit with an extra move for White.',
          '5...Bxc5': 'Pawn back.',
          '6.Nc3': 'White develops.',
          '6...O-O': 'Castle.',
          '7.a3': 'White plans b4.',
          '7...Nc6': 'Develop.',
          '8.b4': 'White gains space with a hit on the bishop.',
          '8...Bd6': 'The bishop eyes h2.',
          '9.cxd5': 'White trades.',
          '9...exd5': 'Take back toward the centre: your pieces are free.',
          '10.Be2': 'White develops.',
          '10...a5': 'Hit b4 and open the a-file. An equal, active game.',
        } },
      { id: 'colle-b4', ch: 'Colle and Zukertort (3.e3)', name: 'Colle: 4.dxc5 and 5.b4',
        pgn: NFC + ' 4.dxc5 e6 5.b4 a5 6.c3 axb4 7.cxb4 b6 8.Bb5+ Bd7 9.Bxd7+ Nbxd7',
        notes: {
          '5.b4': 'White tries to keep the extra pawn.',
          '5...a5': 'Undermine the b4 pawn.',
          '6.c3': 'White holds b4.',
          '6...axb4': 'Take.',
          '7.cxb4': 'White takes back.',
          '7...b6': 'Break up the chain: c5 can\'t be held.',
          '8.Bb5+': 'White checks.',
          '8...Bd7': 'Block.',
          '9.Bxd7+': 'White trades.',
          '9...Nbxd7': 'Take back. Next ...bxc5: you win the pawn back with a fine centre.',
        } },
      { id: 'colle-nbd2', ch: 'Colle and Zukertort (3.e3)', name: 'Colle: 4.Nbd2',
        pgn: NFC + ' 4.Nbd2 cxd4 5.exd4 Qc7 6.c3 Nc6 7.Bd3 Bg4 8.O-O e6 9.Re1 Bd6 10.Nf1 O-O',
        notes: {
          '4.Nbd2': 'White develops before c3.',
          '4...cxd4': 'Exchange before White can take on c5.',
          '5.exd4': 'White takes back with the e-pawn.',
          '5...Qc7': 'Keep White\'s bishop off f4 and the knight off e5.',
          '6.c3': 'White holds d4.',
          '7.Bd3': 'White develops.',
          '6...Nc6': 'Develop.',
          '8...e6': 'Now ...e6, with the bishop outside.',
          '7...Bg4': 'Bishop out before ...e6.',
          '8.O-O': 'White castles.',
          '9.Re1': 'White brings the rook to the e-file.',
          '9...Bd6': 'Develop to the best diagonal.',
          '10.Nf1': 'The knight heads for g3.',
          '10...O-O': 'Castle. Your pieces are well placed.',
        } },
      { id: 'colle-c4', ch: 'Colle and Zukertort (3.e3)', name: 'Colle: 4.c4',
        pgn: NFC + ' 4.c4 e6 5.Nc3 Nc6 6.a3 dxc4 7.Bxc4 a6 8.O-O b5 9.Ba2 Bb7',
        notes: {
          '4.c4': 'White turns it into a Queen\'s Gambit.',
          '4...e6': 'Solid: the f8 bishop is free.',
          '5.Nc3': 'White develops.',
          '5...Nc6': 'Develop.',
          '6.a3': 'White keeps your bishop off b4.',
          '6...dxc4': 'Take now that White has spent a move on a3.',
          '7.Bxc4': 'White takes back.',
          '7...a6': 'Prepare ...b5.',
          '8.O-O': 'White castles.',
          '8...b5': 'Gain space with a hit on the bishop.',
          '9.Ba2': 'The bishop retreats.',
          '9...Bb7': 'Your bishop takes the long diagonal. A good Queen\'s Gambit Accepted for Black.',
        } },
      // Chapter 3: the Catalan setup without c4
      { id: 'catalan', ch: 'Catalan setup without c4 (3.g3)', name: 'Catalan setup: 6.c4 c6 7.Nc3',
        pgn: NFG + ' 4.Bg2 e6 5.O-O Be7 6.c4 c6 7.Nc3 h6 8.Nd2 Nbd7 9.e4 dxe4 10.Ndxe4 Nxe4 11.Nxe4 Nf6 12.Nxf6+ Bxf6 13.Be3 O-O',
        notes: {
          '3.g3': 'White plans a fianchetto, often with c4 later.',
          '3...Bf5': 'The bishop comes out before ...e6, as in the Slav.',
          '4.Bg2': 'White completes the fianchetto.',
          '4...e6': 'Solid.',
          '5.O-O': 'White castles.',
          '5...Be7': 'Develop and get ready to castle.',
          '6.c4': 'Now White hits d5.',
          '6...c6': 'Hold d5 with a Slav structure.',
          '7.Nc3': 'White develops.',
          '7...h6': 'Give the bishop a retreat on h7, so Nh4 can\'t win it.',
          '8.Nd2': 'White prepares e4.',
          '8...Nbd7': 'Develop.',
          '9.e4': 'White breaks in the centre.',
          '9...dxe4': 'Take.',
          '10.Ndxe4': 'White takes back.',
          '10...Nxe4': 'Trade knights.',
          '11.Nxe4': 'White takes back.',
          '11...Nf6': 'Challenge the knight.',
          '12.Nxf6+': 'White trades.',
          '12...Bxf6': 'Take back. Your bishops are active.',
          '13.Be3': 'White develops.',
          '13...O-O': 'Castle. An equal, solid position.',
        } },
      { id: 'catalan-qb3', ch: 'Catalan setup without c4 (3.g3)', name: 'Catalan setup: 7.Qb3',
        pgn: NFG + ' 4.Bg2 e6 5.O-O Be7 6.c4 c6 7.Qb3 Qb6 8.c5 Qxb3 9.axb3 Na6',
        notes: {
          '7.Qb3': 'White hits b7.',
          '7...Qb6': 'Meet it: offer the queen trade.',
          '8.c5': 'White gains space with a hit on the queen.',
          '8...Qxb3': 'Trade.',
          '9.axb3': 'White takes back.',
          '9...Na6': 'Head for b4 and hit c5 with ...b6 later. Equal.',
        } },
      { id: 'catalan-b3', ch: 'Catalan setup without c4 (3.g3)', name: 'Catalan setup: 6.b3',
        pgn: NFG + ' 4.Bg2 e6 5.O-O Be7 6.b3 O-O 7.Bb2 Nbd7 8.c4 c6 9.Nbd2 h6',
        notes: {
          '6.b3': 'A double fianchetto.',
          '6...O-O': 'Castle.',
          '7.Bb2': 'White completes the setup.',
          '7...Nbd7': 'Develop.',
          '8.c4': 'White hits d5.',
          '8...c6': 'Hold d5.',
          '9.Nbd2': 'White develops.',
          '9...h6': 'A retreat for the bishop. Solid and equal.',
        } },
      { id: 'catalan-nh4', ch: 'Catalan setup without c4 (3.g3)', name: '4.c4 c6 5.Nc3 e6 6.Nh4',
        pgn: NFG + ' 4.c4 c6 5.Nc3 e6 6.Nh4 dxc4 7.Nxf5 exf5 8.Bg2 Bb4 9.O-O O-O',
        notes: {
          '4.c4': 'White hits d5 before Bg2.',
          '4...c6': 'Hold d5 with a Slav structure.',
          '5.Nc3': 'White develops.',
          '5...e6': 'Back up d5.',
          '6.Nh4': 'White goes after the bishop.',
          '6...dxc4': 'Take the pawn while the knight is on the rim.',
          '7.Nxf5': 'White takes the bishop.',
          '7...exf5': 'Take back. You won the c4 pawn for the bishop.',
          '8.Bg2': 'White develops.',
          '8...Bb4': 'Pin the knight and protect c4 indirectly.',
          '9.O-O': 'White castles.',
          '9...O-O': 'Castle. Black keeps the extra pawn for now.',
        } },
      { id: 'catalan-qb3-4', ch: 'Catalan setup without c4 (3.g3)', name: '4.c4 c6 5.Qb3',
        pgn: NFG + ' 4.c4 c6 5.Qb3 Qb6 6.Nc3 e6 7.Bf4 dxc4 8.Qxb6 axb6 9.Bg2 Nd5 10.Nd2 Nxf4 11.gxf4 b5',
        notes: {
          '5.Qb3': 'White hits b7.',
          '5...Qb6': 'Offer the queen trade.',
          '6.Nc3': 'White develops.',
          '6...e6': 'Solid.',
          '7.Bf4': 'White develops.',
          '7...dxc4': 'Take with a hit on the queen.',
          '8.Qxb6': 'White trades.',
          '8...axb6': 'Take back toward the centre: the a-file opens.',
          '9.Bg2': 'White develops.',
          '9...Nd5': 'Hit the bishop and the knight.',
          '10.Nd2': 'White goes after c4.',
          '10...Nxf4': 'Take the bishop.',
          '11.gxf4': 'White takes back.',
          '11...b5': 'Hold the extra pawn. Black is better.',
        } },
      { id: 'catalan-nh4-4', ch: 'Catalan setup without c4 (3.g3)', name: '4.Nh4',
        pgn: NFG + ' 4.Nh4 Be4 5.f3 Bg6 6.Nxg6 hxg6 7.Bg2 c5 8.c3 Nc6 9.O-O e6',
        notes: {
          '4.Nh4': 'White goes after the bishop at once.',
          '4...Be4': 'Step aside: f3 now weakens White\'s king.',
          '5.f3': 'White kicks the bishop.',
          '5...Bg6': 'Let White take: the h-file opens for your rook.',
          '6.Nxg6': 'White takes the bishop.',
          '6...hxg6': 'Take back toward the centre.',
          '7.Bg2': 'White develops.',
          '7...c5': 'Hit d4.',
          '8.c3': 'White holds d4.',
          '8...Nc6': 'Develop and press d4.',
          '9.O-O': 'White castles.',
          '9...e6': 'Solid. White\'s f3 pawn left holes on e3 and g3: Black is fine.',
        } },
      // Chapter 4: White's other third moves
      { id: 'o-c4', ch: 'Other third moves', name: '3.c4: the Slav',
        pgn: NFD + ' 3.c4 c6 4.Nc3 dxc4 5.a4 Bf5 6.e3 e6 7.Bxc4 Bb4 8.O-O O-O',
        notes: {
          '3.c4': 'Now the Queen\'s Gambit after all.',
          '3...c6': 'The Slav, by a different order (see the Slav course).',
          '4.Nc3': 'The main line.',
          '4...dxc4': 'Take: White wins it back, but you gain time for ...Bf5.',
          '5.a4': 'White stops ...b5.',
          '5...Bf5': 'The bishop comes out before ...e6.',
          '6.e3': 'White prepares Bxc4.',
          '6...e6': 'Solid.',
          '7.Bxc4': 'White wins the pawn back.',
          '7...Bb4': 'Pin the knight and keep e4 under control.',
          '8.O-O': 'White castles.',
          '8...O-O': 'Castle. The Slav main line: equal and solid.',
        } },
      { id: 'o-bf4', ch: 'Other third moves', name: '3.Bf4: the London',
        pgn: NFD + ' 3.Bf4 c5 4.e3 Nc6 5.c3 Qb6 6.Qb3 c4 7.Qc2 Bf5 8.Qc1 e6 9.Nbd2 Nh5 10.Be5 f6',
        notes: {
          '3.Bf4': 'The London System (see Beat the London).',
          '3...c5': 'Hit d4 before c3.',
          '4.e3': 'White backs up d4.',
          '4...Nc6': 'More pressure on d4.',
          '5.c3': 'The pyramid is complete.',
          '5...Qb6': 'Hit b2, which the f4 bishop no longer guards.',
          '6.Qb3': 'White offers a queen trade.',
          '6...c4': 'Kick the queen away and take queenside space.',
          '7.Qc2': 'The queen guards b2.',
          '7...Bf5': 'Hit the queen: Qxf5 would drop b2 and the rook.',
          '8.Qc1': 'Back to c1, guarding b2.',
          '8...e6': 'Now ...e6, with the bishop outside.',
          '9.Nbd2': 'White develops.',
          '9...Nh5': 'Go after the London bishop.',
          '10.Be5': 'The bishop steps into the centre.',
          '10...f6': 'Chase it again: it can\'t stay there.',
        } },
      { id: 'o-nc3', ch: 'Other third moves', name: '3.Nc3 e6 4.Bf4',
        pgn: NFD + ' 3.Nc3 e6 4.Bf4 c5 5.e3 a6 6.Be2 b5',
        notes: {
          '3.Nc3': 'The knight blocks the c-pawn.',
          '3...e6': 'Solid: here ...Bf5 is less good, because Nh4 or Nb5 come fast.',
          '4.Bf4': 'A Jobava-style bishop.',
          '4...c5': 'Hit d4.',
          '5.e3': 'White supports d4.',
          '5...a6': 'Keep the knight off b5.',
          '6.Be2': 'White develops.',
          '6...b5': 'Gain queenside space. Next ...Bb7 and ...Nbd7.',
        } },
      { id: 'o-nc3-bg5', ch: 'Other third moves', name: '3.Nc3 e6 4.Bg5',
        pgn: NFD + ' 3.Nc3 e6 4.Bg5 Be7 5.e3 O-O 6.Bd3 c5 7.O-O h6 8.Bh4 c4 9.Be2 b5',
        notes: {
          '4.Bg5': 'White pins the knight.',
          '4...Be7': 'Break the pin.',
          '5.e3': 'White develops.',
          '5...O-O': 'Castle.',
          '6.Bd3': 'White develops toward your king.',
          '6...c5': 'Hit d4.',
          '7.O-O': 'White castles.',
          '7...h6': 'Ask the bishop.',
          '8.Bh4': 'The bishop keeps the pin.',
          '8...c4': 'Kick the d3 bishop and take queenside space.',
          '9.Be2': 'The bishop retreats.',
          '9...b5': 'More space. Your queenside pawns roll forward.',
        } },
      { id: 'o-c3', ch: 'Other third moves', name: '3.c3 and Bf4',
        pgn: NFD + ' 3.c3 Bf5 4.Bf4 e6 5.e3 Bd6 6.Bxd6 Qxd6 7.Bd3 Bxd3 8.Qxd3 c5 9.O-O Nc6 10.Nbd2 O-O',
        notes: {
          '3.c3': 'A slow move that prepares Qb3 or Bf4.',
          '3...Bf5': 'The bishop comes out before ...e6.',
          '4.Bf4': 'A London setup.',
          '4...e6': 'Solid.',
          '5.e3': 'White backs up d4.',
          '5...Bd6': 'Offer to trade the London bishop.',
          '6.Bxd6': 'White trades.',
          '6...Qxd6': 'Take back: your queen is well placed.',
          '7.Bd3': 'White offers the other bishop.',
          '7...Bxd3': 'Trade.',
          '8.Qxd3': 'White takes back.',
          '8...c5': 'Hit d4.',
          '9.O-O': 'White castles.',
          '9...Nc6': 'Develop.',
          '10.Nbd2': 'White develops.',
          '10...O-O': 'Castle. Equal and easy to play.',
        } },
      { id: 'o-c3-qb3', ch: 'Other third moves', name: '3.c3 Bf5 4.Qb3',
        pgn: NFD + ' 3.c3 Bf5 4.Qb3 Qc8 5.Bf4 e6 6.e3 c5 7.Nbd2 c4 8.Qd1 Nc6 9.Be2 Be7 10.O-O h6',
        notes: {
          '4.Qb3': 'White hits b7, which your bishop left.',
          '4...Qc8': 'Guard b7.',
          '5.Bf4': 'White develops.',
          '5...e6': 'Solid.',
          '6.e3': 'White backs up d4.',
          '6...c5': 'Hit d4.',
          '7.Nbd2': 'White develops.',
          '7...c4': 'Kick the queen and take queenside space.',
          '8.Qd1': 'The queen goes home.',
          '8...Nc6': 'Develop.',
          '9.Be2': 'White develops.',
          '9...Be7': 'Develop.',
          '10.O-O': 'White castles.',
          '10...h6': 'A retreat for the bishop on h7. Black has the queenside space.',
        } },
      { id: 'o-nbd2', ch: 'Other third moves', name: '3.Nbd2',
        pgn: NFD + ' 3.Nbd2 Bf5 4.e3 e6 5.Bd3 Bxd3 6.cxd3 Be7 7.O-O O-O 8.b3 c5 9.Bb2 Nc6',
        notes: {
          '3.Nbd2': 'A slow move that prepares e4.',
          '3...Bf5': 'The bishop comes out and watches e4.',
          '4.e3': 'White prepares Bd3.',
          '4...e6': 'Solid.',
          '5.Bd3': 'White offers a bishop trade.',
          '5...Bxd3': 'Trade.',
          '6.cxd3': 'White takes back with the pawn to cover e4.',
          '6...Be7': 'Develop.',
          '7.O-O': 'White castles.',
          '7...O-O': 'Castle.',
          '8.b3': 'White plans Bb2.',
          '8...c5': 'Hit d4.',
          '9.Bb2': 'White develops.',
          '9...Nc6': 'Develop. Equal and comfortable.',
        } },
      { id: 'o-b3', ch: 'Other third moves', name: '3.b3',
        pgn: NFD + ' 3.b3 c5 4.Bb2 cxd4 5.Bxd4 Nc6 6.Bb2 Qc7 7.e3 e5 8.a3 Bf5',
        notes: {
          '3.b3': 'White plans Bb2 (after 4.e3 Nc6 5.Bb2 Bg4 it is the Zukertort line).',
          '3...c5': 'Hit d4, as against the Zukertort.',
          '4.Bb2': 'White develops.',
          '4...cxd4': 'Exchange before White can take on c5.',
          '5.Bxd4': 'White takes back.',
          '5...Nc6': 'Develop with a hit on the bishop.',
          '6.Bb2': 'The bishop goes back.',
          '6...Qc7': 'Prepare ...e5.',
          '7.e3': 'White develops.',
          '7...e5': 'Take the whole centre.',
          '8.a3': 'White keeps your bishop off b4.',
          '8...Bf5': 'Develop. Your centre gives you the better game.',
        } },
      // Chapter 5: traps
      { id: 'trap-dxe5', ch: 'Traps', name: 'Trap: 4.Nbd2 Nxg5 5.Nxg5 e5 6.dxe5? Qxg5',
        pgn: NFT + ' 4.Nbd2 Nxg5 5.Nxg5 e5 6.dxe5 Qxg5 7.Nf3 Qe7',
        notes: {
          '6.dxe5': 'White takes the pawn, but forgets the knight on g5.',
          '6...Qxg5': 'Take the knight: you are a piece up.',
          '7.Nf3': 'White hits the queen.',
          '7...Qe7': 'The queen steps back and hits e5. Black is winning.',
        } },
      { id: 'trap-rb1', ch: 'Traps', name: 'Trap: 8.Rb1?? Qxb1+',
        pgn: NFT + ' 4.Bf4 c5 5.e3 Qb6 6.Nbd2 Nxd2 7.Qxd2 Qxb2 8.Rb1 Qxb1+ 9.Ke2 Nc6',
        notes: {
          '8.Rb1': 'White tries to chase the queen, but nothing guards the rook.',
          '8...Qxb1+': 'Take the rook with check.',
          '9.Ke2': 'The king has to move.',
          '9...Nc6': 'Develop. Black is a whole rook up.',
        } },
      { id: 'trap-h4', ch: 'Traps', name: 'Trap: 7.Bd3? h4 traps the bishop',
        pgn: NFT + ' 4.e3 f6 5.Bf4 g5 6.Bg3 h5 7.Bd3 h4 8.Bxe4 dxe4 9.Nfd2 hxg3 10.hxg3 Rxh1',
        notes: {
          '7.Bd3': 'White develops, but leaves the g3 bishop without a square.',
          '7...h4': 'The bishop is attacked and has nowhere to go.',
          '8.Bxe4': 'White takes the knight first.',
          '8...dxe4': 'Take back with a hit on the f3 knight.',
          '9.Nfd2': 'The knight moves.',
          '9...hxg3': 'Take the bishop.',
          '10.hxg3': 'White takes back.',
          '10...Rxh1+': 'Trade the rooks. Black is a piece up.',
        } },
      { id: 'trap-f4', ch: 'Traps', name: 'Trap: 7.c4? f4!',
        pgn: NFT + ' 4.Be3 Bf5 5.Nh4 e6 6.Nxf5 exf5 7.c4 f4 8.Bxf4 Bb4+ 9.Nd2 Qf6 10.f3 Qxf4 11.fxe4 dxc4',
        notes: {
          '7.c4': 'White hits d5, but the e3 bishop is loose.',
          '7...f4': 'Hit the bishop. If it takes, the e4 knight and ...Bb4+ do the rest.',
          '8.Bxf4': 'White takes the pawn.',
          '8...Bb4+': 'Check: the knight on b1 can\'t block without dropping something.',
          '9.Nd2': 'White blocks.',
          '9...Qf6': 'Hit the bishop on f4 and the pawns behind it.',
          '10.f3': 'White kicks the knight.',
          '10...Qxf4': 'Take the bishop.',
          '11.fxe4': 'White takes the knight.',
          '11...dxc4': 'Take back. Black has the safer king and the better pieces.',
        } },
      { id: 'trap-nc2', ch: 'Traps', name: 'Trap: 10.e4? Nc2+',
        pgn: NFT + ' 4.c4 Nxg5 5.Nxg5 e5 6.Nf3 exd4 7.Qxd4 Nc6 8.Qxd5 Qxd5 9.cxd5 Nb4 10.e4 Nc2+ 11.Kd2 Nxa1',
        notes: {
          '10.e4': 'White guards d5, but forgets c2.',
          '10...Nc2+': 'A fork of the king and the rook.',
          '11.Kd2': 'The king moves.',
          '11...Nxa1': 'Take the rook. Black is the exchange up.',
        } },
      { id: 'trap-colle-e4', ch: 'Traps', name: 'Trap: an early e4 in the Colle',
        pgn: NFC + ' 4.Bd3 Nc6 5.c3 Bg4 6.Nbd2 e6 7.O-O Bd6 8.h3 Bh5 9.e4 cxd4 10.cxd4 Bxf3 11.Qxf3 Nxd4 12.Qd1 Nc6',
        notes: {
          '8.h3': 'White asks the bishop.',
          '8...Bh5': 'Keep the pin.',
          '9.e4': 'The Colle break, but too early: d4 has lost its guards.',
          '9...cxd4': 'Take first.',
          '10.cxd4': 'White takes back.',
          '10...Bxf3': 'Remove the knight that guards d4 (Nxf3 would drop a piece to ...dxe4).',
          '11.Qxf3': 'White takes back with the queen.',
          '11...Nxd4': 'Take the pawn with a hit on the queen.',
          '12.Qd1': 'The queen goes back.',
          '12...Nc6': 'Black is a clean pawn up.',
        } },
      { id: 'trap-e4-c4', ch: 'Traps', name: 'Trap: 7.c4? e4 forks',
        pgn: NFC + ' 4.Bd3 Nc6 5.O-O Bg4 6.dxc5 e5 7.c4 e4 8.Be2 exf3 9.Bxf3 Bxf3 10.Qxf3 Bxc5',
        notes: {
          '7.c4': 'White hits d5, but the d3 bishop and the f3 knight are both on your e-pawn\'s path.',
          '7...e4': 'A fork of the bishop and the knight.',
          '8.Be2': 'The bishop moves.',
          '8...exf3': 'Take the knight.',
          '9.Bxf3': 'White takes back.',
          '9...Bxf3': 'Trade bishops.',
          '10.Qxf3': 'White takes back.',
          '10...Bxc5': 'Pawn back too. Black is a piece up.',
        } },
      { id: 'trap-nxf3', ch: 'Traps', name: 'Trap: 11.Nxf3? dxe4',
        pgn: NFC + ' 4.Bd3 Nc6 5.c3 Bg4 6.Nbd2 e6 7.O-O Bd6 8.dxc5 Bxc5 9.e4 O-O 10.h3 Bxf3 11.Nxf3 dxe4 12.Bc2 Qxd1 13.Bxd1 exf3',
        notes: {
          '11.Nxf3': 'The natural recapture, but it leaves two pieces in front of your e-pawn.',
          '11...dxe4': 'A fork of the bishop and the knight.',
          '12.Bc2': 'The bishop moves.',
          '12...Qxd1': 'Trade queens first.',
          '13.Bxd1': 'White takes back.',
          '13...exf3': 'Take the knight. Black is a piece up.',
        } },
    ],
  };

  // Vs the Torre, Colle and Catalan setups decision tree: White's choice, then your reply
  const NTB = NFT + ' 4.Bf4 c5 5.e3 Qb6 6.Nbd2 Nxd2 7.Qxd2 Qxb2', NTC = NFT + ' 4.c4 Nxg5 5.Nxg5 e5 6.Nf3 exd4 7.Qxd4 Nc6 8.Qxd5 Qxd5 9.cxd5 Nb4';
  const NCD = NFC + ' 4.Bd3 Nc6 5.c3 Bg4 6.Nbd2 e6 7.O-O Bd6', NCO = NFC + ' 4.Bd3 Nc6 5.O-O Bg4 6.dxc5 e5';
  VSNF3D4.tree = { q: 'You answer 1.d4 with 1...d5. White plays 2.Nf3. What do you do?', opts: [
    opt('2.Nf3', '1.d4 d5 2.Nf3', 'Nf6', 'Develop and wait for White to show the plan, as in the Slav and Beat the London.', 'torre', { q: 'White\'s third move?', opts: [
      opt('3.Bg5, the Torre', NFD + ' 3.Bg5', 'Ne4', 'Hit the bishop at once.', 'torre', { q: 'Where does the bishop go?', opts: [
        opt('4.Bf4', NFT + ' 4.Bf4', 'c5', 'Hit d4. ...Qb6 against b2 comes next.', 'torre', { q: 'White\'s fifth move?', opts: [
          opt('5.e3', NFT + ' 4.Bf4 c5 5.e3', 'Qb6', 'b2 has lost its guard: hit it.', 'torre', { q: 'How does White deal with the threat to b2?', opts: [
            opt('6.Qc1, guarding b2', NFT + ' 4.Bf4 c5 5.e3 Qb6 6.Qc1', 'Nc6', 'Develop, then ...Bf5 and ...e6.', 'torre'),
            opt('6.Nbd2?! (b2 hangs)', NFT + ' 4.Bf4 c5 5.e3 Qb6 6.Nbd2', 'Nxd2', 'Trade knights, then take on b2.', 'torre-nbd2', { q: 'After 7.Qxd2 Qxb2, what does White do?', opts: [
              opt('8.Rc1', NTB + ' 8.Rc1', 'c4', 'Space on the queenside. You stay a pawn up.', 'torre-nbd2'),
              opt('8.Rb1?? (the rook is loose)', NTB + ' 8.Rb1', 'Qxb1+', 'Take the rook with check.', 'trap-rb1'),
            ] }),
          ] }),
          opt('5.c3', NFT + ' 4.Bf4 c5 5.c3', 'cxd4', 'Exchange, then ...Qb6 hits b2 and d4.', 'torre-c3'),
          opt('5.dxc5', NFT + ' 4.Bf4 c5 5.dxc5', 'Nc6', 'Develop; c5 comes back, then ...f6 and ...e5.', 'torre-dxc5'),
        ] }),
        opt('4.Bh4', NFT + ' 4.Bh4', 'c5', 'Hit d4, then ...Qb6 against b2.', 'torre-bh4'),
        opt('4.Be3', NFT + ' 4.Be3', 'Bf5', 'Back up the knight; the bishop comes out before ...e6.', 'torre-be3', { q: 'White\'s fifth move?', opts: [
          opt('5.Nh4, chasing the bishop', NFT + ' 4.Be3 Bf5 5.Nh4', 'e6', 'Let it take: ...exf5 holds e4.', 'torre-be3', { q: 'After 6.Nxf5 exf5, White\'s seventh move?', opts: [
            opt('7.Nd2', NFT + ' 4.Be3 Bf5 5.Nh4 e6 6.Nxf5 exf5 7.Nd2', 'Nd7', 'Develop; ...Bd6 and castle.', 'torre-be3'),
            opt('7.c4? (the e3 bishop is loose)', NFT + ' 4.Be3 Bf5 5.Nh4 e6 6.Nxf5 exf5 7.c4', 'f4', 'Hit the bishop: ...Bb4+ follows.', 'trap-f4'),
          ] }),
          opt('5.Nbd2', NFT + ' 4.Be3 Bf5 5.Nbd2', 'e6', 'Solid; ...Bd6 next.', 'torre-be3-nbd2'),
        ] }),
        opt('4.h4', NFT + ' 4.h4', 'c5', 'Hit d4 at once.', 'torre-h4'),
        opt('4.c4', NFT + ' 4.c4', 'Nxg5', 'Take the bishop, then ...e5.', 'torre-c4', { q: 'After the queen trade, ...Nb4 hits c2. How does White guard it?', opts: [
          opt('10.Na3', NTC + ' 10.Na3', 'Bf5', 'Develop with a hit on b1.', 'torre-c4'),
          opt('10.e4? (c2 is loose)', NTC + ' 10.e4', 'Nc2+', 'Fork the king and the rook.', 'trap-nc2'),
        ] }),
        opt('4.Nbd2', NFT + ' 4.Nbd2', 'Nxg5', 'Take the bishop, then ...e5.', 'torre-nbd2-4', { q: 'After 5.Nxg5 e5, what does White do?', opts: [
          opt('6.Ngf3', NFT + ' 4.Nbd2 Nxg5 5.Nxg5 e5 6.Ngf3', 'e4', 'Space, with a hit on the knight.', 'torre-nbd2-4'),
          opt('6.dxe5? (the g5 knight is loose)', NFT + ' 4.Nbd2 Nxg5 5.Nxg5 e5 6.dxe5', 'Qxg5', 'Take the knight: a piece up.', 'trap-dxe5'),
        ] }),
        opt('4.e3, leaving the bishop', NFT + ' 4.e3', 'f6', 'Hit the bishop; ...g5 and ...h5 hunt it.', 'torre-e3', { q: 'After 5.Bf4 g5 6.Bg3 h5, White\'s seventh move?', opts: [
          opt('7.h3', NFT + ' 4.e3 f6 5.Bf4 g5 6.Bg3 h5 7.h3', 'Nxg3', 'Take the bishop: the pair is yours.', 'torre-e3'),
          opt('7.Bd3? (no square for the bishop)', NFT + ' 4.e3 f6 5.Bf4 g5 6.Bg3 h5 7.Bd3', 'h4', 'The bishop is trapped.', 'trap-h4'),
        ] }),
      ] }),
      opt('3.e3, the Colle', NFD + ' 3.e3', 'c5', 'Hit d4 before White\'s e4 break is ready.', 'colle', { q: 'White\'s fourth move?', opts: [
        opt('4.Bd3', NFC + ' 4.Bd3', 'Nc6', 'More pressure on d4.', 'colle', { q: 'White\'s fifth move?', opts: [
          opt('5.c3', NFC + ' 4.Bd3 Nc6 5.c3', 'Bg4', 'Bishop out before ...e6.', 'colle', { q: 'After 6.Nbd2 e6 7.O-O Bd6, White\'s eighth move?', opts: [
            opt('8.dxc5, then e4', NCD + ' 8.dxc5', 'Bxc5', 'Take back; castle and meet e4 calmly.', 'colle', { q: 'After 9.e4 O-O 10.h3 Bxf3, how does White take back?', opts: [
              opt('11.Qxf3', NCD + ' 8.dxc5 Bxc5 9.e4 O-O 10.h3 Bxf3 11.Qxf3', 'Ne5', 'Hit the queen and the d3 bishop.', 'colle'),
              opt('11.Nxf3? (knight and bishop in a row)', NCD + ' 8.dxc5 Bxc5 9.e4 O-O 10.h3 Bxf3 11.Nxf3', 'dxe4', 'Fork the bishop and the knight.', 'trap-nxf3'),
            ] }),
            opt('8.h3', NCD + ' 8.h3', 'Bh5', 'Keep the pin.', 'trap-colle-e4', { q: 'White\'s ninth move?', opts: [
              opt('9.e4?! (too early)', NCD + ' 8.h3 Bh5 9.e4', 'cxd4', 'd4 has lost its guards: take it next.', 'trap-colle-e4'),
            ] }),
          ] }),
          opt('5.O-O', NFC + ' 4.Bd3 Nc6 5.O-O', 'Bg4', 'Pin the knight before ...e6.', 'colle-oo', { q: 'After 6.dxc5 e5, White\'s seventh move?', opts: [
            opt('7.Be2', NCO + ' 7.Be2', 'Bxc5', 'Pawn back; ...e4 comes next.', 'colle-oo'),
            opt('7.c4? (bishop and knight in a row)', NCO + ' 7.c4', 'e4', 'Fork the bishop and the knight.', 'trap-e4-c4'),
          ] }),
        ] }),
        opt('4.b3, the Zukertort', NFC + ' 4.b3', 'Nc6', 'Develop; ...Bg4, ...e6 and ...Rc8.', 'zukertort'),
        opt('4.c3', NFC + ' 4.c3', 'e6', 'Solid: ...Nc6 would meet dxc5 and b4.', 'colle-c3'),
        opt('4.dxc5', NFC + ' 4.dxc5', 'e6', 'Open the bishop to take back.', 'colle-dxc5', { q: 'White\'s fifth move?', opts: [
          opt('5.c4', NFC + ' 4.dxc5 e6 5.c4', 'Bxc5', 'Pawn back.', 'colle-dxc5'),
          opt('5.b4, holding c5', NFC + ' 4.dxc5 e6 5.b4', 'a5', 'Undermine b4.', 'colle-b4'),
        ] }),
        opt('4.Nbd2', NFC + ' 4.Nbd2', 'cxd4', 'Exchange before White can take on c5.', 'colle-nbd2'),
        opt('4.c4', NFC + ' 4.c4', 'e6', 'A Queen\'s Gambit: open the f8 bishop.', 'colle-c4'),
      ] }),
      opt('3.g3, the Catalan setup', NFD + ' 3.g3', 'Bf5', 'Bishop out before ...e6, as in the Slav.', 'catalan', { q: 'White\'s fourth move?', opts: [
        opt('4.Bg2', NFG + ' 4.Bg2', 'e6', 'Then ...Be7 and castle.', 'catalan', { q: 'After 5.O-O Be7, White\'s sixth move?', opts: [
          opt('6.c4', NFG + ' 4.Bg2 e6 5.O-O Be7 6.c4', 'c6', 'Hold d5 with a Slav structure.', 'catalan', { q: 'White\'s seventh move?', opts: [
            opt('7.Nc3', NFG + ' 4.Bg2 e6 5.O-O Be7 6.c4 c6 7.Nc3', 'h6', 'A retreat on h7 before Nh4 comes.', 'catalan'),
            opt('7.Qb3, hitting b7', NFG + ' 4.Bg2 e6 5.O-O Be7 6.c4 c6 7.Qb3', 'Qb6', 'Offer the queen trade.', 'catalan-qb3'),
          ] }),
          opt('6.b3', NFG + ' 4.Bg2 e6 5.O-O Be7 6.b3', 'O-O', 'Castle; ...Nbd7, ...c6 and ...h6.', 'catalan-b3'),
        ] }),
        opt('4.c4', NFG + ' 4.c4', 'c6', 'Hold d5 with a Slav structure.', 'catalan-nh4', { q: 'White\'s fifth move?', opts: [
          opt('5.Nc3', NFG + ' 4.c4 c6 5.Nc3', 'e6', 'Back up d5; if Nh4, take on c4.', 'catalan-nh4'),
          opt('5.Qb3, hitting b7', NFG + ' 4.c4 c6 5.Qb3', 'Qb6', 'Offer the queen trade.', 'catalan-qb3-4'),
        ] }),
        opt('4.Nh4, chasing the bishop', NFG + ' 4.Nh4', 'Be4', 'Step aside: f3 weakens White\'s king.', 'catalan-nh4-4'),
      ] }),
      opt('3.Nc3', NFD + ' 3.Nc3', 'e6', 'Solid; ...c5 next.', 'o-nc3', { q: 'White\'s fourth move?', opts: [
        opt('4.Bf4', NFD + ' 3.Nc3 e6 4.Bf4', 'c5', 'Hit d4; ...a6 and ...b5 follow.', 'o-nc3'),
        opt('4.Bg5', NFD + ' 3.Nc3 e6 4.Bg5', 'Be7', 'Break the pin, castle, then ...c5.', 'o-nc3-bg5'),
      ] }),
      opt('3.c3', NFD + ' 3.c3', 'Bf5', 'Bishop out before ...e6.', 'o-c3', { q: 'White\'s fourth move?', opts: [
        opt('4.Bf4', NFD + ' 3.c3 Bf5 4.Bf4', 'e6', 'Then ...Bd6 to trade the London bishop.', 'o-c3'),
        opt('4.Qb3, hitting b7', NFD + ' 3.c3 Bf5 4.Qb3', 'Qc8', 'Guard b7; ...c5 and ...c4 kick the queen later.', 'o-c3-qb3'),
      ] }),
      opt('3.Nbd2', NFD + ' 3.Nbd2', 'Bf5', 'The bishop watches e4.', 'o-nbd2'),
      opt('3.b3', NFD + ' 3.b3', 'c5', 'Hit d4, as against the Zukertort.', 'o-b3'),
      opt('3.c4, the Queen\'s Gambit', NFD + ' 3.c4', 'c6', 'The Slav (see the Slav course).', 'o-c4'),
      opt('3.Bf4, the London', NFD + ' 3.Bf4', 'c5', 'Beat the London: hit d4, then ...Qb6.', 'o-bf4'),
    ] }),
  ] };
  VSNF3D4.rules = [
    ['If the bishop comes to g5', 'Jump into e4 with the knight. If White lets you, take the bishop on g5 and enjoy the pair.'],
    ['If White\'s dark bishop has left c1', '...c5 and ...Qb6 hit b2. If White ignores it (Nbd2), take the pawn.'],
    ['Against e3 setups', 'Hit d4 with ...c5 and ...Nc6, and bring the c8 bishop to g4 before ...e6.'],
    ['Against g3, c3 and Nbd2', 'Bishop to f5 first, then ...e6. ...h6 keeps a retreat on h7 when Nh4 comes.'],
    ['Watch for the pawn fork', 'A white bishop on d3 and knight on f3 side by side can both be hit by one pawn: ...e4 or ...dxe4.'],
  ];

  const LIST = [LONDON, CARO, SLAV, VSLONDON, CAROW, ITALIAN, VSFLANK, ALAPIN, FRENCHW, SCANDW, VSD4, VSNF3, VSNC3, VSNF3D4];

  // Generated lines (src/courses_more.js, made by tools/extend_courses.mjs): the opponent's other replies.
  // The build inlines that file before this one (COURSES_MORE); in Node it is required when present.
  // They are appended to each course after its own lines, already grouped by chapter.
  // COURSES_RARE: per course, per tree position (posKey), the answer to every other legal opponent move:
  // "san reply ev[ via]" items joined by commas (ev = centipawns from the learner's side; via = 't' when the
  // reply transposes into this course, 's' (or 's/<Stockfish's move>/<its ev>') for the course's usual move
  // close to Stockfish's choice, or the id of another course that covers the position).
  const GEN = typeof COURSES_MORE !== 'undefined' ? { lines: COURSES_MORE, rare: typeof COURSES_RARE !== 'undefined' ? COURSES_RARE : {} }
    : (typeof require === 'function' ? (() => { try { return require('./courses_more.js'); } catch (e) { return {}; } })() : {});
  const MORE = GEN.lines || GEN.rare ? GEN.lines || {} : GEN, RARE = GEN.rare || {}; // (an older file exported the lines alone)
  for (const c of LIST) {
    const have = new Set(c.lines.map(L => L.id));
    if (MORE[c.id]) c.lines = c.lines.concat(MORE[c.id].filter(L => !have.has(L.id)));
  }

  const posKey = fen => fen.split(' ').slice(0, 3).join(' ');
  const noteKey = (ply, san) => Math.floor(ply / 2) + 1 + (ply % 2 ? '...' : '.') + san;
  const sansOf = pgn => pgn.replace(/\d+\.(\.\.)?/g, ' ').trim().split(/\s+/);
  const pgnOf = sans => sans.map((s, i) => (i % 2 === 0 ? (i / 2 + 1) + '.' : '') + s).join(' ');

  // ---------- what a move does (notes of generated lines and of the rare replies) ----------
  const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
  const NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
  const sqOf = (f, r) => 'abcdefgh'[f] + (r + 1);
  const fr = sq => [sq.charCodeAt(0) - 97, +sq[1] - 1];
  const at = (bd, f, r) => (f < 0 || f > 7 || r < 0 || r > 7) ? undefined : bd[7 - r][f];
  // squares a piece attacks (sliders stop at the first piece, which they attack)
  function attacks(bd, sq) {
    const P = at(bd, ...fr(sq)), [f, r] = fr(sq), out = [];
    const step = (df, dr, slide) => { for (let k = 1; k < 8; k++) { const x = f + df * k, y = r + dr * k; if (x < 0 || x > 7 || y < 0 || y > 7) break; out.push(sqOf(x, y)); if (!slide || at(bd, x, y)) break; } };
    if (P.type === 'p') { const d = P.color === 'w' ? 1 : -1; step(-1, d, false); step(1, d, false); }
    if (P.type === 'n') for (const [a, b] of [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]) step(a, b, false);
    if (P.type === 'k') for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) step(a, b, false);
    if (P.type === 'b' || P.type === 'q') for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) step(a, b, true);
    if (P.type === 'r' || P.type === 'q') for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) step(a, b, true);
    return out;
  }
  const attackedBy = (bd, sq, color) => { const out = []; for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) { const P = at(bd, f, r); if (P && P.color === color && attacks(bd, sqOf(f, r)).includes(sq)) out.push(P); } return out; };
  const piecesOf = (bd, color) => { const out = []; for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) { const P = at(bd, f, r); if (P && P.color === color) out.push({ ...P, sq: sqOf(f, r) }); } return out; };
  // a piece is in danger if a cheaper piece attacks it, or it is attacked and not defended
  const inDanger = (bd, sq, color) => { const P = at(bd, ...fr(sq)), them = attackedBy(bd, sq, color === 'w' ? 'b' : 'w'); if (!them.length || P.type === 'k') return false; return them.some(a => VAL[a.type] < VAL[P.type]) || !attackedBy(bd, sq, color).length; };

  // what a learner move does, as a short phrase list
  function facts(Chess, before, m, prev) {
    const bd0 = before.board(), c = new Chess(before.fen()); c.move(m.san);
    const bd = c.board(), me = m.color, them = me === 'w' ? 'b' : 'w', out = [];
    const back = me === 'w' ? '1' : '8';
    if (m.flags.includes('k')) out.push('castles, tucking the king away');
    else if (m.flags.includes('q')) out.push('castles queenside');
    else if (m.captured) {
      if (prev && prev.to === m.to && prev.captured) out.push('recaptures on ' + m.to);
      else out.push(m.flags.includes('e') ? 'takes en passant' : `takes the ${NAME[m.captured]} on ${m.to}`);
    } else if ((m.piece === 'n' || m.piece === 'b') && m.from[1] === back) {
      const central = 'cdef'.includes(m.to[0]);
      if (m.piece === 'b' && ['b2', 'g2', 'b7', 'g7'].includes(m.to)) out.push('fianchettoes the bishop onto the long diagonal');
      else out.push(`develops the ${NAME[m.piece]}${central && m.piece === 'n' ? ' toward the centre' : ' to ' + m.to}`);
    } else if (m.piece === 'p' && ['c4', 'd4', 'e4', 'f4', 'c5', 'd5', 'e5', 'f5'].includes(m.to)) {
      out.push(`stakes a claim in the centre with ${m.san}`);
    } else if (m.piece === 'q' && m.from === (me === 'w' ? 'd1' : 'd8')) {
      out.push(`brings the queen out to ${m.to}`);
    } else if (m.piece === 'n' && ['d4', 'e4', 'd5', 'e5'].includes(m.to) && !inDanger(bd, m.to, me)) {
      out.push(`puts the knight in the centre on ${m.to}`);
    } else if (m.piece !== 'p' && m.piece !== 'k' && inDanger(bd0, m.from, me)) {
      out.push(`moves the ${NAME[m.piece]} out of attack`);
    } else if (m.piece === 'r' && !piecesOf(bd, me).concat(piecesOf(bd, them)).some(p => p.type === 'p' && p.sq[0] === m.to[0])) {
      out.push(`puts the rook on the open ${m.to[0]}-file`);
    } else if (m.piece === 'r' && !piecesOf(bd, me).some(p => p.type === 'p' && p.sq[0] === m.to[0])) {
      out.push(`puts the rook on the half-open ${m.to[0]}-file`);
    }
    if (m.san.includes('#')) { out.push('gives checkmate'); return out; }
    // a quiet pawn move that takes a square away from an enemy piece (h3 against ...Bg4 or ...Ng4)
    if (m.piece === 'p' && !m.captured && !out.length) {
      for (const s of attacks(bd, m.to)) {
        if (at(bd, ...fr(s))) continue;
        const who = attackedBy(bd, s, them).filter(P => 'nb'.includes(P.type)).sort((a, b) => VAL[a.type] - VAL[b.type])[0];
        if (who) { out.push(`keeps the enemy ${NAME[who.type]} off ${s}`); break; }
      }
    }
    // moving a piece off the back rank so the king can castle next
    const rk = me === 'w' ? '1' : '8', rights = before.fen().split(' ')[2];
    if (!m.flags.includes('k') && !m.flags.includes('q') && m.piece !== 'k' && m.from[1] === rk && rights.includes(me === 'w' ? 'K' : 'k') && ['f', 'g'].includes(m.from[0])
      && ['f', 'g'].every(fl => !at(bd, fl.charCodeAt(0) - 97, +rk - 1))) out.push('clears the way to castle');
    // attacks and pins by the moved piece (a king is never "attacked" here: that is a check)
    const hits = attacks(bd, m.to).map(s => ({ s, P: at(bd, ...fr(s)) })).filter(x => x.P && x.P.color === them && x.P.type !== 'k')
      .filter(x => VAL[x.P.type] > VAL[m.piece === 'k' ? 'p' : m.piece] || !attackedBy(bd, x.s, them).length).sort((a, b) => VAL[b.P.type] - VAL[a.P.type]);
    const check = m.san.includes('+');
    if (hits.length >= 2 && !m.captured) out.push(`attacks the ${NAME[hits[0].P.type]} and the ${NAME[hits[1].P.type]}${check ? ' with check' : ''}`);
    else if (hits.length && !(m.captured && hits[0].P.type === 'p')) out.push(hits[0].P.type === 'q' ? `attacks the queen${check ? ' with check' : ''}` : `hits the ${NAME[hits[0].P.type]} on ${hits[0].s}${check ? ' with check' : ''}`);
    else if (check) out.push('gives check');
    if ('brq'.includes(m.piece) && !hits.length) {
      const [f, r] = fr(m.to);
      const dirs = (m.piece === 'b' ? [] : [[1, 0], [-1, 0], [0, 1], [0, -1]]).concat(m.piece === 'r' ? [] : [[1, 1], [1, -1], [-1, 1], [-1, -1]]);
      for (const [a, b] of dirs) {
        let first = null;
        for (let k = 1; k < 8; k++) {
          const P = at(bd, f + a * k, r + b * k); if (P === undefined) break; if (!P) continue;
          if (!first) { if (P.color !== them || P.type === 'k' || P.type === 'p') break; first = { P, s: sqOf(f + a * k, r + b * k) }; continue; }
          if (P.color === them && VAL[P.type] > VAL[first.P.type] && VAL[P.type] > VAL[m.piece]) out.push(`pins the ${NAME[first.P.type]} on ${first.s} to the ${NAME[P.type]}`);
          else if (P.color === them && P.type === 'k') out.push(`pins the ${NAME[first.P.type]} on ${first.s} to the king`);
          break;
        }
        if (out.length > 2) break;
      }
    }
    // defends a piece of ours that was in danger
    if (out.length < 2) for (const p of piecesOf(bd, me)) {
      if (p.sq === m.to || p.type === 'k' || !inDanger(bd0, p.sq, me) || inDanger(bd, p.sq, me)) continue;
      if (attacks(bd, m.to).includes(p.sq)) { out.push(`defends the ${NAME[p.type]} on ${p.sq}`); break; }
    }
    return out.slice(0, 2);
  }

  // Decision trees cover every reply the course has: each node gets an option for every opponent move the
  // course has in its position that the node doesn't list yet (`auto: true`, after the hand-written ones),
  // and an option without a `next` gets one when the course branches again after its move. Auto levels go
  // AUTO_DEPTH deep below the last hand-written option, so the tree stays usable.
  const AUTO_DEPTH = 3;
  function autoTree(tree, nodes, color, Chess) {
    const opp = color === 'w' ? 'Black' : 'White', start = new Chess().fen();
    // the position after a move list, through the course's own moves (the board only for moves it lacks)
    const fenCache = new Map();
    const after = sans => {
      const k = sans.join(' ');
      if (fenCache.has(k)) return fenCache.get(k);
      let fen = start;
      for (let i = 0; i < sans.length; i++) {
        const N = nodes.get(posKey(fen)), E = N && N.next.get(sans[i]);
        if (E) { fen = E.after; continue; }
        const c = new Chess(fen); c.move(sans[i]); fen = c.fen();
      }
      fenCache.set(k, fen);
      return fen;
    };
    const sanAt = (fen, s) => { const N = nodes.get(posKey(fen)); return N && N.next.has(s) ? s : new Chess(fen).move(s).san; };
    const optFor = (sans, san) => { // the auto option for the opponent's `san` after `sans`
      const E0 = nodes.get(posKey(after(sans))).next.get(san), M = nodes.get(posKey(E0.after));
      if (!M || !M.next.size) return null;
      const E = [...M.next.values()][0];
      return { if: noteKey(sans.length, san), pgn: pgnOf([...sans, san]), play: E.san, why: E.note, line: E.lines.find(id => E0.lines.includes(id)) || E.lines[0], auto: true };
    };
    // after option o (pgn + play): the opponent's position, if the course branches there
    const branch = o => {
      const sans = [...sansOf(o.pgn), o.play], N = nodes.get(posKey(after(sans)));
      return N && N.next.size > 1 ? sans : null;
    };
    const fill = (node, sans) => {
      const here = after(sans), N = nodes.get(posKey(here));
      if (!N) return;
      const listed = new Set();
      for (const o of node.opts) { const s = sansOf(o.pgn); if (s.length === sans.length + 1 && posKey(after(s.slice(0, -1))) === posKey(here)) listed.add(sanAt(here, s[s.length - 1])); }
      for (const san of N.next.keys()) if (!listed.has(san)) { const o = optFor(sans, san); if (o) node.opts.push(o); }
    };
    // below a hand-written node (depth 0), auto levels: an option without `next` gets one where the course branches
    const grow = (o, depth) => {
      if (depth >= AUTO_DEPTH) return;
      const b = branch(o);
      if (!b) return;
      const ply = b.length - 1;
      o.next = { q: `After ${noteKey(ply, b[ply])}, what does ${opp} play?`, opts: [], auto: true };
      fill(o.next, b);
      for (const o2 of o.next.opts) grow(o2, depth + 1);
    };
    const walk = node => {
      if (!node.opts.length) return;
      fill(node, sansOf(node.opts[0].pgn).slice(0, -1));
      for (const o of node.opts) o.next ? walk(o.next) : grow(o, 0);
    };
    walk(tree);
    return tree;
  }
  // a deep copy of a hand-written tree (build adds auto options to the copy, so the course data stays as written)
  const copyTree = n => n && { ...n, opts: n.opts.map(o => ({ ...o, next: copyTree(o.next) })) };

  // The note for a rare reply (C.rare): what the answer does and Stockfish's verdict, made from facts when shown.
  // fen = the position before the opponent's move, r = {san, reply, ev, via}.
  const signed = cp => (cp >= 0 ? '+' : '-') + (Math.abs(cp) / 100).toFixed(1);
  function rareNote(fen, r, Chess) {
    const c = new Chess(fen), f = fen.split(' '), n = +f[5], w = f[1] === 'w';
    const opp = (w ? n + '.' : n + '...') + r.san, m1 = c.move(r.san);
    if (r.reply === '-') return c.isCheckmate() ? `${opp} is checkmate.` : `${opp} ends the game in a draw.`;
    const before = new Chess(c.fen()), m2 = new Chess(c.fen()).move(r.reply), you = (w ? n + '...' : (n + 1) + '.') + m2.san;
    const ev = Math.abs(r.ev) >= 29000 ? (r.ev > 0 ? 'you have a forced mate' : 'it is lost') : Math.abs(r.ev) < 25 ? 'it is about level' : 'you are about ' + signed(r.ev);
    let s;
    if (r.via[0] === 's') { // the course's usual move, close to Stockfish's choice
      const [, best, bev] = r.via.split('/');
      const fs = facts(Chess, before, m2, m1);
      s = (fs.length ? `${you} ${fs.join(' and ')}. ` : '') + (best ? `Your usual move in this course; Stockfish prefers ${(w ? n + '...' : (n + 1) + '.') + best} (${signed(+bev)}).` : 'Your usual move in this course, about as good as Stockfish\'s choice.');
    } else if (r.via === 't') s = `${opp} transposes into your course.`;
    else if (r.via) s = `Your ${(LIST.find(x => x.id === r.via) || { name: r.via }).name} course covers this position.`;
    else if (m2.san.includes('#')) s = `${opp} allows checkmate: ${you}.`;
    else if (m2.captured && VAL[m2.captured] >= 3 && r.ev >= 200) s = `${opp} drops the ${NAME[m2.captured]}: ${you} takes it.`;
    else {
      const fs = facts(Chess, before, m2, m1);
      s = fs.length ? `${you} ${fs.join(' and ')}.` : `${you} is Stockfish's answer.`;
    }
    return `${s} Stockfish: ${ev}.`;
  }

  // Parse every line and merge them into a tree: posKey -> { fen, next: Map(san -> {san, uci, lines, note}) }.
  function build(course, Chess) {
    const nodes = new Map(), c = new Chess(), memo = new Map(), start = c.fen();
    // lines share their first moves: each (position, move) is played on the board once
    const step = (fen, s) => {
      const k = fen + '|' + s;
      let r = memo.get(k);
      if (!r) { c.load(fen, { skipValidation: true }); const m = c.move(s); r = { san: m.san, uci: m.from + m.to + (m.promotion || ''), from: m.from, to: m.to, after: c.fen() }; memo.set(k, r); }
      return r;
    };
    const lines = course.lines.map(L => {
      const plies = [];
      let fen = start;
      sansOf(L.pgn).forEach((s, ply) => {
        const m = step(fen, s), k = posKey(fen);
        if (!nodes.has(k)) nodes.set(k, { fen, next: new Map() });
        const N = nodes.get(k);
        if (!N.next.has(m.san)) N.next.set(m.san, { san: m.san, uci: m.uci, after: m.after, lines: [], note: '' });
        const E = N.next.get(m.san);
        E.lines.push(L.id);
        const note = (L.notes || {})[noteKey(ply, m.san)];
        if (note && !E.note) E.note = note;
        plies.push({ san: m.san, uci: m.uci, from: m.from, to: m.to, fen, after: m.after, mine: (ply % 2 === 0) === (course.color === 'w') });
        fen = m.after;
      });
      return { ...L, plies };
    });
    lines.forEach(L => L.plies.forEach(p => { p.note = nodes.get(posKey(p.fen)).next.get(p.san).note; }));
    const tree = course.tree && autoTree(copyTree(course.tree), nodes, course.color, Chess);
    const rare = new Map(Object.entries(RARE[course.id] || {}).map(([k, v]) => [k, v.split(',').map(x => { const [san, reply, ev, via] = x.split(' '); return { san, reply, ev: +ev, via: via || '' }; })]));
    return { ...course, nodes, lines, tree, rare, byId: new Map(lines.map(l => [l.id, l])) };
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
  // days since 1970-01-01 by the calendar in US Eastern Time (EST/EDT), so "due today" turns over at midnight there
  let dayFmt = null;
  const dayNum = (d = new Date()) => {
    if (!dayFmt) dayFmt = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: 'numeric', day: 'numeric' });
    const o = {}; for (const p of dayFmt.formatToParts(d)) o[p.type] = +p.value;
    return Math.round(Date.UTC(o.year, o.month - 1, o.day) / 864e5);
  };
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

  // Endgame drills, grouped by section (EG_SECTIONS, in this order; the file keeps each section together).
  // Each: id (progress key in meta/endgames), name, section, fen, me (the learner's side, default: the side to
  // move), goal ({type: 'mate' | 'promote' | 'draw', moves}), task (one line) and explain (the technique, shown
  // before the drill starts and in play mode). Every position was checked with Stockfish at depth 24: the wins
  // are winning for the learner, the draws are level with the learner defending; move limits leave room.
  const EG_SECTIONS = ['Basic mates', 'King and pawn', 'Rook endings', 'Queen vs pawn', 'Minor pieces'];
  const ENDGAMES = [
    { id: 'two-rooks', section: 'Basic mates', name: 'Two-rook ladder', fen: '8/8/3k4/8/8/8/8/R3K2R w - - 0 1', goal: { type: 'mate', moves: 10 },
      task: 'Checkmate within 10 moves.',
      explain: 'The rooks take turns: one cuts the king off along a rank, the other checks it one rank further back. Walk it to the edge like climbing down a ladder. If the king attacks a rook, move that rook far away along the same rank, to the other side of the board, and carry on. Your own king is not needed at all.' },
    { id: 'kq-k', section: 'Basic mates', name: 'King and queen vs king', fen: '8/8/8/4k3/8/8/8/4K2Q w - - 0 1', goal: { type: 'mate', moves: 16 },
      task: 'Checkmate within 16 moves.',
      explain: 'Put the queen a knight\'s move away from the enemy king to shrink its box, and follow it each time it moves, so the box only gets smaller. Once the king is stuck on the edge, bring your own king up next to it and mate. Careful at the edge: always leave the king a square to move to, or it is stalemate.' },
    { id: 'kr-k', section: 'Basic mates', name: 'King and rook vs king', fen: '8/8/8/4k3/8/8/8/R3K3 w - - 0 1', goal: { type: 'mate', moves: 25 },
      task: 'Checkmate within 25 moves.',
      explain: 'Cut the king off with the rook, then bring your king up to face it (opposition). Check only when the kings stand opposite each other: then the rook pushes the king back one line. When it is not time to check, make a waiting move with the rook along its line, far from the enemy king, and repeat until the king is on the edge.' },
    { id: 'kbb-k', section: 'Basic mates', name: 'Two bishops vs king', fen: '8/8/8/4k3/8/8/8/2B1KB2 w - - 0 1', goal: { type: 'mate', moves: 30 },
      task: 'Checkmate within 30 moves.',
      explain: 'Side by side, the two bishops make a wall the king cannot cross: on neighbouring diagonals they cut off two diagonals at once. Bring your king up to help, push the enemy king to the edge and then into a corner, moving the bishops a step closer each time. The mate comes in the corner with both bishops checking in turn. Watch out for stalemate when the king has only one or two squares left.' },
    { id: 'kbn-k', section: 'Basic mates', name: 'Bishop and knight vs king', fen: '8/8/8/4k3/8/8/8/1N2KB2 w - - 0 1', goal: { type: 'mate', moves: 50 },
      task: 'Checkmate within 50 moves.',
      explain: 'The hardest basic mate, and 50 moves is all the rules allow: you can only mate in a corner the bishop covers (h1 or a8 for this light-squared bishop). First push the king to the edge with all three pieces together. If it runs to a dark corner, drive it along the edge to a light one with the W manoeuvre: the knight jumps in the shape of a W (for example Nf7, Ne5, Nd7, Nc5) while the bishop and king hold the escape squares. Keep the pieces close together and leave the king as few squares as you can.' },
    { id: 'kq-kr', section: 'Basic mates', name: 'Queen vs rook', fen: '8/8/3rk3/8/4K3/2Q5/8/8 w - - 0 1', goal: { type: 'mate', moves: 45 },
      task: 'Win: checkmate within 45 moves.',
      explain: 'The queen wins, but the rook can fight for a long time. Use queen and king together to push the enemy king to the edge, and always check that the rook has no fork or skewer of your king and queen. The winning trick is to reach a position where the defender has to move and the rook must leave its king: then a queen check forks king and rook, or the rook is lost to a series of checks. Do not chase with checks that let the rook come back to its king.' },

    { id: 'kp-k', section: 'King and pawn', name: 'King and pawn: the spare tempo', fen: '8/8/4k3/8/4K3/8/4P3/8 w - - 0 1', goal: { type: 'promote', moves: 15 },
      task: 'Promote the pawn and keep the win.',
      explain: 'Your king goes in front of the pawn, not behind it. Win the opposition: the kings face each other with one square between them and the opponent to move. Here the pawn on e2 can spend a move (e3) to give the move to Black when you need it. Push the pawn only once your king controls the squares in front of it.' },
    { id: 'kp-keysq', section: 'King and pawn', name: 'Key squares: king first', fen: '8/8/4k3/8/8/2K5/4P3/8 w - - 0 1', goal: { type: 'promote', moves: 20 },
      task: 'Promote the pawn and keep the win.',
      explain: 'Every pawn has key squares: if your king reaches one, the pawn queens whoever is to move. For a pawn on the second, third or fourth rank they are the three squares two ranks in front of it (d4, e4 and f4 for a pawn on e2). Do not push the pawn yet: the pawn is safe far back and keeps spare moves for later. Walk the king to a key square first, diagonally if it is quicker, then take the opposition and escort the pawn home.' },
    { id: 'king-sixth', section: 'King and pawn', name: 'King on the sixth rank', fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1', goal: { type: 'promote', moves: 12 },
      task: 'Promote the pawn and keep the win.',
      explain: 'With your king on the sixth rank in front of the pawn, it is a win whoever moves. Step aside (Kd6 or Kf6) to take the key squares, push only when the pawn is protected, and watch out for stalemate: a pawn on the seventh with the enemy king in front of it and your king behind can leave Black without a move.' },
    { id: 'kp-defend', section: 'King and pawn', name: 'Lone king vs king and pawn', fen: '8/8/8/4k3/8/8/4P3/4K3 b - - 0 1', me: 'b', goal: { type: 'draw', moves: 25 },
      task: 'You are Black. Stop the pawn: hold the draw for 25 moves.',
      explain: 'Stay in front of the pawn and take the opposition: when the white king steps up, face it with one square between. Go straight back, not to the side, when the pawn pushes. When the pawn reaches the seventh with check, step right in front of it (Ke8 against a pawn on e7): then White can only stalemate you or give up the pawn.' },
    { id: 'kp-square', section: 'King and pawn', name: 'The square of the pawn', fen: '7K/8/8/8/7k/8/1P6/8 b - - 0 1', me: 'b', goal: { type: 'draw', moves: 15 },
      task: 'You are Black. Catch the pawn: hold the draw for 15 moves.',
      explain: 'Draw a square from the pawn to its promotion square: if your king can step inside it, the king catches the pawn on its own. A pawn on its starting rank can jump two squares, so count it from the third rank: the square of the pawn on b2 runs from b3 to g3 and up to g8 and b8. Step into it at once (to the g-file) and then head straight for the pawn\'s path, diagonally, every move.' },
    { id: 'kp-outside', section: 'King and pawn', name: 'The outside passed pawn', fen: '8/8/6p1/3k3p/P6P/3K2P1/8/8 w - - 0 1', goal: { type: 'promote', moves: 30 },
      task: 'Promote a pawn and keep the win.',
      explain: 'A passed pawn far from the other pawns is a decoy. Push it: the enemy king has to go after it, and while it does, your king walks to the other wing and eats the pawns there. Do not rush your king after the pawns before the decoy has pulled the black king away, and keep your own kingside pawns where the black king cannot win them.' },
    { id: 'kp-triangle', section: 'King and pawn', name: 'Triangulation: lose a move', fen: '8/3k4/2p5/2P5/4K3/8/8/8 w - - 0 1', goal: { type: 'promote', moves: 30 },
      task: 'Promote a pawn and keep the win.',
      explain: 'The black king guards c6 from d7 and keeps your king out from e7. With your king on e5 and his on e7, the side to move is in zugzwang: if Black has to move, his king must give way and yours walks in to d6 or round to the c6 pawn; if you have to move, nothing can be done. Going there directly (Ke5) hands Black the right reply (Ke7). So lose a move by walking a triangle: Kf5 first, and after Ke7 step back to e5. Now the same position has Black to move. Win the c6 pawn, then promote yours.' },
    { id: 'kp-break', section: 'King and pawn', name: 'Pawn breakthrough', fen: '8/ppp3k1/8/PPP5/8/8/8/6K1 w - - 0 1', goal: { type: 'promote', moves: 12 },
      task: 'Break through and promote a pawn.',
      explain: 'Three pawns against three, the kings far away: the pawn in the middle sacrifices itself first. After b6, if cxb6 then a6 and bxa6 c6, or if axb6 then c6 and bxc6 a6, and one pawn runs through to queen before the black king gets back. Only the middle pawn starts it: the same idea from the side, or a king move, lets Black play b6 and close everything.' },

    { id: 'lucena', section: 'Rook endings', name: 'Lucena position: build a bridge', fen: '1K6/1P1k4/8/8/8/8/r7/2R5 w - - 0 1', goal: { type: 'promote', moves: 20 },
      task: 'Promote the pawn and keep the win.',
      explain: 'Your king is stuck in front of the pawn. First check the black king one file further away (Rd1+), then bring your rook to the fourth rank (Rd4). Walk your king out; when the checks from behind come, step towards the rook and block the last check with it: that is the bridge, and the pawn queens.' },
    { id: 'philidor', section: 'Rook endings', name: 'Philidor position: hold the draw', fen: '4k3/7R/1r6/3KP3/8/8/8/8 b - - 0 1', me: 'b', goal: { type: 'draw', moves: 25 },
      task: 'You are Black. Hold the draw for 25 moves.',
      explain: 'Keep your king in front of the pawn and your rook on the sixth rank, so the white king cannot come forward. As soon as the pawn moves to the sixth, the king has lost its shelter: drop the rook to the first rank and check from behind. The king has nowhere to hide from the checks.' },
    { id: 'vancura', section: 'Rook endings', name: 'Vancura position: rook pawn', fen: 'R7/6k1/P4r2/1K6/8/8/8/8 b - - 0 1', me: 'b', goal: { type: 'draw', moves: 25 },
      task: 'You are Black. Hold the draw for 25 moves.',
      explain: 'Against a rook pawn on the sixth with the rook in front of it, attack the pawn from the side: your rook on the sixth rank ties the white rook to a8 and the king to the pawn. Check the white king from the side whenever it comes near (Rf5+ here), and come back to the sixth rank behind it. Keep your king on g7 or h7 and do not walk it towards the pawn: from there it covers the squares the white rook needs to free itself.' },
    { id: 'rook-pawn', section: 'Rook endings', name: 'Rook vs pawn: bring the king back', fen: '7K/8/8/4p3/4k3/8/8/R7 w - - 0 1', goal: { type: 'mate', moves: 50 },
      task: 'Win the pawn, then checkmate within 50 moves.',
      explain: 'A rook beats a pawn when your king gets back in time. Start with the king (Kg7, then down the board diagonally), not the rook: checks just drive the black king where it wants to go. Use the rook to cut the black king off along a rank or file, so it cannot shepherd the pawn, take the pawn when your king arrives, then mate with king and rook.' },
    { id: 'rook-cutoff', section: 'Rook endings', name: 'Cut the king off', fen: '6r1/8/2k5/8/5P2/5K2/8/4R3 w - - 0 1', goal: { type: 'promote', moves: 40 },
      task: 'Promote the pawn and keep the win.',
      explain: 'In rook and pawn against rook, the defending king is the best defender. Cut it off: put your rook on a file between the enemy king and your pawn (Rd1 here), so the king can never reach the pawn. With the king cut off by two files, the win is simple: walk your king and pawn up together, keep the king in front of or beside the pawn, and when the checks come from behind or the side, step towards your rook or block a check with it. Do not let the rook leave the d-file until the pawn is safe.' },
    { id: 'rook-behind', section: 'Rook endings', name: 'Rook behind the passed pawn', fen: '8/r7/P4kp1/7p/7P/5KP1/8/R7 w - - 0 1', goal: { type: 'promote', moves: 50 },
      task: 'Promote a pawn and keep the win.',
      explain: 'Rooks belong behind passed pawns. Your rook on a1 protects the pawn and gets stronger the further it goes, while the black rook in front of it is stuck. The black king has to choose: stay near the kingside and let your king help the pawn, or go after the pawn and give up its own pawns. Bring your king to the wing the black king leaves.' },

    { id: 'q-vs-d', section: 'Queen vs pawn', name: 'Queen vs pawn on the seventh', fen: 'K7/8/8/7Q/8/8/2kp4/8 w - - 0 1', goal: { type: 'mate', moves: 45 },
      task: 'Win the pawn, then checkmate within 45 moves.',
      explain: 'Against a centre or knight pawn on the seventh, the queen wins. Check, or pin, until the black king has to stand in front of its own pawn (on d1). That blocks the pawn for one move: use it to bring your king one step closer. Repeat until your king is near enough, then take the pawn and mate.' },
    { id: 'q-vs-c', section: 'Queen vs pawn', name: 'Queen vs bishop pawn: stalemate trick', fen: '7K/8/8/8/8/8/1kp3Q1/8 b - - 0 1', me: 'b', goal: { type: 'draw', moves: 25 },
      task: 'You are Black. Hold the draw for 25 moves.',
      explain: 'Against a bishop or rook pawn on the seventh, with the white king far away, the queen cannot win. When White forces your king in front of the pawn, go to the corner instead (Ka1 with a c-pawn): if the queen takes the pawn, it is stalemate, and if it waits, you threaten to queen again. With a rook pawn the corner is a stalemate trap too. Never let your king be pushed away from the pawn.' },

    { id: 'wrong-bishop', section: 'Minor pieces', name: 'Wrong bishop and rook pawn', fen: '8/4k3/8/4K2P/8/3B4/8/8 b - - 0 1', me: 'b', goal: { type: 'draw', moves: 25 },
      task: 'You are Black. Hold the draw for 25 moves.',
      explain: 'A rook pawn with a bishop that does not cover its promotion square (a light bishop for h8) cannot win if your king reaches the corner. Run for h8 at once, by f7 or f8 and g8, and stay in the corner: the bishop can never drive you out of it, and stalemate is not your problem. Do not step towards the white king or the centre.' },
    { id: 'bishop-knight', section: 'Minor pieces', name: 'Bishop vs knight: both wings', fen: '8/4np2/3k2p1/P6p/3K3P/3B2P1/5P2/8 w - - 0 1', goal: { type: 'promote', moves: 40 },
      task: 'Promote a pawn and keep the win.',
      explain: 'With pawns on both wings, a bishop beats a knight: it covers both sides of the board at once, while the knight needs several moves to get from one wing to the other. Push the outside a-pawn so that the black king or knight has to watch it. Then use your king and bishop on the other wing: the black king cannot guard its kingside pawns and stop the a-pawn at the same time. Keep your own pawns safe from the knight, and do not trade the bishop for the knight unless the pawn ending is a clear win.' },
    { id: 'knight-pawn', section: 'Minor pieces', name: 'Knight vs pawn: hold it', fen: '7K/8/8/2N5/8/p7/1k6/8 w - - 0 1', goal: { type: 'draw', moves: 20 },
      task: 'Stop the pawn with the knight: hold the draw for 20 moves.',
      explain: 'A knight can stop a pawn on its own if it controls a square in front of the pawn, and against a rook pawn it must be careful, since the corner leaves it few squares. Check the king away and keep the knight in touch with a2 and a1 (Nd3+ here, then from b4, c1 or c3). If the king takes your knight, only a lone pawn is left, so keep the knight out of its reach: a check or a fork often wins a tempo. Giving the knight for the pawn is fine: a lone king cannot lose.' },
  ];

  // ---------- opponent prep ----------
  // games: [{pgn, white, black, result, ts, tc}] of one opponent (name, lower case). built: Courses.build() of each
  // course. Returns what they play (first moves as White, answers to 1.e4 and 1.d4 as Black), how they meet each of
  // your courses (their moves in positions of your course where it's their turn, with the course lines that cover
  // them, or where they leave it), their results, and how their losses end. Pure: no engine, no DOM.
  function prep(name, games, built, Chess) {
    const me = String(name).toLowerCase();
    const score = r => (r === 'win' ? 1 : r === 'draw' ? .5 : 0);
    const tally = (map, key, res) => { const e = map.get(key) || { key, n: 0, pts: 0 }; e.n++; e.pts += score(res); map.set(key, e); };
    const top = map => [...map.values()].sort((a, b) => b.n - a.n).map(e => ({ ...e, score: e.pts / e.n }));
    const first = { w: new Map(), e4: new Map(), d4: new Map(), other: new Map() }, wvs = new Map(), w2 = new Map(), d4s = { d5: new Map(), all: new Map() }, len = { short: { n: 0, pts: 0 }, long: { n: 0, pts: 0 } };
    const courses = built.map(C => ({ C, nodes: new Map(), review: new Map(), left: new Map(), games: 0 }));
    const res = { win: 0, draw: 0, loss: 0 }, losses = { time: 0, mate: 0, resign: 0, other: 0 }, lossLen = [], tcs = new Map();
    let n = 0, asW = 0;
    for (const g of games) {
      const col = String(g.white).toLowerCase() === me ? 'w' : String(g.black).toLowerCase() === me ? 'b' : null;
      if (!col) continue;
      if (/\[FEN "/.test(g.pgn) && !/\[FEN "rnbqkbnr\/pppppppp\/8\/8\/8\/8\/PPPPPPPP\/RNBQKBNR w KQkq - 0 1"/.test(g.pgn)) continue; // not from the start
      let sans; try { const c0 = new Chess(); c0.loadPgn(g.pgn); sans = c0.history(); } catch { continue; }
      if (!sans.length) continue;
      const r = g.result === '1/2-1/2' ? 'draw' : (g.result === '1-0') === (col === 'w') ? 'win' : 'loss';
      n++; if (col === 'w') asW++; res[r]++;
      tcs.set(g.tc || 'other', (tcs.get(g.tc || 'other') || 0) + 1);
      if (col === 'w') {
        tally(first.w, sans[0], r); if (sans[1]) tally(wvs, sans[0] + ' ' + sans[1], r);
        // their second move (any reply), and after 1.d4 their system: the second move, with the third after 2.Nf3
        if (sans[2]) { if (!w2.has(sans[0])) w2.set(sans[0], new Map()); tally(w2.get(sans[0]), sans[2], r); }
        if (sans[0] === 'd4' && sans[2]) { const k = sans[2] === 'Nf3' && sans[4] ? 'Nf3 ' + sans[4] : sans[2]; tally(d4s.all, k, r); if (sans[1] === 'd5') tally(d4s.d5, k, r); }
      }
      else if (sans[1]) tally(sans[0] === 'e4' ? first.e4 : sans[0] === 'd4' ? first.d4 : first.other, sans[1], r);
      const fm = Math.ceil(sans.length / 2), L = fm <= 25 ? len.short : fm >= 40 ? len.long : null;
      if (L) { L.n++; L.pts += score(r); }
      if (r === 'loss') {
        const term = (g.pgn.match(/\[Termination "([^"]*)"/) || [])[1] || '';
        const last = sans[sans.length - 1] || '';
        if (/time/i.test(term)) losses.time++; else if (/checkmate/i.test(term) || last.endsWith('#')) losses.mate++;
        else if (/resign|normal/i.test(term) || !term) losses.resign++; else losses.other++;
        lossLen.push(Math.ceil(sans.length / 2));
      }
      // walk the game through each course where they play the other colour
      for (const K of courses) {
        if (K.C.color === col) continue;
        // a game "meets" the course once the opponent plays one of its moves; the very first move doesn't count
        // as leaving it (1.d4 against a 1.e4 course just means the course doesn't apply)
        const c = new Chess(); let met = false, out = null, deep = null;
        for (let i = 0; i < sans.length && i < 40; i++) {
          const key = posKey(c.fen()), N = K.C.nodes.get(key), theirs = (i % 2 === 0) === (col === 'w');
          if (!N) break;
          let mv; try { mv = c.move(sans[i]); } catch { break; }
          if (!mv) break;
          const known = N.next.has(mv.san);
          if (theirs && (known || met)) {
            const e = K.nodes.get(key) || { key, fen: N.fen, path: sans.slice(0, i), n: 0, moves: new Map() };
            e.n++;
            const m = e.moves.get(mv.san) || { san: mv.san, n: 0, pts: 0, lines: known ? N.next.get(mv.san).lines : null };
            m.n++; m.pts += score(r); e.moves.set(mv.san, m); K.nodes.set(key, e);
          }
          if (!known) { if (theirs && met) out = { path: sans.slice(0, i + 1) }; break; } // on your side: you'd have played differently
          if (theirs) met = true;
          deep = { path: sans.slice(0, i + 1), line: N.next.get(mv.san).lines[0] };
        }
        if (!met) continue;
        K.games++;
        if (out) { const k = out.path.join(' '); const e = K.left.get(k) || { path: out.path, n: 0 }; e.n++; K.left.set(k, e); }
        if (deep) { const k = deep.path.join(' '); const e = K.review.get(k) || { path: deep.path, line: deep.line, name: ((K.C.byId && K.C.byId.get(deep.line)) || {}).name || deep.line, n: 0 }; e.n++; K.review.set(k, e); }
      }
    }
    const per = courses.map(K => {
      const nodes = [...K.nodes.values()].filter(e => e.path.length).sort((a, b) => b.n - a.n || a.path.length - b.path.length)
        .map(e => ({ path: e.path, fen: e.fen, n: e.n, moves: [...e.moves.values()].sort((a, b) => b.n - a.n).map(m => ({ san: m.san, n: m.n, score: m.pts / m.n, covered: !!m.lines, lines: m.lines ? [...new Set(m.lines)] : [] })) }));
      // where their games ended up in the course (the deepest course move reached), most often first, with the
      // course line to drill for it (the first line through that move, the main one for the branch)
      const review = [...K.review.values()].sort((a, b) => b.n - a.n || b.path.length - a.path.length);
      return { id: K.C.id, name: K.C.name, color: K.C.color, games: K.games, nodes, review, left: [...K.left.values()].sort((a, b) => b.n - a.n) };
    });
    lossLen.sort((a, b) => a - b);
    return {
      n, asWhite: asW, asBlack: n - asW, res, tcs: [...tcs.entries()].sort((a, b) => b[1] - a[1]),
      first: { w: top(first.w), e4: top(first.e4), d4: top(first.d4), other: top(first.other) },
      losses, lossMedian: lossLen.length ? lossLen[lossLen.length >> 1] : null, courses: per,
      asWhiteVs: top(wvs), wSecond: Object.fromEntries([...w2].map(([k, m]) => [k, top(m)])), d4second: top(d4s.d5), d4secondAll: top(d4s.all), len: { short: { n: len.short.n, score: len.short.n ? len.short.pts / len.short.n : null }, long: { n: len.long.n, score: len.long.n ? len.long.pts / len.long.n : null } },
    };
  }


  // What to play against a scouted player (P = prep()): a first move as White, a defence as Black against each of
  // their usual first moves (your courses first), from their scores in these games. Pure and engine-free.
  // -> {white: {move, course, why, reply, n, score, line?, also?}, black: [{first, share, n, score, course, why, line?, also?}]}
  // line = {id, name, path, n?}: the course line their games follow furthest (see lineFor; path = how far, n = their
  // games that got that far, missing when no game reached the course); also = [{course, why, line?}].
  // Courses are only named if they exist (has), so courses added later light up by themselves.
  // your White course against each reply to 1.e4 (the 1.e4 course for everything else)
  const WHITE_FOR = { e5: 'italian', c6: 'carow', c5: 'alapin', e6: 'frenchw' };
  // your Black course against each first move (the first that exists), and against 1.d4 by their system after 1...d5
  const BLACK_FOR = { e4: ['caro'], Nf3: ['vsnf3', 'vsflank'], Nc3: ['vsnc3', 'vsflank'] };
  const D4_FOR = { london: ['vslondon', 'slav'], nf3: ['vsnf3d4', 'slav'], other: ['vsd4', 'slav'], qg: ['slav'] };
  const D4_ORDER = ['vslondon', 'vsnf3d4', 'vsd4', 'slav'];  // ties: the more specific course first
  const has = id => LIST.some(c => c.id === id);
  const firstOf = ids => ids.find(has) || null;
  // a 1.d4 system key from prep (their 2nd move, with the 3rd after 2.Nf3: 'c4', 'Bf4', 'Nf3 e3', 'Nf3')
  const d4Sys = k => { const [a, b] = k.split(' '); if (a === 'c4' || (a === 'Nf3' && b === 'c4')) return 'qg'; if (a === 'Bf4' || (a === 'Nf3' && b === 'Bf4')) return 'london'; return a === 'Nf3' ? 'nf3' : 'other'; };
  const d4Key = path => (path[2] === 'Nf3' ? (path[4] ? 'Nf3 ' + path[4] : null) : path[2] || null);
  const d4Txt = k => { const [a, b] = k.split(' '); return '2.' + a + (b ? ' and 3.' + b : ''); };
  // The course line that matches their games best. From P.courses' review (where each game left the course, with
  // the first course line through that move): starting at `prefix`, follow their most common next move among the
  // games that go on (only games that `ok` keeps) as far as any game goes. Without such games: the first course
  // line whose moves match `want` ([ply, san], longest prefix of it that some line has).
  function lineFor(P, id, prefix, ok, want) {
    const K = (P.courses || []).find(c => c.id === id);
    let cur = K && K.review ? K.review.filter(r => r.line && r.path.length >= prefix.length && prefix.every((s, i) => r.path[i] === s) && (!ok || ok(r.path))) : [], d = prefix.length;
    const games = l => l.reduce((t, r) => t + r.n, 0);
    while (cur.length) {
      const g = new Map();
      for (const r of cur) if (r.path.length > d) { const k = r.path[d]; if (!g.has(k)) g.set(k, []); g.get(k).push(r); }
      if (!g.size) break;
      cur = [...g.values()].sort((a, b) => games(b) - games(a))[0]; d++;
    }
    const r = cur.find(x => x.path.length === d);
    if (r) return { id: r.line, name: r.name || r.line, path: r.path, n: r.n };
    const C = LIST.find(c => c.id === id);
    for (let m = (want || []).length; m > 0 && C; m--) {
      const L = (C.lines || []).find(L => { const s = sansOf(L.pgn); return want.slice(0, m).every(([p, san]) => s[p] === san); });
      if (L) return { id: L.id, name: L.name, path: sansOf(L.pgn).slice(0, want[m - 1][0] + 1) };
    }
    return null;
  }
  function recommend(P) {
    if (!P || !P.n) return null;
    const pc = x => Math.round(x * 100) + '%', sum = l => l.reduce((t, m) => t + m.n, 0), pts = l => l.reduce((t, m) => t + m.score * m.n, 0);
    const name = id => (LIST.find(c => c.id === id) || {}).name || id, games = n => n + ' game' + (n === 1 ? '' : 's');
    // as White: 1.e4 or 1.d4, by how they score as Black against each
    const side = (mv, list) => { const n = sum(list); return { mv, n, score: n ? pts(list) / n : null, top: list[0] || null, list }; };
    const E = side('e4', P.first.e4), D = side('d4', P.first.d4);
    const courseOf = (mv, reply) => { if (mv === 'd4') return has('london') ? 'london' : null; if (!reply) return null; const id = WHITE_FOR[reply] || 'scandw'; return has(id) ? id : null; };
    const courseFor = S => (S.mv === 'd4' || S.top ? courseOf(S.mv, S.top && S.top.key) : null);
    let pick, why;
    if (E.n >= 3 && D.n >= 3 && Math.abs(E.score - D.score) >= 0.1) {
      pick = E.score < D.score ? E : D; const o = pick === E ? D : E;
      why = `As Black they score ${pc(pick.score)} against 1.${pick.mv} (${pick.n} games) and ${pc(o.score)} against 1.${o.mv} (${o.n}).`;
    } else if (E.n >= 3 || D.n >= 3) {
      const S = [E, D].filter(x => x.n >= 3).sort((a, b) => a.score - b.score)[0];
      const T = [E, D].find(x => x !== S);
      const coveredS = !!courseFor(S), coveredT = !!courseFor(T);
      pick = coveredS || !coveredT ? S : T;
      why = pick === S ? `As Black they score ${pc(S.score)} against 1.${S.mv} (${S.n} games)` + (T.n ? `, ${pc(T.score)} against 1.${T.mv} (${T.n}).` : '; there is little data on 1.' + T.mv + '.') : `Their results against 1.${S.mv} and 1.${T.mv} are close; your course covers 1.${T.mv} best.`;
    } else { pick = D; why = 'There are few of their games as Black, so play the London: your course covers every reply.'; }
    const course = courseFor(pick);
    if (pick.top) why += ` Against 1.${pick.mv} they usually reply 1...${pick.top.key} (${pick.top.n} of ${pick.n} games, scoring ${pc(pick.top.score)}).`;
    why += course ? ` Your ${name(course)} course covers it.` : pick.mv === 'e4' ? ' None of your White courses covers that reply yet.' : '';
    const white = { move: pick.mv, course, why, reply: pick.top, n: pick.n, score: pick.score };
    const wLine = (id, reply) => lineFor(P, id, reply ? [pick.mv, reply] : [pick.mv], null, reply ? [[0, pick.mv], [1, reply]] : [[0, pick.mv]]);
    if (course) { const l = wLine(course, pick.top && pick.top.key); if (l) white.line = l; }
    // a second choice: their second most common reply (25%+) when another White course covers it
    const r2 = pick.list[1], c2 = r2 && r2.n / pick.n >= 0.25 ? courseOf(pick.mv, r2.key) : null;
    if (c2 && c2 !== course) {
      const a = { course: c2, why: `They also answer 1.${pick.mv} with 1...${r2.key} (${r2.n} of ${pick.n} games, scoring ${pc(r2.score)}). Your ${name(c2)} course covers it.` };
      const l = wLine(c2, r2.key); if (l) a.line = l;
      white.also = [a];
    }
    // as Black: against each first move they play in 10%+ of their White games (always their top one)
    const tot = Math.max(1, sum(P.first.w)), black = [];
    for (const [i, f] of P.first.w.entries()) {
      if (black.length >= 5) break;
      if (i && (f.n / tot < 0.1 || f.n < 2)) continue;
      const share = f.n / tot;
      let w = `They open 1.${f.key} in ${pc(share)} of their White games (scoring ${pc(f.score)})`, course, line, also;
      if (f.key === 'd4') {
        // by their system after 1...d5 (all their 1.d4 games when there are few with 1...d5): the course that
        // covers most of them, and a second one that covers 30%+ of them
        const d5 = P.d4second || [], all = P.d4secondAll || [], S = sum(d5) >= 3 || !sum(all) ? d5 : all, n = sum(S);
        const by = new Map();
        for (const k of S) {
          const sys = d4Sys(k.key), id = firstOf(D4_FOR[sys]);
          const e = by.get(id) || { id, n: 0, pts: 0, keys: [], sys: new Set() };
          e.n += k.n; e.pts += k.score * k.n; e.keys.push(k); e.sys.add(sys); by.set(id, e);
        }
        const groups = [...by.values()].sort((a, b) => b.n - a.n || D4_ORDER.indexOf(a.id) - D4_ORDER.indexOf(b.id));
        const phrase = e => e.sys.size === 1 && e.sys.has('london') ? 'the London' : e.keys.slice(0, 2).map(k => d4Txt(k.key)).join(' or ');
        const intro = S === d5 ? 'after 1...d5 they play' : 'in their 1.d4 games they go on with';
        const okFor = e => path => { if (path.length < 3) return false; const k = d4Key(path); return k ? e.sys.has(d4Sys(k)) : e.sys.has('london') || e.sys.has('nf3'); };
        const dLine = e => { const k = e.keys[0].key.split(' '); return lineFor(P, e.id, ['d4'], okFor(e), [[0, 'd4'], [1, 'd5'], [2, k[0]]].concat(k[1] ? [[4, k[1]]] : [])); };
        const G = groups[0];
        course = G ? G.id : firstOf(['slav']);
        w += G ? `; ${intro} ${phrase(G)} in ${G.n} of ${n} games (scoring ${pc(G.pts / G.n)}). Play your ${name(course)} course.` : `. Play your ${name(course)} course.`;
        if (G) line = dLine(G);
        else line = lineFor(P, course, ['d4'], null, [[0, 'd4'], [1, 'd5']]);
        also = groups.slice(1).filter(e => e.n / n >= 0.3).map(e => {
          const a = { course: e.id, why: `They also play ${phrase(e)} in ${e.n} of ${n} games (scoring ${pc(e.pts / e.n)}). Your ${name(e.id)} course covers it.` };
          const l = dLine(e); if (l) a.line = l;
          return a;
        });
        const vs = S !== d5 && P.asWhiteVs.find(x => x.key === 'd4 d5');
        if (vs) w += ` Against 1...d5 they scored ${pc(vs.score)} (${games(vs.n)}).`;
      } else {
        course = firstOf(BLACK_FOR[f.key] || ['vsflank']);
        const sec = ((P.wSecond || {})[f.key] || [])[0];  // their usual second move (after 1.e4 it depends on the reply)
        if (sec && f.key !== 'e4' && f.n >= 2 && sec.n >= 2) w += `, ${sec.n / f.n >= 0.5 ? 'usually' : 'most often'} followed by 2.${sec.key} (${games(sec.n)}, scoring ${pc(sec.score)})`;
        w += course ? `. Play your ${name(course)} course.` : '.';
        const reply = f.key === 'e4' ? 'c6' : null, vs = reply && P.asWhiteVs.find(x => x.key === f.key + ' ' + reply);
        if (vs) w += ` Against 1...${reply} they scored ${pc(vs.score)} (${games(vs.n)}).`;
        if (course) line = lineFor(P, course, [f.key], null, [[0, f.key]].concat(sec && !reply ? [[2, sec.key]] : []));
      }
      const e = { first: f.key, share, n: f.n, score: f.score, course, why: w };
      if (line) e.line = line;
      if (also && also.length) e.also = also;
      black.push(e);
    }
    return { white, black };
  }

  return { LIST, MORE, RARE, facts, rareNote, ENDGAMES, EG_SECTIONS, posKey, sansOf, build, problems, follow, GAPS, dayNum, grade, status, prep, recommend };
})();
if (typeof module !== 'undefined') module.exports = Courses;
