/**
 * Vérifie l'échelle des raretés en combat, carte par carte : node tools/echelle.ts [combats] [ids]
 * Pour chaque carte de combat : sa force mesurée (en part de niveau) à sa rareté, niveaux 1 et 3, puis au niveau 1 de la rareté du dessus.
 * La règle d'Anthony : le niveau 3 d'une rareté reste sous le niveau 1 de la suivante.
 */
import { chances, type Combattant } from '../src/core/combat.ts';
import { bonusDeck, effets, MODELES, puissance, RAR_MAX, type Carte, type Rarete } from '../src/core/cartes.ts';
import { STATS } from '../src/core/donnees.ts';
const N = Number(process.argv[2] ?? 3000), seules = process.argv[3]?.split(','), plat = STATS.map(() => 45);
const c = (l: Carte[] = []): Combattant => { const e = effets(l); e.tout = bonusDeck(e); return { stats: plat, effets: e }; };
const base = chances(c(), c(), 3, N), pente = (chances({ stats: plat.map((x) => x * 1.1), effets: effets([]) }, c(), 3, 20000) - chances({ stats: plat.map((x) => x / 1.1), effets: effets([]) }, c(), 3, 20000)) / 0.2;
const force = (k: Carte): number => (chances(c([k]), c(), 3, N) - base) / pente;
const pc = (x: number): string => `${(100 * x).toFixed(1)}`.padStart(5);
const hors = new Set(['Camp', 'Affaires']), condition = new Set(['parFrappe', 'parSol', 'parPhysique', 'parCamp', 'parAffaires', 'parHaut', 'parNiv', 'clan', 'chaine', 'echo', 'serie', 'limite', 'ceintures', 'titre', 'fort']);
console.log('carte               rareté  visé 1 / 3 / suiv.   mesuré 1 / 3 / suiv.');
let fautes = 0;
for (const m of MODELES.filter((x) => !hors.has(x.fam) && !condition.has(x.cle) && (!seules || seules.includes(x.id)))) {
  const r = m.rar, haut = (r < RAR_MAX ? r + 1 : r) as Rarete;
  const a = force({ id: m.id, niv: 1 }), b = force({ id: m.id, niv: 3 }), s = r < RAR_MAX ? force({ id: m.id, niv: 1, rar: haut }) : NaN;
  const ok = !(s < b);
  if (!ok) fautes++;
  console.log(`${m.nom.padEnd(20)}${String(r).padStart(4)}   ${pc(puissance(r, 1))} ${pc(puissance(r, 3))} ${pc(puissance(haut, 1))}    ${pc(a)} ${pc(b)} ${pc(s)} ${ok ? '' : '  ← le niveau 3 dépasse la rareté du dessus'}`);
}
console.log(fautes ? `${fautes} carte(s) hors échelle (bruit de mesure possible : relancer avec plus de combats)` : 'échelle tenue');
