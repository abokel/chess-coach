// Report statistics test: tactic themes, per-game summaries, the aggregate dashboard, skills and the coach note.
// No engine needed: it uses saved Stockfish analyses in tests/fixtures. Run: node tests/test_profile.mjs
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');
const require = createRequire(import.meta.url);
const { Chess } = await import(path.join(root, 'vendor/chess.js'));
const Core = require(path.join(root, 'src/core.js')); globalThis.Core = Core;
Core.setChess(Chess);
Core.setBook(JSON.parse(fs.readFileSync(path.join(root, 'data/openings.json'), 'utf8')));
const G = require(path.join(root, 'src/game.js'));
const Profile = require(path.join(root, 'src/profile.js'));
const fx = f => path.join(here, 'fixtures', f);
let failed = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) failed++; };

// 1. Tactic themes on hand-made positions
const motif = (fen, uci) => (Core.motifOf(fen, uci) || {}).motif || null;
check(motif('r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', 'h5f7') === 'mate', 'Qxf7# is a mate');
check(motif('r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1', 'b5c7') === 'fork', 'Nc7+ forks king and rook');
check(motif('4k3/8/2n5/8/8/8/8/4KB2 w - - 0 1', 'f1b5') === 'pin', 'Bb5 pins the knight to the king');
check(motif('4k3/8/8/3q4/8/8/8/3RK3 w - - 0 1', 'd1d5') === 'free', 'Rxd5 wins a free queen');
check(motif('r3k3/8/8/8/8/8/8/4K1N1 w - - 0 1', 'g1f3') === null, 'a quiet move has no theme');

// 2. Per-game summaries, with clock times added to a real game
function withClocks(pgn, base, spends) {
  const c = new Chess(); c.loadPgn(pgn);
  const h = c.getHeaders(), mv = c.history();
  const clk = [base, base];
  const body = mv.map((san, k) => {
    clk[k % 2] = Math.max(1, clk[k % 2] - spends[k % spends.length]);
    const t = clk[k % 2];
    return (k % 2 ? '' : (k / 2 + 1) + '. ') + `${san} {[%clk 0:${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}]}`;
  }).join(' ');
  const head = Object.entries({ ...h, TimeControl: String(base), Termination: 'PlayerB won on time', UTCDate: '2026.11.03', UTCTime: '19:30:00' }).map(([k, v]) => `[${k} "${v}"]`).join('\n');
  return head + '\n\n' + body + ' ' + h.Result;
}
const D = JSON.parse(fs.readFileSync(fx('game1_d18.json'), 'utf8'));
const pgn = withClocks(D.pgn, 600, [1, 4, 9, 2, 15, 3, 30]);
const g = G.prepareGame(pgn, Chess);
const res = Core.classifyGame(g.moves, D.pos);
const t0 = Date.now();
const black = Profile.summarize(g, D.pos, res, 'PlayerB', { id: 'g1b', pgn, ts: Date.UTC(2026, 10, 3, 19, 30) });
const white = Profile.summarize(g, D.pos, res, 'PlayerA', { id: 'g1w', pgn, ts: Date.UTC(2026, 10, 3, 20, 10) });
const ms = Date.now() - t0;
check(black.opp === 'PlayerA' && white.opp === 'PlayerB', 'opponent names survive the summary');
const both = Profile.summarize(g, D.pos, res, ['someoneelse', 'playerb'], { id: 'g1x', pgn, ts: Date.UTC(2026, 10, 3, 19, 30) });
check(both && both.color === 'b' && both.opp === 'PlayerA', 'a list of usernames (one per site) finds the user');
check(black.hasClock && black.moves.every(m => typeof m.spent === 'number'), 'time spent is read for every move');
check(black.moves.some(m => m.fast === true) && black.moves.some(m => m.fast === false), 'quick and thought-out moves are told apart');
check(typeof black.ev12 === 'number' && Math.abs(black.ev12 + white.ev12) < 1e-9, 'eval after move 12 is mirrored between the two sides');
check(black.result === 'win' && white.onTime === 'loss', 'a loss on time is recognized');
check(black.first && black.first.san === 'e5' && black.vs === 'e4', 'first move and the reply to 1.e4 are recorded');
check(black.eg && black.eg.ply > 0 && ['pawn', 'rook', 'minor', 'queen', 'mixed'].includes(black.eg.type), 'endgame entry is found (' + (black.eg && black.eg.type) + ')');
check([...black.chances, ...white.chances].every(c => ['fork', 'pin', 'free', 'mate'].includes(c.motif) && typeof c.found === 'boolean'), 'tactical chances carry a theme and a found flag');
check(Object.values(white.oppCls).reduce((a, b) => a + b, 0) === res.filter(r => r.color === 'b').length, "opponent's move labels are counted");
check(ms < 400, `summaries are fast (${ms} ms for two)`);

