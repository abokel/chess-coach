// Player profile: per-game summaries and an aggregate report. Pure functions, no DOM.
const Profile = (() => {
  const NPM = { n: 3, b: 3, r: 5, q: 9 };
  const phaseOf = fen => Core.phaseOf(fen);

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
    const us = [].concat(user).map(x => String(x).toLowerCase()); // one username or several (one per site)
    const color = us.includes((h.White || '').toLowerCase()) ? 'w' : us.includes((h.Black || '').toLowerCase()) ? 'b' : null;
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
    // estimated game ratings, and yours if your single worst move had been an ordinary one (your median move)
    // (each from that player's rating in this game, as chess.com does)
    const eloOf = c => +(c === 'w' ? h.WhiteElo : h.BlackElo) || 0;
    const oc = color === 'w' ? 'b' : 'w';
    const gr = Core.gameRating(res, color, eloOf(color)), ogr = Core.gameRating(res, oc, eloOf(oc));
    let grFix = null;
    if (gr != null) {
      // with the worst move as good as your median move
      const own = res.filter(r => r.color === color).map(r => ({ ...r }));
      const accs = own.map(r => r.acc).sort((a, b) => a - b), worst = own.reduce((w, r) => (r.acc < w.acc ? r : w), own[0]);
      worst.acc = Math.max(worst.acc, accs[accs.length >> 1]);
      grFix = Math.max(gr, Core.ratingFrom(Core.gameScore(own), eloOf(color)));
    }
    // ratings by area (Opening, Tactics, Strategy, Endgame), yours and your opponent's
    const arOf = c => { const a = Core.areaRatings(game.fens, positions, res, c, eloOf(c)), o = {}; for (const k in a) o[k] = a[k].r; return o; };
    const ar = arOf(color), oar = arOf(color === 'w' ? 'b' : 'w');
    const name = (Core.openingOf && Core.openingOf(game.fens)) || openingName(h, game.moves);
    const cc = meta.cc && meta.cc[color === 'w' ? 'white' : 'black'];
    // why a loss was lost: the turning point's reason (whyOf), lost on time from a playable position, out of the
    // opening already lost, or slowly outplayed (no single big error)
    let why = null;
    if (result === 'loss') {
      const n = game.moves.length, last = positions[n], lastWp = last && last.ev ? pov(Core.winPct(last.ev)) : 0;
      const t = turnOf(positions, res, color);
      if (/time|timeout/i.test(term) && !/insufficient/i.test(term) && lastWp >= 35) why = { kind: 'time', i: n - 1 };
      else if (t) {
        let W = null; try { W = whyOf(game, positions, t.i, color, null, res[t.i]); } catch { /* no chess.js */ }
        why = { kind: W ? W.kind : 'quiet', i: t.i, phase: phaseOf(game.fens[t.i]), low: clk && base ? clk[t.i] < base * 0.1 : null, loss: t.loss };
      } else if (positions[24] && pov(Core.winPct(positions[24].ev)) < 30) why = { kind: 'opening', i: 23 };
      else why = { kind: 'slip', i: null };
      if (why.i != null && game.moves[why.i]) { why.san = game.moves[why.i].san; why.num = moveNum(game.fens[why.i]); }
    }
    return {
      id: meta.id, url: meta.url || '', tc: meta.tc || '', date: ts && (meta.ts || h.UTCTime) ? Core.etDate(ts) : (h.UTCDate || h.Date || '').replace(/\./g, '-'),
      color, opp: color === 'w' ? h.Black : h.White, oppElo: color === 'w' ? h.BlackElo : h.WhiteElo,
      elo: color === 'w' ? h.WhiteElo : h.BlackElo, result, acc, maxWp, minWp, ccAcc: cc != null && isFinite(+cc) ? +cc : null,
      opening: name, family: openingFamily(name), moves, hasClock: !!(clk && base), n: game.moves.length,
      ts, bot: !!meta.bot, ev12, maxAdv, minAdv, eg, chances, oppCls, base,
      first: first && { san: first.san, uci: first.from + first.to + (first.promotion || '') },
      vs: std && color === 'b' ? game.moves[0].san : null,
      onTime: /time|timeout/i.test(term) && !/insufficient/i.test(term) ? result : null,
      tt: clk && base ? moves.some(m => m.low) : null,
      sty: styleOf(game, positions, res, color, clk, base, inc),
      gr, ogr, grFix, ar, oar, why,
    };
  }

  const ERR = c => c === 'mistake' || c === 'blunder' || c === 'miss';
  const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);

  // ---- playstyle: what each side does, move by move, so the user can be compared with their own opponents
  const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  function board64(fen) {
    const B = new Array(64).fill('');
    const rows = fen.split(' ')[0].split('/');
    for (let r = 0; r < 8; r++) {
      let f = 0;
      for (const ch of rows[r]) { if (ch >= '1' && ch <= '8') f += +ch; else { B[(7 - r) * 8 + f] = ch; f++; } }
    }
    return B;
  }
  const sqi = s => (s.charCodeAt(0) - 97) + 8 * (+s[1] - 1);
  function material(B) { let m = 0; for (const ch of B) if (ch) m += (ch === ch.toUpperCase() ? 1 : -1) * VAL[ch.toLowerCase()]; return m; }
  // squares the piece on sq attacks
  function attacksFrom(B, sq) {
    const ch = B[sq], p = ch.toLowerCase(), white = ch === ch.toUpperCase(), f0 = sq % 8, r0 = sq >> 3, out = [];
    const add = (df, dr) => { const f = f0 + df, r = r0 + dr; if (f >= 0 && f < 8 && r >= 0 && r < 8) out.push(r * 8 + f); };
    const slide = dirs => { for (const [df, dr] of dirs) { let f = f0 + df, r = r0 + dr; while (f >= 0 && f < 8 && r >= 0 && r < 8) { out.push(r * 8 + f); if (B[r * 8 + f]) break; f += df; r += dr; } } };
    const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]], ORTH = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    if (p === 'p') { add(-1, white ? 1 : -1); add(1, white ? 1 : -1); }
    else if (p === 'n') for (const [a, b] of [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]) add(a, b);
    else if (p === 'k') for (const [a, b] of [...DIAG, ...ORTH]) add(a, b);
    else slide(p === 'b' ? DIAG : p === 'r' ? ORTH : [...DIAG, ...ORTH]);
    return out;
  }
  const SKEYS = ['n', 'chk', 'cap', 'adv', 'ret', 'kz', 'storm', 'tr', 'qtr', 'sac', 'eq', 'sharp', 'sharpN', 't', 'tn'];
  function styleOf(game, positions, res, color, clk, base, inc) {
    const side = { u: {}, o: {} };
    for (const k of SKEYS) { side.u[k] = 0; side.o[k] = 0; }
    const castle = { u: null, o: null }, ahead = [0, 0], level = [0, 0];
    const N = game.moves.length, mats = [];
    const matAt = k => (mats[k] ?? (mats[k] = game.fens[k] ? material(board64(game.fens[k])) : null));
    for (let i = 0; i < N; i++) {
      const mv = game.moves[i], r = res[i], c = mv.color, S = side[c === color ? 'u' : 'o'], sg = c === 'w' ? 1 : -1;
      if (!r) continue;
      const P = positions[i];
      if (clk && base && r.cls !== 'book') { const before = i >= 2 ? clk[i - 2] : base; S.t += Math.max(0, before - clk[i] + inc); S.tn++; }
      if (/[kq]/.test(mv.flags)) castle[c === color ? 'u' : 'o'] = { move: (i >> 1) + 1, side: mv.flags.includes('k') ? 'k' : 'q' };
      if (mv.piece === 'q' && i < 20) S.eq++;
      // an exchange you start: a capture (not itself a recapture) taken back at once by a piece of similar value
      const nx = game.moves[i + 1], pv = game.moves[i - 1];
      const startsTrade = mv.captured && nx && nx.captured && nx.to === mv.to && !(pv && pv.captured && pv.to === mv.to)
        && Math.abs(VAL[mv.captured] - VAL[mv.promotion || mv.piece]) <= 1;
      const v0 = P && P.ev ? pawns(P.ev, c) : null;
      // do you trade more when you are ahead (2+ pawns) than in level positions?
      if (c === color && v0 != null) { const b = v0 >= 2 ? ahead : Math.abs(v0) < 1 ? level : null; if (b) { b[1]++; if (startsTrade) b[0]++; } }
      // the rest only counts in roughly level positions (within 1.5 pawns): a side that is winning
      // gives more checks and pushes forward whatever its style, and a lost side has to defend
      if (v0 == null || Math.abs(v0) > 1.5) continue;
      S.n++;
      if (/[+#]/.test(mv.san)) S.chk++;
      const fr = +mv.from[1], tr = +mv.to[1], fwd = c === 'w' ? tr - fr : fr - tr;
      if (mv.captured) S.cap++;
      if (mv.piece !== 'p' && mv.piece !== 'k') {
        if (c === 'w' ? tr >= 5 : tr <= 4) S.adv++;
        if (fwd < 0 && !mv.captured) S.ret++;
      }
      const after = game.fens[i + 1];
      if (after && mv.piece !== 'k') {
        const B = board64(after), ek = B.indexOf(c === 'w' ? 'k' : 'K');
        if (ek >= 0) {
          const kf = ek % 8, kr = ek >> 3, zone = new Set();
          for (let df = -1; df <= 1; df++) for (let dr = -1; dr <= 1; dr++) { const f = kf + df, rr = kr + dr; if (f >= 0 && f < 8 && rr >= 0 && rr < 8) zone.add(rr * 8 + f); }
          if (attacksFrom(B, sqi(mv.to)).some(q => zone.has(q))) S.kz++;
          // a pawn storm: a pawn pushed past its 3rd rank toward a king that has left the centre files
          const home = c === 'w' ? kr >= 6 : kr <= 1;
          if (mv.piece === 'p' && home && (kf <= 2 || kf >= 5) && Math.abs(mv.to.charCodeAt(0) - 97 - kf) <= 1 && (c === 'w' ? tr >= 4 : tr <= 5)) S.storm++;
        }
      }
      if (startsTrade) { S.tr++; if (mv.captured === 'q' && nx.captured === 'q') S.qtr++; }
      // a sacrifice: a sound move after which you stay at least a pawn down for three moves
      if (!ERR(r.cls) && r.cls !== 'inaccuracy' && i + 4 <= N) {
        const m0 = matAt(i);
        if (m0 != null) {
          const ds = [i + 2, i + 4, i + 6].filter(k => k <= N).map(k => (matAt(k) - m0) * sg);
          if (Math.max(...ds) <= -1) S.sac++;
        }
      }
      if (P && P.best && P.second) { S.sharpN++; if ((Core.epFor(P.best.ev, c) - Core.epFor(P.second.ev, c)) * 100 >= 10) S.sharp++; }
    }
    return { u: side.u, o: side.o, castle, ahead, level };
  }

  // Playstyle across games, measured against the opponents in the same games (players of similar strength).
  // Each spectrum is 0..100; 50 = the same as your opponents. log ratio 0.35 (about 1.4x) -> about 76.
  const STYLES = {
    allout: ['All-out attacker', 'You go for the king and give material to get there. Opponents of your level face more checks, threats and sacrifices than they hand out.'],
    attacker: ['Attacker', 'You play toward the enemy king: more checks, more pieces in the enemy half, more pawn storms than your opponents.'],
    tactician: ['Tactician', 'You steer games into sharp positions where one wrong move loses, and your opponents have to find only-moves more often than you do.'],
    gambler: ['Risk taker', 'You give up material for activity more often than your opponents, without being especially aggressive toward the king.'],
    simplifier: ['Simplifier', 'You trade pieces readily and keep positions under control rather than looking for complications.'],
    defender: ['Solid defender', 'You let the opponent come to you: fewer attacking moves, more regrouping, and you rarely take risks.'],
    balanced: ['Balanced', 'Your play looks a lot like your opponents\u2019: you attack when it is there and defend when you must.'],
  };
  function style(g) {
    const gs = g.filter(x => x.sty);
    const U = {}, O = {};
    for (const k of SKEYS) { U[k] = 0; O[k] = 0; }
    gs.forEach(x => { for (const k of SKEYS) { U[k] += x.sty.u[k]; O[k] += x.sty.o[k]; } });
    const out = { n: gs.length, moves: U.n };
    if (gs.length < 5 || U.n < 100 || O.n < 100) return out;
    // rates are shrunk toward the pooled rate (a prior worth 150 moves, or 6 expected events for rare ones),
    // so a handful of events can't swing a bar
    const shr = (a, n, A, N) => { const p = (A + 0.5) / (N + 1), w = Math.max(150, 6 / p); return (a + w * p) / (n + w); };
    const ratioLr = (a, n, b, m) => Math.log(shr(a, n, a + b, n + m) / shr(b, m, a + b, n + m));
    const lr = k => ratioLr(U[k], U.n, O[k], O.n);
    const pos = x => Math.round(50 + 50 * Math.tanh(x / 0.35));
    const meanA = a => a.reduce((t, v) => t + v, 0) / a.length;
    const per10 = (S, k) => (S[k] / S.n) * 10;
    const fig = k => ({ k, u: per10(U, k), o: per10(O, k) });
    const sharpLr = ratioLr(O.sharp, O.sharpN, U.sharp, U.sharpN);
    const timed = U.tn >= 60 && O.tn >= 60;
    out.spectra = [
      { k: 'aggr', left: 'Defensive', right: 'Aggressive', v: pos((lr('chk') + lr('kz') + lr('storm') + lr('adv') - lr('ret') / 2) / 4.5), figs: ['chk', 'kz', 'storm', 'adv', 'ret'].map(fig) },
      { k: 'risk', left: 'Safe', right: 'Risky', v: pos(lr('sac')), figs: [fig('sac')] },
      { k: 'trade', left: 'Keeps pieces', right: 'Trades', v: pos((2 * lr('tr') + lr('qtr')) / 3), figs: [fig('tr'), fig('qtr')] },
      { k: 'sharp', left: 'Quiet', right: 'Sharp', v: pos(sharpLr), figs: [{ k: 'sharp', u: U.sharpN ? U.sharp / U.sharpN : null, o: O.sharpN ? O.sharp / O.sharpN : null, share: true }] },
      { k: 'tempo', left: 'Fast', right: 'Deliberate', v: timed ? pos(Math.log((U.t / U.tn) / (O.t / O.tn))) : null, figs: timed ? [{ k: 't', u: U.t / U.tn, o: O.t / O.tn, secs: true }] : [] },
    ];
    out.table = ['chk', 'cap', 'kz', 'storm', 'adv', 'ret', 'sac', 'tr', 'qtr'].map(fig);
    out.sharp = { u: U.sharpN ? U.sharp / U.sharpN : null, o: O.sharpN ? O.sharp / O.sharpN : null };
    out.secs = timed ? { u: U.t / U.tn, o: O.t / O.tn } : null;
    out.level = { u: U.n, o: O.n };
    const V = Object.fromEntries(out.spectra.map(x => [x.k, x.v]));
    out.type = V.aggr >= 62 && V.risk >= 60 ? 'allout' : V.aggr >= 60 ? 'attacker' : V.sharp >= 62 ? 'tactician' : V.risk >= 65 ? 'gambler'
      : V.aggr <= 40 && V.trade >= 55 ? 'simplifier' : V.aggr <= 40 ? 'defender' : V.trade >= 63 ? 'simplifier' : 'balanced';
    [out.name, out.desc] = STYLES[out.type];
    // what works: split your games in two by how aggressive you were, and by how sharp the game was
    const scoreOf = a => { const r = a.filter(x => x.result); return r.length ? r.reduce((t, x) => t + (x.result === 'win' ? 1 : x.result === 'draw' ? 0.5 : 0), 0) / r.length : null; };
    const acc = a => { const v = a.map(x => x.acc).filter(v => v != null); return v.length ? meanA(v) : null; };
    const split = (key, min) => {
      const a = gs.filter(x => x.result && x.sty.u.n >= 10 && x.sty.o.n >= 10).map(x => ({ x, v: key(x) })).filter(e => e.v != null).sort((p, q) => p.v - q.v);
      if (a.length < min) return null;
      const lo = a.slice(0, a.length >> 1).map(e => e.x), hi = a.slice(a.length - (a.length >> 1)).map(e => e.x);
      return { lo: { n: lo.length, score: scoreOf(lo), acc: acc(lo) }, hi: { n: hi.length, score: scoreOf(hi), acc: acc(hi) } };
    };
    const aggrOf = S => (S.chk + S.kz + S.storm + S.adv) / S.n;
    out.works = {
      aggr: split(x => aggrOf(x.sty.u) - aggrOf(x.sty.o), 8),
      sharp: split(x => { const s = x.sty; const n = s.u.sharpN + s.o.sharpN; return n >= 20 ? (s.u.sharp + s.o.sharp) / n : null; }, 8),
    };
    const A = [0, 0], L = [0, 0];
    gs.forEach(x => { A[0] += x.sty.ahead[0]; A[1] += x.sty.ahead[1]; L[0] += x.sty.level[0]; L[1] += x.sty.level[1]; });
    out.tradeAhead = A[1] >= 40 && L[1] >= 40 ? { ahead: A[0] / A[1], level: L[0] / L[1], n: A[1] } : null;
    // castling and king safety
    const long = gs.filter(x => x.n >= 30);
    const cu = long.filter(x => x.sty.castle.u), co = long.filter(x => x.sty.castle.o);
    const opp = long.filter(x => x.sty.castle.u && x.sty.castle.o && x.sty.castle.u.side !== x.sty.castle.o.side);
    out.castle = long.length >= 5 ? {
      games: long.length, rate: cu.length / long.length, oppRate: co.length / long.length,
      move: cu.length ? meanA(cu.map(x => x.sty.castle.u.move)) : null, oppMove: co.length ? meanA(co.map(x => x.sty.castle.o.move)) : null,
      queenside: cu.length ? cu.filter(x => x.sty.castle.u.side === 'q').length / cu.length : null,
      opposite: { n: opp.length, score: scoreOf(opp) },
      noCastle: { n: long.length - cu.length, score: scoreOf(long.filter(x => !x.sty.castle.u)) },
    } : null;
    out.earlyQueen = { u: U.eq / gs.length, o: O.eq / gs.length };
    out.advice = styleAdvice(out, V);
    return out;
  }
  function styleAdvice(st, V) {
    const tips = [], w = st.works;
    const gap = sp => sp && sp.hi.score != null && sp.lo.score != null ? sp.hi.score - sp.lo.score : 0;
    const ga = gap(w.aggr), gsh = gap(w.sharp);
    const P = v => Math.round(v * 100) + '%';
    if (ga >= 0.1) tips.push(`You score ${P(w.aggr.hi.score)} in the games where you attack more and ${P(w.aggr.lo.score)} in the quieter ones. Trust that: look for active plans and play toward the king.`);
    else if (ga <= -0.1) tips.push(`You score ${P(w.aggr.hi.score)} in your most aggressive games and ${P(w.aggr.lo.score)} in the quieter ones. Check that an attack is backed by enough pieces before you commit.`);
    if (gsh >= 0.1) tips.push('Sharp games suit you: you score better when there is a lot going on. Openings with early tension fit you.');
    else if (gsh <= -0.1) tips.push('Calm games suit you better than sharp ones. Pick openings with clear plans, and simplify when the position gets wild.');
    const ta = st.tradeAhead;
    if (ta && ta.ahead < ta.level * 1.15) tips.push('When you are ahead you trade no more than in level positions. Trade pieces when you are up material: every exchange makes the extra material count more.');
    const c = st.castle;
    if (c && c.rate < 0.6) tips.push(`You castle in only ${Math.round(c.rate * 100)}% of your games. Get the king safe before starting operations.`);
    else if (c && c.move != null && c.oppMove != null && c.move > c.oppMove + 2) tips.push(`You castle late (move ${c.move.toFixed(0)} on average, your opponents by move ${c.oppMove.toFixed(0)}). Castle earlier, so attacks don't catch your king in the centre.`);
    if (st.earlyQueen.u >= 1.5 && st.earlyQueen.u > st.earlyQueen.o * 1.4) tips.push('You move your queen a lot in the first 10 moves. Develop knights and bishops first, so the queen isn\u2019t chased around.');
    if (V.risk >= 65 && ga <= 0) tips.push('You give material more often than your opponents. Make sure a sacrifice leads somewhere concrete.');
    if (V.aggr <= 35 && ga >= 0) tips.push('You rarely take the initiative. When your pieces are better placed, look for a pawn break or a target to attack.');
    if (V.tempo != null && V.tempo >= 70) tips.push('You use more time per move than your opponents. Play routine moves faster and save time for the critical moments.');
    else if (V.tempo != null && V.tempo <= 30) tips.push('You play faster than your opponents. Take a few seconds on captures and checks before you move.');
    return tips.slice(0, 4);
  }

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
    const days = [0, 1, 2, 3, 4, 5, 6].map(d => { const gs = stamped.filter(x => Core.etParts(x.ts).wd === d); return { d, n: gs.length, score: scoreOf(gs), acc: mean(gs.map(x => x.acc).filter(v => v != null)) }; });
    const parts = [['Night', 0, 6], ['Morning', 6, 12], ['Afternoon', 12, 18], ['Evening', 18, 24]].map(([label, a, b]) => {
      const gs = stamped.filter(x => { const hr = Core.etParts(x.ts).h; return hr >= a && hr < b; });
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
    out.style = style(g);
    out.strength = strength(g, out.style);
    out.areas = areas(g, out.strength);
    return out;
  }

  // Playing strength from the estimated game ratings: your typical level (median), your good games (top
  // quarter), and a target you can reach with the way you already play: the average of your good-game level,
  // your level in the games that suit your style best, and your level with your worst move of each game
  // fixed. It stays between 50 and 500 above your typical level (and above your current rating).
  function strength(g, st) {
    const gs = g.filter(x => x.gr != null);
    const med = a => { const v = a.filter(x => x != null).sort((p, q) => p - q); return v.length ? v[v.length >> 1] : null; };
    const pct = (a, q) => { const v = a.slice().sort((p, r) => p - r); return v[Math.min(v.length - 1, Math.floor(v.length * q))]; };
    const r50 = v => Math.round(v / 50) * 50;
    const out = { n: gs.length };
    if (gs.length < 3) return out;
    const grs = gs.map(x => x.gr);
    out.level = med(grs);
    const dated = g.filter(x => +x.elo > 0).sort((a, b) => (a.ts || 0) - (b.ts || 0));
    out.now = dated.length ? { elo: +dated[dated.length - 1].elo, tc: dated[dated.length - 1].tc } : null;
    out.hist = {};
    grs.forEach(v => { const b = Math.min(2900, Math.floor(v / 100) * 100); out.hist[b] = (out.hist[b] || 0) + 1; });
    const op = gs.filter(x => x.ogr != null && +x.oppElo > 0);
    out.opp = op.length >= 10 ? { gr: med(op.map(x => x.ogr)), elo: med(op.map(x => +x.oppElo)), n: op.length } : null;
    if (gs.length < 10) return out;
    out.p25 = pct(grs, 0.25); out.p75 = pct(grs, 0.75);
    out.fix = med(gs.map(x => x.grFix));
    // your style's best conditions: the halves of your games by aggression and by sharpness (as in Style)
    const aggrOf = S => (S.chk + S.kz + S.storm + S.adv) / Math.max(1, S.n);
    const halves = (key, hiName, loName) => {
      const a = gs.filter(x => x.sty && x.sty.u.n >= 10 && x.sty.o.n >= 10).map(x => ({ x, v: key(x) })).filter(e => e.v != null).sort((p, q) => p.v - q.v);
      if (a.length < 10) return [];
      const h = a.length >> 1;
      return [{ name: loName, gr: med(a.slice(0, h).map(e => e.x.gr)), n: h }, { name: hiName, gr: med(a.slice(a.length - h).map(e => e.x.gr)), n: h }];
    };
    out.conds = [
      ...halves(x => aggrOf(x.sty.u) - aggrOf(x.sty.o), 'your attacking games', 'your quieter games'),
      ...halves(x => { const s = x.sty; const n = s.u.sharpN + s.o.sharpN; return n >= 20 ? (s.u.sharp + s.o.sharp) / n : null; }, 'sharp games', 'calm games'),
    ];
    const best = out.conds.slice().sort((a, b) => b.gr - a.gr)[0] || null;
    out.best = best;
    const base = Math.max(out.level, out.now ? out.now.elo : 0);
    let t = r50((out.p75 + out.fix + (best ? best.gr : out.p75)) / 3);
    t = Math.max(t, r50(out.level + 50), r50(base + 50));
    t = Math.min(t, r50(out.level + 500), 3000);
    // your real rating is well above how your games rate (fast games run at lower accuracy): aim a bit above it
    if (out.now && t < out.now.elo + 50) { t = Math.min(3000, r50(out.now.elo + 100)); out.offScale = true; }
    out.target = Math.max(100, t);
    // accuracy in your typical games, and in your games rated at the target or higher (3+ games)
    const accNear = a => a.length >= 3 ? med(a.map(x => x.acc)) : null;
    out.accNow = accNear(gs.filter(x => Math.abs(x.gr - out.level) <= 150)) ?? med(gs.map(x => x.acc));
    out.accTarget = accNear(gs.filter(x => x.gr >= out.target));
    const at = gs.filter(x => x.gr >= out.target);
    const bpg = a => a.length ? a.reduce((s2, x) => s2 + x.moves.filter(m => m.cls === 'blunder').length, 0) / a.length : null;
    out.blunders = { all: bpg(gs), atTarget: at.length >= 3 ? bpg(at) : null, nAt: at.length };
    return out;
  }

  // Ratings by area: the median of each area's game ratings (games with enough moves in it), next to your
  // typical level and your opponents' in the same games. weak / strong: the lowest and highest area with
  // 3+ games, when they differ from your level by 50 or more.
  function areas(g, P) {
    const med = a => { const v = a.filter(x => x != null).sort((p, q) => p - q); return v.length ? v[v.length >> 1] : null; };
    const level = P && P.level != null ? P.level : null;
    const list = Core.AREAS.map(k => {
      const gs = g.filter(x => x.ar && x.ar[k] != null);
      const r = gs.length >= 3 ? med(gs.map(x => x.ar[k])) : null;
      const op = gs.filter(x => x.oar && x.oar[k] != null);
      return { k, name: Core.AREA_NAME[k], n: gs.length, r, opp: op.length >= 3 ? med(op.map(x => x.oar[k])) : null,
        diff: r != null && level != null ? r - level : null };
    });
    const rated = list.filter(a => a.r != null).sort((a, b) => a.r - b.r);
    const out = { level, list, weak: null, strong: null };
    if (rated.length >= 2 && level != null) {
      if (rated[0].diff <= -50) out.weak = rated[0].k;
      if (rated[rated.length - 1].diff >= 50) out.strong = rated[rated.length - 1].k;
    }
    return out;
  }

  // Progress over time: the games split into months (weeks when they span under 90 days), each with its
  // own score, accuracy and skill scores. Periods with fewer than 5 games are left out; at most 12 shown.
  function progress(games) {
    const g = games.filter(x => x && x.ts > 0);
    if (g.length < 10) return null;
    const ts = g.map(x => x.ts).sort((a, b) => a - b), span = (ts[ts.length - 1] - ts[0]) / 864e5;
    const unit = span >= 90 ? 'month' : 'week', p2 = n => String(n).padStart(2, '0');
    const keyOf = t => { // months, or weeks starting on Monday, in Eastern Time
      const d = Core.etParts(t);
      if (unit === 'month') return d.y + '-' + p2(d.m);
      return Core.dayStr(Core.etDay(t) - (d.wd + 6) % 7);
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


  // ---------- practice bots: a player's persona ----------
  // A bot that plays like someone: their own opening moves (as often as they played them), then, out of
  // their book, mistakes of the sizes they make. Pure: the page supplies the games and the engine scores.
  const BOT_BOOK_PLY = 30; // their moves in the first 15 moves form the book
  const fenKey = fen => fen.split(' ').slice(0, 4).join(' ');
  // lines: [{color (the player's), fens, uci}] -> {fenKey: [[uci, n], ...]} (most played first)
  function botBook(lines) {
    const B = {};
    for (const L of lines) {
      if (!L || !L.color || !L.fens || !L.uci) continue;
      for (let i = 0; i < Math.min(BOT_BOOK_PLY, L.uci.length); i++) {
        if (L.fens[i].split(' ')[1] !== L.color) continue;
        const k = fenKey(L.fens[i]), m = (B[k] = B[k] || {});
        m[L.uci[i]] = (m[L.uci[i]] || 0) + 1;
      }
    }
    const out = {};
    for (const k in B) out[k] = Object.entries(B[k]).sort((a, b) => b[1] - a[1]);
    return out;
  }
  const BIN = [['best', 1], ['excellent', 3], ['good', 6], ['inaccuracy', 9], ['mistake', 20], ['blunder', 101]];
  // sums: Profile.summarize() outputs of analyzed games (the player's side); lines: as botBook (all games)
  function persona(sums, lines, meta = {}) {
    const g = sums.filter(Boolean), PH = ['opening', 'middlegame', 'endgame'];
    const loss = { opening: [], middlegame: [], endgame: [] }, lossLow = [];
    for (const x of g) for (const m of x.moves) {
      if (m.cls === 'book' || m.forced || m.loss == null || !loss[m.phase]) continue;
      const v = Math.round(Math.max(0, m.loss) * 10) / 10;
      loss[m.phase].push(v);
      if (m.low) lossLow.push(v); // played with under 10% of the clock left
    }
    // their usual time control ("base+increment" in seconds; daily games left out)
    const tcs = {};
    for (const x of g) { const b = baseTime(x.tc); if (b) { const k = b + '+' + (incTime(x.tc) || 0); tcs[k] = (tcs[k] || 0) + 1; } }
    const tc = Object.keys(tcs).sort((a, b) => tcs[b] - tcs[a])[0] || null;
    const rates = {};
    for (const ph of PH) {
      const a = loss[ph], r = { moves: a.length };
      BIN.forEach(([k, hi], j) => { const lo = j ? BIN[j - 1][1] : -1; r[k] = a.length ? a.filter(v => v >= lo && v < hi).length / a.length : 0; });
      rates[ph] = r;
    }
    const med = a => { const v = a.filter(x => x != null && isFinite(x)).sort((p, q) => p - q); return v.length ? v[v.length >> 1] : null; };
    const st = style(g), sp = k => { const s = st.spectra && st.spectra.find(x => x.k === k); return s ? s.v : 50; };
    const all = [].concat(loss.opening, loss.middlegame, loss.endgame);
    return {
      v: 1, name: meta.name || '', site: meta.site || '', built: meta.built || 0,
      n: lines.length, na: g.length, moves: all.length,
      elo: med(g.map(x => +x.elo || null)), acc: med(g.map(x => x.acc)), gr: med(g.map(x => x.gr)),
      perHundred: { blunders: all.length ? all.filter(v => v >= 20).length / all.length * 100 : 0, mistakes: all.length ? all.filter(v => v >= 9 && v < 20).length / all.length * 100 : 0 },
      aggr: sp('aggr'), trade: sp('trade'), styled: !!st.spectra,
      loss, lossLow, tc, rates, book: botBook(lines),
    };
  }
  // The persona's book move here, or null. rnd() in [0, 1).
  function botBookMove(P, fen, legal, rnd = Math.random) {
    const e = P.book && P.book[fenKey(fen)];
    if (!e) return null;
    const ok = e.filter(([u]) => legal.includes(u)), tot = ok.reduce((t, [, n]) => t + n, 0);
    let r = rnd() * tot;
    for (const [u, n] of ok) { if ((r -= n) < 0) return u; }
    return null;
  }
  // Pick a move like the persona: draw a loss (in win-chance points) from the losses they made in this
  // phase, take the moves whose loss is closest to it, and choose among those by their style (checks and
  // captures for an aggressive player, even trades for one who trades) and by eval.
  // cands: [{uci, loss (points behind the best move), cpl (centipawns behind, capped), chk, cap, trade}]
  // low: the bot is in time trouble, so it errs like they did with under 10% of their clock (15+ such moves).
  function botPick(P, cands, phase, rnd = Math.random, low = false) {
    if (!cands.length) return null;
    let pool = (P.loss && P.loss[phase]) || [];
    if (pool.length < 30) pool = [].concat(P.loss.opening, P.loss.middlegame, P.loss.endgame);
    if (low && P.lossLow && P.lossLow.length >= 15) pool = P.lossLow;
    const target = pool.length ? pool[Math.floor(rnd() * pool.length)] : 0;
    const dist = c => Math.abs(c.loss - target), dmin = Math.min(...cands.map(dist));
    const tol = Math.max(dmin, 1.5, target * 0.35) + 1e-9;
    const near = cands.filter(c => dist(c) <= tol);
    const a = ((P.aggr == null ? 50 : P.aggr) - 50) / 50, t = ((P.trade == null ? 50 : P.trade) - 50) / 50;
    const lmin = Math.min(...near.map(c => c.cpl || 0));
    const w = near.map(c => Math.max(0.05, 1 + 0.8 * a * ((c.chk || c.cap) ? 1 : 0) + 0.8 * t * (c.trade ? 1 : 0)) * Math.exp(-((c.cpl || 0) - lmin) / 120));
    let r = rnd() * w.reduce((x, y) => x + y, 0);
    for (let i = 0; i < near.length; i++) { if ((r -= w[i]) < 0) return near[i].uci; }
    return near[near.length - 1].uci;
  }



  // Why the losses were lost, over a report's summaries: each loss's `why` grouped by reason, biggest first,
  // with advice, the trainer module that drills it, how many came in time trouble, by phase, and examples.
  const REASONS = {
    hang: { t: 'Left a piece hanging', d: 'A move left a piece unprotected or lost material to a simple capture. Before every move, check what your opponent can capture or check after it.', mod: 'threat' },
    fork: { t: 'Walked into a fork', d: 'A move let a knight, pawn or queen attack two of your pieces at once. Watch for squares where an enemy piece would hit two targets, especially knight jumps.', mod: 'threat' },
    pin: { t: 'Walked into a pin', d: 'A move let your opponent pin a piece to your king or queen. Keep the king and queen off open lines with an enemy bishop, rook or queen.', mod: 'threat' },
    mate: { t: 'Missed a mating threat', d: 'A move allowed a checkmate or a forced mating attack. Look at every check your opponent has, and keep defenders near your king.', mod: 'threat' },
    miss: { t: 'Missed a win', d: 'Your opponent blundered and you did not punish it, then the game turned against you. After each of their moves, ask what it left loose.', mod: 'tactics' },
    quiet: { t: 'A positional error', d: 'No material went at once, but a move gave away the position: a weakened king, a bad trade, a lost square. Ask what your worst piece is and improve it.', mod: 'mistakes' },
    time: { t: 'Lost on time in a playable position', d: 'The position was still fine when the clock ran out. Spend less time early on, and play simple, safe moves when the clock is low.', mod: null },
    opening: { t: 'Came out of the opening lost', d: 'You were already clearly worse by move 12, without a single big blunder. Drilling your openings fixes this fastest.', mod: 'opening' },
    slip: { t: 'Slowly outplayed', d: 'No single move lost the game: small errors added up. Long, calm games and endgame practice help here.', mod: 'endgame' },
  };
  function lossReasons(sums) {
    const L = sums.filter(s => s && s.result === 'loss' && s.why);
    const by = new Map();
    for (const s of L) {
      const k = s.why.kind, e = by.get(k) || { kind: k, ...REASONS[k], n: 0, low: 0, phases: { opening: 0, middlegame: 0, endgame: 0 }, games: [] };
      e.n++; if (s.why.low) e.low++; if (s.why.phase) e.phases[s.why.phase]++;
      e.games.push({ id: s.id, ts: s.ts, date: s.date, opp: s.opp, i: s.why.i, san: s.why.san || null, num: s.why.num || null, low: !!s.why.low });
      by.set(k, e);
    }
    const reasons = [...by.values()].sort((a, b) => b.n - a.n).map(e => ({ ...e, share: e.n / L.length, games: e.games.sort((a, b) => (b.ts || 0) - (a.ts || 0)) }));
    const tactic = reasons.filter(r => ['hang', 'fork', 'pin', 'mate'].includes(r.kind)).reduce((t, r) => t + r.n, 0);
    const low = L.filter(s => s.why.low).length;
    return { n: L.length, reasons, tactic, low, losses: sums.filter(s => s && s.result === 'loss').length };
  }

  // ---------- explaining one game ----------
  // explainGame(game, positions, res, color, Chess) -> {story, phases, turn, moments, habits, opp} for the review's
  // "Explain this game" card: plain sentences built from the engine's numbers (no guessing): where it turned,
  // why each big error lost (what it allowed: the opponent's best reply, its theme and the material it wins) or
  // what a miss passed up, the better move with its line, and how the opponent played this game.
  const MAT = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  function matOf(fen, c) { let t = 0; for (const ch of fen.split(' ')[0]) { const v = MAT[ch.toLowerCase()]; if (v) t += (ch === ch.toUpperCase()) === (c === 'w') ? v : -v; } return t; }
  const moveNum = fen => { const f = fen.split(' '); return f[5] + (f[1] === 'w' ? '.' : '...'); };
  function sanLine(Chess, fen, ucis, n) {
    const b = new Chess(fen), out = [];
    for (const u of (ucis || []).slice(0, n)) { let m; try { m = b.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); } catch { break; } if (!m) break; out.push({ san: m.san, fen: b.fen() }); }
    // numbered text: "15.Nxf7+ Kxf7 16.Qh5+"
    const c0 = new Chess(fen); let txt = '';
    out.forEach((m, k) => { const f = c0.fen().split(' '); txt += (f[1] === 'w' ? f[5] + '.' : k === 0 ? f[5] + '...' : '') + m.san + ' '; c0.move(m.san); });
    return { sans: out.map(m => m.san), text: txt.trim(), end: out.length ? out[out.length - 1].fen : fen };
  }
  const pts = n => n >= 9 ? 'about a queen' : n >= 5 ? 'about a rook' : n >= 3 ? 'about a piece' : n >= 2 ? 'two pawns' : 'a pawn';
  const MOTIF_TXT = { fork: 'a fork', pin: 'a pin', free: 'which wins material for free', mate: 'checkmate' };
  const PNAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
  const evTxt = (ev, c) => { const s = Core.subj(ev, c); if (s.mate) return s.v > 0 ? `you mate in ${s.v}` : `you get mated in ${-s.v}`; const v = s.v / 100; return Math.abs(v) < 0.4 ? 'about equal' : `${v > 0 ? '+' : ''}${v.toFixed(1)} for you`; };

  // Why move i (by color) went wrong, from the engine's numbers: {kind: mate|fork|pin|hang|quiet|miss, why (a
  // sentence), better {san, line, why}, reply {san, num, line, motif, punished}}. r (optional) = the move's
  // classification ({cls, before, after}); without it a move counts as a miss when the opponent's move just
  // before lost 10%+ and the position before this move was 65%+.
  function whyOf(game, positions, i, color, Chess, r) {
    Chess = Chess || Core.chessClass();
    const fen = game.fens[i], P = positions[i], Q = positions[i + 1], mv = game.moves[i];
    if (!P || !P.best || !mv) return null;
    const wp = k => Core.epFor(positions[k] && positions[k].ev, color) * 100;
    const before = r ? r.before : wp(i), after = r ? r.after : wp(i + 1);
    const best = sanLine(Chess, fen, P.best.pv && P.best.pv.length ? P.best.pv : [P.best.uci], 6);
    const bmo = Core.motifOf(fen, P.best.uci), bGain = matOf(best.end, color) - matOf(fen, color);
    const bs = Core.subj(P.best.ev, color);
    const better = { san: best.sans[0] || P.best.uci, line: best.text,
      why: bs.mate && bs.v > 0 ? `It mates in ${bs.v}.` : bmo && bmo.motif === 'fork' ? `It is a fork${bGain >= 2 ? ` and wins ${pts(bGain)}` : ''}.` : bmo && bmo.motif === 'pin' ? `It pins your opponent's ${PNAME[bmo.pinned] || 'piece'}${bGain >= 2 ? ` and wins ${pts(bGain)}` : ''}.` : bmo && bmo.motif === 'free' ? `It wins ${PNAME[bmo.won] ? 'a ' + PNAME[bmo.won] : 'material'} for free.` : bGain >= 2 ? `The line wins ${pts(bGain)}.` : `It keeps the position ${evTxt(P.best.ev, color)}.` };
    const prevLoss = i >= 1 && positions[i - 1] ? (Core.epFor(positions[i - 1].ev, color === 'w' ? 'b' : 'w') - Core.epFor(positions[i].ev, color === 'w' ? 'b' : 'w')) * 100 : 0;
    const miss = r ? r.cls === 'miss' : prevLoss >= 10 && before >= 65 && after < 60;
    if (miss) {
      const prev = game.moves[i - 1];
      return { kind: 'miss', better, why: `Your opponent's ${prev ? moveNum(game.fens[i - 1]) + prev.san : 'last move'} was a mistake, and ${better.san} punished it. ${mv.san} let them off the hook (your win chance went from ${Math.round(before)}% to ${Math.round(after)}%).` };
    }
    if (!Q || !Q.best || i + 1 >= game.fens.length) return { kind: 'quiet', better, why: `It lost ${Math.round(before - after)}% win chance.` };
    const rl = sanLine(Chess, game.fens[i + 1], Q.best.pv && Q.best.pv.length ? Q.best.pv : [Q.best.uci], 6);
    const rmo = Core.motifOf(game.fens[i + 1], Q.best.uci), loss = matOf(game.fens[i + 1], color) - matOf(rl.end, color);
    const qs = Core.subj(Q.ev, color), reply = rl.sans[0] || Q.best.uci, rnum = moveNum(game.fens[i + 1]);
    const played = game.moves[i + 1], punished = played ? (played.from + played.to + (played.promotion || '')) === Q.best.uci : null;
    let why, kind;
    if (qs.mate && qs.v < 0) { why = qs.v === -1 ? `It allows mate in one: ${rl.text}.` : `It allows a forced mate in ${-qs.v}: ${rl.text}.`; kind = 'mate'; }
    else if (rmo && rmo.motif === 'mate') { why = `It allows ${rnum}${reply}, checkmate.`; kind = 'mate'; }
    else if (rmo && rmo.motif === 'fork') { why = `It allows ${rnum}${reply}, a fork${loss >= 1 ? ` that wins ${pts(loss)}` : ''}: ${rl.text}.`; kind = 'fork'; }
    else if (rmo && rmo.motif === 'pin') { why = `It allows ${rnum}${reply}, pinning your ${PNAME[rmo.pinned] || 'piece'}${loss >= 1 ? `, and you lose ${pts(loss)}` : ''}: ${rl.text}.`; kind = 'pin'; }
    else if (rmo && rmo.motif === 'free') { why = `It leaves your ${PNAME[rmo.won] || 'piece'} unprotected: ${rnum}${reply} takes it.`; kind = 'hang'; }
    else if (loss >= 2) { why = `After ${rnum}${reply} you lose ${pts(loss)}: ${rl.text}.`; kind = 'hang'; }
    else { why = `No material goes, but your position gets worse (${Math.round(before)}% to ${Math.round(after)}% win chance). Their best reply is ${rnum}${reply}: ${rl.text}.`; kind = 'quiet'; }
    if (punished === false && played) why += ` Your opponent missed it and played ${rnum}${played.san}.`;
    else if (punished) why += ' Your opponent found it.';
    return { kind, why, better, reply: { san: reply, num: rnum, line: rl.text, motif: rmo && rmo.motif, punished } };
  }

  // The game as an annotated PGN: review labels as NAGs, the eval after every move ([%eval]), and for every
  // mistake, miss and blunder (both sides) a comment with why it went wrong and the better line as a variation.
  const NAG = { brilliant: '$3', great: '$1', inaccuracy: '$6', mistake: '$2', miss: '$2', blunder: '$4' };
  function annotatePgn(game, positions, res, color, Chess) {
    Chess = Chess || Core.chessClass();
    const h = { ...(game.headers || {}) }; h.Annotator = 'Chess Coach (Stockfish)';
    const evs = ev => !ev ? null : ev.mate !== undefined ? (ev.mate === 0 ? null : '#' + ev.mate) : (ev.cp / 100).toFixed(2);
    const esc = t => String(t).replace(/[{}]/g, '');
    let out = Object.entries(h).map(([k, v]) => `[${k} "${String(v).replace(/"/g, "'")}"]`).join('\n') + '\n\n', need = true;
    game.moves.forEach((mv, i) => {
      const f = game.fens[i].split(' '), r = res[i] || {}, white = f[1] === 'w';
      out += white ? `${f[5]}. ` : need ? `${f[5]}... ` : '';
      out += mv.san + (NAG[r.cls] ? ' ' + NAG[r.cls] : '');
      need = false;
      const parts = [], e = evs(positions[i + 1] && positions[i + 1].ev);
      if (e) parts.push(`[%eval ${e}]`);
      let vari = '';
      if (['mistake', 'miss', 'blunder'].includes(r.cls) && positions[i] && positions[i].best) {
        const W = whyOf(game, positions, i, r.color || (white ? 'w' : 'b'), Chess, r);
        if (W) {
          const label = r.cls[0].toUpperCase() + r.cls.slice(1), mine = (r.color || (white ? 'w' : 'b')) === color;
          parts.push(mine ? `${label}. ${W.why.replace(/^It /, mv.san + ' ')} Better was ${W.better.san}. ${W.better.why}` : `${label} by your opponent. Better was ${W.better.san}.`);
          if (W.better.line) vari = ` (${W.better.line})`;
        }
      }
      if (parts.length) { out += ` {${esc(parts.join(' '))}}`; need = true; }
      if (vari) { out += vari; need = true; }
      out += ' ';
    });
    return out + (h.Result || '*') + '\n';
  }
  // The turning point of a game for color: the costliest move (10%+ lost) after which they never got back to 50%.
  function turnOf(positions, res, color) {
    let turn = null;
    res.forEach((r, i) => {
      if (r.color !== color || r.loss < 10) return;
      const back = positions.slice(i + 2).some(p => p && Core.epFor(p.ev, color) * 100 >= 50);
      if (!back && (!turn || r.loss > turn.loss)) turn = { i, loss: r.loss, before: r.before, after: r.after };
    });
    return turn;
  }
  function explainGame(game, positions, res, color, Chess) {
    const opp = color === 'w' ? 'b' : 'w', h = game.headers || {}, n = game.moves.length;
    const wp = i => Core.epFor(positions[i] && positions[i].ev, color) * 100;
    const R = h.Result || '*', result = R === '1/2-1/2' ? 'draw' : R === '1-0' ? (color === 'w' ? 'win' : 'loss') : R === '0-1' ? (color === 'b' ? 'win' : 'loss') : null;
    const term = h.Termination || '', last = game.moves[n - 1];
    const end = last && last.san.endsWith('#') ? 'checkmate' : /time/i.test(term) ? 'time' : /resign/i.test(term) ? 'resignation' : /agree|repetition|stalemate|insufficient|50/i.test(term) ? 'draw' : '';
    // per phase: accuracy and errors for both sides
    const ph = {};
    for (const side of [color, opp]) for (const k of ['opening', 'middlegame', 'endgame']) ph[side + k] = { n: 0, acc: 0, err: 0, bl: 0 };
    res.forEach((r, i) => {
      if (r.cls === 'book' || r.forced) return;
      const e = ph[r.color + phaseOf(game.fens[i])]; e.n++; e.acc += r.acc;
      if (['mistake', 'blunder', 'miss'].includes(r.cls)) e.err++;
      if (r.cls === 'blunder') e.bl++;
    });
    const phases = ['opening', 'middlegame', 'endgame'].map(k => { const f = e => ({ n: e.n, acc: e.n ? e.acc / e.n : null, err: e.err, bl: e.bl }); return { ph: k, me: f(ph[color + k]), opp: f(ph[opp + k]) }; }).filter(x => x.me.n || x.opp.n);
    // the turning point: your costliest move after which you never got back to 50%
    const t0 = turnOf(positions, res, color);
    const turn = t0 && { i: t0.i, san: game.moves[t0.i].san, num: moveNum(game.fens[t0.i]), loss: t0.loss, before: wp(t0.i), after: wp(t0.i + 1) };
    // key moments: your mistakes, blunders and misses, the five costliest, in game order
    const pick = res.map((r, i) => ({ r, i })).filter(x => x.r.color === color && ['mistake', 'blunder', 'miss'].includes(x.r.cls) && positions[x.i] && positions[x.i].best)
      .sort((a, b) => b.r.loss - a.r.loss).slice(0, 5).sort((a, b) => a.i - b.i);
    const kinds = { hang: 0, tactic: 0, mate: 0, miss: 0, quiet: 0 };
    const moments = pick.map(({ r, i }) => {
      const W = whyOf(game, positions, i, color, Chess, r);
      if (!W) return null;
      kinds[W.kind === 'fork' || W.kind === 'pin' ? 'tactic' : W.kind]++;
      return { i, num: moveNum(game.fens[i]), san: game.moves[i].san, cls: r.cls, loss: r.loss, before: r.before, after: r.after, kind: W.kind === 'miss' ? 'miss' : 'error', reason: W.kind, why: W.why, better: W.better, reply: W.reply };
    }).filter(Boolean);
    // habits: what the errors have in common
    const habits = [];
    if (kinds.hang + kinds.tactic + kinds.mate >= 2) habits.push(`${kinds.hang + kinds.tactic + kinds.mate} of your errors gave your opponent a tactic or a free piece. Before each move, look at every check and capture your opponent would have after it.`);
    else if (kinds.hang + kinds.tactic + kinds.mate === 1) habits.push('One error left a tactic or a free piece. A quick blunder check (their checks and captures after your move) catches most of these.');
    if (kinds.miss >= 1) habits.push(`You missed ${kinds.miss === 1 ? 'a chance' : kinds.miss + ' chances'} to punish your opponent's mistakes. After their move, ask what it changed: what is now loose, what can be attacked.`);
    if (kinds.quiet >= 2) habits.push('Some errors lost no material but made your position worse. Look for the move that improves your worst-placed piece, and avoid moves that weaken your king or leave weak squares.');
    // the opening and the story
    const firstOut = res.findIndex((r, i) => r.color === color && r.cls !== 'book' && !r.forced);
    const story = [];
    if (firstOut >= 0) story.push(`You left the opening book on ${moveNum(game.fens[firstOut])}${game.moves[firstOut].san}.`);
    if (n >= 24 && positions[24]) story.push(`After 12 moves the position was ${evTxt(positions[24].ev, color)}.`);
    if (turn) story.push(`The game turned on ${turn.num}${turn.san}: your win chance fell from ${Math.round(turn.before)}% to ${Math.round(turn.after)}% and never came back above 50%.`);
    else if (result === 'loss') story.push('There was no single turning point: the position slipped away over several moves.');
    const totErr = phases.reduce((t, x) => t + x.me.err, 0), worst = phases.slice().sort((a, b) => b.me.err - a.me.err)[0];
    if (worst && totErr >= 2 && worst.me.err > totErr / 2) story.push(`Most of your errors came in the ${worst.ph} (${worst.me.err} of ${totErr}).`);
    else if (totErr >= 2) story.push(`Your ${totErr} errors were spread over the game.`);
    if (end) story.push(result === 'win' ? `You won by ${end}.` : result === 'loss' ? `You lost by ${end}.` : end === 'draw' ? 'The game was drawn.' : '');
    // how the opponent played this game
    const oppRes = res.filter(r => r.color === opp && r.cls !== 'book' && !r.forced);
    const rates = {};
    for (const x of phases) rates[x.ph] = { moves: x.opp.n, err: x.opp.err, bl: x.opp.bl };
    return { result, end, story: story.filter(Boolean), phases, turn, moments, habits, kinds,
      opp: { name: color === 'w' ? h.Black : h.White, moves: oppRes.length, acc: oppRes.length ? oppRes.reduce((t, r) => t + r.acc, 0) / oppRes.length : null, rates } };
  }
  // How to beat an opponent, from whatever is known about them. o: {name, rates: {opening|middlegame|endgame:
  // {moves, err (mistakes + blunders + misses), bl}}, aggr, trade, styled (spectra known), lowWorse (they err more
  // in time trouble), timeLoss, mateLoss (shares of their losses), short/long ({n, score}), source}
  // -> [{t, d}] (a title and a sentence each), most useful first.
  function beatTips(o) {
    const out = [], nm = o.name || 'They';
    const R = o.rates || {}, rate = k => R[k] && R[k].moves >= 8 ? (R[k].err / R[k].moves) * 100 : null;
    const ph = ['opening', 'middlegame', 'endgame'].map(k => [k, rate(k)]).filter(x => x[1] != null).sort((a, b) => b[1] - a[1]);
    if (ph.length >= 2 && ph[0][1] >= ph[ph.length - 1][1] + 2) {
      const [k, v] = ph[0];
      out.push({ t: `Weakest in the ${k}`, d: k === 'endgame' ? `${nm} makes ${v.toFixed(1)} errors per 100 moves in endgames. Trade pieces when it is safe and take the game there.`
        : k === 'opening' ? `${nm} makes ${v.toFixed(1)} errors per 100 moves in the opening. Play sharp, principled openings and punish loose moves early.`
        : `${nm} makes ${v.toFixed(1)} errors per 100 moves in the middlegame. Keep pieces on and the position complicated instead of trading down.` });
    }
    if (o.lowWorse) out.push({ t: 'Cracks under time pressure', d: `${nm} errs more with little time left. Play at a steady pace yourself and keep the position complicated as the clocks run down.` });
    if (o.timeLoss >= 0.3) out.push({ t: 'Loses on time', d: `${Math.round(o.timeLoss * 100)}% of ${nm}'s losses are on time. Don't rush into simplifications: a long, tense game favours you.` });
    if (o.mateLoss >= 0.35) out.push({ t: 'King safety', d: `${Math.round(o.mateLoss * 100)}% of ${nm}'s losses end in checkmate. Aim your pieces at their king and look for attacking chances.` });
    if (o.styled && o.aggr >= 62) out.push({ t: 'Aggressive player', d: `${nm} likes to attack. Castle early, keep pawns in front of your king, trade off their most active attacker and wait for the attack to overreach.` });
    else if (o.styled && o.aggr <= 38) out.push({ t: 'Solid, passive player', d: `${nm} rarely attacks. Take space, build up calmly and start the play yourself: they tend to wait.` });
    if (o.styled && o.trade >= 62) out.push({ t: 'Likes to trade', d: `${nm} trades pieces often. If you are the better tactician, avoid swaps and keep tension; when you are ahead, their trades help you.` });
    else if (o.styled && o.trade <= 38) out.push({ t: 'Avoids trades', d: `${nm} keeps pieces on. Offering trades when you are ahead, or when their pieces are better, pushes them out of their comfort zone.` });
    if (o.short && o.long && o.short.n >= 5 && o.long.n >= 5) {
      const d = o.long.score - o.short.score;
      if (d <= -0.15) out.push({ t: 'Fades in long games', d: `${nm} scores ${Math.round(o.long.score * 100)}% in games of 40+ moves but ${Math.round(o.short.score * 100)}% in short ones. Avoid early risks and play for a long game.` });
      else if (d >= 0.15) out.push({ t: 'Dangerous in long games', d: `${nm} scores ${Math.round(o.long.score * 100)}% in games of 40+ moves but only ${Math.round(o.short.score * 100)}% in short ones. Look for an early fight and tactics.` });
    }
    return out;
  }

  return { phaseOf, clocks, baseTime, incTime, pawns, endgameType, openingName, openingFamily, summarize, aggregate, style, strength, areas, progress, takeaways, skills, coach, SKILL, botBook, persona, botBookMove, botPick, BIN, explainGame, beatTips, matOf, whyOf, turnOf, lossReasons, REASONS, annotatePgn };
})();
if (typeof module !== 'undefined') module.exports = Profile;
