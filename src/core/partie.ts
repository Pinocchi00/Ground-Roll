import { FAILLE, formeTotale, lireDes, plusGros, proposerGarde, type Gain } from './camp.ts';
import { effets, LIMITE_MAX, modele, pleine, poidsRarete, RARETES, SERIE_MAX, tirerCartes, verrous, type Carte, type Cle, type Effets, type Famille, type Rarete } from './cartes.ts';
import { chances, chancesParMorceaux, combattre, type Chiffres, type Combattant, type Declic, type Resultat } from './combat.ts';
import {
  AGE_DECLIN, AGE_DEPART, AGE_FIN, COMBATS_PAR_AN, COUT_DEFAITE, DEFAITES_FIN, DEFAITES_RENVOI, DES_MAX, moyenne, NB_DES, NIVEAU_DEPART, NON_CLASSE, ORGS, PLACES, RANG_TITRE, RELANCES, SANS_CONTRAT, SOMMET, style, STYLES, VICTOIRES_AMATEUR, type Org, type Stats,
} from './donnees.ts';
import { PAYS, SURNOMS } from './noms.ts';
import { choisir, entier, entre, tirer, tirerPoids, type Hasard } from './rng.ts';

export interface Identite { prenom: string; nom: string; surnom: string; pays: string; style: string }
export type Issue = 'V' | 'D';
export type Genre = 'normal' | 'titre' | 'defense' | 'principal' | 'revanche';
/** Ce que vaut la carte gagnée : plus le combat est dur, plus elle est belle. */
export type Butin = 0 | 1 | 2;
/** Un combattant de l'organisation : il garde son nom, son niveau et son palmarès d'un combat à l'autre. */
export interface Rival { identite: Identite; stats: Stats; v: number; d: number; ko: number; sou: number; derniers: Issue[] }
/** Un rival, dans le combat qu'on te propose. */
export interface Adversaire extends Rival {
  /** 0 : champion. */
  rang: number; genre: Genre; bourse: number; butin: Butin;
}
export interface Ligne {
  issue: Issue; identite: Identite; niveau: number; v: number; d: number; methode: string; detail: string; round: number; org: number; titre: boolean; age: number; moi: number; rang: number;
}
export type Suite = 'aucune' | 'signature' | 'contrats' | 'ceinture' | 'renvoi' | 'descente' | 'perdue' | 'fin';
/** Tout ce que le combat a changé, calculé une fois : l'écran ne fait que le raconter. */
export interface Bilan {
  adversaire: Adversaire; resultat: Resultat; victoire: boolean; bourse: number; prime: number; interets: number;
  rang: [number, number]; suite: Suite; choix: string[]; moi: number;
  /** La forme apportée au camp, la gloire gagnée, et par combien le jackpot a multiplié la bourse. */
  forme: number; gloire: number; jackpot: number;
  rounds: number; dernier: boolean;
}
export type Phase = 'carriere' | 'camp' | 'combat' | 'resultat' | 'offres' | 'fin';
/** `pose` : le premier lancer a été montré. */
export interface Camp { des: number[]; garde: boolean[]; relances: number; payees: number; pose: boolean }
/** Les trois clauses d'un contrat : on n'en obtient qu'une. `force` 0 : refusée, 1 : obtenue, 2 : négociée à la hausse. */
export type Clause = 'prime' | 'bourse' | 'titre';
export interface Contrat { clause: Clause; force: 0 | 1 | 2 }
export interface Totaux { lances: number; touches: number; knockdowns: number; amenees: number; soumissions: number; gains: number; serie: number; defenses: number; /** La plus grosse forme apportée dans la cage. */ forme: number; /** Le dernier combat, gagné. */ adieu: boolean }

export interface Partie {
  version: 4; h: Hasard; identite: Identite; stats: Stats; coachs: number[];
  main: Carte[]; reserve: Carte[]; argent: number;
  org: number; rang: number; champion: boolean; victoiresOrg: number; defenses: number; contrat: Contrat;
  ceintures: number[]; carriere: Ligne[]; totaux: Totaux;
  /** Les succès gagnés pendant cette carrière, pour la fin. */
  succes: string[];
  /** Ceux que le prochain résultat annoncera. */
  annonces: string[];
  /** Les cartes qu'aucun pack ne montre encore : un succès les ouvre. */
  verrous: string[];
  /** Ce que la carrière laisse derrière elle. */
  gloire: number;
  /** Vrai quand le combat à venir est annoncé comme le dernier. */
  adieu: boolean;
  /** Les seize autres, du champion au dernier. Ton rang dit où tu te places entre eux. */
  liste: Rival[]; bourreau: Identite | null;
  phase: Phase; offres: Adversaire[]; choisi: number; camp: Camp | null; bilan: Bilan | null; niveauMax: number;
  /** Les organisations qui proposent un contrat, et la clause déjà négociée avec chacune. */
  contrats: { org: number; contrat: Contrat | null }[]; attente: number;
  /** Les trois packs du moment, et le pack ouvert où il reste à choisir. */
  rayon: string[]; tirage: { pack: string; choix: string[] } | null;
}

