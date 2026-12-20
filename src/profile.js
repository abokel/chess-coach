// Player profile: per-game summaries and an aggregate report. Pure functions, no DOM.
const Profile = (() => {
  const NPM = { n: 3, b: 3, r: 5, q: 9 };
  function phaseOf(fen) {
    const board = fen.split(' ')[0];
    let npm = 0;
    for (const ch of board.toLowerCase()) npm += NPM[ch] || 0;
    const full = +fen.split(' ')[5] || 1;
    if (npm <= 26) return 'endgame';
    if (full <= 12) return 'opening';
    return 'middlegame';
  }

  // Clock values in seconds, one per move, or null if they don't line up.
  function clocks(pgn, nMoves) {
    const re = /\[%clk\s+(\d+):(\d+):(\d+(?:\.\d+)?)\]/g;
    const out = []; let m;
    while ((m = re.exec(pgn))) out.push(+m[1] * 3600 + +m[2] * 60 + +m[3]);
    return out.length === nMoves ? out : null;
  }
  function baseTime(tc) {
    const m = /^(\d+)(?:\+(\d+))?$/.exec(String(tc || '').trim());
    return m ? +m[1] : null;
  }
  function incTime(tc) {
    const m = /^(\d+)\+(\d+(?:\.\d+)?)$/.exec(String(tc || '').trim());
    return m ? +m[2] : 0;
  }
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w';
  // Engine eval from one side's point of view, in pawns, capped at +-10 (mates count as 10).
  function pawns(ev, c) {
    const s = Core.subj(ev, c);
    if (s.mate) return s.v > 0 ? 10 : s.v < 0 ? -10 : 0;
    return Math.max(-10, Math.min(10, s.v / 100));
  }
  // Material left (not counting kings and pawns) -> endgame type.
  function endgameType(fen) {
    const t = new Set();
    for (const ch of fen.split(' ')[0].toLowerCase()) if ('nbrq'.includes(ch)) t.add(ch === 'n' || ch === 'b' ? 'm' : ch);
    if (!t.size) return 'pawn';
    if (t.size > 1) return 'mixed';
    return { r: 'rook', m: 'minor', q: 'queen' }[[...t][0]];
  }

  function openingName(h, moves) {
    if (h.Opening && h.Opening !== '?') return h.Opening;
    if (h.ECOUrl) {
      const slug = decodeURIComponent(h.ECOUrl.split('/').pop() || '');
      const words = [];
      for (const w of slug.split('-')) { if (/^\d/.test(w)) break; words.push(w); }
      if (words.length) return words.join(' ');
    }
    return moves.slice(0, 4).map(m => m.san).join(' ');
  }
  function openingFamily(name) {
    if (name.includes(':')) return name.split(':')[0].trim();
    const w = name.split(/\s+/);
    const k = w.findIndex(x => /^(Defense|Defence|Opening|Gambit|Game|Attack|System|Variation)$/i.test(x));
    return (k >= 0 ? w.slice(0, k + 1) : w.slice(0, 3)).join(' ');
  }

  // game: from prepareGame. positions: evaluated. res: Core.classifyGame output.
  function summarize(game, positions, res, user, meta) {
    const h = game.headers;
    const u = user.toLowerCase();
    const color = (h.White || '').toLowerCase() === u ? 'w' : (h.Black || '').toLowerCase() === u ? 'b' : null;
    if (!color) return null;
    const R = h.Result || '*';
    const result = R === '1/2-1/2' ? 'draw' : R === '1-0' ? (color === 'w' ? 'win' : 'loss') : R === '0-1' ? (color === 'b' ? 'win' : 'loss') : null;
    const clk = clocks(meta.pgn || '', game.moves.length);
    const base = baseTime(h.TimeControl), inc = incTime(h.TimeControl);
    const pov = wp => (color === 'w' ? wp : 100 - wp);
    let maxWp = 0, minWp = 100;
    positions.forEach((p, i) => { if (i < 2) return; const w = pov(Core.winPct(p.ev)); maxWp = Math.max(maxWp, w); minWp = Math.min(minWp, w); });
    const moves = [], chances = [], oppCls = {};
    const fastCut = base ? Math.max(2, base * 0.01) : 0;
    res.forEach((r, i) => {
      if (r.color !== color) { oppCls[r.cls] = (oppCls[r.cls] || 0) + 1; return; }
      const mv = game.moves[i], P = positions[i];
      // seconds spent on this move: own clock before it (two plies back) minus after, plus increment
      let spent = null;
      if (clk && base) { const before = i >= 2 ? clk[i - 2] : base; spent = Math.max(0, before - clk[i] + inc); }
      const low = clk && base ? clk[i] < base * 0.1 : null;
      // sharp: only the engine's top move holds (the second-best loses 10% or more)
      let sharp = false;
      if (P && P.best && P.second) sharp = (Core.epFor(P.best.ev, color) - Core.epFor(P.second.ev, color)) * 100 >= 10;
      const mate1 = !!(P && P.best && (s => s.mate && s.v === 1)(Core.subj(P.ev, color)));
      if (r.cls !== 'book' && !r.forced && (sharp || mate1)) {
        const mo = Core.motifOf(game.fens[i], P.best.uci), prev = game.moves[i - 1];
        // taking back a piece the opponent just captured is a recapture, not a tactic
        const recapture = mo && mo.motif === 'free' && prev && prev.captured && prev.to === P.best.uci.slice(2, 4);
        if (mo && !recapture && (mo.motif !== 'mate' || mate1)) chances.push({ i, motif: mo.motif, piece: mo.piece, found: mo.motif === 'mate' ? mv.san.endsWith('#') : r.uci === P.best.uci });
      }
      moves.push({
        i, san: mv.san, piece: mv.piece, cls: r.cls, loss: r.loss, acc: r.acc,
        phase: phaseOf(game.fens[i]), low, spent, sharp, forced: !!r.forced,
        fast: spent != null && !low && r.cls !== 'book' && !r.forced ? spent < fastCut : null,
      });
    });
    // where you stand when the opening ends (after move 12)
    const p12 = positions[24];
    const ev12 = game.moves.length >= 24 && p12 && p12.ev ? pawns(p12.ev, color) : null;
    let maxAdv = -10, minAdv = 10;
    positions.forEach((p, i) => { if (i < 2 || !p || !p.ev) return; const v = pawns(p.ev, color); maxAdv = Math.max(maxAdv, v); minAdv = Math.min(minAdv, v); });
    // the first ply in the endgame
    let eg = null;
    for (let k = 1; k <= game.moves.length; k++) {
      if (phaseOf(game.fens[k]) !== 'endgame') continue;
      const egm = moves.filter(m => m.i >= k);
      eg = { ply: k, type: endgameType(game.fens[k]), wp: positions[k] ? pov(Core.winPct(positions[k].ev)) : 50,
        acc: egm.length ? egm.reduce((t, m) => t + m.acc, 0) / egm.length : null, moves: egm.length };
      break;
    }
    const std = game.startFen.startsWith(START) && game.moves.length >= 2;
    const first = std ? (color === 'w' ? game.moves[0] : game.moves[1]) : null;
    const term = h.Termination || '';
    const ts = meta.ts || (Date.parse((h.UTCDate || h.Date || '').replace(/\./g, '-') + 'T' + (h.UTCTime || '12:00:00') + 'Z') || 0);
    const acc = Core.gameAccuracy(positions, res)[color];
    const name = (Core.openingOf && Core.openingOf(game.fens)) || openingName(h, game.moves);
    const cc = meta.cc && meta.cc[color === 'w' ? 'white' : 'black'];
    return {
      id: meta.id, url: meta.url || '', tc: meta.tc || '', date: (h.UTCDate || h.Date || '').replace(/\./g, '-'),
      color, opp: color === 'w' ? h.Black : h.White, oppElo: color === 'w' ? h.BlackElo : h.WhiteElo,
      elo: color === 'w' ? h.WhiteElo : h.BlackElo, result, acc, maxWp, minWp, ccAcc: cc != null && isFinite(+cc) ? +cc : null,
      opening: name, family: openingFamily(name), moves, hasClock: !!(clk && base), n: game.moves.length,
      ts, bot: !!meta.bot, ev12, maxAdv, minAdv, eg, chances, oppCls, base,
      first: first && { san: first.san, uci: first.from + first.to + (first.promotion || '') },
      vs: std && color === 'b' ? game.moves[0].san : null,
      onTime: /time|timeout/i.test(term) && !/insufficient/i.test(term) ? result : null,
      tt: clk && base ? moves.some(m => m.low) : null,
    };
  }

  const ERR = c => c === 'mistake' || c === 'blunder' || c === 'miss';
  const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);

  function aggregate(games) {
    const g = games.filter(Boolean);
    const all = g.flatMap(x => x.moves.map(m => ({ ...m, game: x })));
    const rec = { win: 0, loss: 0, draw: 0 };
    g.forEach(x => { if (x.result) rec[x.result]++; });
    const byColor = {};
    for (const c of ['w', 'b']) {
      const gs = g.filter(x => x.color === c);
      const r = { win: 0, loss: 0, draw: 0 }; gs.forEach(x => x.result && r[x.result]++);
      byColor[c] = { n: gs.length, acc: mean(gs.map(x => x.acc).filter(v => v != null)), rec: r };
    }
    const phases = {};
    for (const p of ['opening', 'middlegame', 'endgame']) {
      const ms = all.filter(m => m.phase === p);
      phases[p] = { moves: ms.length, acc: mean(ms.map(m => m.acc)), blunders: ms.filter(m => m.cls === 'blunder').length, errors: ms.filter(m => ERR(m.cls)).length };
    }
    const counts = {}; Core.CLASSES.forEach(k => (counts[k] = 0)); all.forEach(m => counts[m.cls]++);
    // time pressure
    const timed = all.filter(m => m.low !== null);
    const lowM = timed.filter(m => m.low), okM = timed.filter(m => !m.low);
    const time = { lowMoves: lowM.length, okMoves: okM.length,
      lowRate: lowM.length ? lowM.filter(m => ERR(m.cls)).length / lowM.length : null,
      okRate: okM.length ? okM.filter(m => ERR(m.cls)).length / okM.length : null,
      lowAcc: mean(lowM.map(m => m.acc)), okAcc: mean(okM.map(m => m.acc)) };
    // conversion and defence
    const winning = g.filter(x => x.maxWp >= 85 && x.result);
    const losing = g.filter(x => x.minWp <= 15 && x.result);
    const conv = { had: winning.length, won: winning.filter(x => x.result === 'win').length,
      lost: winning.filter(x => x.result === 'loss').length,
      wasLost: losing.length, saved: losing.filter(x => x.result !== 'loss').length };
    // openings
    const op = {};
    g.forEach(x => {
      const k = x.color + '|' + x.family;
      const o = op[k] || (op[k] = { color: x.color, name: x.family, n: 0, win: 0, draw: 0, loss: 0, accs: [] });
      o.n++; if (x.result) o[x.result]++; if (x.acc != null) o.accs.push(x.acc);
    });
    const openings = Object.values(op).map(o => ({ ...o, acc: mean(o.accs), score: (o.win + o.draw / 2) / Math.max(1, o.win + o.draw + o.loss) }))
      .sort((a, b) => b.n - a.n || b.score - a.score);
    // pieces involved in blunders
    const pieces = {}; all.filter(m => m.cls === 'blunder').forEach(m => (pieces[m.piece] = (pieces[m.piece] || 0) + 1));
    const worst = all.filter(m => m.cls === 'blunder' || m.cls === 'miss' || m.cls === 'mistake').sort((a, b) => b.loss - a.loss).slice(0, 8);
    // compare with chess.com's own accuracy where their review exists
    const pairs = g.filter(x => x.ccAcc != null && x.acc != null);
    let cal = null;
    if (pairs.length) {
      const xs = pairs.map(x => x.acc), ys = pairs.map(x => x.ccAcc), n = pairs.length;
      const mx = mean(xs), my = mean(ys);
      let sxy = 0, sxx = 0, syy = 0;
      for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; }
      const b = sxx > 0 ? sxy / sxx : 1, a = my - b * mx;
      cal = { n, ours: mx, theirs: my, r: sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : null, a, b,
        use: n >= 8 && sxx > 0 && b > 0 && syy > 0 && sxy / Math.sqrt(sxx * syy) >= 0.5, fit: x => Math.max(0, Math.min(100, a + b * x)) };
    }
    const trend = g.slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)).map(x => ({ id: x.id, acc: x.acc, result: x.result, date: x.date }));
    const byTime = g.slice().sort((a, b) => (a.ts || 0) - (b.ts || 0) || (a.date < b.date ? -1 : 1));
    const scoreOf = gs => { const r = gs.filter(x => x.result); return r.length ? r.reduce((t, x) => t + (x.result === 'win' ? 1 : x.result === 'draw' ? 0.5 : 0), 0) / r.length : null; };
    const wdl = gs => { const r = { win: 0, draw: 0, loss: 0 }; gs.forEach(x => x.result && r[x.result]++); return r; };

    // rating over the games (the rating each game was played at)
    const rating = byTime.filter(x => +x.elo > 0).map(x => ({ id: x.id, ts: x.ts, date: x.date, elo: +x.elo, result: x.result }));

    // openings: first moves, where you stand after move 12, and lines
    const dist = (gs, key) => {
      const m = {};
      gs.forEach(x => { const f = x.first; if (!f) return; const o = m[f.san] || (m[f.san] = { san: f.san, uci: f.uci, n: 0, gs: [] }); o.n++; o.gs.push(x); });
      const tot = gs.filter(x => x.first).length;
      return Object.values(m).sort((a, b) => b.n - a.n).map(o => ({ san: o.san, uci: o.uci, n: o.n, share: o.n / Math.max(1, tot), score: scoreOf(o.gs) }));
    };
    const asW = g.filter(x => x.color === 'w'), asB = g.filter(x => x.color === 'b');
    const vsGroups = {};
    asB.forEach(x => { if (x.vs) (vsGroups[x.vs] || (vsGroups[x.vs] = [])).push(x); });
    const ev12 = gs => { const v = gs.map(x => x.ev12).filter(v => v != null); return { n: v.length, avg: mean(v), wp: mean(v.map(p => Core.winPct({ cp: p * 100 }))) }; };
    const opening = {
      firstW: { n: asW.filter(x => x.first).length, moves: dist(asW).slice(0, 5) },
      firstB: Object.entries(vsGroups).sort((a, b) => b[1].length - a[1].length).slice(0, 2).map(([vs, gs]) => ({ vs, n: gs.length, moves: dist(gs).slice(0, 5) })),
      ev12: { all: ev12(g), w: ev12(asW), b: ev12(asB) },
      acc: phases.opening.acc,
      lines: openings.map(o => {
        const gs = g.filter(x => x.color === o.color && x.family === o.name);
        return { ...o, ev12: ev12(gs).avg, ev12n: ev12(gs).n, ids: gs.map(x => x.id) };
      }),
    };

    // tactics: chances to win with a tactic, by theme; your errors against your opponents'
    const motifs = {};
    for (const k of ['fork', 'pin', 'free', 'mate']) motifs[k] = { chances: 0, found: 0, pieces: {} };
    g.forEach(x => (x.chances || []).forEach(c => { const m = motifs[c.motif]; if (!m) return; m.chances++; if (c.found) m.found++; m.pieces[c.piece] = (m.pieces[c.piece] || 0) + 1; }));
    const oppCounts = {}; Core.CLASSES.forEach(k => (oppCounts[k] = 0)); g.forEach(x => Object.entries(x.oppCls || {}).forEach(([k, v]) => (oppCounts[k] += v)));
    const per = v => v / Math.max(1, g.length);
    const errs = c => ({ blunder: c.blunder, mistake: c.mistake + c.miss, inaccuracy: c.inaccuracy });
    const tactics = { motifs, you: errs(counts), them: errs(oppCounts),
      youPer: per(counts.blunder + counts.mistake + counts.miss + counts.inaccuracy),
      themPer: per(oppCounts.blunder + oppCounts.mistake + oppCounts.miss + oppCounts.inaccuracy) };
    const phaseErr = {};
    for (const p of ['opening', 'middlegame', 'endgame']) {
      const ms = all.filter(m => m.phase === p);
      phaseErr[p] = { blunder: ms.filter(m => m.cls === 'blunder').length, mistake: ms.filter(m => m.cls === 'mistake' || m.cls === 'miss').length, inaccuracy: ms.filter(m => m.cls === 'inaccuracy').length };
    }

    // endgames
    const egs = g.filter(x => x.eg && x.eg.moves >= 3);
    const entry = {};
    for (const [k, test] of [['adv', w => w >= 65], ['eq', w => w > 35 && w < 65], ['dis', w => w <= 35]]) {
      const gs = egs.filter(x => test(x.eg.wp)); entry[k] = { n: gs.length, ...wdl(gs), score: scoreOf(gs) };
    }
    const types = {};
    for (const t of ['pawn', 'rook', 'minor', 'queen', 'mixed']) {
      const gs = egs.filter(x => x.eg.type === t);
      types[t] = { n: gs.length, acc: mean(gs.map(x => x.eg.acc).filter(v => v != null)), ...wdl(gs), score: scoreOf(gs) };
    }
    const endgame = { reached: egs.length, acc: phases.endgame.acc, entry, types };

    // conversion and resourcefulness, by the size of the advantage
    // advantage in pawns, capped at 10 (a mate on the board counts as 10)
    const BUCKETS = [[1.5, 3], [3, 5], [5, 10], [10, 11]];
    const NAMES_UP = ['+1.5 to +3', '+3 to +5', '+5 to +10', 'Crushing or mate'];
    const NAMES_DOWN = ['−1.5 to −3', '−3 to −5', '−5 to −10', 'Crushed or mated'];
    const up = BUCKETS.map(([lo, hi], k) => {
      const gs = g.filter(x => x.result && x.maxAdv >= lo && x.maxAdv < hi);
      return { label: NAMES_UP[k], n: gs.length, won: gs.filter(x => x.result === 'win').length };
    });
    const down = BUCKETS.map(([lo, hi], k) => {
      const gs = g.filter(x => x.result && -x.minAdv >= lo && -x.minAdv < hi);
      return { label: NAMES_DOWN[k], n: gs.length, saved: gs.filter(x => x.result !== 'loss').length, won: gs.filter(x => x.result === 'win').length };
    });
    conv.up = up; conv.down = down;
    conv.thrown = winning.filter(x => x.result === 'loss').sort((a, b) => b.maxWp - a.maxWp).slice(0, 6).map(x => ({ id: x.id, opp: x.opp, date: x.date, maxAdv: x.maxAdv }));
    conv.comebacks = losing.filter(x => x.result !== 'loss').sort((a, b) => a.minWp - b.minWp).slice(0, 6).map(x => ({ id: x.id, opp: x.opp, date: x.date, minAdv: x.minAdv, result: x.result }));

    // clock: time losses, time trouble, rushing, where the time goes
    const clocked = g.filter(x => x.hasClock);
    const losses = clocked.filter(x => x.result === 'loss');
    const fastM = timed.filter(m => m.fast === true), slowM = timed.filter(m => m.fast === false);
    const sharpM = timed.filter(m => m.sharp && m.spent != null && !m.forced), calmM = timed.filter(m => !m.sharp && m.spent != null && m.cls !== 'book' && !m.forced);
    const rate = ms => (ms.length ? ms.filter(m => ERR(m.cls)).length / ms.length : null);
    const spentBy = {};
    for (const p of ['opening', 'middlegame', 'endgame']) spentBy[p] = mean(timed.filter(m => m.phase === p && m.spent != null).map(m => m.spent));
    const clock = { games: clocked.length, losses: losses.length, lostOnTime: losses.filter(x => x.onTime === 'loss').length,
      wonOnTime: clocked.filter(x => x.onTime === 'win').length, ttGames: clocked.filter(x => x.tt).length,
      fast: { n: fastM.length, rate: rate(fastM), share: fastM.length / Math.max(1, fastM.length + slowM.length) },
      slow: { n: slowM.length, rate: rate(slowM) },
      sharp: { n: sharpM.length, spent: mean(sharpM.map(m => m.spent)), rate: rate(sharpM) },
      calm: { n: calmM.length, spent: mean(calmM.map(m => m.spent)), rate: rate(calmM) },
      spentBy, low: time };

    // habits: days, time of day, after a loss, sessions, streaks, opponent strength
    const stamped = byTime.filter(x => x.ts > 0);
    const days = [0, 1, 2, 3, 4, 5, 6].map(d => { const gs = stamped.filter(x => new Date(x.ts).getDay() === d); return { d, n: gs.length, score: scoreOf(gs), acc: mean(gs.map(x => x.acc).filter(v => v != null)) }; });
    const parts = [['Night', 0, 6], ['Morning', 6, 12], ['Afternoon', 12, 18], ['Evening', 18, 24]].map(([label, a, b]) => {
      const gs = stamped.filter(x => { const hr = new Date(x.ts).getHours(); return hr >= a && hr < b; });
      return { label, n: gs.length, score: scoreOf(gs), acc: mean(gs.map(x => x.acc).filter(v => v != null)) };
    });
    const SESSION_GAP = 60 * 60 * 1000;
    const sessions = []; let cur = [];
    stamped.forEach((x, k) => { if (k && x.ts - stamped[k - 1].ts > SESSION_GAP) { sessions.push(cur); cur = []; } cur.push(x); });
    if (cur.length) sessions.push(cur);
    const afterLoss = [], afterWin = [], early = [], late = [];
    sessions.forEach(ss => ss.forEach((x, k) => {
      (k < 3 ? early : late).push(x);
      if (k && ss[k - 1].result === 'loss') afterLoss.push(x);
      if (k && ss[k - 1].result === 'win') afterWin.push(x);
    }));
    let streak = { win: 0, loss: 0 }, run = { win: 0, loss: 0 };
    byTime.forEach(x => { for (const k of ['win', 'loss']) { run[k] = x.result === k ? run[k] + 1 : 0; streak[k] = Math.max(streak[k], run[k]); } });
    const band = test => { const gs = g.filter(x => +x.elo > 0 && +x.oppElo > 0 && test(+x.oppElo - +x.elo)); return { n: gs.length, score: scoreOf(gs), acc: mean(gs.map(x => x.acc).filter(v => v != null)) }; };
    const habits = { days, parts, stamped: stamped.length,
      afterLoss: { n: afterLoss.length, score: scoreOf(afterLoss) }, afterWin: { n: afterWin.length, score: scoreOf(afterWin) },
      early: { n: early.length, score: scoreOf(early), acc: mean(early.map(x => x.acc).filter(v => v != null)) },
      late: { n: late.length, score: scoreOf(late), acc: mean(late.map(x => x.acc).filter(v => v != null)) },
      sessions: sessions.length, longest: Math.max(0, ...sessions.map(ss => ss.length)), avgSession: sessions.length ? stamped.length / sessions.length : 0,
      streak,
      opp: { stronger: band(d => d > 100), similar: band(d => Math.abs(d) <= 100), weaker: band(d => d < -100) } };

    // people vs bots (bot games come from .pgn imports or lichess AI games)
    const vsType = {};
    for (const [k, test] of [['people', x => !x.bot], ['bots', x => x.bot]]) {
      const gs = g.filter(test);
      vsType[k] = { n: gs.length, score: scoreOf(gs), acc: mean(gs.map(x => x.acc).filter(v => v != null)),
        blunders: gs.length ? gs.reduce((t, x) => t + x.moves.filter(m => m.cls === 'blunder').length, 0) / gs.length : null };
    }
    const out = { games: g.length, moves: all.length, vsType, rec, byColor, acc: mean(g.map(x => x.acc).filter(v => v != null)),
      phases, counts, time, conv, openings, pieces, worst, trend, cal, score: scoreOf(g),
      rating, opening, tactics, phaseErr, endgame, clock, habits,
      perGame: k => counts[k] / Math.max(1, g.length) };
    out.skills = skills(out);
    return out;
  }

  // Progress over time: the games split into months (weeks when they span under 90 days), each with its
  // own score, accuracy and skill scores. Periods with fewer than 5 games are left out; at most 12 shown.
  function progress(games) {
    const g = games.filter(x => x && x.ts > 0);
    if (g.length < 10) return null;
    const ts = g.map(x => x.ts).sort((a, b) => a - b), span = (ts[ts.length - 1] - ts[0]) / 864e5;
    const unit = span >= 90 ? 'month' : 'week', p2 = n => String(n).padStart(2, '0');
    const keyOf = t => {
      const d = new Date(t);
      if (unit === 'month') return d.getFullYear() + '-' + p2(d.getMonth() + 1);
      const m = new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 6) % 7);
      return m.getFullYear() + '-' + p2(m.getMonth() + 1) + '-' + p2(m.getDate());
    };
    const by = new Map();
    for (const x of g) { const k = keyOf(x.ts); if (!by.has(k)) by.set(k, []); by.get(k).push(x); }
    const periods = [...by.entries()].filter(([, gs]) => gs.length >= 5).sort((a, b) => (a[0] < b[0] ? -1 : 1)).slice(-12).map(([key, gs]) => {
      const a = aggregate(gs), sk = {};
      for (const k in a.skills) sk[k] = a.skills[k].score;
      return { key, n: gs.length, acc: a.acc, score: a.score, blunders: a.counts.blunder / gs.length, skills: sk };
    });
    return periods.length >= 2 ? { unit, periods } : null;
  }

  const PN = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
  const clamp = v => Math.max(0, Math.min(100, Math.round(v)));
  const sgn = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1);
  const pc = v => Math.round(v * 100) + '%';

  // Six 0-100 skill scores, each with the one figure behind it. null when there's too little data.
  function skills(s) {
    const out = {};
    const o = s.opening.ev12.all;
    out.opening = o.n >= 3 && s.opening.acc != null
      ? { score: clamp((s.opening.acc + o.wp) / 2), detail: `${sgn(o.avg)} after move 12 on average` } : { score: null, detail: 'Needs games that last past move 12' };
    const m = Object.values(s.tactics.motifs), ch = m.reduce((t, x) => t + x.chances, 0), fd = m.reduce((t, x) => t + x.found, 0);
    const T = s.tactics, rel = T.youPer + T.themPer > 0 ? 0.5 + (T.themPer - T.youPer) / (T.youPer + T.themPer) : 0.5;
    out.tactics = ch >= 4
      ? { score: clamp(100 * (0.6 * Math.min(1, fd / ch / 0.7) + 0.4 * Math.max(0, Math.min(1, rel)))), detail: `You found ${fd} of ${ch} winning tactics (${pc(fd / ch)})` }
      : { score: null, detail: 'Not enough tactical chances yet' };
    const E = s.endgame;
    out.endgame = E.reached >= 3 && E.acc != null
      ? { score: clamp(E.acc), detail: `${E.acc.toFixed(1)}% accuracy, ${sgn(E.acc - (s.acc || 0))} against your average` } : { score: null, detail: 'Fewer than 3 games reached an endgame' };
    const c = s.conv;
    out.conversion = c.had >= 3 ? { score: clamp(c.won / c.had * 100), detail: `Won ${c.won} of ${c.had} winning positions` } : { score: null, detail: 'Fewer than 3 winning positions' };
    out.resource = c.wasLost >= 3 ? { score: clamp(c.saved / c.wasLost * 150), detail: `Saved ${c.saved} of ${c.wasLost} lost positions` } : { score: null, detail: 'Fewer than 3 lost positions' };
    const k = s.clock;
    if (k.games >= 5) {
      const share = k.losses ? k.lostOnTime / k.losses : 0;
      const tt = k.low.lowMoves >= 15 && k.low.lowRate > 0 && k.low.okRate != null ? Math.min(1, k.low.okRate / k.low.lowRate) : 1;
      const rush = k.fast.n >= 20 && k.fast.rate > 0 && k.slow.rate != null ? Math.min(1, k.slow.rate / k.fast.rate) : 1;
      out.clock = { score: clamp(100 * (0.5 * Math.max(0, 1 - share * 2) + 0.25 * tt + 0.25 * rush)), detail: `${pc(share)} of your losses are on time` };
    } else out.clock = { score: null, detail: 'Needs games with clock data' };
    return out;
  }
  const SKILL = { opening: 'Opening', tactics: 'Tactics', endgame: 'Endgame', conversion: 'Conversion', resource: 'Resourcefulness', clock: 'Clock' };
  const TIPS = {
    opening: 'Pick one opening for each color and learn its first 8 moves and the plan behind them, so you reach move 12 with a position you understand.',
    tactics: 'Before each move, ask what your opponent\'s last move threatens, then scan for checks, captures and attacks for yourself.',
    endgame: 'Bring your king forward early in endgames and push passed pawns: those two habits decide most of them.',
    conversion: 'When you are winning, trade pieces, take away your opponent\'s counterplay first, and choose the simple win over the flashy one.',
    resource: 'When you are losing, keep pieces on the board, create threats, and make your opponent find difficult moves.',
    clock: 'Move faster in quiet positions so you have time left for the moments with captures and threats.',
  };
  // A short coaching note: the biggest gap, one concrete habit, and the strongest area. Returns [text, tone] parts.
  function coach(s) {
    const sk = Object.entries(s.skills).filter(([, v]) => v.score != null);
    if (s.games < 3 || sk.length < 2) return [['Analyze a few more games and I will point out what to work on first.', '']];
    sk.sort((a, b) => a[1].score - b[1].score);
    const [wk, wv] = sk[0], [bk, bv] = sk[sk.length - 1];
    const out = [[`Your biggest gap is `, ''], [SKILL[wk].toLowerCase(), 'warn'], [`: ${wv.detail.charAt(0).toLowerCase() + wv.detail.slice(1)}. `, ''], [TIPS[wk] + ' ', '']];
    if (bv.score - wv.score >= 10) out.push(['Your strongest area is ', ''], [SKILL[bk].toLowerCase(), 'good'], [` (${bv.detail.charAt(0).toLowerCase() + bv.detail.slice(1)}).`, '']);
    else out.push(['Your skills are fairly even, so small habits will move every area at once.', '']);
    return out;
  }
  const f1 = v => v.toFixed(1);
  // Plain-language findings, each backed by a number from the stats.
  function takeaways(s) {
    const out = [];
    if (s.games < 3) out.push('Only a few games analyzed, so treat these patterns as rough.');
    const ph = Object.entries(s.phases).filter(([, v]) => v.moves >= 15 && v.acc != null);
    if (ph.length >= 2) {
      ph.sort((a, b) => a[1].acc - b[1].acc);
      const [wn, wv] = ph[0], [bn, bv] = ph[ph.length - 1];
      const totalB = Object.values(s.phases).reduce((t, v) => t + v.blunders, 0);
      if (bv.acc - wv.acc >= 4) out.push(`Your weakest phase is the ${wn}: average move accuracy ${f1(wv.acc)} versus ${f1(bv.acc)} in the ${bn}.` + (totalB ? ` ${Math.round(wv.blunders / totalB * 100)}% of your blunders happen there.` : ''));
      else out.push(`Your play is fairly even across phases (move accuracy ${ph.map(([n, v]) => n + ' ' + f1(v.acc)).join(', ')}).`);
    }
    const t = s.time;
    if (t.lowMoves >= 15 && t.okMoves >= 30 && t.lowRate != null && t.okRate > 0) {
      const x = t.lowRate / t.okRate;
      if (x >= 1.5) out.push(`Time trouble costs you: with under 10% of your clock left you make a mistake or blunder on ${Math.round(t.lowRate * 100)}% of moves, versus ${Math.round(t.okRate * 100)}% otherwise (${f1(x)}×).`);
      else out.push(`You hold up under time pressure: your error rate with under 10% of your clock (${Math.round(t.lowRate * 100)}%) is close to normal (${Math.round(t.okRate * 100)}%).`);
    }
    const c = s.conv;
    if (c.had >= 3) {
      const r = c.won / c.had;
      if (r < 0.75) out.push(`Converting wins is a leak: you reached a clearly winning position in ${c.had} games but won only ${c.won}` + (c.lost ? ` and lost ${c.lost} of them.` : '.'));
      else out.push(`You convert well: you won ${c.won} of the ${c.had} games where you got a clearly winning position.`);
    }
    if (c.wasLost >= 3 && c.saved / c.wasLost >= 0.3) out.push(`You fight back: you saved ${c.saved} of ${c.wasLost} games where you were clearly losing.`);
    const W = s.byColor.w, B = s.byColor.b;
    if (W.n >= 3 && B.n >= 3 && W.acc != null && B.acc != null && Math.abs(W.acc - B.acc) >= 4)
      out.push(`You play better with ${W.acc > B.acc ? 'White' : 'Black'}: average accuracy ${f1(Math.max(W.acc, B.acc))} versus ${f1(Math.min(W.acc, B.acc))}.`);
    const misses = s.counts.miss;
    if (s.games >= 3 && misses / s.games >= 0.5) out.push(`You often let your opponent off the hook: ${misses} times your opponent blundered and you didn't punish it.`);
    const pb = Object.entries(s.pieces).sort((a, b) => b[1] - a[1]);
    const totalBl = pb.reduce((t, [, v]) => t + v, 0);
    if (totalBl >= 3 && pb[0][1] / totalBl >= 0.4) out.push(`${Math.round(pb[0][1] / totalBl * 100)}% of your blunders are ${PN[pb[0][0]]} moves. Double-check before moving your ${PN[pb[0][0]]}.`);
    const op = s.openings.filter(o => o.n >= 3 && o.win + o.draw + o.loss >= 3);
    if (op.length >= 2) {
      const best = op.slice().sort((a, b) => b.score - a.score)[0], worst = op.slice().sort((a, b) => a.score - b.score)[0];
      if (best.score - worst.score >= 0.25) out.push(`Best opening result: ${best.name} as ${best.color === 'w' ? 'White' : 'Black'} (${Math.round(best.score * 100)}% score over ${best.n} games). Worst: ${worst.name} as ${worst.color === 'w' ? 'White' : 'Black'} (${Math.round(worst.score * 100)}% over ${worst.n}).`);
    }
    const k = s.clock;
    if (k && k.fast.n >= 20 && k.slow.n >= 30 && k.slow.rate > 0 && k.fast.rate / k.slow.rate >= 1.5)
      out.push(`You rush: on moves played in a couple of seconds (with time still on your clock) you err ${Math.round(k.fast.rate * 100)}% of the time, versus ${Math.round(k.slow.rate * 100)}% when you think (${f1(k.fast.rate / k.slow.rate)}×).`);
    if (k && k.sharp.n >= 10 && k.calm.n >= 30 && k.sharp.spent != null && k.calm.spent > 0 && k.sharp.spent < k.calm.spent * 1.3)
      out.push(`In positions with only one good move you spend ${f1(k.sharp.spent)} s on average, barely more than the ${f1(k.calm.spent)} s you spend elsewhere. Those are the moments to slow down.`);
    const o12 = s.opening && s.opening.ev12.all;
    if (o12 && o12.n >= 5) out.push(`After move 12 you stand at ${sgn(o12.avg)} on average (${o12.avg >= 0 ? 'the opening is working for you' : 'you often leave the opening worse'}).`);
    const ob = s.habits && s.habits.opp;
    if (ob && ob.stronger.n >= 3 && ob.weaker.n >= 3 && ob.stronger.acc != null && ob.weaker.acc != null && Math.abs(ob.stronger.acc - ob.weaker.acc) >= 4)
      out.push(`Your accuracy is ${f1(ob.stronger.acc)} against stronger opponents and ${f1(ob.weaker.acc)} against weaker ones${ob.stronger.acc > ob.weaker.acc ? ': you may relax against lower-rated players' : ''}.`);
    const bpg = s.counts.blunder / Math.max(1, s.games);
    out.push(`You average ${f1(bpg)} blunders and ${f1(s.counts.mistake / Math.max(1, s.games))} mistakes per game.`);
    return out;
  }

  return { phaseOf, clocks, baseTime, incTime, pawns, endgameType, openingName, openingFamily, summarize, aggregate, progress, takeaways, skills, coach, SKILL };
})();
if (typeof module !== 'undefined') module.exports = Profile;
