// Extend the opening courses so they cover every common reply of the opponent.
// For each course it walks the course's positions where the OPPONENT is to move, up to ply 14 (the
// opponent's 7th move), and collects the opponent's candidate moves there:
//   (a) every move that continues a line of the lichess chess-openings database (CC0) through that position,
//   (b) Stockfish's top 3 moves (depth 14) within 60cp of its best.
// Moves the course already has are skipped. For each new move it plays the learner's reply (Stockfish's best
// at depth 18), then the opponent's most natural reply (a database continuation, else Stockfish's best at
// depth 14) and the learner's best again, until the line has 2 learner moves after the deviation (3 when the
// position is sharp), or until it transposes into a position the course already has (it then ends right
// after the course's own move there: one course move per position, new lines included). A line must end on a
// learner move and must not leave the learner losing; dropped lines are logged.
// Every new learner move gets a short note made from facts (the database's opening name, what the move does,
// Stockfish's view). The result goes to src/courses_more.js (per course id, lines in the course format).
//
//   STOCKFISH=/path/to/stockfish node tools/extend_courses.mjs            # every course
//   STOCKFISH=/path/to/stockfish node tools/extend_courses.mjs alapin     # one course (replaces only its lines)
//   node tools/extend_courses.mjs --dry london                            # count candidates, no engine
//   STOCKFISH=... node tools/extend_courses.mjs --rare-only vsd4          # keep vsd4's generated lines, redo its rare answers
//   node tools/extend_courses.mjs --merge a/courses_more.js,b/courses_more.js [ids]   # take those courses from other runs
// Options: --cache DIR (or EXTEND_CACHE; default <tmp>/chess-coach-extend) holds the database TSVs and
// every engine result, so re-runs are fast and give the same lines. --jobs N (or EXTEND_JOBS) runs N engines
// (Threads 1, Hash 64 each; default 1): the courses' lines are built in parallel, then each course's rare answers.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawn, execFileSync } from 'child_process';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { Chess } = await import(path.join(root, 'vendor/chess.js'));
const OUT = path.join(root, 'src/courses_more.js');

// ---------- settings ----------
const MAX_PLY = 14;          // opponent positions before this ply (the opponent's 7th move at most)
const SF_TOP = 3, SF_MARGIN = 60, CAND_DEPTH = 14, LEARN_DEPTH = 18, OPP_DEPTH = 14;
const LOSING = -100;         // a final eval below this (centipawns, learner's view) drops the line
const SWING = 0.08;          // expected-points swing between learner moves that makes a line "sharp"
// A course-style move (the course's own move after the opponent's other choices, or the next move of its lines)
// is played instead of Stockfish's best when it loses at most STYLE_EP win chance and stays above STYLE_MIN:
// a London player answers 1...e6 with 2.Bf4, not 2.e4. Within STYLE_SAME it counts as "as good"; otherwise the
// note names Stockfish's preference.
const STYLE_EP = 0.04, STYLE_SAME = 0.015, STYLE_MIN = -60;

const args = process.argv.slice(2);
const flag = n => { const i = args.indexOf(n); if (i < 0) return null; args.splice(i, 1); return true; };
const opt = n => { const i = args.indexOf(n); if (i < 0) return null; const v = args[i + 1]; args.splice(i, 2); return v; };
const DRY = flag('--dry'), RARE_ONLY = flag('--rare-only');
const MERGE = opt('--merge');
const JOBS = Math.max(1, +(opt('--jobs') || process.env.EXTEND_JOBS || 1));
const CACHE = opt('--cache') || process.env.EXTEND_CACHE || path.join(os.tmpdir(), 'chess-coach-extend');
fs.mkdirSync(CACHE, { recursive: true });

const Courses = require(path.join(root, 'src/courses.js'));
const MORE = Courses.MORE || {};
const want = args.length ? args : Courses.LIST.map(c => c.id);
for (const id of want) if (!Courses.LIST.some(c => c.id === id)) { console.error('no such course: ' + id + ' (have ' + Courses.LIST.map(c => c.id).join(', ') + ')'); process.exit(1); }