// ---- Lecture ----
/** Les combats pros : tous ceux qui suivent la première signature, même sans contrat. */
export const pro = (p: Partie): Ligne[] => { const i = p.carriere.findIndex((l) => l.org > 0); return i < 0 ? [] : p.carriere.slice(i); };
export const orgDe = (p: Partie): Org => (p.org === 0 && pro(p).length ? SANS_CONTRAT : ORGS[p.org]);
export const orgLigne = (p: Partie, l: Ligne): Org => (l.org === 0 && pro(p).includes(l) ? SANS_CONTRAT : ORGS[l.org]);
const compte = (l: readonly Ligne[], x: Issue): number => l.reduce((n, y) => n + +(y.issue === x), 0);
export const victoires = (p: Partie): number => compte(p.carriere, 'V');
export const defaites = (p: Partie): number => compte(p.carriere, 'D');
/** Le palmarès qui compte : chez les pros dès la signature, en amateur avant. */
export const palmares = (p: Partie): [number, number] => { const l = p.org || pro(p).length ? pro(p) : p.carriere; return [compte(l, 'V'), compte(l, 'D')]; };
/** Les cinq derniers résultats du palmarès affiché : les combats amateurs n'y sont plus une fois passé pro. */
export const derniers = (p: Partie): Issue[] => (p.org || pro(p).length ? pro(p) : p.carriere).slice(-5).reverse().map((l) => l.issue);
const deSuite = (p: Partie, x: Issue): number => { let n = 0; while (n < p.carriere.length && p.carriere[p.carriere.length - 1 - n].issue === x) n++; return n; };
export const defaitesDeSuite = (p: Partie): number => deSuite(p, 'D');
export const victoiresDeSuite = (p: Partie): number => deSuite(p, 'V');
/**
 * Le temps passé, en demi-années : un combat en prend une, une défaite en prend deux de plus, le temps de s'en remettre.
 * Une défaite n'ôte pourtant jamais le dernier combat : il est toujours annoncé.
 */
export const DUREE = (AGE_FIN - AGE_DEPART) * COMBATS_PAR_AN;
const temps = (p: Partie): number => Math.min(DUREE - 1, p.carriere.length + COUT_DEFAITE * defaites(p));
/** Les combats qu'il reste à faire sans plus jamais perdre, le prochain compris. */
export const resteAFaire = (p: Partie): number => (p.adieu ? 1 : DUREE - temps(p));
export const age = (p: Partie): number => AGE_DEPART + Math.floor(temps(p) / COMBATS_PAR_AN);
/** Vrai si le prochain combat est le dernier : l'âge, ou toi qui l'as décidé. */
export const dernierCombat = (p: Partie): boolean => resteAFaire(p) === 1;
/** Vrai si la prochaine défaite fait perdre le contrat. */
export const menaceRenvoi = (p: Partie): boolean => defaitesDeSuite(p) === DEFAITES_RENVOI - 1 && p.org > 0;
export const mesEffets = (p: Partie): Effets => effets(p.main);
export const rounds = (p: Partie, a: Adversaire): number => (a.genre === 'titre' || a.genre === 'defense' || a.genre === 'principal' || orgDe(p).regle === 'longs' || dernierCombat(p) ? (p.org || pro(p).length ? 5 : 3) : 3);
export const adversaire = (p: Partie): Adversaire => p.offres[p.choisi];
/** Le rang qui ouvre le combat de ceinture : le top 3, ou mieux si le contrat le dit. */
export const rangTitre = (p: Partie): number => (p.contrat.clause === 'titre' ? [RANG_TITRE, 8, 11][p.contrat.force] : RANG_TITRE);

/** Ce que pèse chaque effet de combat, en part de niveau et par unité : mesuré par tools/equilibre.ts. */
const POIDS: Partial<Record<Cle, number>> = {
  lourde: 0.0032, tibias: 0.0035, genou: 0.0024, slam: 0.0023, etau: 0.00071, esquive: 0.0044, cou: 0.047, souffle: 0.31,
  debut: 0.43, glace: 0.0068, unedeux: 0.043, faucheur: 0.00054, corps: 0.3, bulldozer: 0.064, toile: 0.027, pivot: 0.026,
  roc: 0.39, apnee: 0.021, fin: 0.23, jambes: 0.016, releve: 0.013, defense: 0.08, blesse: 0.2, knockdown: 0.027,
  serrure: 0.024, contre: 0.043, colle: 0.024, soin: 0.002, marteau: 0.019, coudes: 0.018, garde: 0.03, eclair: 0.0057,
  altitude: 0.13, mur: 0.17, echo: 0.0016, foudre: 0.001, boa: 0.041, miracle: 0.0011, vies: 0.26,
};
/** Les cartes qui montent toutes tes stats, et de combien en ce moment. */
const permanents = (p: Partie, e: Effets): [Cle, number][] => [
  ['parFrappe', e.parFrappe], ['parSol', e.parSol], ['parPhysique', e.parPhysique], ['serie', e.serie * Math.min(SERIE_MAX, victoiresDeSuite(p))],
  ['limite', e.limite && e.limite * Math.min(LIMITE_MAX, finitions(p))], ['ceintures', e.ceintures * p.ceintures.length],
];
/** Victoires avant la limite, depuis le début. */
export const finitions = (p: Partie): number => p.carriere.filter((l) => l.issue === 'V' && !l.methode.startsWith('D')).length;
const elan = (p: Partie, e: Effets): number => permanents(p, e).reduce((n, [, x]) => n + x, 0);
/** Tes statistiques telles qu'elles comptent dans la cage, cartes comprises. */
export function statsVues(p: Partie, stats: Stats = p.stats): Stats { const t = elan(p, mesEffets(p)); return stats.map((x) => Math.round(x * (1 + t))); }
/** Ton niveau, cartes comprises. C'est le même chiffre que celui des adversaires : à niveau égal, une chance sur deux. */
export function monNiveau(p: Partie, stats: Stats = p.stats): number {
  const e = mesEffets(p);
  let k = 1 + elan(p, e);
  for (const c of Object.keys(POIDS) as (keyof typeof POIDS)[]) k += POIDS[c]! * e[c];
  return Math.round(moyenne(stats) * k);
}
export const niveauDe = (a: Adversaire): number => Math.round(moyenne(a.stats));
/** Toi, face à cet adversaire-là : les cartes qui dépendent du combat sont appliquées ici. */
export function moi(p: Partie, a: Adversaire, stats: Stats = p.stats, forme = 0): Combattant {
  const e = mesEffets(p), l = permanents(p, e);
  if (a.genre === 'titre' || a.genre === 'defense') l.push(['titre', e.titre]);
  if (niveauDe(a) > monNiveau(p, stats)) l.push(['fort', e.fort]);
  e.tout = forme + l.reduce((n, [, x]) => n + x, 0);
  return { stats, effets: e, ouverture: l.filter(([, x]) => x > 0).map(([cle, x]): Declic => ({ cle, mot: `+${Math.round(100 * x)} %` })) };
}
/** Les points faibles d'un adversaire : ses deux statistiques les plus basses. Y tomber aux dés double la forme. */
export const failles = (a: Rival): number[] => [...a.stats.keys()].sort((i, j) => a.stats[i] - a.stats[j] || i - j).slice(0, 2);
const VIDE = effets([]);
export const lui = (a: Adversaire): Combattant => ({ stats: a.stats, effets: VIDE });
/** Part de victoires si le combat avait lieu maintenant, éventuellement avec d'autres statistiques. */
export const chancesContre = (p: Partie, a: Adversaire, stats: Stats = p.stats, n = 300, forme = 0): number => chances(moi(p, a, stats, forme), lui(a), rounds(p, a), n);
/** Le même calcul, par petits morceaux. */
export const compterVictoires = (p: Partie, a: Adversaire, stats: Stats, forme = 0): Generator<undefined, number> => chancesParMorceaux(moi(p, a, stats, forme), lui(a), rounds(p, a));
export const niveauDuRang = (org: number, rang: number): number => ORGS[org].bas + ((ORGS[org].haut - ORGS[org].bas) * (NON_CLASSE - rang)) / NON_CLASSE;

