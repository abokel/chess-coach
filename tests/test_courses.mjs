// Opening course test: every line is legal, the repertoire gives one move per position, every note
// lands on a move, games are followed through the course, and spaced repetition schedules correctly.
// No engine needed. Run: node tests/test_courses.mjs
// (The lines themselves were checked with Stockfish: London moves within 1.5% win chance of the engine's
// best at depth 20, Caro-Kann and Slav moves within 1% at depth 18-20.)
import { createRequire } from 'module';
import path from 'path';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const require = createRequire(import.meta.url);
const { Chess } = await import(path.join(root, 'vendor/chess.js'));
const Courses = require(path.join(root, 'src/courses.js'));
let failed = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) failed++; };
check(Courses.dayNum(new Date(Date.UTC(2026, 0, 2, 3, 0))) === Math.round(Date.UTC(2026, 0, 1) / 864e5) && Courses.dayNum(new Date(Date.UTC(2026, 6, 2, 4, 30))) === Math.round(Date.UTC(2026, 6, 2) / 864e5), 'course days turn over at midnight Eastern Time');

for (const course of Courses.LIST) {
  let C;
  try { C = Courses.build(course, Chess); check(true, `${course.id}: every line is legal`); }
  catch (e) { check(false, `${course.id}: illegal move (${e.message})`); continue; }
  check(Courses.problems(C).length === 0, `${course.id}: one course move per position ${Courses.problems(C).join('; ')}`);
  check(new Set(course.lines.map(l => l.id)).size === course.lines.length, `${course.id}: line ids are unique`);
  // every note key must match a move of its line (a typo would silently drop the note);
  // generated lines (x-...) are checked the same way but reported once per course
  const genBad = [];
  for (const L of C.lines) {
    const gen = L.id.startsWith('x-'), chk = (ok, msg) => gen ? (ok || genBad.push(msg)) : check(ok, msg);
    const keys = new Set(L.plies.map((p, i) => Math.floor(i / 2) + 1 + (i % 2 ? '...' : '.') + p.san));
    const bad = Object.keys(L.notes || {}).filter(k => !keys.has(k));
    chk(!bad.length, `${course.id}/${L.id}: notes match moves ${bad.join(', ')}`);
    const mine = L.plies.filter(p => p.mine);
    chk(mine.length && mine.every(p => p.note), `${course.id}/${L.id}: every course move is explained`);
    chk(L.plies[L.plies.length - 1].mine, `${course.id}/${L.id}: ends on a course move`);
  }
  const nGen = C.lines.filter(L => L.id.startsWith('x-')).length;
  if (nGen) check(!genBad.length, `${course.id}: ${nGen} generated lines: notes match moves, every course move explained, each ends on a course move ${genBad.slice(0, 5).join('; ')}`);
}

// generated lines (src/courses_more.js, tools/extend_courses.mjs): appended to their course, grouped by chapter,
// ids that can't collide, notes without em dashes (the course rules above cover them too)
for (const course of Courses.LIST) {
  const extra = (Courses.MORE || {})[course.id] || [];
  if (!extra.length) continue;
  const ids = new Set(extra.map(L => L.id));
  const tail = course.lines.slice(course.lines.length - extra.length);
  check(tail.every((L, k) => L.id === extra[k].id), `${course.id}: ${extra.length} generated lines come after the course's own`);
  check(extra.every(L => L.id.startsWith('x-' + course.id + '-') && /^Other replies: /.test(L.ch) && L.name && L.pgn), `${course.id}: generated lines have ids, chapters and names`);
  const chs = extra.map(L => L.ch).filter((c, i, a) => i === 0 || a[i - 1] !== c);
  check(chs.length === new Set(chs).size, `${course.id}: generated chapters stay grouped`);
  check(!extra.some(L => Object.values(L.notes).some(t => /\u2014/.test(t))), `${course.id}: generated notes have no em dashes`);
  check(ids.size === extra.length, `${course.id}: generated line ids are unique`);
}

