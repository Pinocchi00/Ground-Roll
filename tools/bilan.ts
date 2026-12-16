/**
 * Les cibles d'équilibrage, mesurées sur des carrières entières : node tools/bilan.ts [carrières] [robots]
 * Écart avec l'adversaire au fil des combats, ceintures, cartes rares obtenues, dés, et les decks des meilleures carrières.
 */
import { modele, RARETES } from '../src/core/cartes.ts';
import { ORGS } from '../src/core/donnees.ts';
import { defaites, nbDes, nouvellePartie, tirerIdentite, victoires, type Partie } from '../src/core/partie.ts';
import { jouerUnTour, type Robot } from '../src/core/robots.ts';

const N = Number(process.argv[2] ?? 60), qui = (process.argv[3]?.split(',') ?? ['malin', 'expert']) as Robot[];
const tri = (l: number[]): number[] => [...l].sort((a, b) => a - b);
const q = (l: number[], x: number): number => { const t = tri(l); return t[Math.min(t.length - 1, Math.floor(x * t.length))] ?? 0; };
const pc = (a: number, b: number): string => `${((100 * a) / Math.max(1, b)).toFixed(0)} %`;
const f2 = (x: number): string => x.toFixed(2);

interface Suivi { p: Partie; obtenues: number[]; desMax: number; passifs: number }
function jouer(i: number, r: Robot): Suivi {
  const p = nouvellePartie(i * 7919, tirerIdentite({ s: i * 31 + 5 })), vues = new Map<string, number>(), obtenues = RARETES.map(() => 0);
  let desMax = nbDes(p);
  // Une carte compte quand elle arrive, ou quand elle change de rareté : la revendre ensuite n'efface rien.
  const noter = (): void => {
    for (const c of [...p.main, ...p.reserve]) {
      const r = (c as { rar?: number }).rar ?? modele(c.id).rar, k = `${c.id}`;
      if ((vues.get(k) ?? -1) < r) { if (!vues.has(k) || r > vues.get(k)!) obtenues[r]++; vues.set(k, r); }
    }
    desMax = Math.max(desMax, nbDes(p));
  };
  while (p.phase !== 'fin' && p.carriere.length < 150) { jouerUnTour(p, r); noter(); }
  const passifs = ((p as { passifs?: unknown[] }).passifs ?? []).length;
  return { p, obtenues, desMax, passifs };
}

for (const r of qui) {
  const l = Array.from({ length: N }, (_, i) => jouer(i, r)), ps = l.map((x) => x.p), lignes = ps.flatMap((p) => p.carriere.filter((x) => x.org > 0));
  const ratio = lignes.map((x) => x.moi / x.niveau);
  console.log(`\n=== ${r} (${N} carrières) ===`);
  console.log(`combats : médiane ${q(ps.map((p) => p.carriere.length), 0.5)}, 90 % ${q(ps.map((p) => p.carriere.length), 0.9)} | victoires ${pc(ps.reduce((a, p) => a + victoires(p), 0), ps.reduce((a, p) => a + victoires(p) + defaites(p), 0))}`);
  console.log(`moi/lui chez les pros : médiane ${f2(q(ratio, 0.5))}  75 % ${f2(q(ratio, 0.75))}  90 % ${f2(q(ratio, 0.9))}  99 % ${f2(q(ratio, 0.99))}  max ${f2(Math.max(...ratio))}`);
  const meilleurRatio = ps.map((p) => Math.max(0, ...p.carriere.filter((x) => x.org > 0).map((x) => x.moi / x.niveau)));
  console.log(`meilleur moi/lui d'une carrière : médiane ${f2(q(meilleurRatio, 0.5))}  90 % ${f2(q(meilleurRatio, 0.9))}  max ${f2(Math.max(...meilleurRatio))}`);
  console.log(`niveau max : médiane ${q(ps.map((p) => p.niveauMax), 0.5)}  90 % ${q(ps.map((p) => p.niveauMax), 0.9)}  max ${Math.max(...ps.map((p) => p.niveauMax))}`);
  const c = ps.map((p) => p.ceintures.length);
  console.log(`ceintures : ${[0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => `${k}:${pc(c.filter((x) => x === k).length, N)}`).join(' ')} | sommet ${pc(ps.filter((p) => p.ceintures.includes(ORGS.length - 1)).length, N)}`);
  console.log('org la plus haute :', ORGS.map((o, i) => [o.nom, ps.filter((p) => Math.max(0, ...p.carriere.map((x) => x.org)) === i).length] as const).filter((x) => x[1]).map(([a, b]) => `${a} ${pc(b, N)}`).join('  '));
  for (let k = 3; k < RARETES.length; k++) {
    const n = l.map((x) => x.obtenues[k]);
    console.log(`  ${RARETES[k].nom.padEnd(11)} obtenues : 0:${pc(n.filter((x) => x === 0).length, N)} 1:${pc(n.filter((x) => x === 1).length, N)} 2:${pc(n.filter((x) => x === 2).length, N)} 3+:${pc(n.filter((x) => x >= 3).length, N)}  moyenne ${f2(n.reduce((a, b) => a + b, 0) / N)}`);
  }
  const d = l.map((x) => x.desMax);
  console.log(`dés au plus : ${[5, 6, 7, 8].map((k) => `${k}:${pc(d.filter((x) => x === k).length, N)}`).join(' ')} | passifs : moyenne ${f2(l.reduce((a, x) => a + x.passifs, 0) / N)}, ${[0, 1, 2, 3, 4, 5].map((k) => `${k}${k === 5 ? '+' : ''}:${pc(l.filter((x) => (k === 5 ? x.passifs >= 5 : x.passifs === k)).length, N)}`).join(' ')}`);
  const top = [...l].sort((a, b) => b.p.niveauMax - a.p.niveauMax).slice(0, 3);
  for (const x of top) console.log(`  top : ${victoires(x.p)}-${defaites(x.p)} niv ${x.p.niveauMax} ${x.p.ceintures.length}c | ${x.p.main.map((k) => `${modele(k.id).nom}(${RARETES[(k as { rar?: number }).rar ?? modele(k.id).rar].nom[0]}${k.niv})`).join(', ')} | coachs ${x.p.coachs.join('')}`);
}