// ---- Création ----
export function tirerIdentite(h: Hasard): Identite {
  const pays = PAYS[tirerPoids(h, PAYS.map((x) => x.poids))];
  return { prenom: choisir(h, pays.prenoms), nom: choisir(h, pays.noms), surnom: choisir(h, SURNOMS[pays.langue]), pays: pays.nom, style: choisir(h, STYLES).id };
}
/** Statistiques d'un style pour un niveau donné : la moyenne tombe juste, le style se voit autant à tous les niveaux. */
export function statsDe(h: Hasard, id: string, niv: number, part = 0.26, bruit = 0.09): Stats {
  const t = style(id);
  const brut = Array.from({ length: 8 }, (_, i) => 1 + ((t.fort as readonly number[]).includes(i) ? part : (t.faible as readonly number[]).includes(i) ? -part : 0) + entre(h, -bruit, bruit));
  const m = moyenne(brut);
  return brut.map((x) => Math.max(5, Math.round((niv * x) / m)));
}
/** Les départs : le premier est toujours là, les autres se gagnent avec les succès. */
export type Depart = 'rien' | 'pecule' | 'carte' | 'coach' | 'talent' | 'epique';
/** `succes` : ceux des carrières d'avant ; ils disent quelles cartes existent. Sans eux, tout est ouvert. */
export function nouvellePartie(graine: number, identite: Identite, depart: Depart = 'rien', succes?: readonly string[]): Partie {
  const p: Partie = {
    version: 4, h: { s: graine | 0 }, identite, stats: statsDe({ s: 1 }, identite.style, NIVEAU_DEPART, 0.3, 0), coachs: [0, 0, 0, 0, 0, 0, 0, 0],
    main: [], reserve: [], argent: 0, org: 0, rang: NON_CLASSE, champion: false, victoiresOrg: 0, defenses: 0, contrat: { clause: 'prime', force: 0 },
    ceintures: [], carriere: [], totaux: { lances: 0, touches: 0, knockdowns: 0, amenees: 0, soumissions: 0, gains: 0, serie: 0, defenses: 0, forme: 0, adieu: false }, succes: [], annonces: [], verrous: succes ? verrous(succes) : [], gloire: 0, adieu: false,
    liste: [], bourreau: null, phase: 'carriere', offres: [], choisi: -1, camp: null, bilan: null, niveauMax: NIVEAU_DEPART, contrats: [], attente: 0, rayon: [], tirage: null,
  };
  if (depart === 'pecule') p.argent = 2500;
  if (depart === 'carte') p.main.push({ id: tirerCartes(p.h, 1, [0, 0, 1, 0, 0, 0], [], undefined, p.verrous)[0], niv: 1 });
  if (depart === 'coach') p.coachs[style(identite.style).fort[0]] = 2;
  if (depart === 'talent') p.stats = p.stats.map((x) => x + 2);
  if (depart === 'epique') p.main.push({ id: tirerCartes(p.h, 1, [0, 0, 0, 1, 0, 0], [], undefined, p.verrous)[0], niv: 1 });
  p.niveauMax = monNiveau(p);
  peupler(p);
  proposer(p);
  return p;
}

/** Des succès viennent de tomber : la carrière les garde, le prochain résultat les annonce, leurs cartes entrent dans les packs. `tous` : ceux de toutes les carrières. */
export function noterSucces(p: Partie, neufs: readonly string[], tous: readonly string[]): void {
  p.succes.push(...neufs);
  p.annonces.push(...neufs);
  p.verrous = verrous(tous);
}