// decision trees: every option is legal, its move is the course's move in that position, and its line exists.
// The built tree adds the course's other replies (auto options) after the hand-written ones.
for (const course of Courses.LIST.filter(c => c.tree)) {
  const C = Courses.build(course, Chess), bad = [];
  let n = 0, auto = 0, missing = [];
  const same = (a, b) => a.opts.length >= b.opts.length && b.opts.every((o, i) => a.opts[i].pgn === o.pgn && a.opts[i].play === o.play && !a.opts[i].auto && (!o.next || same(a.opts[i].next, o.next)));
  check(same(C.tree, course.tree), `${course.id} tree: hand-written options come first, in their order`);
  const walk = node => {
    // every opponent move the course has at this node's position is an option
    const s0 = Courses.sansOf(node.opts[0].pgn).slice(0, -1), c0 = new Chess(); for (const s of s0) c0.move(s);
    const N = C.nodes.get(Courses.posKey(c0.fen())), listed = new Set(node.opts.filter(o => Courses.sansOf(o.pgn).length === s0.length + 1).map(o => { const c = new Chess(c0.fen()); return c.move(Courses.sansOf(o.pgn).pop()).san; }));
    if (N) for (const san of N.next.keys()) if (!listed.has(san)) missing.push(`${node.q} ${san}`);
    if (!(node.q && node.opts && node.opts.length)) { bad.push(`"${node.q}" has no options`); return; }
    for (const o of node.opts) {
      n++; if (o.auto) auto++;
      const c = new Chess();
      try { for (const s of Courses.sansOf(o.pgn)) c.move(s); } catch { bad.push(o.pgn + ' (illegal)'); continue; }
      const nd = c.turn() === course.color && C.nodes.get(Courses.posKey(c.fen())), mv = nd && [...nd.next.values()][0];
      if (!mv || mv.san !== o.play) bad.push(`${o.pgn}: tree says ${o.play}, course says ${mv ? mv.san : 'nothing'}`);
      if (o.line && !course.lines.some(L => L.id === o.line)) bad.push(o.line + ' (no such line)');
      if (!o.if || !o.why) bad.push(o.pgn + ' (text missing)');
      if (o.next) walk(o.next);
    }
  };
  walk(C.tree);
  check(!bad.length && n >= 10 && (!((Courses.MORE || {})[course.id] || []).length || auto > 0), `${course.id} tree: ${n} choices (${auto} added from the course), each matching the course ${bad.join('; ')}`);
  check(!missing.length, `${course.id} tree: every reply the course has at a tree position is an option ${missing.slice(0, 5).join('; ')}`);
  // every legal opponent move at every decision point has an answer: a course move there, or a rare answer
  // (C.rare, made by tools/extend_courses.mjs: legal, and the course's own move when it transposes into the course)
  const pts = new Map(), gaps = [], wrong = [];
  const collect = node => { const c = new Chess(); for (const s of Courses.sansOf(node.opts[0].pgn).slice(0, -1)) c.move(s); pts.set(Courses.posKey(c.fen()), c.fen()); for (const o of node.opts) if (o.next) collect(o.next); };
  collect(C.tree);
  let legalN = 0, rareN = 0;
  for (const [k, fen] of pts) {
    const legal = new Chess(fen).moves(), N = C.nodes.get(k), R = C.rare.get(k) || [];
    legalN += legal.length; rareN += R.length;
    const answered = new Set([...(N ? N.next.keys() : []), ...R.map(r => r.san)]);
    const miss = legal.filter(m => !answered.has(m));
    if (miss.length || answered.size !== legal.length || R.length !== new Set(R.map(r => r.san)).size) gaps.push(`${fen.split(' ').slice(0, 2).join(' ')}: ${miss.join(' ') || 'extra or repeated answers'}`);
    for (const r of R) {
      try {
        const c = new Chess(fen); c.move(r.san);
        if (r.reply !== '-') { const M = C.nodes.get(Courses.posKey(c.fen())), m = c.move(r.reply); if (M && M.next.size && [...M.next.keys()][0] !== m.san) wrong.push(r.san + ' ' + r.reply + ' (the course plays ' + [...M.next.keys()][0] + ')'); }
        if (!Courses.rareNote(fen, r, Chess) || /\u2014/.test(Courses.rareNote(fen, r, Chess))) wrong.push(r.san + ' (note)');
      } catch (e) { wrong.push(r.san + ' ' + r.reply + ' (illegal)'); }
    }
  }
  check(!gaps.length, `${course.id} tree: all ${legalN} legal opponent moves at its ${pts.size} decision points are answered (${legalN - rareN} by the course, ${rareN} rare) ${gaps.slice(0, 3).join('; ')}`);
  check(!wrong.length, `${course.id} tree: rare answers are legal, keep the course's move and have notes ${wrong.slice(0, 5).join('; ')}`);
}

