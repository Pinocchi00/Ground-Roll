/** Ce que rapporte un combat, en bourses de l'organisation, et ce que coûtent les packs en combats : node tools/argent.ts [carrières] */
import { ORGS } from '../src/core/donnees.ts';
import { nouvellePartie, PACKS, RAYON, tirerIdentite } from '../src/core/partie.ts';
import { jouerUnTour } from '../src/core/robots.ts';
const N = Number(process.argv[2] ?? 40), par: number[][] = ORGS.map(() => []);
for (let i = 0; i < N; i++) {
  const p = nouvellePartie(i * 7919, tirerIdentite({ s: i * 31 + 5 }));
  while (p.phase !== 'fin' && p.carriere.length < 150) {
    const avant = p.totaux.gains, n = p.carriere.length, org = p.org;
    jouerUnTour(p, 'expert');
    if (p.carriere.length > n) par[org].push((p.totaux.gains - avant) / ORGS[org].bourse);
  }
}
const moy = (l: number[]): number => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);
for (let o = 0; o < ORGS.length; o++) if (par[o].length > 10) {
  const m = moy(par[o]);
  console.log(`${ORGS[o].nom.padEnd(17)} ${String(par[o].length).padStart(4)} combats, ${m.toFixed(2)} bourses par combat | packs en combats : ${[...PACKS, ...RAYON].map((x) => `${x.nom} ${(x.prix / m).toFixed(1)}`).join(', ')}`);
}