// ---- Le classement ----
function creer(h: Hasard, org: number, place: number): Rival {
  const identite = tirerIdentite(h), haut = NON_CLASSE - place;
  const combats = Math.round([2, 5, 8, 10, 13, 15, 18, 20, 22][org] + entre(h, 0, 4) + haut * 0.35);
  const v = Math.max(1, Math.min(combats, Math.round(combats * (0.56 + 0.02 * haut + entre(h, -0.05, 0.08))))), d = combats - v;
  const fort = style(identite.style).fort as readonly number[];
  const ko = Math.round(v * (fort.includes(0) ? 0.5 : 0.28)), sou = Math.min(v - ko, Math.round(v * (fort.includes(4) ? 0.45 : 0.18)));
  const derniers: Issue[] = [];
  for (let i = 0, rv = v, rd = d; i < Math.min(5, combats); i++) { const g = tirer(h) < rv / (rv + rd); derniers.push(g ? 'V' : 'D'); if (g) rv--; else rd--; }
  return { identite, stats: statsDe(h, identite.style, niveauDuRang(org, place)), v, d, ko, sou, derniers };
}
function peupler(p: Partie): void {
  const noms = new Set<string>([p.identite.nom]);
  p.liste = [];
  // Deux rivaux n'ont jamais le même nom : c'est lui qu'on lit partout.
  while (p.liste.length < NON_CLASSE) { const x = creer(p.h, p.org, p.liste.length); if (!noms.has(x.identite.nom)) { noms.add(x.identite.nom); p.liste.push(x); } }
}
/** Le classement tel qu'il s'affiche : le champion, les quinze, et toi à ta place (`null`). Non classé, tu fermes la marche. */
export const classement = (p: Partie): (Rival | null)[] => [...p.liste.slice(0, p.rang), null, ...p.liste.slice(p.rang)].slice(0, NON_CLASSE + 1);
const noter = (x: Rival, i: Issue): void => { if (i === 'V') x.v++; else x.d++; x.derniers = [i, ...x.derniers].slice(0, 5); };
/** Pendant que tu combats, les autres aussi : deux affiches entre voisins, et le mieux classé ne gagne pas toujours. */
function autresCombats(p: Partie, sauf: Rival | undefined): void {
  for (let n = 0; n < 2; n++) {
    const i = 1 + entier(p.h, p.liste.length - 2), [a, b] = [p.liste[i], p.liste[i + 1]];
    if (a === sauf || b === sauf) continue;
    const haut = tirer(p.h) < 0.65;
    noter(a, haut ? 'V' : 'D');
    noter(b, haut ? 'D' : 'V');
    if (!haut) { p.liste[i] = b; p.liste[i + 1] = a; }
  }
}
const meme = (a: Identite, b: Identite): boolean => a.nom === b.nom && a.prenom === b.prenom;

// ---- Les trois adversaires ----
const arrondir = (x: number): number => { const pas = x < 2000 ? 50 : x < 20_000 ? 100 : 500; return Math.round(x / pas) * pas; };
function bourse(p: Partie, rang: number, genre: Genre): number {
  const { regle, bourse: base } = orgDe(p);
  const occasion = { normal: 1, titre: 2, defense: 1.8 + 0.15 * p.defenses, principal: 1.5, revanche: 1.5 }[genre];
  return arrondir(base * (1 + (NON_CLASSE - rang) * 0.05) * occasion * (regle === 'bourses' || regle === 'longs' ? 1.3 : 1) * (p.contrat.clause === 'bourse' ? 1 + 0.2 * p.contrat.force : 1));
}
/** La bourse ordinaire d'une organisation à un rang donné, sans contrat ni carte. */
export const bourseBase = (org: number, rang: number): number => arrondir(ORGS[org].bourse * (1 + (NON_CLASSE - rang) * 0.05) * (ORGS[org].regle === 'bourses' || ORGS[org].regle === 'longs' ? 1.3 : 1));
/** Ce que le combat rapporte avec les cartes du moment : en changer avant le camp change la bourse. */
export const bourseDe = (p: Partie, a: Adversaire): number => arrondir(a.bourse * (1 + mesEffets(p).bourse));
/** Ton rang si tu gagnes ce combat : tu prends sa place s'il est devant toi, sinon tu avances d'un rang. */
export const rangApres = (p: Partie, a: Adversaire): number => (a.genre === 'titre' || p.champion ? 0 : p.org === 0 ? NON_CLASSE : Math.max(1, Math.min(p.rang - 1, a.rang)));
/** Le champion se mérite : être assez haut au classement, et sortir d'une victoire. */
export const titreOuvert = (p: Partie): boolean => p.org > 0 && !p.champion && p.rang <= rangTitre(p) && defaitesDeSuite(p) === 0;
export function proposer(p: Partie): void {
  const h = p.h, r = p.rang, rangs = classement(p), l: Adversaire[] = [], pris = new Set<number>([r]);
  const carte = (rang: number, genre: Genre, butin: Butin): Adversaire => ({ ...structuredClone(rangs[rang]!), rang, genre, bourse: bourse(p, rang, genre), butin });
  /**
   * Parmi les trois combattants libres les plus proches du rang voulu : le plus abordable (-1), celui du milieu (0) ou le plus dur (1) pour toi.
   * Ainsi le combat qui paie le plus est aussi le plus dangereux, quels que soient les styles.
   */
  const inviter = (voulu: number, genre: Genre, butin: Butin, durete: -1 | 0 | 1): void => {
    const min = genre === 'titre' || p.champion || p.org === 0 ? 0 : 1;
    const libres = [...rangs.keys()].filter((i) => i >= min && !pris.has(i)).sort((a, b) => Math.abs(a - voulu) - Math.abs(b - voulu) || b - a).slice(0, genre === 'titre' || genre === 'revanche' ? 1 : 3);
    const tries = libres.length < 2 ? libres : libres.map((rang) => [rang, chancesContre(p, carte(rang, genre, butin), p.stats, 24)] as const).sort((a, b) => b[1] - a[1]).map(([rang]) => rang);
    const rang = tries[durete < 0 ? 0 : durete ? tries.length - 1 : tries.length >> 1];
    pris.add(rang);
    l.push(carte(rang, genre, butin));
  };
  const bourreau = p.bourreau && rangs.findIndex((x) => x && meme(x.identite, p.bourreau!));
  p.bourreau = null;
  if (p.champion) { inviter(7, 'defense', 1, -1); inviter(4, 'defense', 2, 0); inviter(1, 'defense', 2, 1); }
  else if (p.org === 0) {
    // Le dernier combat amateur peut valoir une ceinture. Un pro sans contrat, lui, n'y a plus droit.
    const finale = !pro(p).length && p.victoiresOrg === VICTOIRES_AMATEUR - 1;
    inviter(NON_CLASSE - 1, 'normal', 0, -1); inviter(9, 'normal', 1, 0);
    if (finale) inviter(0, 'titre', 2, 1); else inviter(4, 'normal', 2, 1);
  }
  else {
    // Le sûr, juste derrière toi ; le voisin du dessus, ou celui qui t'a battu ; et le gros coup, ou la ceinture.
    inviter(r + 2, 'normal', 0, -1);
    if (bourreau && bourreau > 0 && !pris.has(bourreau)) inviter(bourreau, 'revanche', 2, 0); else inviter(r - 2, 'normal', 1, 0);
    if (titreOuvert(p)) inviter(0, 'titre', 2, 1); else inviter(r - 5, 'normal', 2, 1);
  }
  // Le combat principal de la soirée : cinq rounds, mieux payé. Jamais le plus facile, et seulement là où les autres en font trois.
  const i = 1 + entier(h, 2);
  if (p.org > 0 && orgDe(p).regle !== 'longs' && tirer(h) < 0.35 && l[i].genre === 'normal') l[i] = { ...l[i], genre: 'principal', bourse: bourse(p, l[i].rang, 'principal') };
  p.offres = l;
  p.choisi = -1;
  remplirRayon(p);
}