const posKey = Courses.posKey;
const ep = cp => 1 / (1 + Math.exp(-0.0035 * cp));
const fnv = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
const num = (ply, san) => Math.floor(ply / 2) + 1 + (ply % 2 ? '...' : '.') + san;
const pgnOf = sans => sans.map((s, i) => (i % 2 === 0 ? (i / 2 + 1) + '.' : '') + s).join(' ');
const moveText = (sans, from = 0) => sans.slice(from).map((s, k) => { const i = from + k; return i % 2 === 0 ? (i / 2 + 1) + '.' + s : k === 0 ? num(i, s) : s; }).join(' ');

// ---------- the lichess openings database ----------
function loadDb() {
  const dir = path.join(CACHE, 'tsv');
  fs.mkdirSync(dir, { recursive: true });
  for (const f of 'abcde') {
    const p = path.join(dir, f + '.tsv');
    if (fs.existsSync(p) && fs.statSync(p).size > 1000) continue;
    const url = `https://raw.githubusercontent.com/lichess-org/chess-openings/master/${f}.tsv`;
    console.log('downloading ' + url);
    execFileSync('curl', ['-sSfL', '-o', p, url], { stdio: 'inherit' });
  }
  const cont = new Map(), names = new Map();
  for (const f of 'abcde') {
    const rows = fs.readFileSync(path.join(dir, f + '.tsv'), 'utf8').trim().split('\n').slice(1);
    for (const r of rows) {
      const [, name, pgn] = r.split('\t');
      if (!pgn) continue;
      const c = new Chess();
      try {
        for (const s of pgn.replace(/\d+\.\s*/g, '').trim().split(/\s+/)) {
          const k = posKey(c.fen()), m = c.move(s);
          if (!cont.has(k)) cont.set(k, new Map());
          const M = cont.get(k); M.set(m.san, (M.get(m.san) || 0) + 1);
        }
      } catch { continue; }
      const k = posKey(c.fen());
      if (!names.has(k) || names.get(k).length > name.length) names.set(k, name);
    }
  }
  return { cont, names };
}
// database moves from a position, most lines first
const dbMoves = (DB, key) => [...(DB.cont.get(key) || new Map())].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(x => x[0]);