// 3. Aggregate dashboard, skills and coach note
const O = JSON.parse(fs.readFileSync(fx('opera_d16.json'), 'utf8'));
const og = G.prepareGame(O.pgn, Chess);
const ores = Core.classifyGame(og.moves, O.pos);
const opera = Profile.summarize(og, O.pos, ores, 'Morphy', { id: 'op', pgn: O.pgn, ts: Date.UTC(2026, 10, 4, 9) });
const s = Profile.aggregate([black, white, opera, { ...black, id: 'g1b2', ts: black.ts + 864e5 }]);
check(s.games === 4 && Object.keys(s.skills).length === 6, 'aggregate has 4 games and 6 skills');
check(Object.values(s.skills).every(k => k.score === null || (k.score >= 0 && k.score <= 100)), 'skill scores are 0 to 100 or empty');
check(s.opening.firstW.moves[0].san === 'e4' && s.opening.firstB[0].vs === 'e4', 'first-move tables are built');
check(s.opening.ev12.all.n === 4 && s.opening.lines.length >= 2, 'openings: eval after move 12 and lines');
check(s.tactics.youPer >= 0 && s.tactics.themPer >= 0 && Object.keys(s.tactics.motifs).length === 4, 'tactics: errors you vs them, four themes');
check(s.phaseErr.middlegame && s.endgame.reached >= 1, 'errors by phase and endgames reached');
check(s.conv.up.length === 4 && s.conv.down.length === 4, 'conversion buckets');
check(s.clock.games === 3 && s.clock.lostOnTime === 1 && s.clock.losses === 1, 'clock: time losses counted (' + s.clock.lostOnTime + ' of ' + s.clock.losses + ')');
check(s.habits.sessions >= 2 && s.habits.days.length === 7 && s.habits.opp.similar.n + s.habits.opp.stronger.n + s.habits.opp.weaker.n >= 0, 'habits: sessions, days, opponent strength');
const note = Profile.coach(s);
check(Array.isArray(note) && note.length >= 1 && note.every(p => typeof p[0] === 'string'), 'coach note is built');
check(Profile.takeaways(s).length >= 1, 'takeaways still work');

// Eastern Time
check(Core.etDate(Date.UTC(2026, 0, 2, 3, 0)) === '2026-01-01' && Core.etParts(Date.UTC(2026, 0, 2, 3, 0)).h === 22, 'Eastern Time: 03:00 UTC in January is 10 pm the day before (EST)');
check(Core.etParts(Date.UTC(2026, 6, 2, 3, 0)).h === 23 && Core.etDate(Date.UTC(2026, 6, 2, 4, 30)) === '2026-07-02', 'Eastern Time: daylight saving in July (EDT)');
check(Core.dayStr(Core.etDay(Date.UTC(2026, 0, 2, 3, 0))) === '2026-01-01' && Core.etParts(Date.UTC(2026, 11, 21, 15)).wd === 1, 'Eastern Time: day numbers and weekdays');
check(black.date === '2026-11-03', 'game date uses Eastern Time');

// people vs bots, and progress over time
const many = [];
for (let k = 0; k < 30; k++) { const base = k % 2 ? black : white; many.push({ ...base, id: 'p' + k, ts: Date.UTC(2026, 6 + 2 * Math.floor(k / 10), 1 + k % 10, 15), bot: k % 3 === 0 }); }
const sv = Profile.aggregate(many);
check(sv.vsType.bots.n === 10 && sv.vsType.people.n === 20, 'people vs bots counts (' + sv.vsType.bots.n + ' bots)');
check(sv.vsType.bots.acc != null && sv.vsType.people.acc != null, 'people vs bots accuracy');
const pr = Profile.progress(many);
check(pr && pr.unit === 'month' && pr.periods.length === 3 && pr.periods.every(p => p.n === 10), 'progress: 3 monthly periods of 10 games');
check(pr.periods[0].key === '2026-07' && pr.periods[2].key === '2026-11', 'progress: oldest period first');
const pw = Profile.progress(many.map((x, k) => ({ ...x, ts: Date.UTC(2026, 10, 2 + k, 15) })));
check(pw && pw.unit === 'week' && pw.periods.every(p => p.n >= 5), 'progress: weekly when the games span under 90 days');
check(Profile.progress(many.slice(0, 5)) === null, 'progress: needs at least 10 games');

