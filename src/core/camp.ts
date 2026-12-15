import type { Effets } from './cartes.ts';

/** Ce que rapporte un groupe de dés pareils : 1, 3, 6, 10, 15, 21, 28, 36. Une seule règle. */
export const points = (n: number): number => (n * (n + 1)) / 2;
/** Un entraîneur paie chaque dé pareil au-delà du premier : c'est la série qui rapporte, pas la face qui passe. */
export const POINTS_COACH = 1;

export interface Gain { stat: number; n: number; points: number }

/** Lit les dés posés, groupe par groupe, le plus gros d'abord. */
export function lireDes(des: readonly number[], coachs: readonly number[], e: Effets, bonusGroupe = 0): Gain[] {
  const n = new Map<number, number>();
  for (const f of des) n.set(f, (n.get(f) ?? 0) + 1);
  const brut = (stat: number, k: number): number =>
    points(k) + (coachs[stat] ? (coachs[stat] + e.coach) * POINTS_COACH * (k - 1) : 0) + (k >= 2 ? bonusGroupe : 0)
      + (k === 2 ? e.paire : 0) + (k === 3 ? e.brelan : 0) + (k >= 4 ? e.carre : 0) + (k === 1 ? e.varie : 0);
  const rang = [...n].sort((a, b) => b[1] - a[1] || brut(...b) - brut(...a) || a[0] - b[0]), gros = rang[0]?.[0], second = rang[1]?.[0];
  return [...n].map(([stat, k]) => {
    const x = stat === gros ? brut(stat, k + e.joker) * (1 + e.gros) : stat === second ? brut(stat, k) * (1 + e.second) : brut(stat, k);
    return { stat, n: k, points: Math.round(x * (1 + e.points)) };
  }).sort((a, b) => b.points - a.points || a.stat - b.stat);
}

/**
 * Ce que le jeu propose de garder après un lancer : ce que le joueur gardait déjà, et tout dé pareil à un autre.
 * Son choix n'est jamais défait.
 */
export const proposerGarde = (des: readonly number[], gardes: readonly boolean[]): boolean[] =>
  des.map((f, i) => gardes[i] || des.filter((x) => x === f).length >= 2);
/** La face du plus gros groupe, les dés gardés d'abord : c'est elle que rejoint un dé pipé. */
export function plusGros(des: readonly number[], gardes: readonly boolean[]): number {
  const l = des.filter((_, i) => gardes[i]), ici = l.length ? l : [...des], n = (f: number): number => ici.filter((x) => x === f).length;
  return ici.reduce((m, f) => (n(f) > n(m) ? f : m), ici[0]);
}
