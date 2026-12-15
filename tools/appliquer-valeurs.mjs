/** Recopie dans cartes.ts les valeurs sorties de calibrer.ts : node tools/appliquer-valeurs.mjs fichier... */
import { readFileSync, writeFileSync } from 'node:fs';
const P = 'src/core/cartes.ts';
let s = readFileSync(P, 'utf8');
const crlf = s.includes('\r\n');
s = s.replace(/\r\n/g, '\n');
for (const f of process.argv.slice(2)) {
  for (const l of readFileSync(f, 'utf8').split('\n')) {
    const m = /^(\w+) ([\d.]+) ([\d.]+) \|/.exec(l);
    if (!m || m[1] === 'garde') continue;
    const re = new RegExp(`(  c\\('${m[1]}', '[^']+', \\d, '\\w+', '\\w+', )[\\d.]+, [\\d.]+,`);
    if (!re.test(s)) { console.log('absent', m[1]); continue; }
    s = s.replace(re, `$1${m[2]}, ${m[3]},`);
  }
}
writeFileSync(P, crlf ? s.replace(/\n/g, '\r\n') : s);
