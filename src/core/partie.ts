import { lireDes, type Gain } from './camp.ts';
import { effets, modele, niveauSuivant, RARETES, tirerCartes, type Carte, type Effets } from './cartes.ts';
import { chances, combattre, type Combattant, type Resultat } from './combat.ts';
import {
  AGE_ANCIEN, AGE_DECLIN, AGE_DEPART, BOURSES, COMBATS_PAR_AN, DEFAITES_FIN, DEFAITES_RENVOI, ETAGES, FORCE,
  NB_DES, niveau, NON_CLASSE, PLACES, RANG_TITRE, RELANCES, SOMMET, STAT_MAX, style, STYLES, VICTOIRES_AMATEUR, type Org, type Stats,
} from './donnees.ts';
import { PAYS, SURNOMS } from './noms.ts';
import { choisir, entier, entre, tirer, tirerPoids, type Hasard } from './rng.ts';

export interface Identite { prenom: string; nom: string; surnom: string; pays: string; style: string }
export type Issue = 'V' | 'D';
export type Genre = 'normal' | 'titre' | 'defense' | 'preavis' | 'revanche';
export interface Adversaire {
  identite: Identite; stats: Stats; cartes: Carte[];
  v: number; d: number; ko: number; sou: number; derniers: Issue[];
  /** 0 : champion. */
  rang: number; genre: Genre; bourse: number;
}
export interface Ligne { issue: Issue; nom: string; niveau: number; methode: string; round: number; org: string; titre: boolean; age: number; moi: number }
export type Suite = 'aucune' | 'signature' | 'ceinture' | 'renvoi' | 'perdue' | 'fin';
/** Tout ce que le combat a changé, calculé une fois : l'écran ne fait que le raconter. */
export interface Bilan {
  adversaire: Adversaire; resultat: Resultat; victoire: boolean; bourse: number; prime: number;
  rang: [number, number]; suite: Suite; choix: string[];
}
export type Phase = 'carriere' | 'camp' | 'combat' | 'resultat' | 'offres' | 'fin';
/** `pose` : le premier lancer a été montré. */
export interface Camp { des: number[]; garde: boolean[]; relances: number; payees: number; pose: boolean }

export interface Partie {
  version: 2; h: Hasard; identite: Identite; stats: Stats; coachs: number[];
  main: Carte[]; reserve: Carte[]; argent: number;
  etage: number; org: number; rang: number; champion: boolean; victoiresEtage: number; defenses: number;
  ceintures: { org: string; couleur: string }[]; carriere: Ligne[];
  phase: Phase; offres: Adversaire[]; choisi: number; camp: Camp | null; bilan: Bilan | null; niveauMax: number;
}

// ---- Lecture ----
export const orgDe = (p: Partie): Org => ETAGES[p.etage][p.org];
export const victoires = (p: Partie): number => p.carriere.filter((l) => l.issue === 'V').length;
export const defaites = (p: Partie): number => p.carriere.length - victoires(p);
export const derniers = (p: Partie): Issue[] => p.carriere.slice(-5).reverse().map((l) => l.issue);
export function defaitesDeSuite(p: Partie): number {
  let n = 0;
  while (n < p.carriere.length && p.carriere[p.carriere.length - 1 - n].issue === 'D') n++;
  return n;
}
const ageApres = (combats: number): number => AGE_DEPART + Math.floor(combats / COMBATS_PAR_AN);
export const age = (p: Partie): number => ageApres(p.carriere.length);
/** Vrai si la prochaine défaite fait perdre le contrat. */
export const menaceRenvoi = (p: Partie): boolean => defaitesDeSuite(p) === DEFAITES_RENVOI - 1 && p.etage > 0 && ageApres(p.carriere.length + 1) < AGE_ANCIEN;
export const mesEffets = (p: Partie): Effets => effets(p.main);
export const moi = (p: Partie): Combattant => ({ stats: p.stats, effets: mesEffets(p) });
export const lui = (a: Adversaire): Combattant => ({ stats: a.stats, effets: effets(a.cartes) });
export const rounds = (p: Partie, a: Adversaire): number => (a.genre === 'titre' || a.genre === 'defense' || orgDe(p).regle === 'longs' ? 5 : 3);
export const adversaire = (p: Partie): Adversaire => p.offres[p.choisi];
/** Part de victoires si le combat avait lieu maintenant, éventuellement avec d'autres statistiques. */
export const chancesContre = (p: Partie, a: Adversaire, stats: Stats = p.stats, n = 300): number =>
  chances({ stats, effets: mesEffets(p) }, lui(a), orgDe(p).regle, rounds(p, a), n);
