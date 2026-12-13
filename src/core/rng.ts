/** Hasard à graine (mulberry32) : l'état est un simple entier, donc sauvegardable avec la carrière. */
export interface Hasard { s: number }

export function tirer(h: Hasard): number {
  h.s = (h.s + 0x6d2b79f5) | 0;
  let t = Math.imul(h.s ^ (h.s >>> 15), 1 | h.s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const entier = (h: Hasard, n: number): number => Math.floor(tirer(h) * n);
export const choisir = <T>(h: Hasard, liste: readonly T[]): T => liste[entier(h, liste.length)];
export const entre = (h: Hasard, a: number, b: number): number => a + tirer(h) * (b - a);

/** Indice tiré selon des poids positifs. */
export function tirerPoids(h: Hasard, poids: readonly number[]): number {
  let t = tirer(h) * poids.reduce((a, b) => a + b, 0);
  for (let i = 0; i < poids.length; i++) if ((t -= poids[i]) < 0) return i;
  return poids.length - 1;
}
