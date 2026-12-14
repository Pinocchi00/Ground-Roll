/** Joue des carrières entières : node tools/sim.ts [carrières] [robots] */
import { ORGS } from '../src/core/donnees.ts';
import { defaites, nouvellePartie, tirerIdentite, victoires } from '../src/core/partie.ts';
import { carriere, type Robot } from '../src/core/robots.ts';
const N = Number(process.argv[2] ?? 60), qui = (process.argv[3]?.split(',') ?? ['hasard', 'prudent', 'malin', 'expert']) as Robot[];
const tri = (l: number[]): number[] => [...l].sort((a, b) => a - b), med = (l: number[]): number => tri(l)[Math.floor(l.length / 2)] ?? 0;
const pc = (a: number, b: number): string => `${((100 * a) / b).toFixed(0)} %`;
for (const r of qui) {
  const ps = Array.from({ length: N }, (_, i) => carriere(nouvellePartie(i * 7919, tirerIdentite({ s: i * 31 + 5 })), r));
  const n = tri(ps.map((p) => p.carriere.length)), tous = ps.flatMap((p) => p.carriere), q = (x: number): number => n[Math.floor(x * (N - 1))];
  console.log(`\n${r} — combats ${q(0)} / ${q(0.25)} / ${q(0.5)} / ${q(0.75)} / ${q(1)} | niveau max médian ${med(ps.map((p) => p.niveauMax))} (max ${Math.max(...ps.map((p) => p.niveauMax))}) | victoires ${pc(tous.filter((l) => l.issue === 'V').length, tous.length)}`);
  console.log('  org la plus haute :', ORGS.map((o, i) => [o.nom, ps.filter((p) => Math.max(0, ...p.carriere.map((l) => l.org)) === i).length] as const).filter((x) => x[1]).map(([a, b]) => `${a} ${pc(b, N)}`).join('  '));
  console.log('  ceintures :', med(ps.map((p) => p.ceintures.length)), 'médiane,', Math.max(...ps.map((p) => p.ceintures.length)), 'max | défenses max', Math.max(...ps.map((p) => p.totaux.defenses)), '| champions du sommet', pc(ps.filter((p) => p.ceintures.includes(8)).length, N));
  console.log('  moi/lui au combat 1 5 10 15 20 25 30 40 50 60 :', [0, 4, 9, 14, 19, 24, 29, 39, 49, 59].map((k) => { const l = ps.map((p) => p.carriere[k]).filter(Boolean); return l.length ? `${med(l.map((x) => x.moi))}/${med(l.map((x) => x.niveau))}` : '—'; }).join('  '));
  const m = new Map<string, number>();
  for (const l of tous) { const k = l.methode.split(' ')[0]; m.set(k, (m.get(k) ?? 0) + 1); }
  console.log('  fins :', [...m].map(([k, v]) => `${k} ${pc(v, tous.length)}`).join('  '), '| 1er round', pc(tous.filter((l) => l.round === 1).length, tous.length));
  console.log('  exemples :', ps.slice(0, 6).map((p) => `${victoires(p)}-${defaites(p)} ${ORGS[p.org].nom} (${p.ceintures.length}c, max ${p.niveauMax}, ${p.argent} €, coachs ${p.coachs.join('')})`).join(' | '));
}