export const niveauDuRang = (etage: number, rang: number): number => FORCE[etage].bas + ((FORCE[etage].haut - FORCE[etage].bas) * (NON_CLASSE - rang)) / NON_CLASSE;

// ---- Création ----
export function tirerIdentite(h: Hasard): Identite {
  const pays = PAYS[tirerPoids(h, PAYS.map((x) => x.poids))];
  return { prenom: choisir(h, pays.prenoms), nom: choisir(h, pays.noms), surnom: choisir(h, SURNOMS[pays.langue]), pays: pays.nom, style: choisir(h, STYLES).id };
}
/** Statistiques d'un style pour un niveau donné : la moyenne tombe juste, le style se voit. */
export function statsDe(h: Hasard, id: string, niv: number, ecart = 8 + niv * 0.1, bruit = 4): Stats {
  const t = style(id);
  const brut = Array.from({ length: 8 }, (_, i) => ((t.fort as readonly number[]).includes(i) ? ecart : (t.faible as readonly number[]).includes(i) ? -ecart : 0) + entre(h, -bruit, bruit));
  const moyenne = brut.reduce((a, b) => a + b, 0) / 8;
  return brut.map((x) => Math.round(Math.max(5, Math.min(STAT_MAX, niv + x - moyenne))));
}
export function nouvellePartie(graine: number, identite: Identite): Partie {
  const p: Partie = {
    version: 2, h: { s: graine | 0 }, identite, stats: statsDe({ s: 1 }, identite.style, 27, 10, 0), coachs: [0, 0, 0, 0, 0, 0, 0, 0],
    main: [], reserve: [], argent: 0, etage: 0, org: 0, rang: NON_CLASSE, champion: false, victoiresEtage: 0, defenses: 0,
    ceintures: [], carriere: [], phase: 'carriere', offres: [], choisi: -1, camp: null, bilan: null, niveauMax: 27,
  };
  proposer(p);
  return p;
}