// ---- Le camp ----
export const nbDes = (p: Partie): number => Math.min(DES_MAX, NB_DES + mesEffets(p).des);
export const nbRelances = (p: Partie): number => RELANCES + mesEffets(p).relances + (orgDe(p).regle === 'relance' ? 1 : 0);
const lancer = (p: Partie, n: number): number[] => Array.from({ length: n }, () => entier(p.h, 8));
export function choisirAdversaire(p: Partie, i: number): void {
  if (p.phase !== 'carriere' || p.tirage || !p.offres[i]) return;
  p.choisi = i;
  p.phase = 'camp';
  const des = lancer(p, nbDes(p));
  p.camp = { des, garde: proposerGarde(des, []), relances: nbRelances(p), payees: 0, pose: false };
}
export const prixSeance = (p: Partie): number => arrondir(orgDe(p).bourse * 0.3 * 2 ** (p.camp?.payees ?? 0));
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
  const libres = c.des.map((_, i) => i).filter((i) => !c.garde[i]);
  c.des = c.des.map((f, i) => (c.garde[i] ? f : entier(p.h, 8)));
  // Les dés pipés vont là où il y a déjà du monde.
  const but = plusGros(c.des, c.garde);
  for (const i of libres.slice(0, mesEffets(p).pipe)) c.des[i] = but;
  c.garde = proposerGarde(c.des, c.garde);
  return true;
}
export const gainsCamp = (p: Partie): Gain[] => lireDes(p.camp!.des, p.coachs, mesEffets(p), failles(adversaire(p)), orgDe(p).regle === 'camp' ? 2 : 0);
/** La forme du soir : un bonus à toutes tes stats, pour ce combat seulement. */
export const formeCamp = (p: Partie): number => formeTotale(gainsCamp(p));
/** Les cartes qui ont joué dans ce lancer, et ce que chacune a donné. L'écran les allume. */
export function cartesDuCamp(p: Partie, relance = false): Declic[] {
  const e = mesEffets(p), g = gainsCamp(p), gros = Math.max(...g.map((x) => x.n)), l: Declic[] = [], pc = (x: number): string => `+${Math.round(100 * x)} %`;
  const si = (cle: Cle, oui: boolean, mot: string): void => { if (e[cle] && oui) l.push({ cle, mot }); };
  si('pipe', relance, 'Pipé');
  si('joker', true, `+${e.joker} dé${e.joker > 1 ? 's' : ''}`);
  si('formePaire', g.some((x) => x.n === 2), pc(e.formePaire));
  si('formeTrois', gros >= 3, pc(e.formeTrois));
  si('formeVarie', g.length === p.camp!.des.length, pc(e.formeVarie));
  si('carre', gros >= 4, `+${e.carre} pts`);
  si('coach', g.some((x) => x.n >= 2 && p.coachs[x.stat]), `+${e.coach} niv`);
  si('toutFaille', gros >= 2, '×2');
  si('faille', g.some((x) => x.n >= 2 && x.faille), `×${(FAILLE + e.faille).toLocaleString('fr-FR')}`);
  si('camp', true, pc(e.camp));
  si('jackpot', gros >= 5, `×${1 + e.jackpot}`);
  return l;
}
/** Le physique recule sur la fin, un peu plus chaque année : une part de ce qu'on a, quel que soit le niveau. */
export const declin = (p: Partie): number => Math.round(p.stats.reduce((a, b) => a + b, 0) * 0.012 * Math.max(0, age(p) - AGE_DECLIN + 1));
export function appliquer(stats: Stats, gains: readonly Gain[], perte = 0): Stats {
  const s = [...stats];
  for (const g of gains) s[g.stat] += g.points;
  // L'âge prend à chaque statistique selon ce qu'elle est : point par point, toujours à celle qui a le moins donné.
  const pris = s.map(() => 0);
  for (let n = 0; n < perte; n++) {
    const i = s.reduce((m, x, j) => ((pris[j] + 0.5) / x < (pris[m] + 0.5) / s[m] ? j : m), 0);
    pris[i]++;
  }
  return s.map((x, i) => Math.max(5, x - pris[i]));
}
export const statsApresCamp = (p: Partie): Stats => appliquer(p.stats, gainsCamp(p), declin(p));

