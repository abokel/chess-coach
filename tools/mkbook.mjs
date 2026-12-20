// Rebuild data/openings.json from the lichess chess-openings dataset (CC0).
// Run: git clone https://github.com/lichess-org/chess-openings ../chess-openings
//      node tools/mkbook.mjs ../chess-openings data/openings.json
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const { Chess } = await import(path.join(root, 'vendor/chess.js'));
const [srcDir, outFile] = [process.argv[2] || '../chess-openings', process.argv[3] || path.join(root, 'data/openings.json')];
const fnv = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
const key = fen => { const p = fen.split(' '); return fnv(p[0] + ' ' + p[1]); };
const book = new Set(), names = {};
let lines = 0;
for (const f of 'abcde') {
  const rows = fs.readFileSync(path.join(srcDir, `${f}.tsv`), 'utf8').trim().split('\n').slice(1);
  for (const r of rows) {
    const [eco, name, pgn] = r.split('\t');
    const c = new Chess();
    const sans = pgn.replace(/\d+\.\s*/g, '').trim().split(/\s+/);
    try { for (const s of sans) { c.move(s); book.add(key(c.fen())); } } catch (e) { console.error('bad', name, pgn); continue; }
    const k = key(c.fen());
    if (!names[k] || names[k].length > name.length) names[k] = name;
    lines++;
  }
}
const out = { b: [...book].join(','), n: names };
fs.writeFileSync(outFile, JSON.stringify(out));
console.log('lines', lines, 'positions', book.size, 'named', Object.keys(names).length, 'bytes', fs.statSync(outFile).size);
// sanity
const t = new Chess(); for (const s of ['e4', 'c5', 'Nf3', 'd6']) t.move(s); console.log(names[key(t.fen())]);
