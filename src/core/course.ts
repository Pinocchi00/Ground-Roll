import { ETAPE_SECRETE, moyenne, style, type Stats } from './donnees.ts';
import type { Adversaire, Genre, Identite, Issue, Rival } from './partie.ts';
import { entre, type Hasard } from './rng.ts';

export type Mode = 'carriere' | 'course';

/** L'état propre au mode course : organisation en cours, place, gardiens déjà passés, accès au titre. */
export interface EtatCourse {
  /** 0 : amateur, 1..8 : organisations pro, 9 : Black Crown (organisation secrète). */
  etape: number;
  /** Place actuelle : 1..50 en amateur, 1..30 en pro (0 au moment du sacre). */
  rang: number;
  /** Paliers de gardiens déjà passés dans l'organisation en cours (ex. [25, 15, 5] en amateur, [15, 5] en pro). */
  gardiens: number[];
  /** Vrai après avoir gagné un combat dans le top 5 : le champion est ouvert et imposé. */
  pretTitre: boolean;
  /** Vrai si le joueur a battu le champion de la neuvième organisation secrète. */
  victoireUltime: boolean;
}

/** Une étape de la course : niveaux fixes, comme les mises de Balatro. */
export interface EtapeCourse {
  etape: number;
  /** Nombre de places dans le classement (50 en amateur, 30 en pro et Black Crown). */
  taille: number;
  /** Paliers de gardiens à passer dans l'ordre décroissant. */
  paliers: readonly number[];
  /** Niveau du dernier classé (50e ou 30e). */
  bas: number;
  /** Niveau du gardien top 25 (amateur uniquement). */
  g25?: number;
  /** Niveau du gardien top 15. */
  g15: number;
  /** Niveau du gardien top 5. */
  g5: number;
  /** Niveau du n°1 (haut du top 5). */
  top5: number;
  /** Niveau du champion. */
  champion: number;
}

/**
 * Table fixe des 10 étapes : Amateur (0), les 8 organisations pro (1..8), puis Black Crown (9, secrète).
 * Aucun niveau ne s'adapte au joueur : la difficulté est écrite d'avance et monte vite vers le sommet.
 * Calibrée par tools/bilan.ts --course sur les robots de simulation.
 */
export const ETAPES_COURSE: readonly EtapeCourse[] = [
  { etape: 0, taille: 50, paliers: [25, 15, 5], bas: 22, g25: 30, g15: 38, g5: 46, top5: 52, champion: 58 },
  { etape: 1, taille: 30, paliers: [15, 5], bas: 53, g15: 70, g5: 87, top5: 97, champion: 108 },
  { etape: 2, taille: 30, paliers: [15, 5], bas: 98, g15: 128, g5: 160, top5: 180, champion: 202 },
  { etape: 3, taille: 30, paliers: [15, 5], bas: 178, g15: 232, g5: 290, top5: 325, champion: 365 },
  { etape: 4, taille: 30, paliers: [15, 5], bas: 315, g15: 410, g5: 515, top5: 580, champion: 650 },
  { etape: 5, taille: 30, paliers: [15, 5], bas: 550, g15: 720, g5: 910, top5: 1030, champion: 1160 },
  { etape: 6, taille: 30, paliers: [15, 5], bas: 980, g15: 1290, g5: 1640, top5: 1860, champion: 2100 },
  { etape: 7, taille: 30, paliers: [15, 5], bas: 1750, g15: 2320, g5: 2980, top5: 3400, champion: 3880 },
  { etape: 8, taille: 30, paliers: [15, 5], bas: 3200, g15: 4300, g5: 5600, top5: 6450, champion: 7400 },
  { etape: ETAPE_SECRETE, taille: 30, paliers: [15, 5], bas: 8500, g15: 11500, g5: 15500, top5: 18000, champion: 21000 },
];

export const etapeCourse = (etape: number): EtapeCourse => ETAPES_COURSE[Math.max(0, Math.min(ETAPES_COURSE.length - 1, etape))];

