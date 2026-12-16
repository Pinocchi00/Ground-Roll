/**
 * Essaie une échelle d'adversaires sans toucher au jeu : node tools/courbe.ts [carrières] [croissance] [largeur] [robots]
 * Organisation k (1 à 8) : du dernier classé `31 × croissance^(k-1)` au champion, `largeur` fois plus haut.
 */
import { ORGS } from '../src/core/donnees.ts';
import { nouvellePartie, tirerIdentite } from '../src/core/partie.ts';
import { carriere, type Robot } from '../src/core/robots.ts';

const N = Number(process.argv[2] ?? 40), g = Number(process.argv[3] ?? 1.3), w = Number(process.argv[4] ?? 1.45), qui = (process.argv[5]?.split(',') ?? ['malin', 'expert']) as Robot[];
for (let k = 1; k < ORGS.length; k++) Object.assign(ORGS[k], { bas: Math.round(31 * g ** (k - 1)), haut: Math.round(31 * g ** (k - 1) * w) });
console.log('échelle :', ORGS.map((o) => `${o.bas}-${o.haut}`).join(' '));
const q = (l: number[], x: number): number => [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(x * l.length))];
for (const r of qui) {
  const ps = Array.from({ length: N }, (_, i) => carriere(nouvellePartie(i * 7919, tirerIdentite({ s: i * 31 + 5 })), r));
  const ratio = ps.flatMap((p) => p.carriere.filter((x) => x.org > 0).map((x) => x.moi / x.niveau)), haut = ps.map((p) => Math.max(0, ...p.carriere.map((x) => x.org)));
  const c = ps.map((p) => p.ceintures.length);
  console.log(`${r.padEnd(7)} sommet ${(100 * ps.filter((p) => p.ceintures.includes(ORGS.length - 1)).length / N).toFixed(0)} % | ceintures méd ${q(c, 0.5)} 90 % ${q(c, 0.9)} max ${Math.max(...c)} | org atteinte méd ${q(haut, 0.5)} 90 % ${q(haut, 0.9)} | moi/lui méd ${q(ratio, 0.5).toFixed(2)} 90 % ${q(ratio, 0.9).toFixed(2)} 99 % ${q(ratio, 0.99).toFixed(2)} max ${Math.max(...ratio).toFixed(2)} | niv max méd ${q(ps.map((p) => p.niveauMax), 0.5)} max ${Math.max(...ps.map((p) => p.niveauMax))}`);
}
