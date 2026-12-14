import { COULEURS, STATS } from '../core/donnees.ts';

/**
 * Les huit enseignes, comme pique ou trèfle : toujours le même octogone, entamé d'un seul geste.
 * Grille de 48 ; « T » est remplacé par la couleur de la tuile, pour les entailles.
 */
export const ENSEIGNES = [
  // Poings : fendu en phalanges.
  '<path d="M4 15.700l8-8V25H4zM14.600 5L15.700 4h7V25h-8.100zM25.300 4h7l1.100 1V25h-8.100zM36 7.700l8 8V25h-8zM4 28.500h40v3.800L32.300 44H15.700L4 32.300z"/>',
  // Jambes : fauché en diagonale, les deux moitiés ne se tiennent plus.
  '<path d="M20.1 0.0L34.3 0.0L39.4 5.0L15.0 29.4L10.0 24.3L10.0 10.1zM33.0 18.6L38.0 23.7L38.0 37.9L27.9 48.0L13.7 48.0L8.6 43.0z"/>',
  // Clinch : deux crochets qui se tiennent.
  '<path d="M15.700 4H35v9.500H19.600l-6.100 6.100V31H4V15.700zM32.300 44H13v-9.500h15.400l6.100-6.100V17H44v15.300z"/><path d="M24 18.500l5.500 5.500-5.500 5.500-5.500-5.500z"/>',
  // Lutte : tout descend.
  '<path d="M15.700 3h16.600l3.700 3.700L24 18.700 12 6.700zM38.800 9.500l4.500 4.500L24 33.300 4.700 14l4.500-4.500L24 24.300zM45 18v14.300L32.300 45H15.700L3 32.300V18l21 21z"/>',
  // Sol : verrouillé d'une croix.
  '<path d="M15.700 3h16.600l2 2L24 15.300 13.700 5zM15.700 45h16.600l2-2L24 32.700 13.700 43zM3 15.700v16.600l2 2L15.300 24 5 13.700zM45 15.700v16.600l-2 2L32.700 24 43 13.700z"/><path d="M24 19l5 5-5 5-5-5z"/>',
  // Esquive : il n'est déjà plus là.
  '<path d="M33 4H15.700L4 15.700v16.600L15.700 44H33v-7h-5.600l-8-8V19l8-8H33z"/><path d="M34.500 18h5l4.500 4.500v3L39.500 30h-5L30 25.500v-3z"/>',
  // Menton : un noyau dur.
  '<path fill-rule="evenodd" d="M15.700 4h16.600L44 15.700v16.600L32.300 44H15.700L4 32.300V15.700zM18.800 11.500L11.500 18.800v10.400l7.300 7.300h10.400l7.300-7.300V18.800l-7.300-7.300z"/><path d="M20.700 16h6.600l4.700 4.700v6.600L27.300 32h-6.600L16 27.300v-6.600z"/>',
  // Cardio : traversé par le pouls.
  '<path d="M15.700 4h16.600L44 15.700v16.600L32.300 44H15.700L4 32.300V15.700z"/><path d="M0 25h13l6-12 10 23 6-11h13" fill="none" stroke="T" stroke-width="5.500" stroke-linejoin="miter"/>',
] as const;
const AUTRES = {
  ko: `<path d="M24 2l5 11 11-5-4 11 10 5-10 5 4 11-11-4-5 10-5-10-11 4 4-11-10-5 10-5L8 8l11 5z"/>`,
  combat: `<path d="M3 16c0-6 5-9 10-9s9 3 9 8v13H8c-4-2-5-7-5-12zM8 31h14v7H8zM45 16c0-6-5-9-10-9s-9 3-9 8v13h14c4-2 5-7 5-12zM26 31h14v7H26z"/>`,
  fiche: `<circle cx="24" cy="13" r="9"/><path d="M6 44c0-12 8-18 18-18s18 6 18 18z"/>`,
  cartes: `<rect x="5" y="10" width="22" height="32" rx="3" transform="rotate(-9 16 26)"/><rect x="21" y="7" width="22" height="32" rx="3" transform="rotate(9 32 23)" stroke="T" stroke-width="3"/>`,
  salle: `<path d="M2 20h4v8H2zM7 13h7v22H7zM42 20h4v8h-4zM34 13h7v22h-7zM15 21h18v6H15z"/>`,
  cloche: `<path d="M24 4c-9 0-13 7-13 15v9l-6 8h38l-6-8v-9c0-8-4-15-13-15z"/><path d="M18 39h12a6 6 0 0 1-12 0z"/>`,
  juges: `<path d="M8 4h32v40H8z"/><path d="M15 14h18M15 23h18M15 32h10" fill="none" stroke="T" stroke-width="4"/>`,
  ceinture: `<path d="M1 17h11v14H1zM36 17h11v14H36z"/><path d="M17 8h14l7 8v16l-7 8H17l-7-8V16z"/><path d="M24 15l2.6 6 6.4.5-5 4 1.700 6.500-5.700-3.500-5.700 3.500 1.700-6.500-5-4 6.400-.5z" fill="T"/>`,
  piece: `<path d="M16 3h16l13 13v16L32 45H16L3 32V16z"/><path d="M31 16a9.500 9.500 0 1 0 0 16M12 21.500h14M12 27h12" fill="none" stroke="T" stroke-width="3.6"/>`,
  de: `<path d="M16 3h16l13 13v16L32 45H16L3 32V16z"/><g fill="T"><circle cx="17" cy="17" r="3.600"/><circle cx="31" cy="17" r="3.600"/><circle cx="17" cy="31" r="3.600"/><circle cx="31" cy="31" r="3.600"/></g>`,
  flamme: `<path d="M26 2c2 10 14 14 14 27 0 10-7 17-16 17S8 39 8 30c0-7 4-10 6-16 3 3 4 5 4 8 5-5 8-11 8-20z"/>`,
  fleche: `<path d="M16 8l16 16-16 16" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="square"/>`,
  echange: `<path d="M8 15h30M30 6l9 9-9 9M40 33H10M18 24l-9 9 9 9" fill="none" stroke="currentColor" stroke-width="5.500"/>`,
  coeur: `<path d="M24 45L3 24V13L12 4h6l6 6 6-6h6l9 9v11z"/>`,
  souffle: `<path d="M1 26h11l5-12 9 25 7-19 3 6h11" fill="none" stroke="currentColor" stroke-width="7" stroke-linejoin="miter"/>`,
  mystere: `<path d="M10 14L18 6h14l8 8v10L28 33v4h-9v-9l12-9v-3l-3-2h-6l-4 4v4h-8zM19 40h9v7h-9z"/>`,
  menu: `<path d="M6 12h36M6 24h36M6 36h36" fill="none" stroke="currentColor" stroke-width="6"/>`,
} as const;
export type Icone = keyof typeof AUTRES;

