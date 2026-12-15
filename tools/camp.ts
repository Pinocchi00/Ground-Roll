/** Ce que chaque carte du camp rapporte, en points par séance : node tools/camp.ts [séances] */
import { lireDes, plusGros, proposerGarde } from '../src/core/camp.ts';
import { effets, MODELES, valeur, type Carte } from '../src/core/cartes.ts';
import { entier } from '../src/core/rng.ts';
const N = Number(process.argv[2] ?? 20000), COACHS = [0, 0, 3, 3, 0, 2, 0, 0];
/** Une séance jouée comme le fait un bon joueur : on garde le plus gros groupe, on relance le reste. */
function seance(l: Carte[], h: { s: number }): number {
  const e = effets(l), n = 5 + e.des;
  let des = Array.from({ length: n }, () => entier(h, 8)), garde = proposerGarde(des, []);
  for (let r = 0; r < 2 + e.relances; r++) {
    const compte = (f: number): number => des.filter((x) => x === f).length * 3 + COACHS[f];
    const but = [...des].sort((a, b) => compte(b) - compte(a))[0];
    garde = des.map((f) => f === but);
    if (garde.every(Boolean)) break;
    const libres = des.map((_, i) => i).filter((i) => !garde[i]);
    des = des.map((f, i) => (garde[i] ? f : entier(h, 8)));
    const g = plusGros(des, garde);
    for (const i of libres.slice(0, e.pipe)) des[i] = g;
  }
  return lireDes(des, COACHS, e).reduce((s, g) => s + g.points, 0) + 8 * e.huit;
}
const moy = (l: Carte[]): number => { const h = { s: 99 }; let t = 0; for (let i = 0; i < N; i++) t += seance(l, h); return t / N; };
const base = moy([]);
console.log('séance sans carte :', base.toFixed(2), 'points');
for (const m of MODELES.filter((x) => x.fam === 'Camp')) {
  const a = moy([{ id: m.id, niv: 1 }]) - base, b = moy([{ id: m.id, niv: m.max }]) - base;
  console.log(`${String(m.rar)} ${m.nom.padEnd(18)} +${a.toFixed(2)} / +${b.toFixed(2)} pts  = ${(a / 0.16).toFixed(1)} % / ${(b / 0.16).toFixed(1)} % de niveau`, '| valeurs', valeur({ id: m.id, niv: 1 }), valeur({ id: m.id, niv: m.max }));
}
