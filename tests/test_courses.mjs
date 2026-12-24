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
