import type { Effets } from './cartes.ts';

/** Ce que rapporte un groupe de dés pareils, pour toujours : 1, 3, 6, 10, 15, 21, 28, 36 points. */
export const points = (n: number): number => (n * (n + 1)) / 2;
/** Ce qu'un groupe de dés pareils vaut ce soir : un bonus à toutes les stats, le temps du combat. Un dé seul ne change rien. */
const FORMES = [0, 0, 0.01, 0.04, 0.08, 0.13, 0.19, 0.26, 0.34];
export const forme = (n: number): number => FORMES[Math.min(n, FORMES.length - 1)];
/** Sur un point faible de l'adversaire, la forme compte double. */
export const FAILLE = 2;
/** Un entraîneur paie chaque dé pareil au-delà du premier : c'est la série qui rapporte, pas la face qui passe. */
export const POINTS_COACH = 1;

export interface Gain { stat: number; n: number; points: number; forme: number; faille: boolean }

/** Lit les dés posés, groupe par groupe, le plus gros d'abord. `failles` : les points faibles de l'adversaire. */
export function lireDes(des: readonly number[], coachs: readonly number[], e: Effets, failles: readonly number[] = [], bonusGroupe = 0): Gain[] {
  const n = new Map<number, number>();
  for (const f of des) n.set(f, (n.get(f) ?? 0) + 1);
  const varie = des.length > 1 && n.size === des.length;
  const lire = (stat: number, vrai: number, k: number): Gain => {
    const faille = e.toutFaille > 0 || failles.includes(stat), coach = coachs[stat] ? coachs[stat] + e.coach : 0;
    const pts = points(k) + coach * POINTS_COACH * (k - 1) + (k >= 2 ? bonusGroupe : 0) + (k >= 4 ? e.carre : 0);
    const f = (forme(k) + (k === 2 ? e.formePaire : 0) + (k >= 3 ? e.formeTrois : 0)) * (faille ? FAILLE + e.faille : 1);
    return { stat, n: vrai, points: Math.round(pts * (1 + e.camp)), forme: f * (1 + e.camp), faille };
  };
  const seuls = [...n].map(([stat, k]) => lire(stat, k, k));
  const gros = [...seuls].sort((a, b) => b.n - a.n || b.forme - a.forme || b.points - a.points || a.stat - b.stat)[0];
  const l = seuls.map((g) => (g === gros && e.joker ? lire(g.stat, g.n, g.n + e.joker) : g));
  if (varie && l.length) l[0].forme += e.formeVarie * (1 + e.camp);
  return l.sort((a, b) => b.points - a.points || a.stat - b.stat);
}
/** La forme du soir : celle de tous les groupes ensemble. */
export const formeTotale = (g: readonly Gain[]): number => g.reduce((s, x) => s + x.forme, 0);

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