/** Taux de passifs dédiés au mode course (beaucoup plus de boss qu'en carrière) : vise 2 à 4 passifs par run. */
export const CHANCE_PASSIF_COURSE: Record<Genre, number> = {
  normal: 0,
  gardien: 0.16,
  titre: 0.32,
  defense: 0,
  principal: 0.06,
  revanche: 0,
};

/**
 * Niveau fixe d'un rang en mode course : strictement croissant à mesure qu'on remonte vers le champion,
 * avec une pente qui se redresse nettement vers le sommet de chaque palier.
 */
export function niveauCourse(etape: number, rang: number): number {
  const e = etapeCourse(etape);
  if (rang <= 0) return e.champion;
  if (rang >= e.taille) return e.bas;
  const points: [number, number][] = [[e.taille, e.bas]];
  if (e.g25 !== undefined) points.push([25, e.g25]);
  points.push([15, e.g15], [5, e.g5], [1, e.top5], [0, e.champion]);
  for (let i = 0; i < points.length - 1; i++) {
    const [rBas, nBas] = points[i], [rHaut, nHaut] = points[i + 1];
    if (rang <= rBas && rang >= rHaut) {
      if (rang === rBas) return nBas;
      if (rang === rHaut) return nHaut;
      const t = (rBas - rang) / (rBas - rHaut);
      return nBas * (nHaut / nBas) ** (t ** 1.25);
    }
  }
  return e.bas;
}

/** Un gardien ou un champion fixe : même nom, même surnom, même style et même palmarès à chaque run. */
export interface BossFixe {
  etape: number;
  /** 25, 15, 5 pour un gardien ; 0 pour le champion. */
  palier: number;
  identite: Identite;
  v: number;
  d: number;
  ko: number;
  sou: number;
}

