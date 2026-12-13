/** Joue des carrières entières : node tools/sim.ts 100 */
import { ETAGES, niveau } from '../src/core/donnees.ts';
import { defaites, nouvellePartie, tirerIdentite, victoires } from '../src/core/partie.ts';
import { carriere, type Robot } from '../src/core/robots.ts';
const N = Number(process.argv[2] ?? 60);
const med = (l: number[]) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)];
for (const r of ['hasard', 'prudent', 'malin'] as Robot[]) {
  const ps = Array.from({ length: N }, (_, i) => carriere(nouvellePartie(i * 7919, tirerIdentite({ s: i * 31 + 5 })), r));
  const n = ps.map((p) => p.carriere.length), bel = ps.map((p) => p.ceintures.length);
  const tous = ps.flatMap((p) => p.carriere);
  console.log(`\n${r} — combats médiane ${med(n)} (${Math.min(...n)}–${Math.max(...n)}) | niveau max médian ${med(ps.map((p) => p.niveauMax))} | victoires ${((100 * tous.filter((l) => l.issue === 'V').length) / tous.length).toFixed(0)} %`);
  console.log('  ceintures 0..4+ :', [0, 1, 2, 3, 4].map((k) => `${((100 * bel.filter((b) => (k === 4 ? b >= 4 : b === k)).length) / N).toFixed(0)} %`).join('  '));
  console.log('  niveau au combat 5/10/15/20/25/30 moi/lui :', [0, 5, 10, 15, 20, 25, 30, 40].map((k) => { const l = ps.map((p) => p.carriere[k]).filter(Boolean); return `${med(l.map((x) => x.moi))}/${med(l.map((x) => x.niveau))}`; }).join('  '));
  console.log('  ceintures au combat :', [1, 2, 3, 4].map((c) => med(ps.map((p) => { let n = 0; return p.carriere.findIndex((l) => l.titre && l.issue === 'V' && ++n === c) + 1; }).filter((x) => x > 0))).join(' '));
  const m = new Map<string, number>(); for (const l of tous) { const k = l.methode.split(' ')[0]; m.set(k, (m.get(k) ?? 0) + 1); }
  console.log('  fins :', [...m].map(([k, v]) => `${k} ${((100 * v) / tous.length).toFixed(0)} %`).join('  '));
  console.log('  exemples :', ps.slice(0, 8).map((p) => `${victoires(p)}-${defaites(p)} ${ETAGES[p.etage][p.org].nom} (${p.ceintures.length}c, niv ${niveau(p.stats)}, ${p.argent} €)`).join(' | '));
}
// Un bilan équilibré ne doit pas mener en haut : étage atteint selon la part de victoires.
{
  const haut = new Map<string, number[]>();
  for (let i = 0; i < N * 2; i++) {
    const p = carriere(nouvellePartie(i * 104729, tirerIdentite({ s: i })), i % 2 ? 'hasard' : 'malin');
    const part = victoires(p) / p.carriere.length, cle = part < 0.45 ? '< 45 %' : part < 0.55 ? '45–55 %' : part < 0.65 ? '55–65 %' : '> 65 %';
    haut.set(cle, [...(haut.get(cle) ?? []), new Set(p.ceintures.map((c) => c.org)).size]);
  }
  console.log('\nceintures différentes selon la part de victoires :', [...haut].sort().map(([k, v]) => `${k} : ${med(v)} (max ${Math.max(...v)}, ${v.length} carrières)`).join(' | '));
}
