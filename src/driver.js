// Drives a UCI engine through every position of a game. Transport-agnostic.
// send(cmd) writes to the engine; call drv.line(text) for every engine output line.
function makeDriver(send) {
  let waiter = null, cur = null;
  const line = l => {
    if (waiter && waiter.test(l)) { const w = waiter; waiter = null; w.done(l); return; }
    if (cur) {
      const o = Core.parseInfo(l);
      if (o && o.multipv <= 2) cur.lines[o.multipv] = o;
    }
  };
  const until = (re, after) => new Promise(done => { waiter = { test: s => re.test(s), done }; after && after(); });

  async function init() {
    await until(/^uciok/, () => send('uci'));
    send('setoption name MultiPV value 2');
    send('setoption name Hash value 32');
    send('ucinewgame');
    await until(/^readyok/, () => send('isready'));
  }

  // startFen + uciMoves[0..k) defines the position; stm = side to move.
  let chain = Promise.resolve();
  // Searches on one engine are serialized, so a cancelled search can't collide with the next.
  function evalPos(...a) { const p = chain.then(() => evalRaw(...a)); chain = p.catch(() => {}); return p; }
  const idle = () => chain;
  async function evalRaw(startFen, uciMoves, stm, depth) {
    cur = { lines: {} };
    send('position fen ' + startFen + (uciMoves.length ? ' moves ' + uciMoves.join(' ') : ''));
    const bm = await until(/^bestmove/, () => send('go depth ' + depth));
    const L = cur.lines; cur = null;
    const best = bm.split(' ')[1];
    if (!L[1] || best === '(none)') return null;
    const r = { best: { uci: best, ev: Core.toWhite(L[1].ev, stm), pv: L[1].pv } };
    // Guard: if the PV's first move differs from bestmove, trust bestmove with PV1's score.
    r.ev = r.best.ev;
    if (L[2] && L[2].pv[0] && L[2].pv[0] !== best) r.second = { uci: L[2].pv[0], ev: Core.toWhite(L[2].ev, stm), pv: L[2].pv };
    else r.second = null;
    r.depth = L[1].depth;
    return r;
  }

  const stop = () => { send('stop'); };
  return { line, init, evalPos, stop, idle };
}
if (typeof module !== 'undefined') module.exports = makeDriver;
