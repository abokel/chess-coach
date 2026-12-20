// Analyze a PGN with native Stockfish and save positions as a test fixture.
// Run: node tests/analyze.mjs game.pgn 18 tests/fixtures/game_d18.json
// Finds Stockfish via the STOCKFISH env var, else the copy the program downloaded (dist/Chess Coach/engine).
import { spawn } from 'child_process';
import { createRequire } from 'module';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { Chess } = await import(path.join(root, 'vendor/chess.js'));
globalThis.Core = require(path.join(root, 'src/core.js'));
globalThis.makeDriver = require(path.join(root, 'src/driver.js'));
const G = require(path.join(root, 'src/game.js'));
const [pgnFile, depthArg, out] = process.argv.slice(2);
if (!pgnFile || !out) { console.log('usage: node tests/analyze.mjs game.pgn [depth] out.json'); process.exit(1); }
let engine = process.env.STOCKFISH;
const saved = path.join(root, 'dist/Chess Coach/engine/engine.json');
if (!engine && fs.existsSync(saved)) engine = JSON.parse(fs.readFileSync(saved, 'utf8')).path;
if (!engine) { console.log('Set STOCKFISH to your Stockfish binary, or run the built program once so it downloads one.'); process.exit(1); }
const n = Math.max(1, os.cpus().length);
const drivers = [];
for (let k = 0; k < n; k++) {
  const p = spawn(engine); let buf = '';
  const d = makeDriver(c => p.stdin.write(c + '\n')); d.proc = p;
  p.stdout.on('data', x => { buf += x; let i; while ((i = buf.indexOf('\n')) >= 0) { d.line(buf.slice(0, i).trim()); buf = buf.slice(i + 1); } });
  await d.init(); drivers.push(d);
}
const pgn = fs.readFileSync(pgnFile, 'utf8');
const g = G.prepareGame(pgn, Chess);
const pos = new Array(g.moves.length + 1);
const t0 = Date.now();
await G.runPool(drivers, g, [...pos.keys()], +(depthArg || 18), (i, p) => { pos[i] = p; });
fs.writeFileSync(out, JSON.stringify({ pgn, pos }));
console.log(`saved ${out} (${g.moves.length} moves, ${((Date.now() - t0) / 1000).toFixed(0)}s, ${n} engines)`);
drivers.forEach(d => d.proc.stdin.write('quit\n'));