// ---------- one Stockfish, cached on disk ----------
class Engine {
  constructor(bin) {
    this.p = spawn(bin, [], { stdio: ['pipe', 'pipe', 'inherit'] });
    this.buf = ''; this.wait = null; this.lines = [];
    this.p.stdout.on('data', d => {
      this.buf += d;
      let i;
      while ((i = this.buf.indexOf('\n')) >= 0) {
        const l = this.buf.slice(0, i).trim(); this.buf = this.buf.slice(i + 1);
        if (this.wait) this.wait(l);
      }
    });
    this.mpv = 1;
  }
  send(s) { this.p.stdin.write(s + '\n'); }
  until(pred, onLine) { return new Promise(res => { this.wait = l => { if (onLine) onLine(l); if (pred(l)) { this.wait = null; res(l); } }; }); }
  async init() {
    this.send('uci'); await this.until(l => l === 'uciok');
    this.send('setoption name Threads value 1'); this.send('setoption name Hash value 64');
    this.send('isready'); await this.until(l => l === 'readyok');
  }
  async search(fen, depth, multipv, only) {
    if (multipv !== this.mpv) { this.send('setoption name MultiPV value ' + multipv); this.mpv = multipv; this.send('isready'); await this.until(l => l === 'readyok'); }
    const best = {};
    this.send('position fen ' + fen); this.send('go depth ' + depth + (only ? ' searchmoves ' + only : ''));
    await this.until(l => l.startsWith('bestmove'), l => {
      if (!l.startsWith('info ') || !/ pv /.test(l) || /bound/.test(l)) return;
      const t = l.split(' '), g = k => t[t.indexOf(k) + 1];
      const k = t.includes('multipv') ? +g('multipv') : 1, d = +g('depth');
      const sc = t.indexOf('score'), kind = t[sc + 1], v = +t[sc + 2];
      const cp = kind === 'mate' ? (v > 0 ? 30000 - v : -30000 - v) : v;
      if (!best[k] || d >= best[k].depth) best[k] = { uci: t[t.indexOf('pv') + 1], cp, depth: d };
    });
    return Object.keys(best).sort((a, b) => a - b).map(k => ({ uci: best[k].uci, cp: best[k].cp }));
  }
  quit() { this.send('quit'); }
}
const CFILE = path.join(CACHE, 'engine.jsonl');
const ECACHE = new Map();
if (fs.existsSync(CFILE)) for (const l of fs.readFileSync(CFILE, 'utf8').split('\n')) { if (!l) continue; try { const [k, v] = JSON.parse(l); ECACHE.set(k, v); } catch { /* a torn last line */ } }
// a pool of JOBS engines (--jobs N, default 1): searches queue for a free one; the same search asked twice
// while it runs is done once
const POOL = [], IDLE = [], QUEUE = [], RUNNING = new Map();
let searches = 0, cached = 0;
async function engine() {
  if (IDLE.length) return IDLE.pop();
  if (POOL.length < JOBS) {
    const bin = process.env.STOCKFISH;
    if (!bin || !fs.existsSync(bin)) { console.error('Set STOCKFISH to a Stockfish binary.'); process.exit(1); }
    const E = new Engine(bin); POOL.push(E); await E.init(); return E;
  }
  return new Promise(res => QUEUE.push(res));
}
const release = E => { const next = QUEUE.shift(); if (next) next(E); else IDLE.push(E); };
async function analyse(fen, depth, multipv = 1, only = '') {
  const key = fen.split(' ').slice(0, 4).join(' ') + '|' + depth + '|' + multipv + (only ? '|' + only : '');
  if (ECACHE.has(key)) { cached++; return ECACHE.get(key); }
  if (RUNNING.has(key)) return RUNNING.get(key);
  const job = (async () => {
    const E = await engine();
    try { return await E.search(fen, depth, multipv, only); } finally { release(E); }
  })().then(r => { searches++; ECACHE.set(key, r); RUNNING.delete(key); fs.appendFileSync(CFILE, JSON.stringify([key, r]) + '\n'); return r; });
  RUNNING.set(key, job);
  return job;
}

// ---------- notes from facts ----------
const pick = (arr, seed) => arr[parseInt(fnv(seed), 36) % arr.length];
function evalText(cp, seed) {
  if (Math.abs(cp) >= 29000) return cp > 0 ? 'you have a forced win' : 'it is lost';
  const x = (Math.abs(cp) / 100).toFixed(1);
  if (Math.abs(cp) < 25) return pick(['the position is about level', 'it is about equal', 'the balance holds'], seed);
  if (cp >= 300) return `you are winning (about +${x})`;
  return cp > 0 ? pick([`you stay about ${x} pawns better`, `you are about +${x}`, `you keep an edge of about ${x}`], seed) : pick([`you are about ${x} pawns worse`, `you are about -${x}`], seed);
}
const cap = s => s[0].toUpperCase() + s.slice(1);
const signed = cp => (cp >= 0 ? '+' : '-') + (Math.abs(cp) / 100).toFixed(1);
function noteFor({ before, m, prev, cp, name, style, prefer, seed }) {
  const f = Courses.facts(Chess, before, m, prev), fact = f.length ? cap(f.join(' and ')) : '';
  const ev = evalText(cp, seed);
  let sf, short;
  if (prefer) { // a course-style move Stockfish rates a little lower than its own choice
    short = `your usual move in this course; Stockfish prefers ${prefer.san} (${signed(prefer.cp)}), but ${ev}`;
    sf = pick([`It keeps the setup of your other lines. Stockfish prefers ${prefer.san} (${signed(prefer.cp)}), but ${ev}.`, `Your usual move in this course: Stockfish slightly prefers ${prefer.san} (${signed(prefer.cp)}), and with this ${ev}.`], seed + 'b');
  } else if (style) {
    short = `your usual move in this course and about as good as Stockfish's top move; ${ev}`;
    sf = pick([`The same plan as in your other lines, and Stockfish rates it about as good as its top move: ${ev}.`, `Your usual move in this course; Stockfish rates it about as good as its first choice, and ${ev}.`], seed + 'b');
  } else {
    short = pick([`Stockfish's top move, and ${ev}`, `Stockfish's choice here; ${ev}`], seed + 'a');
    sf = pick([`Stockfish's choice here; ${ev}.`, `Stockfish's top move, and ${ev}.`, `This is Stockfish's best move: ${ev}.`], seed + 'b');
  }
  if (name) return `This is the ${name}. ` + (fact ? `${fact}, ${short}.` : cap(short) + '.');
  return fact ? fact + '. ' + sf : sf;
}

