/** Les huit statistiques : huit côtés de l'octogone, huit faces du dé. */
export const STATS = [
  { nom: 'Poings', zone: 'Debout', role: 'Envoie au tapis' },
  { nom: 'Jambes', zone: 'Debout', role: 'Ralentit l’adversaire' },
  { nom: 'Clinch', zone: 'Cage', role: 'Genoux et coudes contre la cage' },
  { nom: 'Lutte', zone: 'Sol', role: 'Amène au sol et s’en relève' },
  { nom: 'Sol', zone: 'Sol', role: 'Fait abandonner' },
  { nom: 'Esquive', zone: 'Physique', role: 'Évite les coups' },
  { nom: 'Menton', zone: 'Physique', role: 'Plus de vie, tombe moins' },
  { nom: 'Cardio', zone: 'Physique', role: 'Attaque plus, fatigue moins' },
] as const;
/** Une couleur par face : les sept teintes des organisations de Cage Legacy et son jaune, dans l'ordre du cercle. */
export const COULEURS = ['#E23A2B', '#EE7A22', '#F0B220', '#3DBE6A', '#22A88C', '#3B82E6', '#8B52E8', '#E84B8F'] as const;
export const POINGS = 0, JAMBES = 1, CLINCH = 2, LUTTE = 3, SOL = 4, ESQUIVE = 5, MENTON = 6, CARDIO = 7;
export type Stats = number[];
export const STAT_MAX = 99;

/** Le niveau affiché partout : la moyenne des huit statistiques. Rien d'autre ne s'y cache. */
export const niveau = (s: Stats): number => Math.round(s.reduce((a, b) => a + b, 0) / s.length);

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

export type Regle = 'aucune' | 'relance' | 'bourses' | 'camp' | 'impact' | 'soumission' | 'debout' | 'longs' | 'cage';
export interface Org { nom: string; couleur: string; soiree: string; regle: Regle; texteRegle: string }

/** L'échelle : l'amateur, puis quatre étages de deux organisations. Une ceinture ouvre l'étage suivant. */
export const ETAGES: readonly (readonly Org[])[] = [
  [{ nom: 'Circuit amateur', couleur: '#E23A2B', soiree: 'Gala amateur', regle: 'aucune', texteRegle: '' }],
  [
    { nom: 'Split', couleur: '#E23A2B', soiree: 'Split Fight Night', regle: 'relance', texteRegle: 'Une relance de plus au camp' },
    { nom: 'Garden of Blood', couleur: '#8B52E8', soiree: 'Blood Night', regle: 'bourses', texteRegle: 'Bourses +50\u00a0%' },
  ],
  [
    { nom: 'MMA Korner', couleur: '#3B82E6', soiree: 'MMA Korner', regle: 'camp', texteRegle: 'Chaque groupe de dés rapporte 1 point de plus' },
    { nom: 'Pure Impact', couleur: '#22A88C', soiree: 'Pure Impact', regle: 'impact', texteRegle: 'Plus de knockdowns, des deux côtés' },
  ],
  [
    { nom: 'Ultimate Rim', couleur: '#EE7A22', soiree: 'Ultimate Rim', regle: 'soumission', texteRegle: 'Plus de soumissions, des deux côtés' },
    { nom: 'Knuckle Gate', couleur: '#8FA3B5', soiree: 'Knuckle Gate', regle: 'debout', texteRegle: 'Amenées au sol interdites' },
  ],
  [
    { nom: 'Undisputed Cage', couleur: '#E84B8F', soiree: 'Undisputed', regle: 'longs', texteRegle: 'Cinq rounds à chaque combat' },
    { nom: 'Fighting Pacific', couleur: '#1FB2D6', soiree: 'Fighting Pacific', regle: 'cage', texteRegle: 'Petite cage : on se retrouve plus souvent contre le grillage' },
  ],
];
export const SOMMET = ETAGES.length - 1;

/** Niveau de l'adversaire : du dernier classé au champion de l'étage. */
export const FORCE: readonly { bas: number; haut: number }[] = [
  { bas: 25, haut: 31 }, { bas: 31, haut: 43 }, { bas: 44, haut: 58 }, { bas: 59, haut: 73 }, { bas: 76, haut: 92 },
];
export const BOURSES = [600, 1200, 2200, 3600, 5500] as const;

export const DEFAITES_FIN = 4;
/** Défaites d'affilée qui font perdre le contrat. */
export const DEFAITES_RENVOI = 3;
export const VICTOIRES_AMATEUR = 3;
/** Rangs 1 à 10 ; 11 : pas encore classé ; 0 : champion. */
export const NON_CLASSE = 11;
export const RANG_TITRE = 3;
export const NB_DES = 5;
export const RELANCES = 2;
export const PLACES = 5;
export const AGE_DEPART = 20;
export const COMBATS_PAR_AN = 3;
export const AGE_DECLIN = 30;
export const AGE_ANCIEN = 32;