// ---- Les trois adversaires ----
function creer(p: Partie, rang: number, genre: Genre): Adversaire {
  const h = p.h, identite = tirerIdentite(h);
  const niv = niveauDuRang(p.etage, rang) + (rang ? entre(h, -1.5, 1.5) : 0) + (genre === 'defense' ? Math.min(14, p.defenses * 2) + entre(h, -4, 0) : 0);
  const combats = Math.round([2, 6, 11, 15, 18][p.etage] + entre(h, 0, 5) + (NON_CLASSE - rang) * 0.4);
  const part = 0.55 + 0.03 * (NON_CLASSE - rang) + entre(h, -0.05, 0.08);
  const v = Math.max(1, Math.min(combats, Math.round(combats * part))), d = combats - v;
  const fort = style(identite.style).fort as readonly number[], cherche = (s: number): boolean => fort.includes(s);
  const ko = Math.round(v * (cherche(0) ? 0.55 : 0.28)), sou = Math.min(v - ko, Math.round(v * (cherche(4) ? 0.5 : 0.18)));
  const forme: Issue[] = [];
  for (let i = 0, rv = v, rd = d; i < Math.min(5, combats); i++) { const g = tirer(h) < rv / (rv + rd); forme.push(g ? 'V' : 'D'); if (g) rv--; else rd--; }
  return {
    identite, stats: statsDe(h, identite.style, Math.min(94, niv)), cartes: rang === 0 && p.etage >= 2 || genre === 'defense' ? tirerCartes(h, 1, [0, 1, 0], []).map((id) => ({ id, niv: 1 })) : [],
    v, d, ko, sou, derniers: forme, rang, genre, bourse: bourse(p, rang, genre),
  };
}
function bourse(p: Partie, rang: number, genre: Genre): number {
  const x = BOURSES[p.etage] * (1 + (NON_CLASSE - rang) * 0.05) * (genre === 'titre' || genre === 'defense' ? 1.6 : genre === 'preavis' ? 2 : genre === 'revanche' ? 1.5 : 1)
    * (orgDe(p).regle === 'bourses' ? 1.5 : 1);
  return Math.round(x / 50) * 50;
}
/** Ce que le combat rapporte avec les cartes du moment : en changer avant le camp change la bourse. */
export const bourseDe = (p: Partie, a: Adversaire): number => Math.round((a.bourse * (1 + mesEffets(p).bourse)) / 50) * 50;
/** Le champion se mérite : être dans les trois premiers, et sortir d'une victoire. */
export const titreOuvert = (p: Partie): boolean => p.etage > 0 && !p.champion && p.rang <= RANG_TITRE && defaitesDeSuite(p) === 0;
export function proposer(p: Partie, revanche: Adversaire | null = null): void {
  const h = p.h, l: Adversaire[] = [];
  if (p.champion) l.push(creer(p, 1, 'defense'), creer(p, 2 + entier(h, 2), 'defense'), creer(p, 4 + entier(h, 3), 'defense'));
  else if (p.etage === 0) l.push(creer(p, 11, 'normal'), creer(p, 7, 'normal'), creer(p, 2, 'normal'));
  else if (p.rang <= RANG_TITRE) {
    l.push(creer(p, p.rang + 2 + entier(h, 2), 'normal'), creer(p, p.rang === 1 ? 2 : p.rang - 1, 'normal'));
    l.push(titreOuvert(p) ? creer(p, 0, 'titre') : creer(p, p.rang === 1 ? 5 : p.rang + 1, 'normal'));
  }
  else {
    // Au-dessous du top 3 : le voisin, un peu plus haut, et le gros coup.
    const a = p.rang - 1;
    l.push(creer(p, a, 'normal'), creer(p, Math.max(2, a - 1 - entier(h, 2)), 'normal'), creer(p, Math.max(1, a - 3 - entier(h, 2)), 'normal'));
  }
  // Un combat qui arrive au dernier moment, ou celui qui t'a battu : jamais à la place d'un titre.
  const i = entier(h, 2);
  if (revanche && revanche.genre !== 'titre' && !p.champion) l[1] = { ...revanche, v: revanche.v + 1, derniers: ['V', ...revanche.derniers.slice(0, 4)], genre: 'revanche', bourse: bourse(p, revanche.rang, 'revanche') };
  else if (!p.champion && p.carriere.length > 1 && tirer(h) < 0.35) l[i] = { ...l[i], genre: 'preavis', bourse: bourse(p, l[i].rang, 'preavis') };
  p.offres = l;
  p.choisi = -1;
}

// ---- Le camp ----
export function choisirAdversaire(p: Partie, i: number): void {
  if (p.phase !== 'carriere' || !p.offres[i]) return;
  p.choisi = i;
  p.phase = 'camp';
  const n = RELANCES + mesEffets(p).relances + (orgDe(p).regle === 'relance' ? 1 : 0) - (p.offres[i].genre === 'preavis' ? 1 : 0);
  p.camp = { des: lancer(p, NB_DES + mesEffets(p).des), garde: [], relances: n, payees: 0, pose: false };
  p.camp.garde = p.camp.des.map(() => false);
}
const lancer = (p: Partie, n: number): number[] => Array.from({ length: n }, () => entier(p.h, 8));
export const prixSeance = (p: Partie): number => Math.round(BOURSES[p.etage] * 0.25 * 2 ** (p.camp?.payees ?? 0) / 50) * 50;
/** Relance les dés qui ne sont pas gardés. Sans relance en réserve, la séance se paie. */
export function relancer(p: Partie): boolean {
  const c = p.camp;
  if (p.phase !== 'camp' || !c || c.garde.every(Boolean)) return false;
  if (c.relances > 0) c.relances--;
  else {
    const prix = prixSeance(p);
    if (p.argent < prix) return false;
    p.argent -= prix;
    c.payees++;
  }
  c.des = c.des.map((f, i) => (c.garde[i] ? f : entier(p.h, 8)));
  return true;
}
export const gainsCamp = (p: Partie): Gain[] => lireDes(p.camp!.des, p.coachs, mesEffets(p), orgDe(p).regle === 'camp' ? 1 : 0);
/** Passé 30 ans, le physique recule un peu plus à chaque camp. C'est ce qui finit par arrêter les plus grands. */
export function declin(p: Partie): number {
  const n = Math.max(0, age(p) - AGE_DECLIN + 1);
  return 2 * n * (n + 1);
}
export function appliquer(stats: Stats, gains: readonly Gain[], perte = 0): Stats {
  const s = [...stats];
  for (const g of gains) s[g.stat] = Math.min(STAT_MAX, s[g.stat] + g.points);
  for (let i = 0; i < perte; i++) s[(i * 5) % 8] = Math.max(5, s[(i * 5) % 8] - 1);
  return s;
}
export const statsApresCamp = (p: Partie): Stats => appliquer(p.stats, gainsCamp(p), declin(p));

