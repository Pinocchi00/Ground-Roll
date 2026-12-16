/** Les huit statistiques : huit côtés de l'octogone, huit faces du dé. `role` dit ce que le moteur en fait, rien de plus. */
export const STATS = [
  { nom: 'Poings', role: 'Touche debout, peut mettre KO' },
  { nom: 'Jambes', role: 'Coups de pied : il esquive de moins en moins' },
  { nom: 'Clinch', role: 'Bloque contre la cage et y frappe' },
  { nom: 'Lutte', role: 'Amène au sol, empêche d’y aller' },
  { nom: 'Sol', role: 'Frappe et soumet au sol, s’en défend' },
  { nom: 'Esquive', role: 'Évite les coups debout' },
  { nom: 'Menton', role: 'Encaisse mieux, résiste au KO' },
  { nom: 'Cardio', role: 'Garde ses forces jusqu’au dernier round' },
] as const;
/** Une couleur par face : les sept teintes des organisations de Cage Legacy et son jaune, dans l'ordre du cercle. */
export const COULEURS = ['#E23A2B', '#EE7A22', '#F0B220', '#3DBE6A', '#22A88C', '#3B82E6', '#8B52E8', '#E84B8F'] as const;
export const POINGS = 0, JAMBES = 1, CLINCH = 2, LUTTE = 3, SOL = 4, ESQUIVE = 5, MENTON = 6, CARDIO = 7;
export type Stats = number[];
/** Le niveau : la moyenne des huit statistiques. Il n'a pas de plafond. */
export const moyenne = (s: Stats): number => s.reduce((a, b) => a + b, 0) / s.length;
export const niveau = (s: Stats): number => Math.round(moyenne(s));

/** Les styles de Cage Legacy : deux forces, deux faiblesses. Le MMA n'en a pas : il fait un peu de tout. */
export const STYLES = [
  { id: 'boxe', nom: 'Boxe', fort: [POINGS, ESQUIVE], faible: [LUTTE, JAMBES] },
  { id: 'kick', nom: 'Kickboxing', fort: [JAMBES, POINGS], faible: [LUTTE, SOL] },
  { id: 'muay', nom: 'Muay-thaï', fort: [CLINCH, JAMBES], faible: [SOL, ESQUIVE] },
  { id: 'karate', nom: 'Karaté', fort: [ESQUIVE, JAMBES], faible: [CLINCH, SOL] },
  { id: 'lutte', nom: 'Lutte', fort: [LUTTE, CARDIO], faible: [POINGS, ESQUIVE] },
  { id: 'jjb', nom: 'Jiu-jitsu', fort: [SOL, LUTTE], faible: [POINGS, MENTON] },
  { id: 'sambo', nom: 'Sambo', fort: [LUTTE, CLINCH], faible: [POINGS, JAMBES] },
  { id: 'mma', nom: 'MMA', fort: [], faible: [] },
] as const;
export type Style = { readonly id: string; readonly nom: string; readonly fort: readonly number[]; readonly faible: readonly number[] };
/** L'ancien style « Bagarre » est devenu le MMA : les vieilles carrières le retrouvent. */
export const style = (id: string): Style => STYLES.find((s) => s.id === (id === 'bagarre' ? 'mma' : id))!;
/** Au camp, les dés tombent plus souvent sur ce que ton style travaille : un karatéka sort plus de jambes et d'esquive. Le MMA, lui, sort de tout. */
export const DES_FORT = 1.6, DES_FAIBLE = 0.6;
export const poidsDes = (id: string): number[] => { const t = style(id); return STATS.map((_, i) => (t.fort.includes(i) ? DES_FORT : t.faible.includes(i) ? DES_FAIBLE : 1)); };

/** Ce qu'une organisation change pour toi. Toujours un avantage, et jamais réservé à un style : la difficulté vient de son niveau. */
export type Regle = 'aucune' | 'relance' | 'bourses' | 'camp' | 'finition' | 'salle' | 'choix' | 'longs' | 'epiques' | 'couronne';
export interface Org { nom: string; couleur: string; soiree: string; regle: Regle; texte: string; bas: number; haut: number; bourse: number }

/**
 * L'échelle : l'amateur, puis les huit organisations dans l'ordre de prestige de Cage Legacy. `bas` et `haut` : du dernier classé au champion.
 * Fixe, comme les mises de Balatro : chaque organisation part 1,4 fois plus haut que la précédente, son champion est 1,52 fois au-dessus de son dernier.
 * Réglée par tools/courbe.ts pour qu'un très bon joueur aille loin, et qu'atteindre la dernière ceinture reste un exploit.
 */