// playstyle: per-game counts, then you vs your opponents
const os_ = opera.sty;
check(os_ && os_.castle.u && os_.castle.u.side === 'q' && os_.castle.o === null, 'style: Morphy castles queenside, the opponent never castles');
check(os_.u.n > 0 && os_.u.n < opera.moves.length && os_.o.n > 0, `style: only moves in level positions count (${os_.u.n} of Morphy's ${opera.moves.length})`);
check(Profile.style([opera, black, white]).spectra === undefined, 'style: needs 5 games');
const fakeSty = (u, o) => ({ ...black, sty: { u, o, castle: { u: { move: 8, side: 'k' }, o: { move: 9, side: 'k' } }, ahead: [3, 40], level: [4, 60] } });
const base0 = { n: 40, chk: 2, cap: 8, adv: 6, ret: 3, kz: 6, storm: 1, tr: 3, qtr: 0, sac: 1, eq: 1, sharp: 3, sharpN: 40, t: 0, tn: 0 };
const even = Profile.style(Array.from({ length: 8 }, (_, k) => ({ ...fakeSty(base0, base0), id: 'e' + k })));
check(even.spectra && even.spectra.filter(x => x.v != null).every(x => x.v === 50) && even.type === 'balanced', 'style: same as the opponents = 50 everywhere, Balanced');
const att = { ...base0, chk: 5, kz: 11, storm: 3, adv: 10, ret: 2 };
const sa = Profile.style(Array.from({ length: 8 }, (_, k) => ({ ...fakeSty(att, base0), id: 'a' + k })));
check(sa.spectra[0].v >= 70 && sa.type === 'attacker' && sa.name === 'Attacker', `style: more checks and king attacks = Attacker (${sa.spectra[0].v})`);
const sd = Profile.style(Array.from({ length: 8 }, (_, k) => ({ ...fakeSty(base0, att), id: 'd' + k })));
check(sd.spectra[0].v <= 30 && sd.type === 'defender', `style: the mirror image = Solid defender (${sd.spectra[0].v})`);
check(sa.spectra[4].v === null && sa.secs === null, 'style: no clock, no tempo bar');
check(sa.tradeAhead === null || sa.tradeAhead.ahead < sa.tradeAhead.level * 1.15, 'style: trade-when-ahead figures');
const one = Profile.style(Array.from({ length: 8 }, (_, k) => ({ ...fakeSty({ ...base0, qtr: k === 0 ? 1 : 0 }, base0), id: 'q' + k })));
check(Math.abs(one.spectra[2].v - 50) <= 8, `style: one queen trade barely moves the Trades bar (${one.spectra[2].v})`);

// estimated game ratings and the target
check(Core.ratingFrom(Core.typicalScore(500), 500) === 700 && Core.ratingFrom(0, 500) === 100 && Core.ratingFrom(100, 2900) === 3000, 'game rating: a typical game is your rating + 200, clamped to 100..3000');
check(Core.ratingFrom(60, 500) > Core.ratingFrom(50, 500) && Core.ratingFrom(50, 2000) > Core.ratingFrom(50, 500) && Core.ratingFrom(50, 0) === Core.ratingFrom(50, 1200), 'game rating rises with the score and with the player\'s rating (1200 without one)');
const flat = [{ acc: 90, before: 50 }, { acc: 90, before: 50 }, { acc: 90, before: 50 }, { acc: 90, before: 50 }];
check(Math.abs(Core.gameScore(flat) - 90) < 1e-9 && Core.gameScore([...flat, { acc: 0, before: 50 }]) < 60 && Core.gameScore([...flat, { acc: 0, before: 2 }]) > Core.gameScore([...flat, { acc: 0, before: 50 }]),
  'game score: one big error counts heavily, less once the game was already decided');
check(black.gr != null && black.gr >= 100 && black.gr <= 3000 && white.ogr === black.gr, `summaries carry both players' game ratings (${black.gr} / ${black.ogr})`);
check(black.grFix >= black.gr, 'fixing the worst move never lowers the rating');
const mk = (gr, k) => ({ ...black, id: 'r' + k, ts: k, gr, ogr: 1400, grFix: gr + 120, oppElo: '1400', elo: '1350' });
const st1 = Profile.strength([1100, 1200, 1250, 1300, 1350, 1400, 1450, 1500, 1600, 1700, 1800, 1300].map(mk));
check(st1.level === 1400 && st1.p75 === 1600 && st1.target >= st1.level + 50 && st1.target <= st1.level + 500 && st1.target % 50 === 0,
  `strength: typical ${st1.level}, good games ${st1.p75}, target ${st1.target}`);