// following games through the London
const C = Courses.build(Courses.LIST.find(c => c.id === 'london'), Chess);
const game = pgn => { const c = new Chess(); const fens = [c.fen()], moves = []; for (const s of Courses.sansOf(pgn)) { moves.push(c.move(s)); fens.push(c.fen()); } return { fens, moves }; };
let g = game('1.d4 d5 2.Bf4 Nf6 3.e3 e6 4.Nf3 c5 5.c3 Nc6 6.Bd3');
let f = Courses.follow(C, g.fens, g.moves);
check(f.end === 'you' && f.played === 'Bd3' && f.expected === 'Nbd2' && f.i === 10 && f.lines.includes('main'), 'follow: finds where you left the course');
g = game('1.d4 d5 2.Bf4 a6 3.e3');
f = Courses.follow(C, g.fens, g.moves);
check(f.end === 'them' && f.played === 'a6' && f.inCourse === 3, 'follow: finds an uncovered reply');
g = game('1.d4 Nf6 2.Bf4 d5 3.e3 e6 4.Nf3 c5 5.c3 Nc6 6.Nbd2 Bd6 7.Bg3 O-O 8.Bd3 b6 9.e4 Be7 10.e5');
f = Courses.follow(C, g.fens, g.moves);
check(f.end === 'done' && f.inCourse === 19, 'follow: transpositions count as the course (' + f.end + ' ' + f.inCourse + ')');

g = game('1.d4 d5 2.Bf4 Nf6 3.Nf3 e6 4.e3 c5 5.c3 Nc6 6.Bd3');
f = Courses.follow(C, g.fens, g.moves);
check(f.end === 'you' && f.played === 'Bd3' && f.i === 10, 'follow: a move-order transposition is not a departure (' + f.end + ' ' + f.played + ')');
g = game('1.d4 d5 2.Bf4 Nf6 3.Nc3 e6 4.Nb5 Bd6 5.Nxd6+ cxd6');
f = Courses.follow(C, g.fens, g.moves);
check(f.end === 'you' && f.played === 'Nc3' && f.i === 4, 'follow: a real departure is still found');

// spaced repetition
let s = Courses.grade(null, true, 100);
check(s.box === 1 && s.due === 101 && Courses.status(s, 100) === 'learning', 'grade: first clean run, review tomorrow');
check(Courses.grade(s, true, 100).due === 101, 'grade: practising again the same day keeps the schedule');
s = Courses.grade(s, true, 101); s = Courses.grade(s, true, 104);
check(s.box === 3 && s.due === 111 && Courses.status(s, 105) === 'learned', 'grade: clean runs space out reviews (box ' + s.box + ', due ' + s.due + ')');
check(Courses.status(s, 111) === 'due', 'status: due on its day');
s = Courses.grade(s, false, 111);
check(s.box === 1 && s.due === 111 && Courses.status(s, 111) === 'due', 'grade: a mistake brings the line back today');
s = Courses.grade(s, true, 111);
check(s.box === 1 && s.due === 112, 'grade: fixed the same day, it comes back tomorrow');
check(Courses.status(undefined, 1) === 'new', 'status: untouched line is new');

