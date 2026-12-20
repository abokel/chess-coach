// Classifier regression test. No engine needed: it uses saved Stockfish analyses in tests/fixtures.
// Run: node tests/test_classify.mjs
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
const fx = f => path.join(here, 'fixtures', f);
let failed = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) failed++; };

// 1. Agreement with a real chess.com Game Review
{
  const ref = JSON.parse(fs.readFileSync(fx('game1_chesscom.json'), 'utf8'));
  const D = JSON.parse(fs.readFileSync(fx('game1_d18.json'), 'utf8'));
  const g = G.prepareGame(D.pgn, Chess);
  const res = Core.classifyGame(g.moves, D.pos);
  console.log('\nchess.com game: label counts (ours / chess.com)');
  let countErr = 0;
  for (const k of Object.keys(ref.counts.w)) {
    const n = c => res.filter(r => r.color === c && r.cls === k).length;
    countErr += Math.abs(n('w') - ref.counts.w[k]) + Math.abs(n('b') - ref.counts.b[k]);
    console.log(`  ${k.padEnd(11)} W ${n('w')}/${ref.counts.w[k]}   B ${n('b')}/${ref.counts.b[k]}`);
  }
  let hit = 0; const off = [];
  for (const [key, want] of Object.entries(ref.labels)) {
    const [n, c] = key.split('.'); const i = 2 * (n - 1) + (c === 'b' ? 1 : 0);
    if (res[i].cls === want) hit++; else off.push(`${n}${c === 'w' ? '.' : '…'}${g.moves[i].san} ours=${res[i].cls} chess.com=${want}`);
  }
  const acc = Core.gameAccuracy(D.pos, res);
  console.log(`  accuracy W ${acc.w.toFixed(1)}/${ref.accuracy.w}  B ${acc.b.toFixed(1)}/${ref.accuracy.b}`);
  off.forEach(o => console.log('  differs: ' + o));
  check(hit >= 16, `marked moves matching chess.com: ${hit}/${Object.keys(ref.labels).length} (need >= 16)`);
  check(countErr <= 18, `total label-count difference: ${countErr} (need <= 18)`);
  check(Math.abs(acc.w - ref.accuracy.w) <= 3 && Math.abs(acc.b - ref.accuracy.b) <= 3, 'accuracy within 3 points of chess.com for both players');
}

// 2. Famous brilliancies stay Brilliant (Morphy, Opera Game 1858)
{
  const D = JSON.parse(fs.readFileSync(fx('opera_d16.json'), 'utf8'));
  const g = G.prepareGame(D.pgn, Chess);
  const res = Core.classifyGame(g.moves, D.pos);
  const at = san => res[g.moves.findIndex(m => m.san === san)].cls;
  console.log('');
  check(at('Nxb5') === 'brilliant' && at('Rxd7') === 'brilliant' && at('Qb8+') === 'brilliant', 'Opera Game: 10.Nxb5, 13.Rxd7, 16.Qb8+ are Brilliant');
  check(at('Nxd7') === 'blunder', 'Opera Game: 15...Nxd7 is a blunder');
  check(res.slice(0, 7).every(r => r.cls === 'book'), 'Opera Game: opening moves are Book');
}
console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed');
process.exit(failed ? 1 : 0);
