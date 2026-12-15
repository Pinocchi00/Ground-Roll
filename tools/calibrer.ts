/** Règle chaque carte de combat sur la puissance de sa rareté : node tools/calibrer.ts [combats] [passes] */
import { chances, type Combattant } from '../src/core/combat.ts';
import { effets, modele, type Carte } from '../src/core/cartes.ts';
import { STATS } from '../src/core/donnees.ts';
const N = Number(process.argv[2] ?? 2500), PASSES = Number(process.argv[3] ?? 3), plat = STATS.map(() => 45);
const c = (l: Carte[] = []): Combattant => ({ stats: plat, effets: effets(l) });
const base = chances(c(), c(), 3, N * 4);
const pente = (chances({ stats: plat.map((x) => x * 1.1), effets: effets([]) }, c(), 3, 20000) - chances({ stats: plat.map((x) => x / 1.1), effets: effets([]) }, c(), 3, 20000)) / 0.2;
/** Puissance d'une carte réglée à `v`, en part de niveau. */
const vaut = (id: string, v: number): number => { const m = modele(id); const [a, b] = [m.v, m.pas]; m.v = v; m.pas = 0; const r = (chances(c([{ id, niv: 1 }]), c(), 3, N * 4) - base) / pente; m.v = a; m.pas = b; return r; };
/** Niveau 1 / niveau maximum, en part de niveau, puis le plafond de la valeur. */
const T: Record<string, [number, number, number?]> = {};
const rang = (l: string[], a: number, b: number): void => { for (const id of l) T[id] = [a, b]; };
rang(['lourde', 'tibias', 'genoux', 'double', 'etau', 'appuis', 'cou', 'poumons', 'debut', 'glace', 'unedeux', 'colle', 'contre', 'faucheur', 'releve', 'serrure', 'apnee'], 0.025, 0.05);
rang(['corps', 'rouleau', 'toile', 'pivot', 'roc', 'fin', 'jambes', 'defense', 'garde', 'recup', 'marteau', 'coudes', 'boa', 'foudre'], 0.04, 0.08);
rang(['blesse', 'chasseur', 'eclair', 'souffle', 'mur', 'miracle'], 0.07, 0.13);
const PLAFOND: Record<string, number> = { cou: 0.85, poumons: 0.7, unedeux: 1, colle: 0.95, rouleau: 1, defense: 0.9, contre: 1, boa: 0.95, mur: 0.75, garde: 3, miracle: 99, faucheur: 100, releve: 8, serrure: 8, apnee: 6, recup: 100, marteau: 6, coudes: 6, foudre: 100 };
const ENTIERS = new Set(['lourde', 'tibias', 'genoux', 'double', 'etau', 'appuis', 'glace', 'faucheur', 'eclair', 'foudre', 'recup', 'miracle']);
const arrondi = (id: string, x: number): number => (ENTIERS.has(id) ? Math.max(1, Math.round(x)) : Math.round(x * 1000) / 1000);
const only = process.argv[4]?.split(',');
for (const [id, [t1, tm]] of Object.entries(T)) {
  if (only && !only.includes(id)) continue;
  const m = modele(id), cap = PLAFOND[id] ?? Infinity, pas = m.max - 1;
  let v = m.v, vm = m.v + m.pas * pas;
  for (let k = 0; k < PASSES; k++) {
    const a = vaut(id, v); v = Math.min(cap, v * (a > 0.003 ? Math.min(4, Math.max(0.25, t1 / a)) : 2));
    const b = vaut(id, vm); vm = Math.min(cap, vm * (b > 0.003 ? Math.min(4, Math.max(0.25, tm / b)) : 2));
    if (vm <= v) vm = v * 1.6;
  }
  v = arrondi(id, v); vm = arrondi(id, Math.max(vm, v * 1.2));
  const pasFinal = arrondi(id, (vm - v) / pas), p1 = vaut(id, v), pm = vaut(id, v + pasFinal * pas);
  console.log(`${id} ${v} ${pasFinal} | visé ${(t1 * 100).toFixed(1)}/${(tm * 100).toFixed(1)} obtenu ${(p1 * 100).toFixed(1)}/${(pm * 100).toFixed(1)}`);
}