export const BOSS_COURSE: readonly BossFixe[] = [
  // 0 — Circuit amateur (top 50 -> champion)
  { etape: 0, palier: 25, identite: { prenom: 'Théo', nom: 'Marchand', surnom: 'Le Facteur', pays: 'France', style: 'boxe' }, v: 3, d: 1, ko: 2, sou: 0 },
  { etape: 0, palier: 15, identite: { prenom: 'Mateus', nom: 'Rocha', surnom: 'Carrapato', pays: 'Brésil', style: 'jjb' }, v: 4, d: 1, ko: 0, sou: 3 },
  { etape: 0, palier: 5, identite: { prenom: 'Connor', nom: 'Ward', surnom: 'Scrap Iron', pays: 'Royaume-Uni', style: 'lutte' }, v: 5, d: 1, ko: 2, sou: 1 },
  { etape: 0, palier: 0, identite: { prenom: 'Yanis', nom: 'Belkacem', surnom: 'Sang-Froid', pays: 'France', style: 'mma' }, v: 6, d: 0, ko: 3, sou: 2 },

  // 1 — Split
  { etape: 1, palier: 15, identite: { prenom: 'Diego', nom: 'Herrera', surnom: 'El Gallo', pays: 'Mexique', style: 'boxe' }, v: 4, d: 0, ko: 3, sou: 0 },
  { etape: 1, palier: 5, identite: { prenom: 'Kamil', nom: 'Nowak', surnom: 'Kowal', pays: 'Pologne', style: 'lutte' }, v: 6, d: 1, ko: 2, sou: 2 },
  { etape: 1, palier: 0, identite: { prenom: 'Jordan', nom: 'Carter', surnom: 'Short Fuse', pays: 'États-Unis', style: 'kick' }, v: 8, d: 1, ko: 6, sou: 0 },

  // 2 — Garden of Blood
  { etape: 2, palier: 15, identite: { prenom: 'Thiago', nom: 'Nogueira', surnom: 'Marreta', pays: 'Brésil', style: 'muay' }, v: 8, d: 2, ko: 6, sou: 1 },
  { etape: 2, palier: 5, identite: { prenom: 'Guram', nom: 'Beridze', surnom: 'Lomi', pays: 'Géorgie', style: 'sambo' }, v: 10, d: 1, ko: 3, sou: 4 },
  { etape: 2, palier: 0, identite: { prenom: 'Callum', nom: 'Gallagher', surnom: 'Deadbolt', pays: 'Irlande', style: 'mma' }, v: 11, d: 1, ko: 5, sou: 3 },

  // 3 — MMA Korner
  { etape: 3, palier: 15, identite: { prenom: 'Daisuke', nom: 'Kondo', surnom: 'Tetsu', pays: 'Japon', style: 'karate' }, v: 11, d: 2, ko: 6, sou: 2 },
  { etape: 3, palier: 5, identite: { prenom: 'Landry', nom: 'Fotso', surnom: 'L’Enclume', pays: 'Cameroun', style: 'boxe' }, v: 12, d: 1, ko: 10, sou: 0 },
  { etape: 3, palier: 0, identite: { prenom: 'Rustam', nom: 'Aliev', surnom: 'Gorets', pays: 'Daghestan', style: 'lutte' }, v: 14, d: 1, ko: 4, sou: 6 },

  // 4 — Pure Impact
  { etape: 4, palier: 15, identite: { prenom: 'Somchai', nom: 'Jaidee', surnom: 'Iron Shin', pays: 'Thaïlande', style: 'muay' }, v: 13, d: 2, ko: 10, sou: 0 },
  { etape: 4, palier: 5, identite: { prenom: 'Rafael', nom: 'Teixeira', surnom: 'Jacaré', pays: 'Brésil', style: 'jjb' }, v: 15, d: 2, ko: 2, sou: 11 },
  { etape: 4, palier: 0, identite: { prenom: 'Darius', nom: 'Mitchell', surnom: 'Nightshift', pays: 'États-Unis', style: 'kick' }, v: 17, d: 1, ko: 13, sou: 1 },

  // 5 — Ultimate Rim
  { etape: 5, palier: 15, identite: { prenom: 'Bram', nom: 'Van Dijk', surnom: 'The Anvil', pays: 'Pays-Bas', style: 'kick' }, v: 16, d: 2, ko: 12, sou: 0 },
  { etape: 5, palier: 5, identite: { prenom: 'Alikhan', nom: 'Omarov', surnom: 'Burya', pays: 'Kazakhstan', style: 'sambo' }, v: 18, d: 1, ko: 7, sou: 7 },
  { etape: 5, palier: 0, identite: { prenom: 'Cédric', nom: 'Rochefort', surnom: 'L’Horloger', pays: 'France', style: 'karate' }, v: 20, d: 1, ko: 11, sou: 3 },

  // 6 — Knuckle Gate
  { etape: 6, palier: 15, identite: { prenom: 'Chinedu', nom: 'Okafor', surnom: 'Riptide', pays: 'Nigéria', style: 'boxe' }, v: 19, d: 2, ko: 15, sou: 0 },
  { etape: 6, palier: 5, identite: { prenom: 'Óscar', nom: 'Mendoza', surnom: 'El Cuervo', pays: 'Mexique', style: 'muay' }, v: 21, d: 2, ko: 14, sou: 3 },
  { etape: 6, palier: 0, identite: { prenom: 'Sergei', nom: 'Volkov', surnom: 'Kuvalda', pays: 'Russie', style: 'sambo' }, v: 23, d: 1, ko: 12, sou: 7 },

  // 7 — Undisputed Cage
  { etape: 7, palier: 15, identite: { prenom: 'Min-jun', nom: 'Park', surnom: 'The Seoul Hammer', pays: 'Corée', style: 'mma' }, v: 22, d: 2, ko: 11, sou: 5 },
  { etape: 7, palier: 5, identite: { prenom: 'Gabriel', nom: 'Almeida', surnom: 'Sombra', pays: 'Brésil', style: 'jjb' }, v: 24, d: 1, ko: 4, sou: 16 },
  { etape: 7, palier: 0, identite: { prenom: 'Tanner', nom: 'Henderson', surnom: 'Stonewall', pays: 'États-Unis', style: 'lutte' }, v: 26, d: 1, ko: 9, sou: 8 },

  // 8 — Fighting Pacific
  { etape: 8, palier: 15, identite: { prenom: 'Ilia', nom: 'Maisuradze', surnom: 'The Caucasus', pays: 'Géorgie', style: 'boxe' }, v: 25, d: 1, ko: 18, sou: 3 },
  { etape: 8, palier: 5, identite: { prenom: 'Haruto', nom: 'Yamamoto', surnom: 'Kaminari', pays: 'Japon', style: 'karate' }, v: 27, d: 2, ko: 17, sou: 4 },
  { etape: 8, palier: 0, identite: { prenom: 'Shamil', nom: 'Gadzhiev', surnom: 'Volk', pays: 'Daghestan', style: 'sambo' }, v: 29, d: 1, ko: 8, sou: 15 },

  // 9 — Black Crown (organisation secrète)
  { etape: ETAPE_SECRETE, palier: 15, identite: { prenom: 'Viktor', nom: 'Holm', surnom: 'Last Call', pays: 'Suède', style: 'kick' }, v: 28, d: 0, ko: 22, sou: 2 },
  { etape: ETAPE_SECRETE, palier: 5, identite: { prenom: 'Murilo', nom: 'Dos Santos', surnom: 'Pesadelo', pays: 'Brésil', style: 'jjb' }, v: 31, d: 1, ko: 7, sou: 21 },
  { etape: ETAPE_SECRETE, palier: 0, identite: { prenom: 'Magomed', nom: 'Umarov', surnom: 'Skala', pays: 'Daghestan', style: 'mma' }, v: 34, d: 0, ko: 14, sou: 16 },
];