// ---- Le combat et ses suites ----
/** Tout est décidé et sauvé ici : fermer le jeu pendant le combat ne change pas son résultat. */
export function monterDansLaCage(p: Partie): void {
  if (p.phase !== 'camp') return;
  p.stats = statsApresCamp(p);
  p.niveauMax = Math.max(p.niveauMax, niveau(p.stats));
  p.camp = null;
  const a = adversaire(p), e = mesEffets(p), org = orgDe(p);
  const r = combattre(p.h, moi(p), lui(a), org.regle, rounds(p, a)), victoire = r.vainqueur === 0, avantLimite = !r.methode.startsWith('D');
  const gain = Math.round((bourseDe(p, a) * (victoire ? 1 : 0.5)) / 50) * 50;
  const prime = victoire && avantLimite ? Math.round((gain * (0.4 + e.finition + (r.round === 1 ? 0.3 : 0))) / 50) * 50 : 0;
  p.argent += gain + prime;
  const avant = p.champion ? 0 : p.rang, titre = a.genre === 'titre' || a.genre === 'defense';
  p.carriere.push({ issue: victoire ? 'V' : 'D', nom: `${a.identite.prenom} ${a.identite.nom}`, niveau: niveau(a.stats), methode: r.methode, round: r.round, org: org.nom, titre, age: age(p), moi: niveau(p.stats) });
  let suite: Suite = 'aucune';
  if (victoire) {
    p.victoiresEtage++;
    if (a.genre === 'defense') p.defenses++;
    else if (a.genre === 'titre') { p.champion = true; p.rang = 0; p.defenses = 0; suite = 'ceinture'; if (!p.ceintures.some((c) => c.org === org.nom)) p.ceintures.push({ org: org.nom, couleur: org.couleur }); }
    else if (p.etage === 0) { if (p.victoiresEtage >= VICTOIRES_AMATEUR) suite = 'signature'; }
    else p.rang = Math.min(p.rang, a.rang);
  } else {
    if (p.champion) { p.champion = false; p.rang = 1; suite = 'perdue'; }
    else if (p.etage > 0) p.rang = Math.min(NON_CLASSE, p.rang + (titre ? 1 : 2));
    const n = defaitesDeSuite(p);
    if (n >= DEFAITES_FIN) suite = 'fin';
    // Un ancien ne redescend plus d'un étage : il finit là où il est monté.
    else if (n === DEFAITES_RENVOI && p.etage > 0 && age(p) < AGE_ANCIEN) suite = 'renvoi';
  }
  p.bilan = {
    adversaire: a, resultat: r, victoire, bourse: gain, prime, suite, rang: [avant, p.champion ? 0 : p.rang],
    choix: victoire ? tirerCartes(p.h, 3, titre ? [0, 70, 30] : [66, 29, 5], [...p.main, ...p.reserve]) : [],
  };
  p.phase = 'combat';
}
export function finDuCombat(p: Partie): void { if (p.phase === 'combat') p.phase = 'resultat'; }

