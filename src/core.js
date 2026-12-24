// Analysis core: expected points, move classification, accuracy. No DOM.
// Classification follows chess.com's published rules (expected-points cutoffs,
// Brilliant = good piece sacrifice, Great = critical only move, Miss, Book), with
// thresholds and piece-safety logic adapted from WintrChess (github.com/wintrcat/wintrchess, GPLv3).
const Core = (() => {
  const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
  const GRAD = 0.0035;
  // Cutoffs in expected points lost. Tuned against a chess.com Game Review (they sit between
  // WintrChess's .045/.08/.12/.22 and chess.com's published .02/.05/.10/.20).
  let CUT = { best: 0.01, excellent: 0.03, good: 0.06, inaccuracy: 0.09, mistake: 0.20 };
  let Chess = null;
  const setChess = C => { Chess = C; };
  const mk = fen => new Chess(fen, { skipValidation: true });
  const swap = c => (c === 'w' ? 'b' : 'w');

  // ---------- evaluations ----------
  // Expected points for White (0..1).
  function ep(ev) {
    if (!ev || ev.draw) return 0.5;
    if (ev.mate !== undefined) return ev.mate === 0 ? (ev.winner === 'w' ? 1 : 0) : ev.mate > 0 ? 1 : 0;
    return 1 / (1 + Math.exp(-GRAD * ev.cp));
  }
  const winPct = ev => ep(ev) * 100;
  // Evaluation from colour c's side: { mate: bool, v }
  function subj(ev, c) {
    const s = c === 'w' ? 1 : -1;
    if (!ev || ev.draw) return { mate: false, v: 0 };
    if (ev.mate !== undefined) return { mate: true, v: ev.mate === 0 ? (ev.winner === c ? 1 : -1) : ev.mate * s };
    return { mate: false, v: ev.cp * s };
  }
  const epFor = (ev, c) => (c === 'w' ? ep(ev) : 1 - ep(ev));

  // Engine lines {1: {ev, pv, depth}, ...} (ev from the side to move) -> [{uci, ev (White's view), pv, depth}], best first.
  function linesOf(L, stm, n) {
    const out = [];
    for (let k = 1; k <= n; k++) { const l = L[k]; if (l && l.pv && l.pv[0]) out.push({ uci: l.pv[0], ev: toWhite(l.ev, stm), pv: l.pv, depth: l.depth }); }
    return out;
  }
  function fmtEval(ev) {
    if (!ev) return '';
    if (ev.draw) return '½-½';
    if (ev.mate !== undefined) {
      if (ev.mate === 0) return ev.winner === 'w' ? '1-0' : '0-1';
      return (ev.mate > 0 ? 'M' : '-M') + Math.abs(ev.mate);
    }
    const v = ev.cp / 100;
    return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(2);
  }

  // Per-move accuracy from expected points lost (0..1). The decay rate was fitted so a real game's
  // accuracies match chess.com's (68.8 / 75.9); chess.com punishes small losses far harder than lichess.
  let ACC_RATE = 20;
  const moveAccuracy = loss => Math.max(0, Math.min(100, 103.16 * Math.exp(-ACC_RATE * loss) - 3.17));

  // ---------- opening book ----------
  let BOOK = null, NAMES = {};
  const fnv = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
  const bkey = fen => { const p = fen.split(' '); return fnv(p[0] + ' ' + p[1]); };
  function setBook(data) { BOOK = new Set(String(data.b || '').split(',')); NAMES = data.n || {}; }
  const inBook = fen => !!BOOK && BOOK.has(bkey(fen));
  function openingOf(fens) { // deepest named position
    let name = null;
    for (let i = 1; i < Math.min(fens.length, 40); i++) { const n = NAMES[bkey(fens[i])]; if (n) name = n; }
    return name;
  }

  // ---------- piece safety ----------
  function withTurn(board, color) {
    const p = board.fen().split(' ');
    if (p[1] !== color) { p[1] = color; p[3] = '-'; }
    return mk(p.join(' '));
  }
  const capSq = m => (m.flags && m.flags.includes('e') ? m.to[0] + m.from[1] : m.to);
  const raw = m => ({ piece: m.piece, color: m.color, from: m.from, to: m.to, promotion: m.promotion });

  function directAttackers(board, piece) {
    const opp = swap(piece.color);
    const ab = withTurn(board, opp);
    const seen = new Set(), out = [];
    for (const m of ab.moves({ verbose: true })) {
      if (capSq(m) !== piece.square || seen.has(m.from)) continue;
      seen.add(m.from); out.push(raw(m));
    }
    const kingSq = ab.attackers(piece.square, opp).find(sq => (ab.get(sq) || {}).type === 'k');
    // A king that can't legally capture still matters as a late recapturer, so keep it, flagged.
    if (kingSq && !seen.has(kingSq)) out.push({ piece: 'k', color: opp, from: kingSq, to: piece.square, illegal: true });
    return out;
  }
  // Attackers including x-ray pieces lined up behind them.
  function attackers(board, piece, transitive = true) {
    const res = directAttackers(board, piece);
    if (!transitive) return res;
    const frontier = res.map(a => ({ fen: board.fen(), sq: a.from, type: a.piece }));
    let guard = 0;
    while (frontier.length && guard++ < 24) {
      const t = frontier.pop();
      if (t.type === 'k') continue;
      const tb = mk(t.fen);
      const before = directAttackers(tb, piece).filter(a => a.from !== t.sq);
      tb.remove(t.sq);
      const revealed = directAttackers(tb, piece).filter(a => !before.some(b => b.from === a.from));
      res.push(...revealed);
      const f = tb.fen();
      frontier.push(...revealed.map(a => ({ fen: f, sq: a.from, type: a.piece })));
    }
    return res;
  }
  function defenders(board, piece, transitive = true) {
    let best = null;
    for (const a of attackers(board, piece, false)) {
      const cb = withTurn(board, swap(piece.color));
      let mv;
      try { mv = cb.move({ from: a.from, to: a.to, promotion: a.promotion }); } catch { continue; }
      const rec = attackers(cb, { type: mv.promotion || mv.piece, color: mv.color, square: mv.to }, transitive);
      if (!best || rec.length < best.length) best = rec;
    }
    if (best) return best;
    const fb = mk(board.fen());
    const flipped = { type: piece.type, color: swap(piece.color), square: piece.square };
    fb.put({ type: flipped.type, color: flipped.color }, piece.square);
    return attackers(fb, flipped, transitive);
  }
  function isSafe(board, piece, played) {
    // A king that cannot legally take the piece is not a threat to it
    const direct = attackers(board, piece, false).filter(a => !a.illegal);
    const atk = attackers(board, piece, true).filter(a => !a.illegal);
    if (!atk.length) return true;
    const def = defenders(board, piece, true);
    // Favourable exchange sacrifices (rook for two minor pieces) count as safe
    if (played && played.captured && piece.type === 'r' && VAL[played.captured] === 3 && atk.length === 1 && def.length > 0 && VAL[atk[0].piece] === 3) return true;
    if (direct.some(a => VAL[a.piece] < VAL[piece.type])) return false;
    if (atk.length <= def.length) return true;
    let low = null;
    for (const a of direct) if (!low || VAL[a.piece] < VAL[low.piece]) low = a;
    if (!low) return true;
    if (VAL[piece.type] < VAL[low.piece] && def.some(d => VAL[d.piece] < VAL[low.piece])) return true;
    if (def.some(d => d.piece === 'p')) return true;
    return false;
  }
  function unsafePieces(board, color, played) {
    const capVal = played && played.captured ? VAL[played.captured] : 0;
    const out = [];
    for (const row of board.board()) for (const p of row) {
      if (!p || p.color !== color || p.type === 'p' || p.type === 'k' || VAL[p.type] <= capVal) continue;
      if (!board.isAttacked(p.square, swap(color))) continue; // cheap pre-check
      const piece = { type: p.type, color: p.color, square: p.square };
      if (!isSafe(board, piece, played)) out.push(piece);
    }
    return out;
  }
  function relativeAttacks(board, threatened, color, played) {
    return unsafePieces(board, color, played)
      .filter(u => u.square !== threatened.square && VAL[u.type] >= VAL[threatened.type])
      .flatMap(u => attackers(board, u, false));
  }
  const mateAvailable = b => b.moves().some(m => m.endsWith('#'));
  function createsGreaterThreat(board, threatened, act) {
    const ab = mk(board.fen());
    const before = relativeAttacks(ab, threatened, act.color);
    let baked; try { baked = ab.move({ from: act.from, to: act.to, promotion: act.promotion }); } catch { return false; }
    const after = relativeAttacks(ab, threatened, act.color, baked);
    if (after.some(n => !before.some(p => p.from === n.from && p.to === n.to))) return true;
    return VAL[threatened.type] < VAL.q && mateAvailable(ab);
  }
  function leavesGreaterThreat(board, threatened, act) {
    const ab = mk(board.fen());
    try { ab.move({ from: act.from, to: act.to, promotion: act.promotion }); } catch { return false; }
    if (relativeAttacks(ab, threatened, act.color).length) return true;
    return VAL[threatened.type] < VAL.q && mateAvailable(ab);
  }
  function isTrapped(board, piece) {
    const cb = withTurn(board, piece.color);
    if (isSafe(cb, piece)) return false;
    return cb.moves({ square: piece.square, verbose: true }).every(m => {
      if (m.captured === 'k') return false;
      if (createsGreaterThreat(cb, piece, m)) return true;
      const eb = mk(cb.fen());
      const em = eb.move({ from: m.from, to: m.to, promotion: m.promotion });
      return !isSafe(eb, { ...piece, square: em.to }, em);
    });
  }

  // ---------- classification ----------
  const CLASSES = ['brilliant', 'great', 'best', 'excellent', 'good', 'book', 'inaccuracy', 'mistake', 'miss', 'blunder'];
  const TOP = new Set(['brilliant', 'great', 'best']);

  function pointLossClass(prev, cur, c) {
    const ps = subj(prev, c), cs = subj(cur, c);
    if (ps.mate && cs.mate) {
      if (ps.v > 0 && cs.v < 0) return cs.v < -3 ? 'mistake' : 'blunder';
      if (ps.v < 0 && cs.v > 0) return 'best';
      const mateLoss = cs.v - ps.v;
      if (mateLoss < 0 || (mateLoss === 0 && cs.v < 0)) return 'best';
      return mateLoss < 2 ? 'excellent' : mateLoss < 7 ? 'good' : 'inaccuracy';
    }
    if (ps.mate && !cs.mate) {
      if (ps.v < 0) return 'best'; // escaped a forced mate
      return cs.v >= 800 ? 'excellent' : cs.v >= 400 ? 'good' : cs.v >= 200 ? 'inaccuracy' : cs.v >= 0 ? 'mistake' : 'blunder';
    }
    if (!ps.mate && cs.mate) {
      if (cs.v > 0) return 'best';
      return cs.v >= -2 ? 'blunder' : cs.v >= -5 ? 'mistake' : 'inaccuracy';
    }
    const loss = Math.max(0, epFor(prev, c) - epFor(cur, c));
    return loss < CUT.best ? 'best' : loss < CUT.excellent ? 'excellent' : loss < CUT.good ? 'good'
      : loss < CUT.inaccuracy ? 'inaccuracy' : loss < CUT.mistake ? 'mistake' : 'blunder';
  }

  // Shared gate for Great and Brilliant.
  function candidate(prevBoard, P, N, mv) {
    const c = mv.color;
    const cur = subj(N.ev, c);
    if (P.second) {
      const s = subj(P.second.ev, c);
      if ((!s.mate && s.v >= 700) || (s.mate && s.v > 0)) return false; // winning anyway
    } else if (!cur.mate && cur.v >= 700) return false;
    if (epFor(N.ev, c) < 0.35) return false;     // not in a bad position afterwards
    if (mv.promotion === 'q') return false;
    if (prevBoard.isCheck()) return false;       // forced replies to check
    return true;
  }
  // Great: (a) the only good move, or (b) the move that punishes the opponent's error, turning
  // a lost position into a playable one or an equal one into a winning one.
  function isGreat(prevBoard, P, N, mv, prevPos, prevRes) {
    if (!candidate(prevBoard, P, N, mv)) return false;
    const c = mv.color, cur = subj(N.ev, c);
    if (cur.mate && cur.v > 0) return false;     // finding a mate isn't "critical"
    // (a) the only good move: the second best loses 10%+ and leaves you no better than equal (chess.com's
    // "critical to the outcome"; a second best that still wins doesn't make the move Great)
    if (P.second && Math.max(0, epFor(P.ev, c) - epFor(P.second.ev, c)) >= 0.1 && epFor(P.second.ev, c) <= 0.5) return true;
    const evenTrade = mv.captured && VAL[mv.captured] === VAL[mv.piece];
    if (prevRes && prevPos && prevRes.loss >= 10 && prevRes.cls !== 'miss' && !evenTrade) {
      const before = epFor(prevPos.ev, c);       // our chances before the opponent's error
      if (before < 0.85 && epFor(N.ev, c) - before >= 0.1) return true;
    }
    return false;
  }
  // a sacrifice is not Brilliant when the second-best move is already +5 or more (you're winning anyway)
  const BRILL_WINNING = 500;
  function isBrilliant(prevBoard, curBoard, P, N, mv) {
    if (!candidate(prevBoard, P, N, mv) || mv.promotion) return false;
    if (P.second) { const s2 = subj(P.second.ev, mv.color); if (!s2.mate && s2.v >= BRILL_WINNING) return false; }
    // Bare endgames (a rook or less left): giving up material there is a desperado, not a brilliancy
    let npm = 0;
    for (const ch of mv.after.split(' ')[0].toLowerCase()) npm += ({ n: 3, b: 3, r: 5, q: 9 })[ch] || 0;
    if (npm <= 5) return false;
    const c = mv.color;
    const curUnsafe = unsafePieces(curBoard, c, mv);
    if (!curUnsafe.length) return false;
    const prevUnsafe = unsafePieces(prevBoard, c);
    if (!curBoard.isCheck() && curUnsafe.length < prevUnsafe.length) return false; // just rescued a piece
    if (curUnsafe.every(u => attackers(curBoard, u, false).every(a => leavesGreaterThreat(curBoard, u, a)))) return false;
    const prevTrapped = prevUnsafe.filter(u => isTrapped(prevBoard, u));
    const curTrapped = curUnsafe.filter(u => isTrapped(curBoard, u));
    if (curTrapped.length === curUnsafe.length) return false;  // lost anyway, not a sacrifice
    if (prevTrapped.some(u => u.square === mv.from)) return false;
    if (curTrapped.length < prevTrapped.length) return false;
    return true;
  }

  // moves: verbose chess.js moves (with .before/.after); positions[i] = {ev, best, second}.
  function classifyGame(moves, positions, opts = {}) {
    const out = [];
    let book = !!BOOK && opts.book !== false;
    for (let i = 0; i < moves.length; i++) {
      const mv = moves[i], P = positions[i], N = positions[i + 1];
      const c = mv.color;
      const before = epFor(P.ev, c) * 100, after = epFor(N.ev, c) * 100;
      const uci = mv.from + mv.to + (mv.promotion || '');
      const top = !!(P.best && P.best.uci === uci);
      let loss = top ? 0 : Math.max(0, before - after);
      let cls, forced = false;
      const prevBoard = mk(mv.before), curBoard = mk(mv.after);
      // Book: a named opening position, or (chess.com's book is bigger than ours) a move in the first 10 plies
      // that loses under 2% while every earlier move was book. Fitted on chess.com's book counts.
      if (book && (inBook(mv.after) || (i < 10 && loss < 2 && mk(mv.before).moves().length > 1))) cls = 'book';
      else {
        book = false;
        if (prevBoard.moves().length <= 1) { cls = 'best'; forced = true; loss = 0; }
        else if (curBoard.isCheckmate()) { cls = 'best'; loss = 0; }
        else if (!P.best) cls = 'best';
        else {
          cls = top ? 'best' : pointLossClass(P.ev, N.ev, c);
          if (top && isGreat(prevBoard, P, N, mv, positions[i - 1], out[i - 1])) cls = 'great';
          if (TOP.has(cls) && opts.brilliant !== false && isBrilliant(prevBoard, curBoard, P, N, mv)) cls = 'brilliant';
          // Miss: the opponent just erred, a winning position was there, and this move let it go
          const prev = out[i - 1];
          if (['inaccuracy', 'mistake', 'blunder'].includes(cls) && prev && prev.loss >= 10 && before >= 65 && after < 60 && after >= 25) cls = 'miss';
          // Missing a short forced mate is a Miss too (chess.com flags e.g. a missed mate in 1)
          const ps = subj(P.ev, c), cs = subj(N.ev, c);
          if (!top && ps.mate && ps.v > 0 && ps.v <= 3 && (!cs.mate || cs.v < 0 || cs.v - ps.v >= 2)) cls = 'miss';
        }
      }
      out.push({ cls, loss, before, after, acc: moveAccuracy(loss / 100), uci, color: c, forced });
    }
    return out;
  }

  // Game accuracy per colour: mean of per-move accuracies.
  function gameAccuracy(positions, results) {
    const res = { w: null, b: null };
    for (const c of ['w', 'b']) {
      const a = results.filter(r => r.color === c).map(r => r.acc);
      if (a.length) res[c] = a.reduce((s, x) => s + x, 0) / a.length;
    }
    return res;
  }

  // ---------- time: every date and hour the app shows is in US Eastern Time (EST/EDT) ----------
  const TZ = 'America/New_York';
  let tzFmt = null;
  // {y, m (1-12), d, h (0-23), wd (0 = Sunday)} of a timestamp, in Eastern Time
  function etParts(ts) {
    if (!tzFmt) tzFmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', hourCycle: 'h23', weekday: 'short' });
    const o = {};
    for (const p of tzFmt.formatToParts(new Date(ts))) o[p.type] = p.value;
    return { y: +o.year, m: +o.month, d: +o.day, h: +o.hour % 24, wd: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(o.weekday) };
  }
  const pad2 = n => String(n).padStart(2, '0');
  // 'YYYY-MM-DD' in Eastern Time
  function etDate(ts) { const p = etParts(ts); return p.y + '-' + pad2(p.m) + '-' + pad2(p.d); }
  // days since 1970-01-01, counted by Eastern calendar days (for streaks and schedules)
  function etDay(ts = Date.now()) { const p = etParts(ts); return Math.round(Date.UTC(p.y, p.m - 1, p.d) / 864e5); }
  const dayStr = n => new Date(n * 864e5).toISOString().slice(0, 10);

  // Estimated rating for how a game was played (100 to 3000, rounded to 10), fitted to chess.com's Game
  // Rating. Accuracy alone barely separates levels (stronger players face stronger opponents: the median
  // score of equal-rated chess.com rapid games goes only from 46 at 500 to 54 at 2000), so, like chess.com,
  // it starts from the player's rating in that game: rating + 200 + 39.4 per point of score above the typical
  // score at that rating (TYP_PTS, from 260 chess.com rapid player-games from 450 to 2700 analyzed at depth
  // 14), at most rating + 750 (chess.com's game ratings level off there: 84.5%, 86% and 90.6% accuracy all
  // got 1200-1250 for ~500-rated players). The score weights moves by how open the game still was (4p(1-p)
  // of the win chance before the move) and mixes in the harmonic mean, so one big error counts heavily and
  // moves in a decided game little. Fitted on 9 chess.com Game Ratings of the owner's ~480-rated rapid games
  // (held-out error 79; using chess.com's own accuracy instead did worse, 130). A 10th, where the queen was
  // lost on move 6 and chess.com gave 100, fits no model and was left out. Without a rating, 1200 is assumed.
  const GR_K = 39.4, GR_OFF = 200, GR_CAP = 750, GR_CTX = 1200;
  const TYP_PTS = [[400, 46], [1000, 47.5], [1500, 51], [2000, 54], [2300, 58], [2450, 63], [2650, 77]];
  const interp = (P, x) => {
    if (x <= P[0][0]) return P[0][1];
    for (let i = 1; i < P.length; i++) if (x <= P[i][0]) { const [x0, y0] = P[i - 1], [x1, y1] = P[i]; return y0 + (y1 - y0) * (x - x0) / (x1 - x0); }
    return P[P.length - 1][1];
  };
  const typicalScore = R => interp(TYP_PTS, R);
  // moves: classifyGame results ({acc, before}) of one side. 0-100, or null without moves.
  function gameScore(moves) {
    if (!moves.length) return null;
    const a = moves.map(r => Math.max(5, Math.min(100, r.acc)));
    const w = moves.map(r => { const p = (r.before == null ? 50 : r.before) / 100; return Math.max(0.05, 4 * p * (1 - p)); });
    const wm = a.reduce((t, x, k) => t + x * w[k], 0) / w.reduce((x, y) => x + y, 0);
    const hm = a.length / a.reduce((t, x) => t + 1 / x, 0);
    return (wm + hm) / 2;
  }
  // rating for a score, for a player rated ctx (their rating in that game)
  function ratingFrom(score, ctx) {
    if (score == null || !isFinite(score)) return null;
    const R = +ctx > 0 ? +ctx : GR_CTX;
    const v = Math.min(R + GR_CAP, R + GR_OFF + GR_K * (score - typicalScore(R)));
    return Math.max(100, Math.min(3000, Math.round(v / 10) * 10));
  }
  // A side's game rating, or null with fewer than 5 moves of its own outside the book (and not forced).
  function gameRating(results, c, ctx) {
    const own = results.filter(r => r.color === c);
    if (own.filter(r => r.cls !== 'book' && !r.forced).length < 5) return null;
    return ratingFrom(gameScore(own), ctx);
  }

  // ---------- ratings by area: Opening, Tactics, Strategy, Endgame ----------
  // Game phase of a position: endgame once 26 or fewer points of pieces (no pawns or kings) are left,
  // else opening up to move 12, else middlegame.
  function phaseOf(fen) {
    let npm = 0;
    for (const ch of fen.split(' ')[0].toLowerCase()) npm += VAL[ch] && ch !== 'p' && ch !== 'k' ? VAL[ch] : 0;
    if (npm <= 26) return 'endgame';
    return (+fen.split(' ')[5] || 1) <= 12 ? 'opening' : 'middlegame';
  }
  const AREAS = ['opening', 'tactics', 'strategy', 'endgame'];
  const AREA_NAME = { opening: 'Opening', tactics: 'Tactics', strategy: 'Strategy', endgame: 'Endgame' };
  const AREA_MIN = { opening: 5, tactics: 3, strategy: 5, endgame: 5 };
  // The areas move i counts in. Opening and Endgame: every move of that phase (not forced). Tactics: a
  // tactical moment outside the book: only the top move holds (the second best loses 10%+), a forced mate
  // is there, the opponent's last move was an error to punish (10%+), or this move lost 10%+ to a capture
  // or check (hung material). Strategy: every other middlegame move outside the book.
  function areasOf(fens, positions, res, i) {
    const r = res[i], c = r.color, P = positions[i], N = positions[i + 1], out = [];
    if (r.forced) return out;
    const ph = phaseOf(fens[i]);
    if (ph !== 'middlegame') out.push(ph);
    if (r.cls === 'book') return out;
    let tac = !!(P && P.best && P.second && (epFor(P.best.ev, c) - epFor(P.second.ev, c)) * 100 >= 10);
    if (!tac && P && P.ev) { const s = subj(P.ev, c); tac = !!(s.mate && s.v > 0); }
    if (!tac && i > 0 && res[i - 1].loss >= 10) tac = true;
    if (!tac && r.loss >= 10 && N && N.best && fens[i + 1]) {
      try { const b = mk(fens[i + 1]), u = N.best.uci, m = b.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || 'q' }); tac = !!(m && (m.captured || b.isCheck())); } catch (e) { /* illegal: leave it */ }
    }
    if (tac) out.push('tactics');
    else if (ph === 'middlegame') out.push('strategy');
    return out;
  }
  // Each area's score has its own typical level (tactical moments are hard, endgame moves often easy), so
  // it is mapped onto the game-score scale before ratingFrom: median and interquartile range of each area's
  // per-game score in the 260 calibration player-games, matched to the game score's (median 54.4, IQR 18.9).
  const AREA_CAL = { opening: [62.3, 35.0], tactics: [36.7, 27.7], strategy: [62.7, 25.9], endgame: [70.2, 30.5] };
  const areaRating = (k, score, ctx) => score == null ? null : ratingFrom(54.4 + (score - AREA_CAL[k][0]) * 18.9 / AREA_CAL[k][1], ctx);
  // {opening: {r, n, acc}, ...} for one side (rated ctx): r is null with fewer than AREA_MIN moves in that area.
  function areaRatings(fens, positions, res, c, ctx) {
    const mv = {}; AREAS.forEach(k => { mv[k] = []; });
    res.forEach((r, i) => { if (r.color === c) for (const k of areasOf(fens, positions, res, i)) mv[k].push(r); });
    const out = {};
    for (const k of AREAS) {
      const a = mv[k];
      out[k] = { n: a.length, acc: a.length ? a.reduce((t, r) => t + r.acc, 0) / a.length : null, r: a.length >= AREA_MIN[k] ? areaRating(k, gameScore(a), ctx) : null };
    }
    return out;
  }

  // ---------- UCI ----------
  function parseInfo(line) {
    if (!line.startsWith('info ') || line.indexOf(' pv ') < 0 || line.indexOf(' score ') < 0) return null;
    if (/ (lowerbound|upperbound)( |$)/.test(line)) return null;
    const t = line.split(' ');
    const o = { multipv: 1, depth: 0, pv: [] };
    for (let i = 1; i < t.length; i++) {
      if (t[i] === 'depth') o.depth = +t[++i];
      else if (t[i] === 'multipv') o.multipv = +t[++i];
      else if (t[i] === 'score') { const k = t[++i], v = +t[++i]; o.ev = k === 'mate' ? { mate: v } : { cp: v }; }
      else if (t[i] === 'pv') { o.pv = t.slice(i + 1); break; }
    }
    return o.ev ? o : null;
  }
  function toWhite(ev, stm) {
    if (stm === 'w') return { ...ev };
    return ev.mate !== undefined ? { mate: -ev.mate } : { cp: -ev.cp };
  }

  // The tactical theme of a move, judged on the board right after it: 'mate', 'fork', 'pin' or 'free'
  // (wins a piece that can't be recaptured, or is worth more than the capturer). null if none.
  // Used on the engine's best move in positions where only that move works.
  const DIRS = { b: [[1, 1], [1, -1], [-1, 1], [-1, -1]], r: [[1, 0], [-1, 0], [0, 1], [0, -1]] };
  DIRS.q = DIRS.b.concat(DIRS.r);
  function motifOf(fen, uci) {
    const b = mk(fen);
    let m = null;
    try { m = b.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }); } catch { return null; }
    if (!m) return null;
    const res = (motif, extra) => ({ motif, piece: m.promotion || m.piece, ...extra });
    if (b.isCheckmate()) return res('mate');
    const me = m.color, opp = swap(me), sq = m.to, mv = VAL[m.promotion || m.piece];
    // fork: the moved piece attacks two or more targets worth hitting
    let targets = 0;
    for (const row of b.board()) for (const p of row) {
      if (!p || p.color !== opp || p.type === 'p') continue;
      if (!b.attackers(p.square, me).includes(sq)) continue;
      const undefended = !b.attackers(p.square, opp).length;
      if (p.type === 'k' || VAL[p.type] > mv || (undefended && VAL[p.type] >= 3)) targets++;
    }
    if (targets >= 2) return res('fork');
    // pin: a slider lines up an enemy piece in front of a more valuable one (or the king)
    const dirs = DIRS[m.promotion || m.piece];
    if (dirs) {
      const f0 = sq.charCodeAt(0) - 97, r0 = +sq[1];
      for (const [df, dr] of dirs) {
        let first = null;
        for (let f = f0 + df, r = r0 + dr; f >= 0 && f < 8 && r >= 1 && r <= 8; f += df, r += dr) {
          const p = b.get('abcdefgh'[f] + r);
          if (!p) continue;
          if (p.color !== opp) break;
          if (!first) { if (p.type === 'k') break; first = p; continue; }
          if ((p.type === 'k' || VAL[p.type] > VAL[first.type]) && VAL[first.type] >= 3) return res('pin', { pinned: first.type });
          break;
        }
      }
    }
    // free material
    if (m.captured && m.captured !== 'p' && (VAL[m.captured] > mv || !b.attackers(sq, opp).length)) return res('free', { won: m.captured });
    return null;
  }

  const configure = o => { if (o.cut) CUT = { ...CUT, ...o.cut }; if (o.accRate) ACC_RATE = o.accRate; };
  return { chessClass: () => Chess, VAL, CUT, CLASSES, configure, setChess, setBook, inBook, openingOf, ep, winPct, epFor, fmtEval, linesOf, gameScore, ratingFrom, typicalScore, gameRating, phaseOf, AREAS, AREA_NAME, areasOf, areaRating, areaRatings, TZ, etParts, etDate, etDay, dayStr, moveAccuracy,
    isSafe, unsafePieces, pointLossClass, classifyGame, gameAccuracy, parseInfo, toWhite, motifOf, subj };
})();
if (typeof module !== 'undefined') module.exports = Core;
