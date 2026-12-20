// Game preparation and per-position analysis helpers.
function prepareGame(pgn, Chess) {
  let text = String(pgn || '').replace(/\r/g, '').replace(/^\uFEFF/, '').trim();
  if (!text) throw new Error('Paste a PGN first.');
  // Several games pasted: keep the first one.
  const parts = text.split(/\n\s*\n(?=\s*\[Event )/);
  if (parts.length > 1) text = parts[0].trim();
  const c = new Chess();
  try { c.loadPgn(text); } catch (e) { throw new Error('Could not read that PGN. ' + (e && e.message ? e.message : '')); }
  const headers = c.getHeaders();
  const moves = c.history({ verbose: true });
  if (!moves.length) throw new Error('That PGN has no moves.');
  const startFen = moves[0].before;
  const end = new Chess(startFen);
  for (const m of moves) end.move(m.san);
  let terminal = null;
  if (end.isCheckmate()) terminal = { mate: 0, winner: end.turn() === 'w' ? 'b' : 'w' };
  else if (end.isDraw()) terminal = { draw: true, cp: 0 };
  const uci = moves.map(m => m.from + m.to + (m.promotion || ''));
  const fens = [startFen, ...moves.map(m => m.after)];
  return { headers, moves, uci, fens, startFen, terminal };
}

function sideToMove(game, i) {
  return game.fens[i].split(' ')[1];
}

// Evaluate position i (0 = start, N = after the last move).
async function evalIndex(drv, game, i, depth) {
  if (i === game.moves.length && game.terminal) return { ev: game.terminal, best: null, second: null, depth: 0 };
  const p = await drv.evalPos(game.startFen, game.uci.slice(0, i), sideToMove(game, i), depth);
  return p || { ev: { cp: 0, draw: true }, best: null, second: null, depth: 0 };
}

// Positions to re-search deeper: both sides of any move whose win % swings by >= 10.
function criticalIndices(game, positions) {
  const res = Core.classifyGame(game.moves, positions);
  const set = new Set();
  res.forEach((r, i) => { if (Math.abs(r.before - r.after) >= 10) { set.add(i); set.add(i + 1); } });
  return [...set].filter(i => positions[i] && positions[i].best).sort((a, b) => a - b);
}

// Run evalIndex over a list of indices with several engines in parallel.
// A pool with a batch method (the program's HTTP engines) takes the whole list in one request.
async function runPool(drivers, game, indices, depth, onDone, isCancelled) {
  if (drivers.batch) return drivers.batch(game, indices, depth, onDone, isCancelled);
  let next = 0;
  await Promise.all(drivers.map(async d => {
    while (next < indices.length && !(isCancelled && isCancelled())) {
      const i = indices[next++];
      const p = await evalIndex(d, game, i, depth);
      if (isCancelled && isCancelled()) return;
      onDone(i, p);
    }
  }));
}
if (typeof module !== 'undefined') module.exports = { prepareGame, evalIndex, criticalIndices, runPool, sideToMove };
