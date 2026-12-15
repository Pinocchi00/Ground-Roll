import { MODELES } from '../src/core/cartes.ts';

import { chancesContre, choisirAdversaire, continuer, finDuCombat, monNiveau, monterDansLaCage, niveauDuRang, nouvellePartie, payerCoach, prixCoach, proposer, relancer, rester, signer, tirerIdentite, victoires, defaites, type Partie } from '../src/core/partie.ts';
const N = Number(process.argv[2] ?? 30), NIV = Number(process.argv[3] ?? 5);
const med = (l: number[]): number => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)] ?? 0;
function tour(p: Partie): void {
  if (p.phase === 'carriere') {
    const ordre = [...p.stats.keys()].sort((a, b) => p.stats[b] - p.stats[a]);
    for (let i = 0; i < 20; i++) { const s = ordre.slice(0, 5).map((x) => [x, prixCoach(p, x) ?? Infinity]).sort((a, b) => a[1] - b[1])[0]; if (s[1] <= p.argent) payerCoach(p, s[0]); else break; }
    const c = p.offres.map((a) => chancesContre(p, a, p.stats, 60));
    const bon = [2, 1, 0].find((i) => c[i] >= (p.offres[i].genre === 'titre' ? 0.3 : 0.4));
    choisirAdversaire(p, bon ?? c.indexOf(Math.max(...c)));
  } else if (p.phase === 'camp') {
    const c = p.camp!;
    if (c.relances > 0) {
      const n = (f: number): number => c.des.filter((x) => x === f).length * 3 + p.coachs[f];
      const but = [...c.des].sort((a, b) => n(b) - n(a))[0];
      c.garde = c.des.map((f) => f === but);
      if (relancer(p)) return;
    }
    monterDansLaCage(p);
  } else if (p.phase === 'combat') finDuCombat(p);
  else if (p.phase === 'resultat') continuer(p, null);
  else if (p.phase === 'offres') { const l = p.contrats.map((c) => c.org), n = monNiveau(p); const bon = [...l].reverse().find((o) => niveauDuRang(o, 12) <= n + 1); if (bon === undefined && p.org) rester(p); else signer(p, bon ?? l[0], 'titre'); }
}
// Pour chaque carte : sa valeur à elle seule (niveau max), puis les 6 meilleures d'une rareté.
function jouer(ids: string[], i: number): Partie {
  const p = nouvellePartie(i * 7919, tirerIdentite({ s: i * 31 + 5 }));
  p.main = ids.map((id) => ({ id, niv: Math.min(NIV, MODELES.find((m) => m.id === id)!.max) }));
  p.niveauMax = monNiveau(p);
  proposer(p);
  while (p.phase !== 'fin' && p.carriere.length < 150) tour(p);
  return p;
}
function evalue(nom: string, ids: string[]): void {
  const ps = Array.from({ length: N }, (_, i) => jouer(ids, i));
  const v = ps.reduce((a, p) => a + victoires(p), 0), d = ps.reduce((a, p) => a + defaites(p), 0);
  console.log(nom.padEnd(34), `niveau max médian ${String(med(ps.map((p) => p.niveauMax))).padStart(4)}`, `| victoires ${(100 * v / (v + d)).toFixed(0)} %`, `| ceintures médiane ${med(ps.map((p) => p.ceintures.length))}`, `| sommet ${(100 * ps.filter((p) => p.ceintures.includes(8)).length / N).toFixed(0)} %`);
}
// `solo` : chaque carte seule, au niveau donné. Sinon : des mains types par rareté.
function niveauMedian(ids: string[]): number { return med(Array.from({ length: N }, (_, i) => jouer(ids, i).niveauMax)); }
if (process.argv[4] === 'solo') {
  const base = niveauMedian([]);
  console.log('aucune carte', base);
  for (const m of MODELES) console.log(`${String(m.rar)} ${m.id.padEnd(11)} ${m.nom.padEnd(20)} ${niveauMedian([m.id])}`);
} else {
  evalue('aucune carte', []);
  const par = (r: number, n = 6): string[] => MODELES.filter((m) => m.rar === r).slice(0, n).map((m) => m.id);
  for (let r = 0; r < 8; r++) if (MODELES.some((m) => m.rar === r)) evalue(`rareté ${r} x${Math.min(6, MODELES.filter((m) => m.rar === r).length)}`, par(r, 6));
  evalue('3 Rares + 3 Épiques', [...par(2, 3), ...par(3, 3)]);
  const mythes = ['septieme', 'joker', 'roi'];
  evalue('3 Mythiques du camp', mythes);
  evalue('3 Panthéon', par(6, 3));
  evalue('3 Panthéon + 3 Mythiques du camp', [...par(6, 3), ...mythes]);
  evalue('Mythiques de combat x3 (limite, légende, immortel)', ['limite', 'legende', 'immortel']);
  evalue('Un vrai deck : joker, pipé, immortel, frappeur, 2 Frappe', ['joker', 'septieme', 'immortel', 'frappeur', 'lourde', 'tibias']);
}