// ---------- one course ----------
async function extend(course, DB) {
  const t0 = Date.now();
  const moreIds = new Set((MORE[course.id] || []).map(L => L.id));
  const hand = course.lines.filter(L => !moreIds.has(L.id));
  const me = course.color, them = me === 'w' ? 'b' : 'w', Opp = them === 'w' ? 'White' : 'Black';
  const lines = hand.map(L => Courses.sansOf(L.pgn));
  let rootLen = 0; while (lines.every(s => s[rootLen] && s[rootLen] === lines[0][rootLen])) rootLen++;
  const match = (course.match || []).map(m => Courses.sansOf(m));
  const inScope = sans => sans.length >= rootLen && (!match.length || match.some(m => sans.length >= m.length && m.every((s, i) => sans[i] === s)));
  // the course as positions: learner positions -> their one move; every position the course reaches
  const mine = new Map(), seen = new Set(), oppPos = [], byKey = new Map();
  hand.forEach((L, li) => {
    const c = new Chess(), sans = lines[li];
    sans.forEach((s, ply) => {
      const fen = c.fen(), k = posKey(fen); seen.add(k);
      if (c.turn() === me) mine.set(k, s);
      else {
        if (!byKey.has(k)) { byKey.set(k, { key: k, fen, sans: sans.slice(0, ply), ply, ch: L.ch, moves: new Set(), at: [] }); if (ply < MAX_PLY && inScope(sans.slice(0, ply))) oppPos.push(byKey.get(k)); }
        byKey.get(k).at.push([li, ply]);
        byKey.get(k).moves.add(c.move(s).san); return;
      }
      c.move(s);
    });
    seen.add(posKey(c.fen()));
  });
  oppPos.sort((a, b) => a.ply - b.ply);
  // the course's style: the learner moves it plays after the opponent's other moves here (sib), and the moves
  // its lines through here go on with (plan). A new line plays one of them when Stockfish rates it about as
  // good as its own top move, so the repertoire keeps its setup (the London bishop, the Caro structure ...).
  for (const P of oppPos) {
    const sib = new Map();
    for (const s of P.moves) { const c = new Chess(P.fen); c.move(s); const mv = mine.get(posKey(c.fen())); if (mv) sib.set(mv, (sib.get(mv) || 0) + 1); }
    P.sib = [...sib].sort((a, b) => b[1] - a[1]).map(x => x[0]);
    P.plan = [...new Set(P.at.flatMap(([li, ply]) => lines[li].filter((s, i) => i > ply && (i % 2 === 0) === (me === 'w'))))];
  }
  const chOrder = [...new Set(hand.map(L => L.ch))];
  const out = [], log = [];
  let cands = 0;
  for (const P of oppPos) {
    const db = dbMoves(DB, P.key);
    let sf = [];
    if (!DRY) {
      const r = await analyse(P.fen, CAND_DEPTH, SF_TOP);
      P.base = -r[0].cp;
      sf = r.filter(x => r[0].cp - x.cp <= SF_MARGIN).map(x => { const c = new Chess(P.fen); return c.move({ from: x.uci.slice(0, 2), to: x.uci.slice(2, 4), promotion: x.uci[4] }).san; });
    }
    const list = [...new Set([...db, ...sf])].filter(s => !P.moves.has(s));
    cands += list.length;
    if (DRY) { if (list.length) console.log(`  ${moveText(P.sans) || 'start'}: ${list.join(' ')}`); continue; }
    for (const dev of list) {
      const L = await buildLine(P, dev, { DB, mine, seen, me, course });
      if (L.drop) { log.push(`dropped ${moveText([...P.sans, dev])}: ${L.drop}`); continue; }
      // the new line's positions join the course: later lines transpose into them
      const c = new Chess();
      L.sans.forEach(s => { const k = posKey(c.fen()); seen.add(k); if (c.turn() === me) mine.set(k, s); c.move(s); });
      seen.add(posKey(c.fen()));
      const devPly = P.ply, after = new Chess(P.fen); after.move(dev);
      const ch = devPly === rootLen ? `Other replies: ${Opp}'s ${['first', 'second', 'third', 'fourth'][Math.floor(devPly / 2)] || 'next'} move` : 'Other replies: ' + P.ch;
      let name = DB.names.get(posKey(after.fen()));
      const devTxt = num(devPly, dev);
      if (!name) { const later = L.names.find(Boolean); name = later ? `${later} (${devTxt})` : `${devTxt} after ${moveText(P.sans, Math.max(0, devPly - 3))}`.replace(/ after $/, ''); }
      out.push({ id: `x-${course.id}-${fnv(pgnOf([...P.sans, dev]))}`, ch, name, pgn: pgnOf(L.sans), notes: L.notes, _ply: devPly, _ch: ch });
      process.stdout.write('.');
    }
  }
  if (DRY) { console.log(`${course.id}: ${oppPos.length} opponent positions in scope, ${cands} candidate moves`); return null; }
  // group by chapter: the first-move chapter, then the course's chapter order
  const rank = ch => ch.includes("'s ") && !chOrder.some(c => 'Other replies: ' + c === ch) ? -1 : chOrder.findIndex(c => 'Other replies: ' + c === ch);
  out.sort((a, b) => rank(a._ch) - rank(b._ch));
  const names = new Map(); for (const L of out) names.set(L.name, (names.get(L.name) || 0) + 1);
  for (const L of out) { if (names.get(L.name) > 1) L.name += ' (' + num(L._ply, Courses.sansOf(L.pgn)[L._ply]) + ')'; delete L._ply; delete L._ch; }
  console.log(`\n${course.id}: ${oppPos.length} positions, ${cands} candidates, ${out.length} lines added, ${log.length} dropped, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  for (const l of log) console.log('  ' + l);
  return out;
}

async function buildLine(P, dev, { DB, mine, seen, me, course }) {
  const c = new Chess(P.fen), sans = [...P.sans], notes = {}, names = [];
  const play = s => { const ply = sans.length, m = c.move(s); sans.push(m.san); return { m, ply }; };
  const first = play(dev);
  const played = new Set();
  let prev = first.m, learner = 0, evs = [P.base], last = null, lastName = DB.names.get(P.key) || null;
  // the opponent's deviation: name it, and say when Stockfish thinks it is a mistake
  const devName = DB.names.get(posKey(c.fen()));
  if (devName) lastName = devName;
  for (;;) {
    if (c.isGameOver()) return { drop: 'the game ends on the opponent\'s move' };
    const k = posKey(c.fen());
    const before = new Chess(c.fen());
    if (mine.has(k)) { // transposed into the course: its move, and the line ends
      const { m } = play(mine.get(k)); learner++;
      const r = c.isGameOver() ? [{ cp: c.isCheckmate() ? -30000 : 0 }] : await analyse(c.fen(), OPP_DEPTH, 1);
      last = -r[0].cp; break;
    }
    const r = await analyse(c.fen(), LEARN_DEPTH, 1);
    let u = r[0].uci, cp = r[0].cp, style = false, prefer = null;
    const legal = new Map(c.moves({ verbose: true }).map(x => [x.san, x.from + x.to + (x.promotion || '')]));
    const prefs = [...new Set([...(learner === 0 ? P.sib : []), ...P.plan.filter(s => !played.has(s))])].filter(s => legal.has(s));
    for (const s of prefs.slice(0, 3)) { // in order: the first that is Stockfish's own move or close enough
      if (legal.get(s) === u) break;
      const q = await analyse(c.fen(), LEARN_DEPTH, 1, legal.get(s));
      if (q[0] && ep(cp) - ep(q[0].cp) <= STYLE_EP && q[0].cp >= STYLE_MIN) {
        if (ep(cp) - ep(q[0].cp) > STYLE_SAME) prefer = { san: [...legal].find(([, x]) => x === u)[0], cp };
        u = legal.get(s); cp = q[0].cp; style = true; break;
      }
    }
    const { m, ply } = play({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
    played.add(m.san);
    learner++; last = cp; evs.push(last);
    let name = DB.names.get(posKey(c.fen())) || null;
    if (name === lastName) name = null; else if (name) lastName = name;
    names.push(name);
    notes[num(ply, m.san)] = noteFor({ before, m, prev, cp: last, name, style, prefer, seed: course.id + k });
    if (learner === 1 && devName) {
      const gain = ep(last) - ep(P.base);
      notes[num(first.ply, dev)] = `This is the ${devName}.` + (gain >= 0.1 && last >= 80 ? ` Stockfish thinks it is a mistake: you are about ${(last / 100).toFixed(1)} pawns better after ${m.san}.` : '');
    } else if (learner === 1) {
      const gain = ep(last) - ep(P.base);
      if (gain >= 0.1 && last >= 80) notes[num(first.ply, dev)] = `Stockfish thinks this is a mistake: you are about ${(last / 100).toFixed(1)} pawns better after ${m.san}.`;
    }
    if (c.isGameOver()) break;
    if (seen.has(posKey(c.fen()))) break; // transposed after our move
    const sharp = evs.some((e, i) => i && e != null && evs[i - 1] != null && Math.abs(ep(e) - ep(evs[i - 1])) >= SWING) || /[x+]/.test(prev.san + m.san);
    // 2 learner moves, 3 when sharp, one more when the last one took something (finish the exchange)
    if (learner >= (sharp ? 3 : 2) + (learner >= 3 && m.captured ? 1 : 0)) break;
    // the opponent's most natural reply
    const db = dbMoves(DB, posKey(c.fen()));
    let reply = db[0];
    if (!reply) { const q = (await analyse(c.fen(), OPP_DEPTH, SF_TOP))[0].uci; reply = { from: q.slice(0, 2), to: q.slice(2, 4), promotion: q[4] }; }
    prev = play(reply).m;
    const k2 = posKey(c.fen());
    if (DB.names.get(k2) && DB.names.get(k2) !== lastName) { lastName = DB.names.get(k2); }
  }
  if (last < LOSING) return { drop: `final eval ${last} for the learner` };
  return { sans, notes, names };
}

// ---------- every other legal move at the tree's decision points ----------
// The built tree (hand-written + auto options, with this run's lines) has a decision point per node: the
// position before the opponent's choice. Every legal opponent move there that the course doesn't answer gets a
// one-move answer: the course's own move if it transposes into the course, another course's move (same colour)
// if that course covers the position, else Stockfish's best at RARE_DEPTH. Stored compactly; the page writes
// the note from facts when it is shown (Courses.rareNote).
const RARE_DEPTH = 16;
const handOf = c => { const ids = new Set((MORE[c.id] || []).map(L => L.id)); return c.lines.filter(L => !ids.has(L.id)); };
async function rareAnswers(course, lines, all) {
  const t0 = Date.now();
  const C = Courses.build({ ...course, lines: handOf(course).concat(lines) }, Chess);
  if (!C.tree) return { out: {}, pts: 0, legal: 0, rare: 0 };
  const pts = new Map();
  const walk = nd => {
    const c = new Chess(); for (const x of Courses.sansOf(nd.opts[0].pgn).slice(0, -1)) c.move(x);
    if (!pts.has(posKey(c.fen()))) pts.set(posKey(c.fen()), c.fen());
    for (const o of nd.opts) if (o.next) walk(o.next);
  };
  walk(C.tree);
  const others = Courses.LIST.filter(c => c.id !== course.id && c.color === course.color)
    .map(c => Courses.build({ ...c, tree: null, lines: handOf(c).concat(all[c.id] || []) }, Chess));
  const out = {};
  let legal = 0, rare = 0;
  // every move of every decision point at once: the engine pool takes the searches in turn
  const answer = async (fen, m, usual, C) => {
    const c = new Chess(fen); c.move(m.san);
    if (c.isGameOver()) return [m.san, '-', c.isCheckmate() ? -30000 : 0, ''];
    const k2 = posKey(c.fen()), M = C.nodes.get(k2), O = !(M && M.next.size) && others.find(o => { const x = o.nodes.get(k2); return x && x.next.size; });
    let reply = M && M.next.size ? [...M.next.keys()][0] : O ? [...O.nodes.get(k2).next.keys()][0] : null, ev;
    let via = !reply ? '' : M && M.next.size ? 't' : O.id;
    if (reply) {
      const x = new Chess(c.fen()).move(reply);
      ev = (await analyse(c.fen(), RARE_DEPTH, 1, x.from + x.to + (x.promotion || '')))[0].cp;
    } else {
      const r = (await analyse(c.fen(), RARE_DEPTH, 1))[0];
      reply = new Chess(c.fen()).move({ from: r.uci.slice(0, 2), to: r.uci.slice(2, 4), promotion: r.uci[4] }).san; ev = r.cp;
      // the usual course move instead, when Stockfish rates it close enough (the same rule as in the lines)
      const u = usual && usual[0] !== reply && c.moves({ verbose: true }).find(x => x.san === usual[0]);
      if (u) {
        const q = (await analyse(c.fen(), RARE_DEPTH, 1, u.from + u.to + (u.promotion || '')))[0];
        if (q && ep(ev) - ep(q.cp) <= STYLE_EP && q.cp >= STYLE_MIN) { via = ep(ev) - ep(q.cp) > STYLE_SAME ? `s/${reply}/${ev}` : 's'; reply = u.san; ev = q.cp; }
      }
    }
    return [m.san, reply, ev, via];
  };
  let done = 0;
  const point = async ([k, fen]) => {
    const N = C.nodes.get(k);
    // the course's usual answer here (its most common move after the opponent's choices it has), as in the lines
    const sib = new Map();
    if (N) for (const E of N.next.values()) { const M = C.nodes.get(posKey(E.after)); const mv = M && [...M.next.keys()][0]; if (mv) sib.set(mv, (sib.get(mv) || 0) + 1); }
    const usual = [...sib].sort((a, b) => b[1] - a[1])[0];
    const moves = new Chess(fen).moves({ verbose: true });
    legal += moves.length;
    const todo = moves.filter(m => !(N && N.next.has(m.san)));
    rare += todo.length;
    const items = await Promise.all(todo.map(m => answer(fen, m, usual, C)));
    if (++done % 10 === 0) process.stdout.write(`${course.id} ${done}/${pts.size} `);
    return [k, items];
  };
  for (const [k, items] of await Promise.all([...pts].map(point)))
    if (items.length) out[k] = items.sort((a, b) => a[2] - b[2] || (a[0] < b[0] ? -1 : 1)).map(x => (x[3] ? x : x.slice(0, 3)).join(' ')).join(',');
  console.log(`${course.id}: ${pts.size} decision points, ${legal} legal moves, ${legal - rare} in the course, ${rare} rare answers, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  return { out, pts: pts.size, legal, rare };
}

// ---------- write src/courses_more.js ----------
function write(all, rare) {
  const ids = [...Courses.LIST.map(c => c.id).filter(id => all[id]), ...Object.keys(all).filter(id => !Courses.LIST.some(c => c.id === id)).sort()];
  let s = '// Generated by tools/extend_courses.mjs: extra lines for the opening courses, covering the opponent\'s other\n'
    + '// replies (lichess chess-openings database, CC0, and Stockfish). Do not edit by hand; re-run\n'
    + '// `STOCKFISH=... node tools/extend_courses.mjs <course id>` instead. courses.js appends these to each course.\n'
    + 'const COURSES_MORE = {\n';
  for (const id of ids) {
    s += `  ${JSON.stringify(id)}: [\n`;
    for (const L of all[id]) s += '    ' + JSON.stringify(L).replace(/<\//g, '<\\/') + ',\n';
    s += '  ],\n';
  }
  s += '};\n// Every other legal move at the positions of the decision tree: posKey -> "san reply ev[ via]" items (see courses.js)\n'
    + 'const COURSES_RARE = {\n';
  for (const id of [...Courses.LIST.map(c => c.id).filter(id => rare[id]), ...Object.keys(rare).filter(id => !Courses.LIST.some(c => c.id === id)).sort()]) {
    s += `  ${JSON.stringify(id)}: {\n`;
    for (const [k, v] of Object.entries(rare[id])) s += `    ${JSON.stringify(k)}: ${JSON.stringify(v)},\n`;
    s += '  },\n';
  }
  s += '};\nif (typeof module !== \'undefined\') module.exports = { lines: COURSES_MORE, rare: COURSES_RARE };\n';
  fs.writeFileSync(OUT, s);
}

if (MERGE) { // take the listed courses (default: every course in each file) from other runs' courses_more.js files
  const all = { ...MORE }, rare = { ...(Courses.RARE || {}) };
  for (const f of MERGE.split(',')) {
    const g = require(path.resolve(f)), ids = args.length ? want : Object.keys(g.rare || {});
    for (const id of ids) {
      if (!(g.lines || {})[id]) { console.log(`${f}: no lines for ${id}`); continue; }
      all[id] = g.lines[id]; rare[id] = (g.rare || {})[id] || {};
      console.log(`${f}: ${id}: ${all[id].length} lines, ${Object.keys(rare[id]).length} decision points with rare answers`);
    }
  }
  write(all, rare);
  process.exit(0);
}
const DB = RARE_ONLY ? null : loadDb();
const all = { ...MORE }, rare = { ...(Courses.RARE || {}) }, T0 = Date.now();
// the lines of every course first (in parallel: each course walks its own positions), then the rare answers,
// which look at the other courses' lines (a rare move can lead into a position another course covers)
const got = RARE_ONLY ? want.map(id => MORE[id] || null) : await Promise.all(want.map(id => extend(Courses.LIST.find(c => c.id === id), DB)));
want.forEach((id, i) => { if (got[i]) all[id] = got[i]; });
if (!DRY) {
  write(all, rare);
  const stats = [];
  for (const id of want) {
    const r = await rareAnswers(Courses.LIST.find(c => c.id === id), all[id] || [], all);
    rare[id] = r.out; stats.push([id, r.pts, r.legal, r.legal - r.rare, r.rare, (all[id] || []).length]);
    write(all, rare);
  }
  console.log('\ncourse      points  legal  course   rare  lines');
  for (const x of stats) console.log(x[0].padEnd(10) + x.slice(1).map(v => String(v).padStart(7)).join(''));
}
for (const E of POOL) E.quit();
if (!DRY) console.log(`done in ${((Date.now() - T0) / 1000).toFixed(0)} s: ${searches} searches, ${cached} from the cache (${CACHE})`);