const st2 = Profile.strength([1100, 1200, 1250].map(mk));
check(st2.level === 1200 && st2.target === undefined, 'strength: a level from 3 games, a target only from 10');
const st3 = Profile.strength(Array.from({ length: 12 }, (_, k) => ({ ...mk(1000, k), elo: '1800' })));
check(st3.target === 1900 && st3.offScale, `strength: a rating far above the game ratings gets a target just above it (${st3.target})`);
const st4 = Profile.strength(Array.from({ length: 12 }, (_, k) => ({ ...mk(1000, k), elo: '1000', grFix: 2500 })));
check(st4.target <= 1500 && !st4.offScale, `strength: the target stays within 500 of how you play (${st4.target})`);

// game ratings against chess.com's own (5 rapid games with their Game Review game ratings)
{
  const F = JSON.parse(fs.readFileSync(fx('gamerating_chesscom.json'), 'utf8'));
  const errs = [], pairs = [];
  F.games.forEach((x, gi) => {
    const gg = G.prepareGame(x.pgn, Chess), rr = Core.classifyGame(gg.moves, x.pos);
    for (const c of ['w', 'b']) {
      if (gi === 1 && c === 'b') continue; // the outlier: queen lost on move 6, chess.com gave 100
      const r = Core.gameRating(rr, c, +gg.headers[c === 'w' ? 'WhiteElo' : 'BlackElo']);
      errs.push(Math.abs(r - x.cc[c])); pairs.push([r, x.cc[c]]);
    }
    if (x.ccCounts) for (const c of ['w', 'b']) for (const k of ['brilliant', 'great']) {
      const n = rr.filter(r => r.color === c && r.cls === k).length;
      check(n === x.ccCounts[c][k], `game ${gi + 1}: ${c === 'w' ? 'White' : 'Black'} has ${n} ${k} (chess.com ${x.ccCounts[c][k]})`);
    }
  });
  const mean = errs.reduce((s2, v) => s2 + v, 0) / errs.length;
  check(mean <= 90, `game ratings follow chess.com's: mean error ${Math.round(mean)} over ${errs.length} player-games (was about 690 with accuracy alone)`);
  let agree = 0, tot = 0;
  for (let i = 0; i < pairs.length; i++) for (let j = i + 1; j < pairs.length; j++) if (pairs[i][1] !== pairs[j][1]) { tot++; if ((pairs[i][0] - pairs[j][0]) * (pairs[i][1] - pairs[j][1]) > 0) agree++; }
  check(agree / tot >= 0.85, `game ratings put games in chess.com's order (${agree} of ${tot} pairs)`);
  check(Core.ratingFrom(100, 500) === 1250, 'game ratings level off at your rating + 750, as chess.com\'s do');
}

// ratings by area
check(Core.phaseOf('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1') === 'opening' && Core.phaseOf('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 20') === 'middlegame'
  && Core.phaseOf('4k3/8/8/8/8/8/8/R3K2R w - - 0 30') === 'endgame', 'phases: opening to move 12, endgame with few pieces');
const oar = Core.areaRatings(og.fens, O.pos, ores, 'w');
check(Core.AREAS.every(k => oar[k] && typeof oar[k].n === 'number') && oar.opening.n >= 5 && oar.tactics.n >= 3, `area ratings: Opera Game moves per area (${Core.AREAS.map(k => k + ' ' + oar[k].n).join(', ')})`);
check(oar.opening.r >= 100 && oar.opening.r <= 3000 && oar.tactics.r != null, `area ratings: Morphy's opening ${oar.opening.r}, tactics ${oar.tactics.r}`);
check(Core.areaRating('tactics', 36.7, 800) === Core.ratingFrom(54.4, 800) && Core.areaRating('endgame', 70.2, 800) === Core.ratingFrom(54.4, 800) && Core.areaRating('tactics', 45, 800) > Core.areaRating('tactics', 35, 800),
  'area ratings: each area\'s typical accuracy maps to the typical game rating');