// ---- Le combat et ses suites ----
const cartesEnTout = (p: Partie): Carte[] => [...p.main, ...p.reserve];
/** La rareté garantie par un combat. */
export const butinMin = (p: Partie, b: Butin): Rarete => (orgDe(p).regle === 'epiques' ? 3 : Math.min(3, b + (p.org >= 5 ? 1 : 0))) as Rarete;
const poidsButin = (p: Partie, b: Butin): number[] => poidsRarete(0.2 + 0.3 * p.org + 0.5 * b, butinMin(p, b));
/** Un combat sûr montre une carte de moins. */
export const nbChoix = (p: Partie, b: Butin): number => (b ? 3 : 2) + (orgDe(p).regle === 'choix' ? 1 : 0);
/** La gloire d'une victoire : où, contre qui, comment. Le dernier combat compte double. */
function gloireDe(l: Ligne, a: Adversaire, dernier: boolean): number {
  const n = 10 + 6 * l.org + a.butin * (5 + 2 * l.org) + (l.methode.startsWith('D') ? 0 : 5) + (a.genre === 'titre' ? 60 + 40 * l.org : a.genre === 'defense' ? 20 + 15 * l.org : 0);
  return n * (dernier ? 2 : 1);
}
/** Finir avant la limite rapporte une part de la bourse en plus. */
export const PRIME = 0.3;
/** Tout est décidé et sauvé ici : fermer le jeu pendant le combat ne change pas son résultat. */
export function monterDansLaCage(p: Partie): void {
  if (p.phase !== 'camp') return;
  const g = gainsCamp(p), forme = formeTotale(g), dernier = dernierCombat(p), nbRounds = rounds(p, adversaire(p));
  p.stats = statsApresCamp(p);
  const niv = monNiveau(p), a = adversaire(p), e = mesEffets(p), org = orgDe(p);
  p.niveauMax = Math.max(p.niveauMax, niv);
  p.camp = null;
  const r = combattre(p.h, moi(p, a, p.stats, forme), lui(a), nbRounds), victoire = r.vainqueur === 0, finie = !r.methode.startsWith('D');
  const jackpot = e.jackpot && g.some((x) => x.n >= 5) ? 1 + e.jackpot : 1;
  const gain = arrondir(bourseDe(p, a) * (victoire ? 1 : 0.5) * jackpot);
  const prime = victoire && finie ? arrondir(gain * (PRIME * (org.regle === 'finition' ? 3 : 1) + e.finition)) : 0;
  const interets = arrondir(Math.min(p.argent * e.interets, org.bourse * 2));
  p.argent += gain + prime + interets;
  const avant = p.champion ? 0 : p.rang, titre = a.genre === 'titre' || a.genre === 'defense';
  p.carriere.push({ issue: victoire ? 'V' : 'D', identite: a.identite, niveau: niveauDe(a), v: a.v, d: a.d, methode: r.methode, detail: r.detail, round: r.round, org: p.org, titre, age: age(p), moi: niv, rang: a.rang });
  noterTotaux(p.totaux, r.chiffres[0], gain + prime + interets, victoiresDeSuite(p));
  p.totaux.forme = Math.max(p.totaux.forme, forme);
  if (dernier) p.totaux.adieu = victoire;
  const rival = p.liste.find((x) => meme(x.identite, a.identite));
  if (rival) noter(rival, victoire ? 'D' : 'V');
  let suite: Suite = 'aucune';
  if (victoire) {
    p.victoiresOrg++;
    p.attente++;
    const apres = rangApres(p, a);
    if (a.genre === 'defense') { p.defenses++; p.totaux.defenses++; endurcir(p); }
    else if (a.genre === 'titre') { p.champion = true; p.rang = 0; p.defenses = 0; suite = 'ceinture'; if (!p.ceintures.includes(p.org)) p.ceintures.push(p.org); }
    else if (p.org === 0) { if (p.victoiresOrg >= VICTOIRES_AMATEUR) suite = 'signature'; }
    else p.rang = apres;
    // Deux victoires de suite, et les organisations du dessus appellent : la ceinture à la taille, ou dès que tu es trop fort pour la tienne.
    // Après un refus, elles laissent passer deux autres victoires.
    const remarque = p.champion || monNiveau(p) > ORGS[p.org].haut;
    if (suite === 'aucune' && p.org > 0 && remarque && p.attente >= 2 && victoiresDeSuite(p) >= 2 && recruteurs(p).length) suite = 'contrats';
  } else {
    if (p.champion) {
      p.champion = false; p.rang = 1; suite = 'perdue';
      if (rival) p.liste = [rival, ...p.liste.filter((x) => x !== rival)];
    }
    else if (p.org > 0) p.rang = Math.min(NON_CLASSE, p.rang + (titre ? 1 : 2));
    const n = defaitesDeSuite(p);
    if (n >= DEFAITES_FIN) suite = 'fin';
    else if (n === DEFAITES_RENVOI && p.org > 0) suite = 'renvoi';
    else if (suite === 'aucune' && refuge(p)) suite = 'descente';
    if (!titre && tirer(p.h) < 0.5) p.bourreau = a.identite;
  }
  autresCombats(p, rival);
  const gloire = victoire ? gloireDe(p.carriere[p.carriere.length - 1], a, dernier) : 0;
  p.gloire += gloire;
  p.bilan = {
    adversaire: a, resultat: r, victoire, bourse: gain, prime, interets, suite, rang: [avant, p.champion ? 0 : p.rang], moi: niv, gloire, forme, jackpot, rounds: nbRounds, dernier,
    choix: victoire && !dernier ? tirerCartes(p.h, nbChoix(p, a.butin), poidsButin(p, a.butin), cartesEnTout(p), undefined, p.verrous) : [],
  };
  p.phase = 'combat';
}
/** Une ceinture défendue, et toute l'organisation travaille pour te la prendre. Au sommet, il n'y a pas de limite. */
function endurcir(p: Partie): void {
  const k = 1.04 + (p.org === SOMMET ? 0.01 * p.defenses : 0);
  for (const x of p.liste) { x.stats = x.stats.map((v) => Math.round(v * k)); }
}
function noterTotaux(t: Totaux, c: Chiffres, gains: number, serie: number): void {
  t.lances += c.lances; t.touches += c.touches; t.knockdowns += c.knockdowns; t.amenees += c.amenees; t.soumissions += c.soumissions; t.gains += gains;
  t.serie = Math.max(t.serie, serie);
}
export function finDuCombat(p: Partie): void { if (p.phase === 'combat') p.phase = 'resultat'; }

