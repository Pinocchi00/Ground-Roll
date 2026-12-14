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

/** Les styles de Cage Legacy : deux forces, deux faiblesses. */
export const STYLES = [
  { id: 'boxe', nom: 'Boxe', fort: [POINGS, ESQUIVE], faible: [LUTTE, JAMBES] },
  { id: 'kick', nom: 'Kickboxing', fort: [JAMBES, POINGS], faible: [LUTTE, SOL] },
  { id: 'muay', nom: 'Muay-thaï', fort: [CLINCH, JAMBES], faible: [SOL, ESQUIVE] },
  { id: 'karate', nom: 'Karaté', fort: [ESQUIVE, JAMBES], faible: [CLINCH, SOL] },
  { id: 'lutte', nom: 'Lutte', fort: [LUTTE, CARDIO], faible: [POINGS, ESQUIVE] },
  { id: 'jjb', nom: 'Jiu-jitsu', fort: [SOL, LUTTE], faible: [POINGS, MENTON] },
  { id: 'sambo', nom: 'Sambo', fort: [LUTTE, CLINCH], faible: [POINGS, JAMBES] },
  { id: 'bagarre', nom: 'Bagarre', fort: [MENTON, POINGS], faible: [JAMBES, SOL] },
] as const;
export const style = (id: string): (typeof STYLES)[number] => STYLES.find((s) => s.id === id)!;

/** Ce qu'une organisation change pour toi. Toujours un avantage, et jamais réservé à un style : la difficulté vient de son niveau. */
export type Regle = 'aucune' | 'relance' | 'bourses' | 'camp' | 'finition' | 'salle' | 'choix' | 'longs' | 'epiques';
export interface Org { nom: string; couleur: string; soiree: string; regle: Regle; texte: string; bas: number; haut: number; bourse: number }

/** L'échelle : l'amateur, puis les huit organisations dans l'ordre de prestige de Cage Legacy. `bas` et `haut` : du dernier classé au champion. */
export const ORGS: readonly Org[] = [
  { nom: 'Circuit amateur', couleur: '#E23A2B', soiree: 'Gala amateur', regle: 'aucune', texte: '', bas: 24, haut: 32, bourse: 400 },
  { nom: 'Split', couleur: '#E23A2B', soiree: 'Split Fight Night', regle: 'relance', texte: '+1 relance à chaque camp', bas: 32, haut: 47, bourse: 1000 },
  { nom: 'Garden of Blood', couleur: '#8B52E8', soiree: 'Blood Night', regle: 'bourses', texte: 'Bourses +30 %', bas: 47, haut: 65, bourse: 1400 },
  { nom: 'MMA Korner', couleur: '#3B82E6', soiree: 'MMA Korner', regle: 'camp', texte: 'Dés pareils : +2 points par groupe', bas: 61, haut: 82, bourse: 2000 },
  { nom: 'Pure Impact', couleur: '#22A88C', soiree: 'Pure Impact', regle: 'finition', texte: 'Prime triplée si tu gagnes avant la limite', bas: 77, haut: 102, bourse: 2800 },
  { nom: 'Ultimate Rim', couleur: '#EE7A22', soiree: 'Ultimate Rim', regle: 'salle', texte: 'Entraîneurs et packs −25 %', bas: 96, haut: 126, bourse: 4000 },
  { nom: 'Knuckle Gate', couleur: '#8FA3B5', soiree: 'Knuckle Gate', regle: 'choix', texte: '4 cartes au choix après une victoire', bas: 118, haut: 153, bourse: 5500 },
  { nom: 'Undisputed Cage', couleur: '#E84B8F', soiree: 'Undisputed', regle: 'longs', texte: '5 rounds à chaque combat, bourses +30 %', bas: 143, haut: 184, bourse: 7500 },
  { nom: 'Fighting Pacific', couleur: '#1FB2D6', soiree: 'Fighting Pacific', regle: 'epiques', texte: 'Cartes gagnées : épiques au moins', bas: 172, haut: 220, bourse: 10000 },
];
export const SOMMET = ORGS.length - 1;
/** Un pro sans contrat ne redevient pas amateur : il combat où on le prend, au même niveau. */
export const SANS_CONTRAT: Org = { ...ORGS[0], nom: 'Sans contrat', soiree: 'Gala régional' };

export const DEFAITES_FIN = 4;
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
export const AGE_DECLIN = 36;
/** L'âge où tout s'arrête : quarante-deux combats au plus, pour qui ne perd jamais. */
export const AGE_FIN = 41;
/** Ce qu'une défaite prend en plus, en combats : bien jouer fait durer la carrière. */
export const COUT_DEFAITE = 2;

/** La gloire d'une carrière entière, et le mot qui la résume. */
export const GLOIRES: readonly (readonly [number, string])[] = [[0, 'Inconnu'], [100, 'Espoir'], [300, 'Solide'], [700, 'Redouté'], [1300, 'Vedette'], [2200, 'Grand champion'], [3500, 'Légende'], [5000, 'Le plus grand']];
export const titreGloire = (n: number): string => [...GLOIRES].reverse().find(([x]) => n >= x)![1];