const ply = og.moves.findIndex(m => m.color === 'w' && ores[og.moves.indexOf(m)].cls !== 'book');
check(ply >= 0 && Core.areasOf(og.fens, O.pos, ores, ply).length >= 1 && ores.every((r, i) => !r.forced || Core.areasOf(og.fens, O.pos, ores, i).length === 0), 'area ratings: forced moves count nowhere');
check(black.ar && Core.AREAS.every(k => k in black.ar) && black.oar && white.ar.opening === black.oar.opening, 'summaries carry both players\' area ratings');
const mka = (k, ar) => ({ ...mk(1400, k), ar, oar: { opening: 1300, tactics: 1300, strategy: null, endgame: null } });
const ga = Array.from({ length: 6 }, (_, k) => mka(k, { opening: 1500, tactics: 1100, strategy: 1420, endgame: k < 2 ? 1800 : null }));
const A = Profile.areas(ga, { level: 1400 });
const by = k => A.list.find(a => a.k === k);
check(by('opening').r === 1500 && by('tactics').diff === -300 && by('endgame').r === null && by('endgame').n === 2 && by('opening').opp === 1300 && by('strategy').opp === null,
  'areas: medians, differences from your level, 3 games needed');
check(A.weak === 'tactics' && A.strong === 'opening', `areas: weakest ${A.weak}, strongest ${A.strong}`);
const A2 = Profile.areas(ga.map(x => ({ ...x, ar: { opening: 1420, tactics: 1380, strategy: 1400, endgame: null } })), { level: 1400 });
check(!A2.weak && !A2.strong, 'areas: no focus area when all are within 50 of your level');
check(Profile.aggregate([black, white]).areas.list.length === 4, 'aggregate includes ratings by area');

// 9. Practice bots: book, persona, move picking
{
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const line = (pgnMoves, color) => { const c = new Chess(); const fens = [c.fen()], uci = []; for (const san of pgnMoves) { const m = c.move(san); uci.push(m.from + m.to + (m.promotion || '')); fens.push(c.fen()); } return { color, fens, uci }; };
  const lines = [line(['e4', 'e5', 'Nf3', 'Nc6'], 'w'), line(['e4', 'c5', 'Nf3'], 'w'), line(['d4', 'd5'], 'w'), line(['e4', 'e6'], 'b')];
  const B = Profile.botBook(lines);
  const k0 = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -';
  check(JSON.stringify(B[k0]) === JSON.stringify([['e2e4', 2], ['d2d4', 1]]), 'bot book: their first moves as White, most played first');
  check(Object.values(B).every(e => e.length) && !Object.keys(B).some(k => k.split(' ')[1] === 'b' && k.startsWith('rnbqkbnr/pppp1ppp')), 'bot book: only the player\'s own moves');
  const kb = Object.keys(B).find(k => k.split(' ')[1] === 'b');
  check(kb && B[kb][0][0] === 'e7e6', 'bot book: their reply as Black');
  const legal0 = new Chess().moves({ verbose: true }).map(m => m.from + m.to);
  const picks = {}; for (let i = 0; i < 3000; i++) { const u = Profile.botBookMove({ book: B }, new Chess().fen(), legal0, rnd); picks[u] = (picks[u] || 0) + 1; }
  check(Math.abs(picks.e2e4 / 3000 - 2 / 3) < 0.04 && Math.abs(picks.d2d4 / 3000 - 1 / 3) < 0.04, 'bot book: moves chosen as often as they were played (' + JSON.stringify(picks) + ')');
  check(Profile.botBookMove({ book: B }, '4k3/8/8/8/8/8/8/4K3 w - - 0 1', [], rnd) === null, 'bot book: no entry out of book');
  // a persona from real summaries
  const P = Profile.persona([black, white, opera], [lines[0]], { name: 'Someone', site: 'chesscom', built: 1 });
  check(P.na === 3 && P.n === 1 && P.moves === P.loss.opening.length + P.loss.middlegame.length + P.loss.endgame.length && P.moves > 20, 'persona: losses collected from analyzed moves (' + P.moves + ')');
  check(['opening', 'middlegame', 'endgame'].every(ph => P.rates[ph].moves === 0 || Math.abs(Profile.BIN.reduce((t, [k]) => t + P.rates[ph][k], 0) - 1) < 1e-9), 'persona: class rates per phase add up to 1');
  check(P.book[k0] && P.aggr >= 0 && P.aggr <= 100, 'persona: book and style included');
  // picking: a careful player picks the best moves, a blunderer often picks a blunder
  const cands = [{ uci: 'a', loss: 0, cpl: 0 }, { uci: 'b', loss: 0.5, cpl: 10 }, { uci: 'c', loss: 7, cpl: 80 }, { uci: 'd', loss: 35, cpl: 400 }];
  const mk = arr => ({ loss: { opening: [], middlegame: arr, endgame: [] }, aggr: 50, trade: 50 });
  const careful = mk(Array(40).fill(0)), wild = mk([...Array(20).fill(0), ...Array(20).fill(35)]);
  const freq = (P0, n = 4000) => { const f = {}; for (let i = 0; i < n; i++) { const u = Profile.botPick(P0, cands, 'middlegame', rnd); f[u] = (f[u] || 0) + 1 / n; } return f; };
  const fc = freq(careful), fw = freq(wild);
  check((fc.a || 0) + (fc.b || 0) > 0.99 && !fc.d, 'botPick: a player who makes no errors picks among the best moves');
  check(Math.abs((fw.d || 0) - 0.5) < 0.04, 'botPick: a player who blunders half the time picks the blunder about half the time (' + (fw.d || 0).toFixed(2) + ')');
  check((fc.a || 0) > (fc.b || 0), 'botPick: among equal-loss moves the better eval is preferred');
  const aggr = { ...careful, aggr: 100 }, quiet = { ...careful, aggr: 0 };
  const cc2 = [{ uci: 'q', loss: 0, cpl: 0 }, { uci: 'x', loss: 0.3, cpl: 0, cap: true }];
  const share = P0 => { let n = 0; for (let i = 0; i < 3000; i++) if (Profile.botPick(P0, cc2, 'middlegame', rnd) === 'x') n++; return n / 3000; };
  check(share(aggr) > share(quiet) + 0.3, 'botPick: an aggressive player prefers the capture, a quiet one the quiet move');
  const panicky = { ...careful, lossLow: Array(20).fill(35) };
  let lowBl = 0, calmBl = 0; for (let i = 0; i < 2000; i++) { if (Profile.botPick(panicky, cands, 'middlegame', rnd, true) === 'd') lowBl++; if (Profile.botPick(panicky, cands, 'middlegame', rnd, false) === 'd') calmBl++; }
  check(lowBl > 1900 && calmBl === 0, 'botPick: in time trouble it errs like they did with little time left');
  const P2 = Profile.persona([{ ...black, tc: '600' }, { ...white, tc: '600' }, { ...opera, tc: '180+2' }, { ...black, id: 'x', tc: '1/86400' }], [], {});
  check(P2.tc === '600+0' && Array.isArray(P2.lossLow), 'persona: their usual time control (' + P2.tc + '), daily games left out');
}