export type Ajout = 'main' | 'reserve' | 'niveau';
export function ajouterCarte(p: Partie, id: string): Ajout {
  const deja = cartesEnTout(p).find((c) => c.id === id);
  if (deja) { if (!pleine(deja)) deja.niv++; return 'niveau'; }
  const place = p.main.length < PLACES;
  (place ? p.main : p.reserve).push({ id, niv: 1 });
  return place ? 'main' : 'reserve';
}
/** Après le résultat : la carte choisie, puis la suite de la carrière. */
export function continuer(p: Partie, carte: string | null): void {
  const b = p.bilan;
  if (p.phase !== 'resultat' || !b) return;
  if (carte && b.choix.includes(carte)) ajouterCarte(p, carte);
  p.bilan = null;
  p.annonces = [];
  if (b.suite === 'fin' || b.dernier) { p.phase = 'fin'; p.offres = []; return; }
  if (b.suite === 'signature' || b.suite === 'contrats' || b.suite === 'ceinture' || b.suite === 'descente') {
    const l = b.suite === 'descente' ? [refuge(p)] : recruteurs(p);
    if (l.length) { p.phase = 'offres'; p.offres = []; p.contrats = l.map((org) => ({ org, contrat: null })); p.attente = 0; return; }
  }
  if (b.suite === 'renvoi') { const org = refuge(p) || p.org - 1; rejoindre(p, org, { clause: 'prime', force: 0 }, org ? RANG_CONNU : NON_CLASSE); }
  p.phase = 'carriere';
  proposer(p);
}
/** Annoncer la fin : il reste un combat, le dernier. Un amateur, lui, s'arrête là. */
export function raccrocher(p: Partie): void {
  if (p.phase !== 'carriere' || p.tirage || p.adieu) return;
  if (!p.org && !pro(p).length) { p.phase = 'fin'; p.offres = []; return; }
  p.adieu = true;
  proposer(p);
}

// ---- Les contrats ----
const RANG_CONNU = 8;
/** Les organisations du dessus que ton niveau intéresse : la plus proche, et un pari plus haut. */
export function recruteurs(p: Partie): number[] {
  const n = monNiveau(p), l = ORGS.map((_, i) => i).filter((i) => i > p.org && (i === p.org + 1 || ORGS[i].bas <= n * 1.15));
  return l.length > 1 ? [l[0], l[l.length - 1]] : l;
}
/** L'organisation du dessous qui te convient encore, quand l'âge t'a fait passer sous le niveau de la tienne ; 0 s'il n'y en a pas. */
export function refuge(p: Partie): number {
  const n = monNiveau(p);
  return n < ORGS[p.org].bas * 0.88 ? Math.max(0, ...ORGS.map((o, i) => (i < p.org && o.bas <= n ? i : 0))) : 0;
}
export const CLAUSES: readonly Clause[] = ['prime', 'bourse', 'titre'];
export const primeSignature = (org: number, force: number): number => arrondir(ORGS[org].bourse * 2 * force);
/** Les chances de faire monter une clause : ta réputation, c'est ton niveau face au leur. */
export const chancesNego = (p: Partie, org: number): number => Math.max(0.35, Math.min(0.8, 0.55 + monNiveau(p) / ORGS[org].bas - 1));
/** Demander le double : une seule fois par organisation. Refusé, la clause saute. Rend vrai si c'est accepté. */
export function negocier(p: Partie, org: number, clause: Clause): boolean | null {
  const c = p.contrats.find((x) => x.org === org);
  if (p.phase !== 'offres' || !c || c.contrat) return null;
  const ok = tirer(p.h) < chancesNego(p, org);
  c.contrat = { clause, force: ok ? 2 : 0 };
  return ok;
}
function rejoindre(p: Partie, org: number, contrat: Contrat, rang = NON_CLASSE): void {
  Object.assign(p, { org, contrat, rang, champion: false, defenses: 0, victoiresOrg: org ? 0 : VICTOIRES_AMATEUR - 1, attente: 0, bourreau: null });
  peupler(p);
}
export function signer(p: Partie, org: number, clause: Clause): void {
  const c = p.contrats.find((x) => x.org === org);
  if (p.phase !== 'offres' || !c) return;
  const contrat = c.contrat ?? { clause, force: 1 };
  if (contrat.clause === 'prime') p.argent += primeSignature(org, contrat.force);
  // Qui descend garde un nom : il entre directement au classement.
  rejoindre(p, org, contrat, org < p.org ? RANG_CONNU : NON_CLASSE);
  p.contrats = [];
  p.phase = 'carriere';
  proposer(p);
}
/** Refuser les contrats et rester où l'on est. Un amateur, lui, doit signer. */
export function rester(p: Partie): void {
  if (p.phase !== 'offres' || !p.org) return;
  p.contrats = [];
  p.phase = 'carriere';
  proposer(p);
}

