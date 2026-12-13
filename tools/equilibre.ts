/** Équilibre du moteur : que vaut chaque statistique, chaque style, à moyenne égale ? */
import { combattre, type Combattant } from '../src/core/combat.ts';
import { sansEffet } from '../src/core/cartes.ts';
import { STATS, STYLES } from '../src/core/donnees.ts';
const N = Number(process.argv[2] ?? 3000), base = Number(process.argv[3] ?? 45);
const c = (stats: number[]): Combattant => ({ stats, effets: sansEffet() });
const plat = STATS.map(() => base), h = { s: 7 };
function duel(a: number[], b: number[]) {
  let v = 0, ko = 0, sub = 0, dec = 0, r = 0, n = 0, sol = 0, cage = 0, kd = 0;
  for (let i = 0; i < N; i++) {
    const x = combattre(h, c(a), c(b), 'aucune', 3);
    if (!x.vainqueur) v++;
    if (x.methode === 'Soumission') sub++; else if (x.methode.startsWith('D')) dec++; else ko++;
    r += x.round; n += x.faits.length; kd += x.chiffres[0].knockdowns + x.chiffres[1].knockdowns;
    sol += +x.faits.some((f) => f.t === 'amenee' && f.ok); cage += +x.faits.some((f) => f.t === 'cage' && f.ok);
  }
  const p = (k: number) => `${((100 * k) / N).toFixed(0)} %`.padStart(6);
  return `${p(v)} | ko ${p(ko)} sub ${p(sub)} dec ${p(dec)} | rounds ${(r / N).toFixed(1)} faits ${(n / N).toFixed(0)} | au sol ${p(sol)} cage ${p(cage)} kd ${(kd / N).toFixed(2)}`;
}
console.log('miroir            ', duel(plat, plat));
for (const d of [4, 8, 15]) console.log(`+${d} partout`.padEnd(18), duel(plat.map((x) => x + d), plat));
console.log('— +16 dans une stat contre +2 partout');
STATS.forEach((s, i) => console.log(s.nom.padEnd(18), duel(plat.map((x, j) => (j === i ? x + 16 : x)), plat.map((x) => x + 2))));
console.log('— style contre tous les autres (fort +12, faible -12)');
const sty = (k: number) => plat.map((x, i) => x + ((STYLES[k].fort as readonly number[]).includes(i) ? 12 : (STYLES[k].faible as readonly number[]).includes(i) ? -12 : 0));
STYLES.forEach((s, i) => {
  const l = STYLES.map((_, j) => { if (i === j) return ' --'; let v = 0; for (let k = 0; k < N / 4; k++) if (!combattre(h, c(sty(i)), c(sty(j)), 'aucune', 3).vainqueur) v++; return ((400 * v) / N).toFixed(0).padStart(3); });
  console.log(s.nom.padEnd(12), l.join(' '), ' moy', (l.filter((x) => x !== ' --').reduce((a, b) => a + +b, 0) / 7).toFixed(0));
});