export const bossFixe = (etape: number, palier: number): BossFixe | undefined =>
  BOSS_COURSE.find((b) => b.etape === etape && b.palier === palier);

export const nomsBoss = (etape: number): string[] =>
  BOSS_COURSE.filter((b) => b.etape === etape).map((b) => b.identite.nom);

/** Statistiques reproductibles d'un boss fixe, identiques d'une run à l'autre. */
function statsFixe(graine: number, idStyle: string, niv: number): Stats {
  const h: Hasard = { s: graine | 0 }, t = style(idStyle);
  const brut = Array.from({ length: 8 }, (_, i) => 1 + ((t.fort as readonly number[]).includes(i) ? 0.28 : (t.faible as readonly number[]).includes(i) ? -0.24 : 0) + entre(h, -0.05, 0.05));
  const m = moyenne(brut);
  return brut.map((x) => Math.max(5, Math.round((niv * x) / m)));
}

/** Construit un Rival pour un boss fixe : palmarès en forme (série récente de victoires) et stats déterministes. */
export function rivalBoss(b: BossFixe): Rival {
  const niv = niveauCourse(b.etape, b.palier);
  const graine = 10007 + b.etape * 997 + b.palier * 37;
  const nbDerniers = Math.min(5, b.v + b.d);
  // Les boss arrivent lancés : presque toujours sur une série de victoires.
  const derniers: Issue[] = Array.from({ length: nbDerniers }, (_, i) => (b.d > 0 && i === nbDerniers - 1 && b.v < 15 ? 'D' : 'V'));
  return { identite: { ...b.identite }, stats: statsFixe(graine, b.identite.style, niv), v: b.v, d: b.d, ko: b.ko, sou: b.sou, derniers };
}

// ---- Progression dans une étape ----

/** Le prochain gardien à battre dans l'organisation en cours, ou `null` s'ils sont tous passés. */
export function prochainGardien(c: EtatCourse): number | null {
  const e = etapeCourse(c.etape);
  return e.paliers.find((g) => !c.gardiens.includes(g)) ?? null;
}

/** La place la plus basse où une défaite peut te faire redescendre : jamais sous le dernier gardien passé. */
export function plancherCourse(c: EtatCourse): number {
  if (!c.gardiens.length) return etapeCourse(c.etape).taille;
  const dernier = c.gardiens[c.gardiens.length - 1];
  return dernier <= 5 ? 5 : dernier - 1;
}

