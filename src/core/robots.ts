import { modele, valeur, type Carte, type Cle } from './cartes.ts';
import { PLACES } from './donnees.ts';
import {
  chancesContre, choisirAdversaire, continuer, evoluer, finDuCombat, monNiveau, monterDansLaCage, niveauDuRang, ouvrirPack, PACKS, payerCoach, prendreCarte, prixCoach, prixEvolution, prixPack, proposer, relancer, rester, signer, vendreReserve, type Partie,
} from './partie.ts';
import { entier } from './rng.ts';

/** Quatre façons de jouer, pour régler la difficulté sans la deviner. L'expert optimise tout. */
export type Robot = 'hasard' | 'prudent' | 'malin' | 'expert';

/** Les règles que le niveau affiché ne compte pas : le camp, l'argent, les combats particuliers. Leur part se lit sur l'échelle des cartes. */
const HORS_NIVEAU = new Set<Cle>(['relances', 'des', 'paire', 'brelan', 'carre', 'varie', 'gros', 'pipe', 'joker', 'huit', 'points', 'coach', 'second', 'bourse', 'finition', 'prix', 'interets', 'jackpot', 'titre', 'fort']);
/** Ce que vaut une carte pour la suite de la carrière : sa force au combat, ou ce qu'elle fait gagner au camp. */
function merite(p: Partie, c: Carte): number {
  const m = modele(c.id), main = p.main;
  p.main = main.filter((x) => x.id !== c.id);
  const sans = monNiveau(p);
  p.main = [...p.main, c];
  const avec = monNiveau(p);
  p.main = main;
  return avec / sans - 1 + (HORS_NIVEAU.has(m.cle) ? m.u * valeur(c) : 0);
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
    const n = p.offres.length;
    if (n === 1) { choisirAdversaire(p, 0); return; }
    const c = p.offres.map((a) => chancesContre(p, a, p.stats, 80));
    // Le malin et l'expert vont au combat le plus haut qu'ils gagnent assez souvent.
    const seuil = (i: number): number => (r !== 'expert' ? 0.45 : p.offres[i].genre === 'titre' ? 0.3 : 0.4);
    const bon = [...p.offres.keys()].reverse().find((i) => c[i] >= seuil(i)), sur = c.indexOf(Math.max(...c));
    choisirAdversaire(p, r === 'hasard' ? entier(p.h, n) : r === 'prudent' ? sur : bon ?? sur);
  } else if (p.phase === 'camp') {
    const c = p.camp!;
    if (r !== 'hasard' && c.relances > 0) {
      // L'expert vise un seul groupe ; les autres gardent tout ce qui est pareil.
      if (r === 'expert') {
        const n = (f: number): number => c.des.filter((x) => x === f).length * 3 + p.coachs[f];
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
/** L'expert joue comme un bon joueur : il fait évoluer son deck, vise les packs Panthéon et Mythique, puis la salle. */
function investir(p: Partie): void {
  for (const id of ['pantheon', 'mythe']) {
    if ((p.rayon.includes(id) || PACKS.some((x) => x.id === id)) && prixPack(p, id) <= p.argent && ouvrirPack(p, id)) prendreCarte(p, meilleure(p, p.tirage!.choix));
  }
  for (let i = 0; i < 6; i++) {
    const l = p.main.map((c, k) => [k, prixEvolution(p, c)] as const).filter(([, x]) => x !== null && x <= p.argent).sort((a, b) => b[1]! - a[1]!);
    if (!l.length || !evoluer(p, 'main', l[0][0])) break;
  }
}
function depenser(p: Partie, r: Robot): void {
  if (r === 'expert') { ranger(p); investir(p); }
  const ordre = [...p.stats.keys()].sort((a, b) => p.stats[b] - p.stats[a]);
  if (r === 'prudent') ordre.reverse();
  // L'expert met de côté pour un pack Panthéon dès qu'il peut en voir un, tant qu'il n'en a pas.
  const panth = [...p.main, ...p.reserve].some((c) => (c.rar ?? modele(c.id).rar) === 6);
  const garde = r === 'expert' && p.org >= 4 && !panth ? prixPack(p, 'pantheon') : 0, libre = (): number => p.argent - garde;
  for (let i = 0; i < 40; i++) {
    const s = (r === 'expert' ? ordre.slice(0, 5) : ordre).map((x) => [x, prixCoach(p, x) ?? Infinity]).sort((a, b) => a[1] - b[1])[0];
    if (s[1] <= libre() * (r === 'expert' ? 1 : 0.7)) { payerCoach(p, s[0]); continue; }
    const id = ['champion', 'pro', 'club'].find((x) => prixPack(p, x) <= libre() * (r === 'expert' ? 1 : 0.6));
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
export function course(p: Partie, r: Robot, maxCombats = 350): Partie {
  return carriere(p, r, maxCombats);
}
