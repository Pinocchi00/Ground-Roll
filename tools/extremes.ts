/** Gain moyen par combat, argent et entraîneurs au fil d'une carrière : node tools/extremes.ts [carrières] */
import { niveau } from '../src/core/donnees.ts';
import { monNiveau, nouvellePartie, tirerIdentite } from '../src/core/partie.ts';
import { jouerUnTour, type Robot } from '../src/core/robots.ts';
const N = Number(process.argv[2] ?? 40), moy = (l: number[]): number => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);
for (const r of ['hasard', 'prudent', 'malin', 'expert'] as Robot[]) {
  const t: Record<number, number[][]> = {};
  for (let i = 0; i < N; i++) {
    const p = nouvellePartie(i * 7919, tirerIdentite({ s: i * 31 + 5 }));
    let fait = -1;
    while (p.phase !== 'fin' && p.carriere.length <= 60) {
      const k = p.carriere.length;
      if (k !== fait && p.phase === 'camp' && k % 5 === 0) { fait = k; (t[k] ??= []).push([niveau(p.stats), monNiveau(p), p.org, p.totaux.gains, p.coachs.reduce((a, b) => a + b, 0), p.main.reduce((a, c) => a + c.niv, 0)]); }
      jouerUnTour(p, r);
    }
  }
  console.log(`\n${r} : combat — encore là, niveau nu, niveau, org, gains cumulés, niveaux d'entraîneurs, niveaux de cartes`);
  for (const k of Object.keys(t).map(Number)) console.log(`  ${String(k).padStart(2)} — ${String(t[k].length).padStart(3)}`, ...[0, 1, 2, 3, 4, 5].map((j) => moy(t[k].map((x) => x[j])).toFixed(j === 2 ? 1 : 0).padStart(8)));
}
