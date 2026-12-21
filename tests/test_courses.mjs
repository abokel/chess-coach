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
  // every note key must match a move of its line (a typo would silently drop the note)
  for (const L of C.lines) {
    const keys = new Set(L.plies.map((p, i) => Math.floor(i / 2) + 1 + (i % 2 ? '...' : '.') + p.san));
    const bad = Object.keys(L.notes || {}).filter(k => !keys.has(k));
    check(!bad.length, `${course.id}/${L.id}: notes match moves ${bad.join(', ')}`);
    const mine = L.plies.filter(p => p.mine);
    check(mine.length && mine.every(p => p.note), `${course.id}/${L.id}: every course move is explained`);
    check(L.plies[L.plies.length - 1].mine, `${course.id}/${L.id}: ends on a course move`);
  }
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

console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed');
process.exit(failed ? 1 : 0);