// 10. Explaining a game and tips to beat an opponent
{
  for (const c of ['w', 'b']) {
    const E = Profile.explainGame(g, D.pos, res, c, Chess);
    const mine = res.filter(r => r.color === c && ['mistake', 'blunder', 'miss'].includes(r.cls)).length;
    check(E.moments.length === Math.min(5, mine) && E.moments.every((m, k) => !k || E.moments[k - 1].i < m.i), `explain (${c}): the costliest errors, in game order (${E.moments.length} of ${mine})`);
    check(E.moments.every(m => m.why && m.why.length > 20 && m.better && m.better.san && m.better.why && m.better.line), `explain (${c}): each moment says why and what was better`);
    check(E.story.length >= 2 && E.phases.length >= 2 && E.opp.moves > 0, `explain (${c}): a story, per-phase numbers and the opponent's play`);
    const bl = E.moments.find(m => m.cls === 'blunder');
    if (bl) check(bl.reply && bl.reply.san && bl.why.includes(bl.reply.san), `explain (${c}): a blunder names the reply it allowed (${bl.num}${bl.san}: ${bl.why.slice(0, 90)})`);
    check(!E.moments.some(m => /undefined|NaN/.test(m.why + m.better.why + m.better.line)) && !E.story.some(x => /undefined|NaN/.test(x)), `explain (${c}): no undefined or NaN in the text`);
  }
  // a hand-made blunder: 1.e4 e5 2.Qh5 Nc6 3.Bc4 Nf6?? 4.Qxf7# style: the reply is mate
  const pgn2 = '1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0';
  const g2 = G.prepareGame(pgn2, Chess);
  const ev = cp => ({ cp }), mate = (m) => ({ mate: m });
  const P2 = [
    { ev: ev(30), best: { uci: 'e2e4', ev: ev(30), pv: ['e2e4'] }, second: { uci: 'd2d4', ev: ev(25) } },
    { ev: ev(30), best: { uci: 'e7e5', ev: ev(30), pv: ['e7e5'] }, second: { uci: 'c7c5', ev: ev(35) } },
    { ev: ev(30), best: { uci: 'g1f3', ev: ev(30), pv: ['g1f3'] }, second: { uci: 'd2d4', ev: ev(25) } },
    { ev: ev(0), best: { uci: 'b8c6', ev: ev(0), pv: ['b8c6'] }, second: { uci: 'd7d6', ev: ev(10) } },
    { ev: ev(0), best: { uci: 'f1c4', ev: ev(0), pv: ['f1c4'] }, second: { uci: 'd2d3', ev: ev(-10) } },
    { ev: ev(0), best: { uci: 'g7g6', ev: ev(0), pv: ['g7g6', 'h5f3', 'g8f6'] }, second: { uci: 'd8e7', ev: ev(10) } },
    { ev: { mate: 1 }, best: { uci: 'h5f7', ev: { mate: 1 }, pv: ['h5f7'] }, second: { uci: 'h5f3', ev: ev(50) } },
    { ev: { mate: 0, winner: 'w' }, best: null },
  ];
  const r2 = Core.classifyGame(g2.moves, P2);
  const E2 = Profile.explainGame(g2, P2, r2, 'b', Chess);
  const m2 = E2.moments.find(m => m.san === 'Nf6');
  check(m2 && /mate/.test(m2.why) && m2.why.includes('Qxf7#') && m2.better.san === 'g6' && /Your opponent found it/.test(m2.why), 'explain: 3...Nf6 allows mate on f7, better was 3...g6 (' + (m2 ? m2.why : 'none') + ')');
  check(E2.result === 'loss' && E2.end === 'checkmate' && E2.story.some(x => x.includes('checkmate')), 'explain: the result and how it ended');
  check(E2.habits.length >= 1, 'explain: a habit to work on');
  // tips
  const T1 = Profile.beatTips({ name: 'Rival', rates: { opening: { moves: 40, err: 1 }, middlegame: { moves: 60, err: 3 }, endgame: { moves: 30, err: 6 } }, aggr: 75, trade: 30, styled: true, lowWorse: true, timeLoss: 0.4, mateLoss: 0.1 });
  const tt = T1.map(x => x.t);
  check(tt[0] === 'Weakest in the endgame' && tt.includes('Cracks under time pressure') && tt.includes('Loses on time') && tt.includes('Aggressive player') && tt.includes('Avoids trades') && !tt.includes('King safety'), 'beatTips: from phase errors, time, style (' + tt.join(', ') + ')');
  check(Profile.beatTips({ name: 'X' }).length === 0, 'beatTips: nothing known, no tips');
  const T2 = Profile.beatTips({ name: 'Y', short: { n: 10, score: 0.7 }, long: { n: 8, score: 0.3 } });
  check(T2.length === 1 && T2[0].t === 'Fades in long games', 'beatTips: long vs short games');
}