/** Le palier du gardien imposé à ce tour, ou `null` si on a encore le choix entre trois adversaires. */
export function gardienImpose(c: EtatCourse): number | null {
  const g = prochainGardien(c);
  return g !== null && c.rang <= g + 1 ? g : null;
}

/** Vrai quand le champion de l'organisation en cours est imposé. */
export const championImpose = (c: EtatCourse): boolean => prochainGardien(c) === null && c.pretTitre;

/** Le titre lisible d'un palier de boss (pour l'interface et la présentation du combat). */
export const labelBoss = (rang: number, etape: number): string =>
  rang === 0 ? (etape === 0 ? 'Champion amateur' : 'Champion') : `Gardien top ${rang}`;

/** Ton nouveau rang après une victoire en mode course. */
export function rangApresVictoireCourse(c: EtatCourse, a: Adversaire): number {
  if (a.genre === 'titre') return 0;
  if (a.genre === 'gardien') return a.rang <= 5 ? 5 : a.rang - 1;
  const g = prochainGardien(c);
  if (g === null) return Math.max(1, Math.min(4, a.rang));
  const pasMin = g === 25 ? 6 : g === 15 ? 4 : 3;
  return Math.max(g + 1, Math.min(c.rang - pasMin, a.rang));
}

/**
 * Ton nouveau rang après une défaite en mode course :
 * recul réaliste selon l'écart de rang (un upset coûte plus cher), jamais sous le dernier gardien passé,
 * de sorte qu'il faille environ 2 à 3 victoires pour remonter au palier.
 */
export function rangApresDefaiteCourse(c: EtatCourse, a: Adversaire): number {
  const plancher = plancherCourse(c);
  if (a.genre === 'titre' || prochainGardien(c) === null) return 5;
  if (a.genre === 'gardien') {
    const recul = a.rang === 25 ? 10 : a.rang === 15 ? (c.etape === 0 ? 5 : 8) : 6;
    return Math.min(plancher, a.rang + 1 + recul);
  }
  const g = prochainGardien(c)!;
  const base = g === 25 ? 7 : g === 15 ? 5 : 4;
  const ecart = a.rang > c.rang ? 2 : a.rang <= c.rang - 5 ? -1 : 0;
  return Math.min(plancher, c.rang + Math.max(2, base + ecart));
}

/**
 * Les trois rangs proposés en combat ordinaire (du plus abordable au plus dur), tous distincts,
 * bornés à la zone courante (entre le prochain gardien et le plancher).
 */
export function rangsProposesCourse(c: EtatCourse): number[] {
  const g = prochainGardien(c);
  if (g === null) {
    // Dans le top 5 : 1 combat avant le champion (n°4, n°2, n°1 ; ou trois places libres autour).
    const cibles = [4, 2, 1].filter((r) => r !== c.rang);
    if (cibles.length < 3) for (const r of [3, 4, 2, 1]) if (r !== c.rang && !cibles.includes(r)) cibles.push(r);
    return cibles.slice(0, 3).sort((a, b) => b - a);
  }
  const haut = g + 1, bas = plancherCourse(c);
  const [pasMoyen, pasGros] = g === 25 ? [7, 13] : g === 15 ? [5, 8] : [4, 8];
  const voulu = [Math.min(bas, c.rang + 1), Math.max(haut, c.rang - pasMoyen), Math.max(haut, c.rang - pasGros)];
  const pris: number[] = [];
  for (const v of voulu) {
    let r = Math.max(haut, Math.min(bas, v));
    if (r === c.rang || pris.includes(r)) {
      const libres = Array.from({ length: bas - haut + 1 }, (_, i) => haut + i)
        .filter((x) => x !== c.rang && !pris.includes(x))
        .sort((a, b) => Math.abs(a - v) - Math.abs(b - v) || b - a);
      if (libres.length) r = libres[0];
    }
    if (r !== c.rang && !pris.includes(r)) pris.push(r);
  }
  // Toujours du moins bien classé (plus abordable) au mieux classé (plus dur).
  return pris.sort((a, b) => b - a);
}