export type Ajout = 'main' | 'reserve' | 'niveau';
export function ajouterCarte(p: Partie, id: string): Ajout {
  const deja = [...p.main, ...p.reserve].find((c) => c.id === id);
  if (deja) { deja.niv = niveauSuivant(deja); return 'niveau'; }
  const place = p.main.length < PLACES;
  (place ? p.main : p.reserve).push({ id, niv: 1 });
  return place ? 'main' : 'reserve';
}
/** Après le résultat : la carte choisie (ou aucune), puis la suite de la carrière. */
export function continuer(p: Partie, carte: string | null): void {
  const b = p.bilan;
  if (p.phase !== 'resultat' || !b) return;
  if (carte && b.choix.includes(carte)) ajouterCarte(p, carte);
  p.bilan = null;
  if (b.suite === 'fin') { p.phase = 'fin'; p.offres = []; return; }
  if (b.suite === 'signature' || (b.suite === 'ceinture' && p.etage < SOMMET)) { p.phase = 'offres'; p.offres = []; return; }
  if (b.suite === 'renvoi') {
    p.etage--;
    p.org = entier(p.h, ETAGES[p.etage].length);
    p.rang = p.etage ? 6 : NON_CLASSE;
    p.victoiresEtage = p.etage ? 0 : VICTOIRES_AMATEUR - 1;
  }
  p.phase = 'carriere';
  proposer(p, b.victoire || b.suite === 'renvoi' || tirer(p.h) < 0.5 ? null : b.adversaire);
}
/** Arrêter de soi-même, entre deux combats. */
export function raccrocher(p: Partie): void { if (p.phase === 'carriere') { p.phase = 'fin'; p.offres = []; } }
export function signer(p: Partie, org: number): void {
  if (p.phase !== 'offres' || !ETAGES[p.etage + 1]?.[org]) return;
  p.etage++;
  p.org = org;
  p.rang = NON_CLASSE;
  p.champion = false;
  p.victoiresEtage = 0;
  p.phase = 'carriere';
  proposer(p);
}

// ---- La salle ----
const PRIX_COACH = [1500, 5000, 14000] as const;
export const COACH_MAX = PRIX_COACH.length;
const rabais = (p: Partie, n: number): number => Math.round((n * (1 - mesEffets(p).prix)) / 50) * 50;
export const prixCoach = (p: Partie, stat: number): number | null => (p.coachs[stat] >= COACH_MAX ? null : rabais(p, PRIX_COACH[p.coachs[stat]]));
export function payerCoach(p: Partie, stat: number): boolean {
  const prix = prixCoach(p, stat);
  if (prix === null || p.argent < prix) return false;
  p.argent -= prix;
  p.coachs[stat]++;
  return true;
}
export const CAISSES = [
  { nom: 'Caisse du club', prix: 1000, cartes: 1, poids: [74, 23, 3], texte: '1 carte' },
  { nom: 'Caisse pro', prix: 4000, cartes: 2, poids: [0, 88, 12], texte: '2 cartes, rares au moins' },
  { nom: 'Caisse du champion', prix: 10000, cartes: 3, poids: [0, 60, 40], texte: '3 cartes, dont une légendaire' },
] as const;
export const prixCaisse = (p: Partie, i: number): number => rabais(p, CAISSES[i].prix);
export function ouvrirCaisse(p: Partie, i: number): { id: string; ajout: Ajout }[] | null {
  const c = CAISSES[i], prix = prixCaisse(p, i);
  if (p.argent < prix) return null;
  const tout = [...p.main, ...p.reserve];
  const ids = tirerCartes(p.h, c.cartes, c.poids, tout);
  if (!ids.length) return null;
  if (i === 2 && !ids.some((id) => modele(id).rar === 2)) {
    const or = tirerCartes(p.h, 1, [0, 0, 1], tout);
    if (modele(or[0]).rar === 2) ids[ids.length - 1] = or[0];
  }
  p.argent -= prix;
  return ids.map((id) => ({ id, ajout: ajouterCarte(p, id) }));
}

// ---- Les cartes ----
/** Échange une carte équipée et une carte de côté ; une place libre se remplit sans échange. */
export function equiper(p: Partie, reserve: number, place: number): void {
  const c = p.reserve[reserve];
  if (!c) return;
  if (place < p.main.length) { p.reserve[reserve] = p.main[place]; p.main[place] = c; }
  else if (p.main.length < PLACES) { p.main.push(c); p.reserve.splice(reserve, 1); }
}
export function ranger(p: Partie, place: number): void { const [c] = p.main.splice(place, 1); if (c) p.reserve.push(c); }
export const prixVente = (c: Carte): number => RARETES[modele(c.id).rar].vente * c.niv;
export function vendre(p: Partie, reserve: number): void { const [c] = p.reserve.splice(reserve, 1); if (c) p.argent += prixVente(c); }
