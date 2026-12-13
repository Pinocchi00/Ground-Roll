/** Les profils extrêmes contre un profil plat de même niveau : le niveau affiché doit rester honnête. */
import { combattre } from '../src/core/combat.ts';
import { sansEffet } from '../src/core/cartes.ts';
import { STATS, niveau } from '../src/core/donnees.ts';
const N = Number(process.argv[2] ?? 800), h = { s: 3 };
const test = (nom: string, s: number[]): void => {
  const m = niveau(s), plat = s.map(() => m); let v = 0;
  for (let i = 0; i < N; i++) if (!combattre(h, { stats: s, effets: sansEffet() }, { stats: plat, effets: sansEffet() }, 'aucune', 3).vainqueur) v++;
  console.log(nom.padEnd(26), `niv ${m}`, `${((100 * v) / N).toFixed(0)} %`);
};
for (const e of [35, 55]) STATS.forEach((s, i) => test(`${s.nom} +${e}`, STATS.map((_, j) => (j === i ? 40 + e : 40))));
const duo = [[0, 5], [0, 6], [1, 0], [2, 6], [3, 4], [3, 2], [3, 7], [4, 7], [5, 0], [6, 7]];
for (const [a, b] of duo) test(`${STATS[a].nom} + ${STATS[b].nom} +40`, STATS.map((_, j) => (j === a || j === b ? 80 : 40)));