const svg = (trait: string, t: number, fond: string): string => `<svg class="ico" width="${t}" height="${t}" viewBox="0 0 48 48" fill="currentColor" aria-hidden="true">${trait.replaceAll('"T"', `"${fond}"`)}</svg>`;
/** `fond` : la couleur derrière le dessin, pour ses entailles. */
export const ico = (n: Icone, t = 20, fond = '#0D0B0B'): string => svg(AUTRES[n], t, fond);
export const icoStat = (s: number, t = 20, fond: string = COULEURS[s]): string => svg(ENSEIGNES[s], t, fond);
/** La tuile d'une statistique : sa couleur, son enseigne. Le mot est toujours écrit à côté. */
export const tuile = (s: number, t = 26): string => `<span class="tuile octr" style="width:${t}px;height:${t}px;background:${COULEURS[s]}" title="${STATS[s].nom}">${icoStat(s, Math.round(t * 0.6))}</span>`;

/** Les sommets de l'octogone, posé sur un côté ; le côté `i` va du sommet `i` au sommet `i + 1`, poings en haut. */
export const sommet = (i: number, r: number): [number, number] => {
  const a = -Math.PI / 2 - Math.PI / 8 + (i * Math.PI) / 4;
  return [Math.cos(a) * r, Math.sin(a) * r];
};
const xy = (p: readonly [number, number]): string => `${p[0].toFixed(1)},${p[1].toFixed(1)}`;
export const tranche = (i: number, r0: number, r1: number): string => [sommet(i, r0), sommet(i, r1), sommet(i + 1, r1), sommet(i + 1, r0)].map(xy).join(' ');

/** L'emblème : un octogone dont chaque face a sa couleur. */
export const embleme = (t: number): string => `<svg class="embleme" width="${t}" height="${t}" viewBox="-50 -50 100 100" aria-hidden="true"><g>${COULEURS.map((c, i) => `<polygon points="${tranche(i, 27, 49)}" fill="${c}" stroke="#0D0B0B" stroke-width="2.500"/>`).join('')}</g><polygon points="${Array.from({ length: 8 }, (_, i) => xy(sommet(i, 25))).join(' ')}" fill="#0D0B0B"/><text x="0" y="13" text-anchor="middle">GR</text></svg>`;
