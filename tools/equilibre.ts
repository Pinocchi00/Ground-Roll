/** Équilibre du moteur : que valent le niveau, chaque statistique, chaque style, chaque carte ? node tools/equilibre.ts [combats] [niveau] */
import { chances, combattre, type Combattant } from '../src/core/combat.ts';
import { effets, MODELES, RARETES, sansEffet, type Carte } from '../src/core/cartes.ts';
import { STATS, STYLES } from '../src/core/donnees.ts';
const N = Number(process.argv[2] ?? 2000), base = Number(process.argv[3] ?? 45);
const c = (stats: number[], l: Carte[] = []): Combattant => ({ stats, effets: l.length ? effets(l) : sansEffet() });
const plat = STATS.map(() => base), p = (x: number): string => `${(100 * x).toFixed(0)} %`.padStart(6);
{
  const n = { ko: 0, tko: 0, sou: 0, dec: 0, faits: 0, t: 0, l: 0, kd: 0, am: 0, te: 0, so: 0, ctl: 0, r1: 0 }, h = { s: 7 };
  for (let i = 0; i < N; i++) {
    const r = combattre(h, c(plat), c(plat), 3), [a, b] = r.chiffres;
    if (r.methode === 'KO') n.ko++; else if (r.methode === 'TKO') n.tko++; else if (r.methode === 'Soumission') n.sou++; else n.dec++;
    n.faits += r.faits.length; n.t += a.touches + b.touches; n.l += a.lances + b.lances; n.kd += a.knockdowns + b.knockdowns; n.am += a.amenees + b.amenees; n.te += a.tentees + b.tentees; n.so += a.soumissions + b.soumissions; n.ctl += a.controle + b.controle;
    if (r.round === 1) n.r1++;
  }
  console.log(`miroir niveau ${base} : KO${p(n.ko / N)} TKO${p(n.tko / N)} soumission${p(n.sou / N)} décision${p(n.dec / N)} | fini au 1er round ${p(n.r1 / N)} | par combattant : ${(n.t / N / 2).toFixed(0)}/${(n.l / N / 2).toFixed(0)} frappes, ${(n.kd / N / 2).toFixed(2)} kd, ${(n.am / N / 2).toFixed(1)}/${(n.te / N / 2).toFixed(1)} amenées, ${(n.so / N / 2).toFixed(2)} soumissions, ${(n.ctl / N / 2).toFixed(0)} s de contrôle | ${(n.faits / N).toFixed(0)} faits`);
}
console.log('écart de niveau :', [3, 5, 10, 15, 20].map((d) => `+${d} ${p(chances(c(plat.map((x) => x + d)), c(plat), 3, N))}`).join('  '));
console.log('une statistique à +50 % :');
for (let i = 0; i < 8; i++) console.log('  ', STATS[i].nom.padEnd(9), p(chances(c(plat.map((x, j) => (j === i ? x * 1.5 : x))), c(plat), 3, N)), '  à niveau égal', p(chances(c(plat.map((x, j) => (j === i ? x * 1.7 : x * 0.9))), c(plat), 3, N)), '  ×3 à niveau égal', p(chances(c(plat.map((x, j) => (j === i ? x * 2.4 : x * 0.8))), c(plat), 3, N)));
console.log('deux statistiques très hautes, à niveau égal :', ([[0, 5], [0, 6], [1, 0], [2, 6], [3, 4], [3, 2], [3, 7], [4, 7], [5, 0], [6, 7]] as const).map(([a, b]) => `${STATS[a].nom}+${STATS[b].nom}${p(chances(c(plat.map((x, j) => (j === a || j === b ? x * 1.9 : x * 0.7))), c(plat), 3, N))}`).join('  '));
const sty = (k: number): number[] => plat.map((x, i) => x * (1 + ((STYLES[k].fort as readonly number[]).includes(i) ? 0.27 : (STYLES[k].faible as readonly number[]).includes(i) ? -0.27 : 0)));
console.log('styles entre eux :', STYLES.map((s, i) => `${s.nom}${p(STYLES.reduce((t, _, j) => t + (i === j ? 0 : chances(c(sty(i)), c(sty(j)), 3, N / 4)), 0) / 7)}`).join('  '));
// Ce que vaut une carte, en points de niveau : on lit sur la pente du niveau ce que sa victoire en plus représente.
const pente = (chances(c(plat.map((x) => x * 1.1)), c(plat), 3, 20000) - chances(c(plat.map((x) => x / 1.1)), c(plat), 3, 20000)) / 0.2;
console.log('cartes de combat, en % de niveau gagné (niveau 1 / niveau max) :');
for (let r = 0; r < RARETES.length; r++) console.log('  ', RARETES[r].nom.padEnd(12), MODELES.filter((m) => m.rar === r && (typeof m.cle !== 'string' || ['tout', 'debut', 'fin', 'blesse', 'knockdown', 'soumission', 'jambes', 'contre', 'colle', 'releve', 'defense', 'frappesol', 'coudes', 'recup', 'souffle', 'miracle', 'eclair', 'mur', 'vies'].includes(m.cle)))
  .map((m) => `${m.nom} ${[1, m.max].map((niv) => (100 * (chances(c(plat, [{ id: m.id, niv }]), c(plat), 3, N * 4) - 0.5) / pente).toFixed(1)).join('/')}`).join(' · '));
