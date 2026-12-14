import { modele, valeur, type Carte, type Cle } from './cartes.ts';
import { PLACES } from './donnees.ts';
import {
  chancesContre, choisirAdversaire, continuer, failles, finDuCombat, monNiveau, monterDansLaCage, niveauDuRang, ouvrirPack, payerCoach, prendreCarte, prixCoach, prixPack, proposer, relancer, rester, signer, vendreReserve, type Partie,
} from './partie.ts';
import { entier } from './rng.ts';

/** Quatre façons de jouer, pour régler la difficulté sans la deviner. L'expert optimise tout. */
export type Robot = 'hasard' | 'prudent' | 'malin' | 'expert';

/** Ce que vaut une carte pour la suite de la carrière : sa force au combat, ou ce qu'elle fait gagner au camp. */
const CAMP: Partial<Record<Cle, number>> = { formePaire: 1, formeTrois: 0.8, formeVarie: 0.05, carre: 0.006, faille: 0.06, toutFaille: 0.15, joker: 0.08, camp: 0.4, coach: 0.03, relances: 0.07, des: 0.11, pipe: 0.1, bourse: 0.06, finition: 0.02, prix: 0.06, interets: 0.2, jackpot: 0.01, titre: 0.3, fort: 0.3, serie: 4, ceintures: 1, limite: 4 };
function merite(p: Partie, c: Carte): number {
  const { cle } = modele(c.id), main = p.main;
  p.main = main.filter((x) => x.id !== c.id);
  const sans = monNiveau(p);
  p.main = [...p.main, c];
  const avec = monNiveau(p);
  p.main = main;
  return avec / sans - 1 + (CAMP[cle] ?? 0) * valeur(c);
}
function ranger(p: Partie): void {
  const tout = [...p.main, ...p.reserve];
  p.main = [];
  const l = tout.map((c) => [c, merite(p, c)] as const).sort((a, b) => b[1] - a[1]).map(([c]) => c);
  p.main = l.slice(0, PLACES);
  p.reserve = l.slice(PLACES);
}
const meilleure = (p: Partie, ids: readonly string[]): string => {
  const tout = [...p.main, ...p.reserve];
  const note = (id: string): number => merite(p, { id, niv: (tout.find((c) => c.id === id)?.niv ?? 0) + 1 });
  return [...ids].sort((a, b) => note(b) - note(a))[0];
};

export function jouerUnTour(p: Partie, r: Robot): void {
  if (p.phase === 'carriere') {
    if (r !== 'hasard') depenser(p, r);
    const c = p.offres.map((a) => chancesContre(p, a, p.stats, 80));
    // Le malin et l'expert vont au combat le plus haut qu'ils gagnent assez souvent.
    const seuil = (i: number): number => (r !== 'expert' ? 0.45 : p.offres[i].genre === 'titre' ? 0.3 : 0.4), bon = [2, 1, 0].find((i) => c[i] >= seuil(i)), sur = c.indexOf(Math.max(...c));
    choisirAdversaire(p, r === 'hasard' ? entier(p.h, 3) : r === 'prudent' ? sur : bon ?? sur);
  } else if (p.phase === 'camp') {
    const c = p.camp!;
    if (r !== 'hasard' && c.relances > 0) {
      // L'expert vise un seul groupe, un point faible si possible ; les autres gardent tout ce qui est pareil.
      if (r === 'expert') {
        const f2 = failles(p.offres[p.choisi]), n = (f: number): number => c.des.filter((x) => x === f).length * 3 + p.coachs[f] * 0.6 + (f2.includes(f) ? 4 : 0);
        const but = [...c.des].sort((a, b) => n(b) - n(a))[0];
        c.garde = c.des.map((f) => f === but);
      }
      if (relancer(p)) return;
    }
    monterDansLaCage(p);
  } else if (p.phase === 'combat') finDuCombat(p);
  else if (p.phase === 'resultat') {
    const ch = p.bilan!.choix;
    continuer(p, ch.length ? (r === 'hasard' ? ch[0] : meilleure(p, ch)) : null);
  } else if (p.phase === 'offres') {
    const l = p.contrats.map((c) => c.org), n = monNiveau(p);
    const bon = r === 'hasard' ? l[entier(p.h, l.length)] : [...l].reverse().find((o) => niveauDuRang(o, 12) <= n + (r === 'prudent' ? -2 : 1));
    if (bon === undefined && p.org) rester(p); else signer(p, bon ?? l[0], r === 'prudent' ? 'prime' : 'titre');
  }
}
function depenser(p: Partie, r: Robot): void {
  if (r === 'expert') ranger(p);
  const ordre = [...p.stats.keys()].sort((a, b) => p.stats[b] - p.stats[a]);
  if (r === 'prudent') ordre.reverse();
  for (let i = 0; i < 40; i++) {
    const s = (r === 'expert' ? ordre.slice(0, 5) : ordre).map((x) => [x, prixCoach(p, x) ?? Infinity]).sort((a, b) => a[1] - b[1])[0];
    if (s[1] <= p.argent * (r === 'expert' ? 1 : 0.7)) { payerCoach(p, s[0]); continue; }
    const id = ['champion', 'pro', 'club'].find((x) => prixPack(p, x) <= p.argent * (r === 'expert' ? 1 : 0.6));
    if (!id || !ouvrirPack(p, id)) break;
    prendreCarte(p, meilleure(p, p.tirage!.choix));
  }
  ranger(p);
  if (p.reserve.length > 12) vendreReserve(p);
}
export function carriere(p: Partie, r: Robot, maxCombats = 150): Partie {
  if (!p.offres.length && p.phase === 'carriere') proposer(p);
  while (p.phase !== 'fin' && p.carriere.length < maxCombats) jouerUnTour(p, r);
  return p;
}
