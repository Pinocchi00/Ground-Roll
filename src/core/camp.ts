import type { Effets } from './cartes.ts';

/** Ce que rapporte une face : 1 dé 1 point, 2 dés 3, 3 dés 6, 4 dés 10, 5 dés 15. Une seule règle. */
export const points = (n: number): number => (n * (n + 1)) / 2;

export interface Gain { stat: number; n: number; points: number }

/** Lit les dés posés. `coachs` : niveau de l'entraîneur de chaque statistique, +1 point par niveau dès que sa face sort. */
export function lireDes(des: readonly number[], coachs: readonly number[], e: Effets, bonusGroupe = 0): Gain[] {
  const n = new Map<number, number>();
  for (const f of des) n.set(f, (n.get(f) ?? 0) + 1);
  const varie = des.length > 1 && n.size === des.length;
  return [...n].map(([stat, k]) => ({
    stat, n: k,
    points: points(k) + coachs[stat] + (k >= 2 ? bonusGroupe : 0)
      + (k === 2 ? e.paire : 0) + (k === 3 ? e.brelan : 0) + (k >= 4 ? e.carre : 0) + (varie ? e.varie : 0),
  })).sort((a, b) => b.points - a.points || a.stat - b.stat);
}

/** Les dés à garder par défaut : le plus gros groupe, et toutes les autres paires. */
export function garderPareils(des: readonly number[]): boolean[] {
  return des.map((f) => des.filter((x) => x === f).length >= 2);
}