// 11. Why you lose: each loss's cause, grouped over games
{
  const pgnL = '[White "A"]\n[Black "Me"]\n[Result "1-0"]\n[Termination "A won by checkmate"]\n\n1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0';
  const gL = G.prepareGame(pgnL, Chess);
  const ev = cp => ({ cp });
  const PL = [
    { ev: ev(30), best: { uci: 'e2e4', ev: ev(30), pv: ['e2e4'] }, second: { uci: 'd2d4', ev: ev(25) } },
    { ev: ev(30), best: { uci: 'e7e5', ev: ev(30), pv: ['e7e5'] }, second: { uci: 'c7c5', ev: ev(35) } },
    { ev: ev(30), best: { uci: 'g1f3', ev: ev(30), pv: ['g1f3'] }, second: { uci: 'd2d4', ev: ev(25) } },
    { ev: ev(0), best: { uci: 'b8c6', ev: ev(0), pv: ['b8c6'] }, second: { uci: 'd7d6', ev: ev(10) } },
    { ev: ev(0), best: { uci: 'f1c4', ev: ev(0), pv: ['f1c4'] }, second: { uci: 'd2d3', ev: ev(-10) } },
    { ev: ev(0), best: { uci: 'g7g6', ev: ev(0), pv: ['g7g6', 'h5f3', 'g8f6'] }, second: { uci: 'd8e7', ev: ev(10) } },
    { ev: { mate: 1 }, best: { uci: 'h5f7', ev: { mate: 1 }, pv: ['h5f7'] }, second: { uci: 'h5f3', ev: ev(50) } },
    { ev: { mate: 0, winner: 'w' }, best: null },
  ];
  const rL = Core.classifyGame(gL.moves, PL);
  const sL = Profile.summarize(gL, PL, rL, 'me', { id: 'x1', pgn: pgnL, ts: Date.UTC(2026, 10, 3, 12) });
  check(sL.why && sL.why.kind === 'mate' && sL.why.san === 'Nf6' && sL.why.num === '3...' && sL.why.phase === 'opening', 'why: the loss turned on 3...Nf6 allowing mate (' + JSON.stringify(sL.why) + ')');
  const W = Profile.whyOf(gL, PL, 5, 'b', null);
  check(W && W.kind === 'mate' && W.better.san === 'g6', 'whyOf works without the classification and without passing chess.js');
  const mk = (kind, extra = {}) => ({ result: 'loss', id: kind + Math.random(), ts: 1, opp: 'o', why: { kind, i: 10, san: 'Nf3', num: '6.', phase: 'middlegame', ...extra } });
  const sums = [mk('hang'), mk('hang', { low: true }), mk('fork'), mk('hang'), mk('time', { phase: undefined }), { result: 'win', why: null }, sL];
  const LR = Profile.lossReasons(sums);
  check(LR.n === 6 && LR.reasons[0].kind === 'hang' && LR.reasons[0].n === 3 && LR.reasons[0].low === 1 && LR.reasons[0].mod === 'threat' && Math.abs(LR.reasons[0].share - 0.5) < 1e-9, 'lossReasons: grouped, biggest first, with time trouble and the drill');
  check(LR.tactic === 5 && LR.low === 1 && LR.reasons.every(r => r.t && r.d && r.games.length === r.n), 'lossReasons: tactical losses counted, every reason titled with examples');
  // the real fixture game: whichever side lost has a reason
  const lost = ['w', 'b'].map(c => Profile.summarize(g, D.pos, res, c === 'w' ? g.headers.White : g.headers.Black, { id: 'f', pgn })).find(x => x && x.result === 'loss');
  if (lost) check(lost.why && Profile.REASONS[lost.why.kind], 'why: the fixture loss has a reason (' + JSON.stringify(lost.why) + ')');
}