// ---- La salle ----
export const COACH_MAX = 6;
const rabais = (p: Partie, n: number): number => arrondir(n * (1 - Math.min(0.6, mesEffets(p).prix + (orgDe(p).regle === 'salle' ? 0.25 : 0))));
/** Trois entraîneurs, pas un de plus : la salle est un choix, pas une liste à finir. */
export const NB_COACHS = 3;
export const complet = (p: Partie): boolean => p.coachs.filter(Boolean).length >= NB_COACHS;
export const prixCoach = (p: Partie, stat: number): number | null => (p.coachs[stat] >= COACH_MAX || (!p.coachs[stat] && complet(p)) ? null : rabais(p, 800 * 2.1 ** p.coachs[stat]));
export function payerCoach(p: Partie, stat: number): boolean {
  const prix = prixCoach(p, stat);
  if (prix === null || p.argent < prix) return false;
  p.argent -= prix;
  p.coachs[stat]++;
  return true;
}
/** Libère une place dans la salle. Ce que l'entraîneur a coûté est perdu. */
export function renvoyerCoach(p: Partie, stat: number): void { p.coachs[stat] = 0; }
/** Un pack montre plusieurs cartes ; on en garde une. `prix` : en nombre de bourses de ton organisation. `sure` : au moins une de cette rareté. */
export interface Pack { id: string; nom: string; prix: number; choix: number; plus: number; min: Rarete; fam?: Famille; sure?: Rarete; couleur: string }
export const PACKS: readonly Pack[] = [
  { id: 'club', nom: 'Club', prix: 0.9, choix: 2, plus: 0.2, min: 0, couleur: '#EE7A22' },
  { id: 'pro', nom: 'Pro', prix: 2.2, choix: 3, plus: 0.8, min: 2, couleur: '#3B82E6' },
  { id: 'champion', nom: 'Champion', prix: 6, choix: 3, plus: 1.4, min: 3, sure: 4, couleur: '#F0B220' },
];
/** Ceux-là changent après chaque combat. */
export const RAYON: readonly Pack[] = [
  { id: 'frappe', nom: 'Frappe', prix: 1.6, choix: 3, plus: 0.6, min: 1, fam: 'Frappe', couleur: '#E23A2B' },
  { id: 'sol', nom: 'Sol', prix: 1.6, choix: 3, plus: 0.6, min: 1, fam: 'Sol', couleur: '#22A88C' },
  { id: 'physique', nom: 'Physique', prix: 1.6, choix: 3, plus: 0.6, min: 1, fam: 'Physique', couleur: '#8B52E8' },
  { id: 'camp', nom: 'Camp', prix: 1.8, choix: 3, plus: 0.6, min: 1, fam: 'Camp', couleur: '#3DBE6A' },
  { id: 'affaires', nom: 'Affaires', prix: 1.2, choix: 3, plus: 0.6, min: 0, fam: 'Affaires', couleur: '#8FA3B5' },
  { id: 'large', nom: 'Grand choix', prix: 2, choix: 5, plus: 0.4, min: 1, couleur: '#E84B8F' },
  { id: 'mystere', nom: 'Mystère', prix: 1.5, choix: 1, plus: 2, min: 0, couleur: '#1FB2D6' },
  { id: 'mythe', nom: 'Mythique', prix: 14, choix: 2, plus: 3, min: 4, sure: 5, couleur: '#FF5C7A' },
];
export const pack = (id: string): Pack => [...PACKS, ...RAYON].find((x) => x.id === id)!;
function remplirRayon(p: Partie): void {
  const l = RAYON.filter((x) => x.id !== 'mythe' || p.org >= 5), pris: string[] = [];
  while (pris.length < 3) { const x = choisir(p.h, l).id; if (!pris.includes(x)) pris.push(x); }
  p.rayon = pris;
}
export const prixPack = (p: Partie, id: string): number => rabais(p, Math.max(800, orgDe(p).bourse) * pack(id).prix);
export const poidsPack = (p: Partie, x: Pack): number[] => poidsRarete(0.2 + 0.3 * p.org + x.plus, x.min);
/** Paie et ouvre un pack. Le tirage est sauvé : fermer le jeu ne le change pas. */
export function ouvrirPack(p: Partie, id: string): boolean {
  if (p.phase !== 'carriere' || p.tirage || !(PACKS.some((y) => y.id === id) || p.rayon.includes(id))) return false;
  const x = pack(id), prix = prixPack(p, id);
  if (p.argent < prix) return false;
  const tout = cartesEnTout(p), choix = tirerCartes(p.h, x.choix, poidsPack(p, x), tout, x.fam, p.verrous);
  if (!choix.length) return false;
  if (x.sure !== undefined && !choix.some((c) => modele(c).rar >= x.sure!)) {
    const [or] = tirerCartes(p.h, 1, RARETES.map((_, r) => +(r === x.sure)), tout, undefined, p.verrous);
    if (or && modele(or).rar >= x.sure) choix[choix.length - 1] = or;
  }
  p.argent -= prix;
  p.tirage = { pack: id, choix };
  p.rayon = p.rayon.filter((y) => y !== id);
  return true;
}
export function prendreCarte(p: Partie, id: string): Ajout | null {
  if (!p.tirage?.choix.includes(id)) return null;
  p.tirage = null;
  return ajouterCarte(p, id);
}

// ---- Les cartes ----
/** Échange une carte du deck et une carte de la réserve ; une place libre se remplit sans échange. */
export function equiper(p: Partie, reserve: number, place: number): void {
  const c = p.reserve[reserve];
  if (!c) return;
  if (place < p.main.length) { p.reserve[reserve] = p.main[place]; p.main[place] = c; }
  else if (p.main.length < PLACES) { p.main.push(c); p.reserve.splice(reserve, 1); }
}
export function ranger(p: Partie, place: number): void { const [c] = p.main.splice(place, 1); if (c) p.reserve.push(c); }
/** Le rabais de la salle vaut aussi à la revente : sinon on achèterait des packs pour les revendre plus cher. */
export const prixVente = (p: Partie, c: Carte): number => rabais(p, Math.max(800, orgDe(p).bourse) * RARETES[modele(c.id).rar].vente * (1 + 0.5 * (c.niv - 1)));
export function vendre(p: Partie, zone: 'main' | 'reserve', i: number): void { const c = p[zone][i]; if (c) { p.argent += prixVente(p, c); p[zone].splice(i, 1); } }
export const prixReserve = (p: Partie): number => p.reserve.reduce((n, c) => n + prixVente(p, c), 0);
export function vendreReserve(p: Partie): void { p.argent += prixReserve(p); p.reserve = []; }