// opponent prep: four made-up games of "opp" (two as White, two as Black)
{
  const G = (white, black, result, moves, term = '') => ({ white, black, result, tc: 'blitz', pgn: `[White "${white}"]\n[Black "${black}"]\n[Result "${result}"]\n${term ? `[Termination "${term}"]\n` : ''}\n${moves} ${result}` });
  const games = [
    G('Opp', 'x', '0-1', '1.e4 c6 2.d4 d5 3.e5 Bf5 4.Nf3 e6', 'x won by checkmate'),
    G('opp', 'y', '1-0', '1.e4 c6 2.d4 d5 3.Nc3 dxe4 4.Nxe4 Bf5'),
    G('z', 'OPP', '1-0', '1.d4 d5 2.Bf4 Qd7 3.e3'),
    G('w', 'opp', '1/2-1/2', '1.d4 Nf6 2.Bf4 d5'),
    G('a', 'b', '1-0', '1.e4 e5'),          // not their game
  ];
  const built = Courses.LIST.map(c => Courses.build(c, Chess));
  const P = Courses.prep('opp', games, built, Chess);
  check(P.n === 4 && P.asWhite === 2 && P.res.win === 1 && P.res.loss === 2 && P.res.draw === 1, 'prep: their games, colours and results');
  check(P.losses.mate === 1 && P.lossMedian != null, 'prep: how their losses end');
  check(P.first.w[0].key === 'e4' && P.first.w[0].n === 2 && P.first.d4.map(m => m.key).join() === 'd5,Nf6', 'prep: first moves as White and answers to 1.d4');
  const caro = P.courses.find(c => c.id === 'caro'), lon = P.courses.find(c => c.id === 'london');
  const n3 = caro.nodes.find(nd => nd.path.join(' ') === 'e4 c6 d4 d5');
  check(caro.games === 2 && n3 && n3.n === 2 && n3.moves.map(m => m.san).sort().join() === 'Nc3,e5' && n3.moves.every(m => m.covered), 'prep: their choices in your Caro-Kann, all covered (' + (n3 && n3.moves.map(m => m.san)) + ')');
  check(lon.games === 2 && lon.left.some(x => x.path.join(' ') === 'd4 d5 Bf4 Qd7'), 'prep: where they leave your London');
  check(caro.review.length && caro.review.every(r => built.find(c => c.id === 'caro').byId.has(r.line)), 'prep: lines to review are course lines');
  check(!P.courses.find(c => c.id === 'slav').games, 'prep: a course for the colour they never face is empty');
  const R0 = Courses.recommend(P);
  check(R0.white.move === 'd4' && R0.white.course === 'london' && /few/.test(R0.white.why), 'recommend: little data as Black, the London (' + R0.white.why + ')');
  check(R0.black.length === 1 && R0.black[0].first === 'e4' && R0.black[0].course === 'caro' && /scored 50%/.test(R0.black[0].why), 'recommend: against their 1.e4, the Caro-Kann, with their score against it (' + R0.black[0].why + ')');
  check(P.len.short.n === 4 && P.len.long.n === 0, 'prep: short and long games');
  // as Black they lose to 1.e4 and hold 1.d4; as White 1.d4 into the London
  const more = [];
  for (let k = 0; k < 4; k++) more.push(G('a' + k, 'opp', '1-0', '1.e4 e5 2.Nf3 Nc6 3.Bc4'));
  more.push(G('b0', 'opp', '0-1', '1.e4 c5'));
  for (let k = 0; k < 4; k++) more.push(G('c' + k, 'opp', k ? '0-1' : '1/2-1/2', '1.d4 d5 2.c4 e6'));
  for (let k = 0; k < 3; k++) more.push(G('opp', 'd' + k, '1-0', '1.d4 d5 2.Bf4 Nf6 3.e3'));
  const P2 = Courses.prep('opp', more, built, Chess), R2 = Courses.recommend(P2);
  check(R2.white.move === 'e4' && R2.white.course === 'italian' && R2.white.reply.key === 'e5' && /20%/.test(R2.white.why) && /88%/.test(R2.white.why), 'recommend: 1.e4 (they score 20% against it, 88% against 1.d4), Italian against their 1...e5 (' + R2.white.why + ')');
  check(R2.black[0].first === 'd4' && R2.black[0].course === 'vslondon' && /London/.test(R2.black[0].why), 'recommend: they play the London, so Beat the London (' + R2.black[0].why + ')');
  check(Courses.recommend({ n: 0 }) === null, 'recommend: no games, nothing');
  // against the Sicilian: the Alapin course
  const sic = [];
  for (let k = 0; k < 4; k++) sic.push(G('s' + k, 'opp', '1-0', '1.e4 c5 2.c3 d5 3.exd5'));
  for (let k = 0; k < 3; k++) sic.push(G('t' + k, 'opp', '0-1', '1.d4 d5 2.c4 e6'));
  const R3 = Courses.recommend(Courses.prep('opp', sic, built, Chess));
  check(R3.white.move === 'e4' && R3.white.course === 'alapin' && /Alapin/.test(R3.white.why), 'recommend: against their Sicilian, the Alapin course (' + R3.white.why + ')');
  // against 1.e4 they play the Scandinavian (and lose): 1.e4, with Vs the Scandinavian and others
  const scan = [];
  for (let k = 0; k < 4; k++) scan.push(G('s' + k, 'opp', '1-0', '1.e4 d5 2.exd5 Qxd5 3.Nc3 Qa5'));
  for (let k = 0; k < 3; k++) scan.push(G('t' + k, 'opp', '0-1', '1.d4 d5 2.c4 e6'));
  const R4 = Courses.recommend(Courses.prep('opp', scan, built, Chess));
  check(R4.white.move === 'e4' && R4.white.course === 'scandw' && R4.white.reply.key === 'd5', 'recommend: against their Scandinavian, the course for it (' + R4.white.why + ')');
  // as Black, a course for every first move they play (10%+), with the course line their games follow furthest
  const has = id => Courses.LIST.some(c => c.id === id);
  const rep = (k, white, black, result, moves) => Array.from({ length: k }, (_, i) => G(white === 'opp' ? 'opp' : white + i, black === 'opp' ? 'opp' : black + i, result, moves));
  const realLine = (R, id) => !!(R && R.line && R.line.name && (Courses.LIST.find(c => c.id === (id || R.course)) || { lines: [] }).lines.some(L => L.id === R.line.id && L.name === R.line.name));
  const recOf = (gs, b = built) => Courses.recommend(Courses.prep('opp', gs, b, Chess));
  const nf3 = [...rep(5, 'opp', 'x', '1-0', '1.Nf3 d5 2.g3 Nf6 3.Bg2 c6'), ...rep(2, 'opp', 'y', '0-1', '1.Nf3 Nf6 2.c4 e6'), ...rep(2, 'opp', 'z', '1-0', '1.e4 c6 2.d4 d5'), ...rep(1, 'opp', 'w', '1-0', '1.b3 e5')];
  const B5 = recOf(nf3), bn = B5.black.find(b => b.first === 'Nf3');
  check(B5.black.map(b => b.first).join() === 'Nf3,e4' && B5.black.every(b => b.course), 'recommend: one entry per first move of 10%+ (' + B5.black.map(b => b.first + ': ' + b.course).join(', ') + ')');
  check(bn.course === (has('vsnf3') ? 'vsnf3' : 'vsflank') && /1\.Nf3 in 70% of their White games/.test(bn.why) && /usually followed by 2\.g3 \(5 games, scoring 100%\)/.test(bn.why), 'recommend: against 1.Nf3, ' + bn.course + ', with their usual second move (' + bn.why + ')');
  check(realLine(bn) && bn.line.path.slice(0, 3).join(' ') === 'Nf3 d5 g3', 'recommend: the line to drill follows their 1.Nf3 games (' + (bn.line && bn.line.name) + ': ' + (bn.line && bn.line.path.join(' ')) + ')');
  check(realLine(B5.black.find(b => b.first === 'e4')), 'recommend: a Caro-Kann line against their 1.e4');
  // with a Vs 1.Nf3 course (a small stand-in when the real one isn't there yet): that course and its line
  const fake = !has('vsnf3') && { id: 'vsnf3', name: 'Vs 1.Nf3', color: 'b', tag: '', intro: '', ideas: [], lines: [
    { id: 'c4', ch: 'x', name: '2.c4 c6', pgn: '1.Nf3 d5 2.c4 c6', notes: {} }, { id: 'g3', ch: 'x', name: '2.g3 Nf6 3.Bg2 c6', pgn: '1.Nf3 d5 2.g3 Nf6 3.Bg2 c6', notes: {} }] };
  if (fake) Courses.LIST.push(fake);
  try {
    const B6 = recOf(nf3, Courses.LIST.map(c => Courses.build(c, Chess))), b6 = B6.black[0];
    check(b6.course === 'vsnf3' && /Vs 1\.Nf3/.test(b6.why) && realLine(b6) && b6.line.path.slice(0, 3).join(' ') === 'Nf3 d5 g3', 'recommend: with a Vs 1.Nf3 course, that course and its 2.g3 line (' + b6.why + ' / ' + (b6.line && b6.line.name) + ')');
  } finally { if (fake) Courses.LIST.splice(Courses.LIST.indexOf(fake), 1); }
  check(!has('vsnf3') || !fake, 'recommend test: the stand-in course is removed again');
  // 1.Nc3
  const B7 = recOf(rep(4, 'opp', 'x', '1-0', '1.Nc3 d5 2.e4 d4')).black[0];
  check(B7.first === 'Nc3' && B7.course === (has('vsnc3') ? 'vsnc3' : 'vsflank') && /2\.e4/.test(B7.why) && realLine(B7) && B7.line.path[0] === 'Nc3', 'recommend: against 1.Nc3, ' + B7.course + ' (' + B7.why + ' / ' + (B7.line && B7.line.name) + ')');
  // 1.d4 by their system after 1...d5
  const D4 = { london: has('vslondon') ? 'vslondon' : 'slav', nf3: has('vsnf3d4') ? 'vsnf3d4' : 'slav', other: has('vsd4') ? 'vsd4' : 'slav' };
  const B8 = recOf([...rep(4, 'opp', 'x', '1-0', '1.d4 d5 2.Bg5 h6 3.Bh4'), ...rep(2, 'opp', 'y', '0-1', '1.d4 d5 2.Nc3 Nf6 3.Bg5')]).black[0];
  check(B8.first === 'd4' && B8.course === D4.other && /after 1\.\.\.d5 they play 2\.Bg5 or 2\.Nc3 in 6 of 6 games/.test(B8.why) && !B8.also, 'recommend: 1.d4 with 2.Bg5 and 2.Nc3, ' + B8.course + ' (' + B8.why + ')');
  check(realLine(B8) && B8.line.path.slice(0, 3).join(' ') === 'd4 d5 Bg5', 'recommend: and their 2.Bg5 line (' + (B8.line && B8.line.name + ': ' + B8.line.path.join(' ')) + ')');
  const B9 = recOf(rep(4, 'opp', 'x', '1-0', '1.d4 d5 2.Nf3 Nf6 3.e3 e6 4.Bd3')).black[0];
  check(B9.course === D4.nf3 && /2\.Nf3 and 3\.e3 in 4 of 4 games/.test(B9.why) && realLine(B9) && B9.line.path.slice(0, 5).join(' ') === 'd4 d5 Nf3 Nf6 e3', 'recommend: 1.d4 d5 2.Nf3 Nf6 3.e3, ' + B9.course + ' (' + B9.why + ' / ' + (B9.line && B9.line.name) + ')');
  const B10 = recOf([...rep(3, 'opp', 'x', '1-0', '1.d4 d5 2.Bf4 c5 3.e3'), ...rep(2, 'opp', 'y', '1-0', '1.d4 d5 2.Nf3 Nf6 3.Bf4 c5')]).black[0];
  check(B10.course === D4.london && /the London in 5 of 5 games/.test(B10.why) && realLine(B10) && B10.line.path.slice(0, 3).join(' ') === 'd4 d5 Bf4', 'recommend: a London player (2.Bf4, or 2.Nf3 and 3.Bf4), ' + B10.course + ' (' + B10.why + ' / ' + (B10.line && B10.line.name) + ')');
  // mixed: mostly 2.c4, but the London in 40%: the Slav plus Beat the London
  const B11 = recOf([...rep(6, 'opp', 'x', '1-0', '1.d4 d5 2.c4 c6 3.Nf3 Nf6'), ...rep(4, 'opp', 'y', '1/2-1/2', '1.d4 d5 2.Nf3 Nf6 3.Bf4 c5')]).black[0];
  check(B11.course === 'slav' && /2\.c4 in 6 of 10 games/.test(B11.why) && realLine(B11) && B11.line.path.slice(0, 4).join(' ') === 'd4 d5 c4 c6', 'recommend: a mixed 1.d4 player gets the Slav for 2.c4 (' + B11.why + ' / ' + (B11.line && B11.line.name) + ')');
  check(B11.also && B11.also.length === 1 && B11.also[0].course === D4.london && /the London in 4 of 10 games \(scoring 50%\)/.test(B11.also[0].why) && realLine(B11.also[0], B11.also[0].course), 'recommend: and ' + D4.london + ' for their London as a second choice (' + (B11.also && B11.also[0].why) + ')');
  const B12 = recOf([...rep(9, 'opp', 'x', '1-0', '1.d4 d5 2.c4 c6'), ...rep(1, 'opp', 'y', '1-0', '1.d4 d5 2.Bf4 c5')]).black[0];
  check(B12.course === 'slav' && !B12.also, 'recommend: no second course under 30% (' + B12.why + ')');
  // as White: the line against their usual reply, and a second course for a second reply of 25%+
  const W = recOf([...rep(4, 'x', 'opp', '1-0', '1.e4 e5 2.Nf3 Nc6 3.Bc4'), ...rep(3, 'x', 'opp', '1-0', '1.e4 c6 2.d4 d5'), ...rep(3, 'x', 'opp', '0-1', '1.d4 d5 2.c4')]).white;
  check(W.move === 'e4' && W.course === 'italian' && realLine(W) && W.line.path.slice(0, 2).join(' ') === 'e4 e5', 'recommend: as White, the Italian line their games follow (' + (W.line && W.line.name) + ')');
  check(W.also && W.also[0].course === 'carow' && /1\.\.\.c6 \(3 of 7 games/.test(W.also[0].why) && realLine(W.also[0], 'carow'), 'recommend: and Caro-Kann for White against their 1...c6 (' + (W.also && W.also[0].why) + ')');
  check(!R2.white.also || R2.white.also.every(a => a.course !== R2.white.course), 'recommend: a second choice is another course');
  const all = [B5, B7, B8, B9, B10, B11, W].map(x => JSON.stringify(x));
  check(all.every(t => !/\u2014/.test(t)), 'recommend: no em dashes');
}

// endgame drills: legal positions, known goal types, unique ids, every drill in a known section and explained
{
  const E = Courses.ENDGAMES, S = Courses.EG_SECTIONS;
  check(E.length >= 25, `endgames: ${E.length} drills`);
  check(new Set(E.map(e => e.id)).size === E.length && E.every(e => /^[a-z0-9-]+$/.test(e.id)), 'endgames: ids are unique');
  check(Array.isArray(S) && new Set(S).size === S.length && S.every(s => E.some(e => e.section === s)), 'endgames: every section has drills');
  // the card groups drills by section in this order, so the file keeps each section together
  check(E.every((e, i) => !i || S.indexOf(e.section) >= S.indexOf(E[i - 1].section)), 'endgames: drills are grouped by section, in section order');
  for (const e of E) {
    let b = null; try { b = new Chess(e.fen); } catch {}
    const side = e.me || (b && b.turn());
    const kings = b ? b.board().flat().filter(p => p && p.type === 'k') : [];
    check(!!b && b.fen() === e.fen && !b.isGameOver() && kings.length === 2 && b.moves().length > 0, `endgames/${e.id}: legal FEN, game not over`);
    if (!b) continue;
    const other = b.turn() === 'w' ? 'b' : 'w';
    const tmp = new Chess(e.fen.replace(/ [wb] /, ` ${other} `)); // the side not to move must not be in check
    check(!tmp.inCheck(), `endgames/${e.id}: the side not to move is not in check`);
    check(S.includes(e.section), `endgames/${e.id}: section "${e.section}" is known`);
    check(typeof e.name === 'string' && e.name.length > 3 && typeof e.task === 'string' && e.task.length > 5, `endgames/${e.id}: has a name and a task`);
    check(typeof e.explain === 'string' && e.explain.length >= 120 && !/\u2014|\u2013/.test(e.explain + e.task + e.name), `endgames/${e.id}: has an explanation (no em dashes)`);
    check(side === 'w' || side === 'b', `endgames/${e.id}: side to play`);
    const g = e.goal || {};
    check(['mate', 'promote', 'draw'].includes(g.type) && Number.isInteger(g.moves) && g.moves >= 5 && g.moves <= 50 && !g.judge, `endgames/${e.id}: goal ${g.type} within ${g.moves} moves`);
    // a mate drill needs mating material for the learner, a promotion drill a pawn
    const mat = c => b.board().flat().filter(p => p && p.color === c && p.type !== 'k').map(p => p.type).sort().join('');
    if (g.type === 'mate') check(mat(side).length > 0, `endgames/${e.id}: the learner has material to mate with`);
    if (g.type === 'promote') check(/p/.test(mat(side)), `endgames/${e.id}: the learner has a pawn to promote`);
  }
}

console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed');
process.exit(failed ? 1 : 0);