// 12. Annotated PGN
{
  const A = Profile.annotatePgn(g, D.pos, res, 'w', Chess);
  const c2 = new Chess(); let ok = true; try { c2.loadPgn(A); } catch (e) { ok = false; console.log(e.message); }
  check(ok && c2.history().length === g.moves.length, 'annotated PGN loads back with every move (' + A.length + ' chars)');
  check(/\[Annotator "Chess Coach/.test(A) && (A.match(/\[%eval /g) || []).length >= g.moves.length - 2 && /\$4/.test(A) && /Better was/.test(A) && /\(\d+\.+/.test(A), 'it has evals, blunder marks, explanations and better lines');
  const gA = G.prepareGame('[White "A"]\n[Black "Me"]\n[Result "1-0"]\n\n1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0', Chess), pA = [
    { ev: { cp: 30 }, best: { uci: 'e2e4', ev: { cp: 30 }, pv: ['e2e4'] } }, { ev: { cp: 30 }, best: { uci: 'e7e5', ev: { cp: 30 }, pv: ['e7e5'] } },
    { ev: { cp: 30 }, best: { uci: 'g1f3', ev: { cp: 30 }, pv: ['g1f3'] } }, { ev: { cp: 0 }, best: { uci: 'b8c6', ev: { cp: 0 }, pv: ['b8c6'] } },
    { ev: { cp: 0 }, best: { uci: 'f1c4', ev: { cp: 0 }, pv: ['f1c4'] } }, { ev: { cp: 0 }, best: { uci: 'g7g6', ev: { cp: 0 }, pv: ['g7g6', 'h5f3', 'g8f6'] } },
    { ev: { mate: 1 }, best: { uci: 'h5f7', ev: { mate: 1 }, pv: ['h5f7'] } }, { ev: { mate: 0, winner: 'w' }, best: null }];
  const AL = Profile.annotatePgn(gA, pA, Core.classifyGame(gA.moves, pA), 'b', Chess);
  check(/3\. Bc4 \{\[%eval 0\.00\]\} 3\.\.\. Nf6 \$4 \{\[%eval #1\] Blunder\. Nf6 allows mate in one: 4\.Qxf7#\./.test(AL) && /\(3\.\.\.g6 4\.Qf3 Nf6\)/.test(AL), 'the blunder 3...Nf6: its comment and the better line (' + AL.split('\n\n')[1].slice(0, 200) + ')');
}

console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed');
process.exit(failed ? 1 : 0);
