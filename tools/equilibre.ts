/** Équilibre du moteur : que valent le niveau, chaque statistique, chaque style, chaque carte ? node tools/equilibre.ts [combats] [niveau] */
import { chances, combattre, type Combattant } from '../src/core/combat.ts';
import { effets, MODELES, RARETES, valeur, type Carte } from '../src/core/cartes.ts';
import { STATS, STYLES } from '../src/core/donnees.ts';
const N = Number(process.argv[2] ?? 2000), base = Number(process.argv[3] ?? 45);
const c = (stats: number[], l: Carte[] = []): Combattant => { const e = effets(l); e.tout = e.parFrappe + e.parSol + e.parPhysique; return { stats, effets: e }; };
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
const hors = new Set<string>(['parFrappe', 'parSol', 'parPhysique', 'serie', 'limite', 'ceintures', 'titre', 'fort']);
const combat = MODELES.filter((m) => m.fam !== 'Camp' && m.fam !== 'Affaires' && !hors.has(m.cle));
const vaut = (id: string, niv: number): number => (chances(c(plat, [{ id, niv }]), c(plat), 3, N * 4) - 0.5) / pente;
console.log('cartes de combat, chances gagnées au niveau 1, puis en % de niveau (niveau 1 / niveau max) :');
const poids: string[] = [];
for (let r = 0; r < RARETES.length; r++) for (const m of combat.filter((x) => x.rar === r)) {
  const a = vaut(m.id, 1), b = vaut(m.id, m.max), v = valeur({ id: m.id, niv: 1 }), w = valeur({ id: m.id, niv: m.max });
  console.log(`  ${RARETES[r].nom.padEnd(12)} ${m.nom.padEnd(18)} ${(100 * a * pente).toFixed(1).padStart(5)}   ${(100 * a).toFixed(1)} / ${(100 * b).toFixed(1)}`);
  poids.push(`${m.cle}: ${((a / v + b / w) / 2).toPrecision(2)}`);
}
console.log('POIDS :', poids.join(', '));
// Des decks entiers, sur le style qui leur va et contre un adversaire plus fort : les cartes doivent se porter entre elles.
const deck = (ids: string): Carte[] => ids.split(' ').map((id) => ({ id, niv: 2 }));
const dur = plat.map((x) => x * 1.25);
console.log('decks contre 25 % plus fort (sans carte', p(chances(c(plat), c(dur), 3, N * 2)), ') :');
for (const [nom, k, ids] of [
  ['poings', 0, 'lourde unedeux chasseur foudre frappeur machine'], ['jambes', 1, 'tibias jambes faucheur frappeur machine souffle'], ['cage', 2, 'genoux corps coudes frappeur machine souffle'],
  ['soumission', 5, 'etau serrure apnee boa grappleur double'], ['lutte', 4, 'double eclair rouleau toile grappleur machine'], ['mur', 7, 'mur garde roc cou forteresse recup'], ['esquive', 3, 'appuis pivot contre forteresse machine lourde'],
  ['sans idée', 0, 'lourde etau glace coudes souffle mur'], ['sans idée 2', 4, 'tibias rouleau roc chasseur garde miracle'],
] as const) console.log('  ', nom.padEnd(12), p(chances(c(sty(k), deck(ids)), c(dur), 3, N * 2)));