export const ORGS: readonly Org[] = [
  { nom: 'Circuit amateur', couleur: '#E23A2B', soiree: 'Gala amateur', regle: 'aucune', texte: '', bas: 24, haut: 32, bourse: 400 },
  { nom: 'Split', couleur: '#E23A2B', soiree: 'Split Fight Night', regle: 'relance', texte: '+1 relance à chaque camp', bas: 31, haut: 47, bourse: 1000 },
  { nom: 'Garden of Blood', couleur: '#8B52E8', soiree: 'Blood Night', regle: 'bourses', texte: 'Bourses +30 %', bas: 43, haut: 66, bourse: 1400 },
  { nom: 'MMA Korner', couleur: '#3B82E6', soiree: 'MMA Korner', regle: 'camp', texte: 'Dés pareils : +2 points par groupe', bas: 61, haut: 92, bourse: 2000 },
  { nom: 'Pure Impact', couleur: '#22A88C', soiree: 'Pure Impact', regle: 'finition', texte: 'Prime triplée si tu gagnes avant la limite', bas: 85, haut: 129, bourse: 2800 },
  { nom: 'Ultimate Rim', couleur: '#EE7A22', soiree: 'Ultimate Rim', regle: 'salle', texte: 'Entraîneurs et packs −25 %', bas: 119, haut: 181, bourse: 4000 },
  { nom: 'Knuckle Gate', couleur: '#8FA3B5', soiree: 'Knuckle Gate', regle: 'choix', texte: '4 cartes au choix après une victoire', bas: 167, haut: 253, bourse: 5500 },
  { nom: 'Undisputed Cage', couleur: '#E84B8F', soiree: 'Undisputed', regle: 'longs', texte: '5 rounds à chaque combat, bourses +30 %', bas: 233, haut: 355, bourse: 7500 },
  { nom: 'Fighting Pacific', couleur: '#1FB2D6', soiree: 'Fighting Pacific', regle: 'epiques', texte: 'Cartes gagnées : épiques au moins', bas: 327, haut: 497, bourse: 10000 },
];
export const SOMMET = ORGS.length - 1;
/** La neuvième organisation secrète du mode course : jamais montrée avant d'avoir battu le champion du Fighting Pacific. */
export const ETAPE_SECRETE = ORGS.length;
export const ORG_SECRETE: Org = {
  nom: 'Black Crown',
  couleur: '#E0283E',
  soiree: 'Black Crown',
  regle: 'couronne',
  texte: '5 rounds à chaque combat, cartes épiques au moins',
  bas: 560,
  haut: 960,
  bourse: 14000,
};
export const orgParIndice = (i: number): Org => (i === ETAPE_SECRETE ? ORG_SECRETE : ORGS[i]);
/** La forme de l'échelle dans une organisation : au-dessus de 1, le haut du classement se resserre. */
export const COURBE_RANG = 1.8;
/** Un pro sans contrat ne redevient pas amateur : il combat où on le prend, au même niveau. */
export const SANS_CONTRAT: Org = { ...ORGS[0], nom: 'Sans contrat', soiree: 'Gala régional' };

export const DEFAITES_FIN = 4;
/** En mode course, trois défaites d'affilée mettent fin à la partie, dès le circuit amateur. */
export const DEFAITES_COURSE = 3;
/** Défaites d'affilée qui font perdre le contrat. */
export const DEFAITES_RENVOI = 3;
export const VICTOIRES_AMATEUR = 3;
/** Rangs 1 à 15 ; 16 : pas encore classé ; 0 : champion. */
export const NON_CLASSE = 16;
export const RANG_TITRE = 5;
export const NB_DES = 5;
/** Huit faces, huit dés au plus. */
export const DES_MAX = 8;
export const RELANCES = 2;
export const PLACES = 6;
export const NIVEAU_DEPART = 26;
export const AGE_DEPART = 20;
export const COMBATS_PAR_AN = 2;
export const AGE_DECLIN = 35;
/** L'âge où tout s'arrête : quarante combats au plus, pour qui ne perd jamais. */
export const AGE_FIN = 40;
/** Ce qu'une défaite prend en plus, en combats : bien jouer fait durer la carrière. */
export const COUT_DEFAITE = 1;
