import type { Effets } from './cartes.ts';

/** Ce que rapporte un groupe de dés pareils : 1, 3, 6, 10, 15, 21, 28, 36. Une seule règle. */
export const points = (n: number): number => (n * (n + 1)) / 2;
/** Ce qu'un niveau d'entraîneur ajoute quand sa face sort. */
export const POINTS_COACH = 1;

export interface Gain { stat: number; n: number; points: number }

/** Lit les dés posés, groupe par groupe, le plus gros d'abord. */
export function lireDes(des: readonly number[], coachs: readonly number[], e: Effets, bonusGroupe = 0): Gain[] {
  const n = new Map<number, number>();
  for (const f of des) n.set(f, (n.get(f) ?? 0) + 1);
  const varie = des.length > 1 && n.size === des.length;
  const brut = (stat: number, k: number): number =>
    points(k) + (coachs[stat] ? (coachs[stat] + e.coach) * POINTS_COACH : 0) + (k >= 2 ? bonusGroupe : 0)
      + (k === 2 ? e.paire : 0) + (k === 3 ? e.brelan : 0) + (k >= 4 ? e.carre : 0) + (varie ? e.varie : 0);
  const gros = [...n].sort((a, b) => b[1] - a[1] || brut(...b) - brut(...a) || a[0] - b[0])[0]?.[0];
  return [...n].map(([stat, k]) => {
    const x = stat === gros ? brut(stat, k + e.joker) * (1 + e.gros) : brut(stat, k);
    return { stat, n: k, points: Math.round(x * (1 + e.points)) };
  }).sort((a, b) => b.points - a.points || a.stat - b.stat);
}

/**
 * Ce que le jeu propose de garder après un lancer : ce que le joueur gardait déjà, et tout dé pareil à un autre.
 * Son choix n'est jamais défait.
 */
export const proposerGarde = (des: readonly number[], gardes: readonly boolean[]): boolean[] =>
  des.map((f, i) => gardes[i] || des.filter((x) => x === f).length >= 2);
