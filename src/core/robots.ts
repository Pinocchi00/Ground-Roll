import { garderPareils } from './camp.ts';
import { RARETES, modele } from './cartes.ts';
import { PLACES } from './donnees.ts';
import { chancesContre, choisirAdversaire, continuer, finDuCombat, monterDansLaCage, ouvrirCaisse, payerCoach, prixCaisse, prixCoach, proposer, relancer, signer, type Partie } from './partie.ts';
import { entier } from './rng.ts';

/** Trois façons de jouer, pour régler la difficulté sans la deviner. */
export type Robot = 'hasard' | 'prudent' | 'malin';

export function jouerUnTour(p: Partie, r: Robot): void {
  if (p.phase === 'carriere') {
    if (r !== 'hasard') depenser(p, r);
    const c = p.offres.map((a) => chancesContre(p, a, p.stats, 60));
    // Le malin va au combat le plus haut qu'il gagne plus d'une fois sur deux.
    const bon = [2, 1, 0].find((i) => c[i] >= 0.55);
    choisirAdversaire(p, r === 'hasard' ? entier(p.h, 3) : r === 'prudent' ? c.indexOf(Math.max(...c)) : bon ?? c.indexOf(Math.max(...c)));
  } else if (p.phase === 'camp') {
    const c = p.camp!;
    if (r !== 'hasard') {
      c.garde = garderPareils(c.des);
      if (c.relances > 0 && relancer(p)) return;
    }
    monterDansLaCage(p);
  } else if (p.phase === 'combat') finDuCombat(p);
  else if (p.phase === 'resultat') {
    const ch = p.bilan!.choix;
    continuer(p, ch.length ? (r === 'hasard' ? ch[0] : [...ch].sort((a, b) => modele(b).rar - modele(a).rar)[0]) : null);
  } else if (p.phase === 'offres') signer(p, entier(p.h, 2));
}
function depenser(p: Partie, r: Robot): void {
  const avant = p.argent;
  const ordre = [...p.stats.keys()].sort((a, b) => p.stats[b] - p.stats[a]);
  for (const s of r === 'malin' ? ordre : ordre.reverse()) { const prix = prixCoach(p, s); if (prix !== null && prix <= p.argent) payerCoach(p, s); }
  for (const i of [2, 1, 0]) if (p.argent >= prixCaisse(p, i) && p.argent > avant * 0.3) ouvrirCaisse(p, i);
  // La meilleure rareté en main.
  const tout = [...p.main, ...p.reserve].sort((a, b) => modele(b.id).rar * RARETES.length + b.niv - modele(a.id).rar * RARETES.length - a.niv);
  p.main = tout.slice(0, PLACES);
  p.reserve = tout.slice(PLACES);
}
export function carriere(p: Partie, r: Robot, maxCombats = 150): Partie {
  if (!p.offres.length && p.phase === 'carriere') proposer(p);
  while (p.phase !== 'fin' && p.carriere.length < maxCombats) jouerUnTour(p, r);
  return p;
}
