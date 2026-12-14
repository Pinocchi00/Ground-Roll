import { RARETES, type Rarete } from '../core/cartes.ts';
import { COULEURS } from '../core/donnees.ts';
import { ENSEIGNES, sommet, tranche } from './icones.ts';

/**
 * L'affiche d'une carte : un objet, un seul, que l'on reconnaît d'un coup d'œil.
 * Il est taillé comme la ceinture : des aplats, un bord noir, une face claire en haut et une sombre en bas.
 * Sa couleur est celle de la statistique qu'il monte. Derrière, la plaque et ses rayons ont la couleur de la rareté.
 * Cadre de 120 × 120, centré sur zéro ; seule la bande de −46 à 46 est visible sur toutes les tailles de carte.
 */
const [POING, JAMBE, CLINCH, LUTTE, SOL, ESQUIVE, MENTON, CARDIO] = COULEURS;
const NOIR = '#0D0B0B', BLANC = '#F6F3EE', OR = '#F0B220', ACIER = '#B4BCC4', PLOMB = '#6F7A85', BOIS = '#C0813F', CIEL = '#7CC4FF', PLAQUE = '#1E1A19', PEAU = '#D39A6A', NUIT = '#1B3A5C';

const octo = (x: number, y: number, r: number): string => {
  const a = r * 0.4142;
  return `M${x - a} ${y - r}H${x + a}L${x + r} ${y - a}V${y + a}L${x + a} ${y + r}H${x - a}L${x - r} ${y + a}V${y - a}z`;
};
/** Un rectangle posé par son coin, aux quatre coins coupés de `c`. */
const rect = (x: number, y: number, w: number, h: number, c = 0): string => `M${x + c} ${y}h${w - 2 * c}l${c} ${c}v${h - 2 * c}l${-c} ${c}h${2 * c - w}l${-c} ${-c}v${2 * c - h}z`;
const serie = (n: number, g: (i: number) => string): string => Array.from({ length: n }, (_, i) => g(i)).join('');
/** Un éclat à `n` pointes. */
const eclat = (x: number, y: number, n: number, grand: number, petit: number): string => `M${Array.from({ length: n * 2 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / n, r = i % 2 ? petit : grand; return `${(x + Math.cos(a) * r).toFixed(1)} ${(y + Math.sin(a) * r).toFixed(1)}`; }).join('L')}z`;

/** Un volume : aplat, lumière en haut, ombre en bas, bord noir. `jour` « c » : la lumière vient de côté. */
const vol = (d: string, c: string, jour: 'h' | 'c' | '' = 'h', bord = 4): string => `<path d="${d}" fill="${c}" fill-rule="evenodd"/>${jour ? `<path d="${d}" fill="url(#jour-${jour})" fill-rule="evenodd"/>` : ''}${bord ? `<path d="${d}" fill="none" stroke="${NOIR}" stroke-width="${bord}" stroke-linejoin="miter"/>` : ''}`;
const plat = (d: string, c: string): string => `<path d="${d}" fill="${c}" fill-rule="evenodd"/>`;
const clair = (d: string, k = 0.34): string => `<path d="${d}" fill="#fff" fill-opacity="${k}"/>`;
const ombre = (d: string, k = 0.3): string => `<path d="${d}" fill="${NOIR}" fill-opacity="${k}"/>`;
const trait = (d: string, c: string, w: number): string => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="miter"/>`;
/** Un tube : un trait épais, cerné de noir. */
const tube = (d: string, c: string, w: number): string => trait(d, NOIR, w + 7) + trait(d, c, w);
const miroir = (s: string): string => `<g transform="scale(-1 1)">${s}</g>`;
const deux = (s: string): string => s + miroir(s);
/** Un dé du jeu : sa couleur, son enseigne en noir. */
const de = (i: number, x: number, y: number, r: number): string => `${vol(octo(x, y, r), COULEURS[i])}<g transform="translate(${x - r * 0.62} ${y - r * 0.62}) scale(${(r * 1.24) / 48})" fill="${NOIR}">${ENSEIGNES[i].replaceAll('"T"', `"${COULEURS[i]}"`)}</g>`;
const chiffre = (t: string, x: number, y: number, taille: number, c = NOIR): string => `<text x="${x}" y="${y + taille * 0.36}" font-size="${taille}" text-anchor="middle" fill="${c}">${t}</text>`;
const boulon = (x: number, y: number, r = 4): string => plat(octo(x, y, r), NOIR) + clair(octo(x, y, r - 1.6), 0.8);
const etoile = (x: number, y: number, r: number): string => eclat(x, y, 5, r, r * 0.42);
/** Un reflet, une étincelle : ce qui rend un objet vivant. */
const brille = (x: number, y: number, r = 8): string => plat(eclat(x, y, 4, r, r * 0.26), BLANC);
/** Un poing ganté, de face : les doigts repliés, le pouce devant, le gant et sa bande au poignet. */
const poing = (x: number, y: number, k: number, gant: string): string => `<g transform="translate(${x} ${y}) scale(${k})">${vol('M-17 18H17V40H-17z', gant, 'c')}${vol('M-17 25H17V34H-17z', BLANC, '', 3)}${vol('M-25-30H25L33-20V10L22 24H-22L-33 10V-20z', gant)}${[-25, -12, 1, 14].map((a) => vol(`M${a - 1} -10H${a + 12}V8L${a + 9} 12H${a + 2}L${a - 1} 8z`, PEAU, 'h', 3)).join('')}${vol('M-34-2L-26-6-18 2H6L12 7V13L6 19H-18L-30 12z', PEAU, 'h', 3.500)}${trait('M-20-24H8', BLANC, 4)}</g>`;
/** Une scène plutôt qu'un objet : elle est découpée net par l'octogone, jamais au-delà. */
const scene = (ciel: string, dessin: string): string => `<g clip-path="url(#scene)">${plat(octo(0, 0, 60), ciel)}${dessin}</g>${trait(octo(0, 0, 50), NOIR, 5)}`;
/** Le dé de plus : son numéro en grand, et ceux que tu as déjà en dessous. */
const deDePlus = (n: number, c: string): string => `${vol(octo(0, -8, 36), c)}${chiffre(String(n), 0, -8, 58)}${serie(n - 1, (i) => vol(octo((i - (n - 2) / 2) * 16, 39, 7), BLANC, '', 3))}`;

export const AFFICHES: Record<string, string> = {
  // ---- Communes
  lourde: `${vol(eclat(0, 0, 11, 52, 37), OR, '')}${poing(0, -1, 1.02, POING)}`,
  tibias: `${vol(rect(-40, -26, 80, 12, 3), PLOMB)}${vol(rect(-35, 8, 70, 12, 3), PLOMB)}${vol('M-20-46H20L28-34V12L18 34 20 46H-20L-18 34-28 12V-34z', JAMBE, 'c')}${vol('M-6-36H6L9-30V14L0 30-9 14V-30z', BLANC, 'c', 3)}${trait('M-21-28V2', BLANC, 4)}`,
  genoux: `${vol(rect(-50, -23, 100, 12, 2), CLINCH)}${vol(rect(-50, 11, 100, 12, 2), CLINCH)}${vol(octo(0, 0, 38), ACIER)}${vol(octo(0, 0, 23), PLOMB)}${clair('M-9.500-23H9.500L23-9.500H-23z')}${[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => boulon(x * 22, y * 22)).join('')}${brille(-14, -14, 9)}`,
  double: `${[[12, -8, '#2A8A4B'], [-14, 4, LUTTE]].map(([x, y, c]) => `<g transform="translate(${x} ${y})">${vol('M-18-40H8V2L32 14V30H-18z', c as string)}${vol('M-21 30H35V40H-21z', BLANC, '')}${trait('M-6-28H8M-6-17H8M-6-6H8', BLANC, 4)}</g>`).join('')}`,
  etau: `${vol(rect(-50, 24, 100, 12, 2), ACIER)}${vol(rect(-26, 33, 52, 13, 4), PLOMB)}${vol(octo(0, -10, 15), POING)}${vol('M-50-30L-42-38H-28L-14-26V10L-24 20V38H-50z', SOL)}${vol('M38-38H28L14-26V10L24 20V38H42V-34z', SOL)}${vol(rect(40, -14, 8, 10), ACIER)}${vol(rect(45, -26, 8, 36, 2), ACIER, 'c')}${trait('M-21-20v20M21-20v20', NOIR, 4)}`,
  appuis: `${[[-23, -4], [23, 4]].map(([x, y]) => `<g transform="translate(${x} ${y})">${vol('M-9-42H6L17-30V-8L10 6V16L13 24V34L6 41H-6L-13 34V24L-12 12-17-6V-32z', BLANC, '')}${plat('M-7-37H4L12-28V-9L6 3H-8L-12-7V-29z', ESQUIVE)}${plat('M-7 18H7L8 24V32L4 36H-4L-8 32V24z', ESQUIVE)}${trait('M-13-27L-1-20 13-27M-13-17L-1-10 12-17M-12-7L-1 0 10-7M-9 24L0 30 9 24', NOIR, 4)}</g>`).join('')}`,
  cou: `${deux(`${vol('M-18-18H-38L-50-29V-44L-39-36-18-34z', BLANC)}${vol('M-26-14L-44-12-37 2-24 2z', MENTON)}${trait('M16 30L28 34 34 30 42 35M18 37L27 42 35 40', BLANC, 3.500)}`)}${vol('M-22-36H22L31-14 22 12 17 36H-17L-22 12-31-14z', MENTON)}${plat('M-7-36H7L4-18 0-12-4-18z', '#5B2FB0')}${vol('M-17 12H17L23 24 14 40H-14L-23 24z', '#E9C6A8')}${plat('M-13 21h8v7h-8zM5 21h8v7H5z', NOIR)}${deux(plat('M-24-11L-8-3V4H-19z', BLANC) + plat('M-15-5h5v8h-5z', POING) + trait('M-27-14L-7-4', NOIR, 4))}${trait(octo(0, 39, 8), NOIR, 8)}${trait(octo(0, 39, 8), OR, 4)}`,
  poumons: `${deux(`${vol('M-8-16L-20-26-34-14-47 12V36L-38 44H-22L-8 30z', CARDIO)}${trait('M-8-6L-20 4-27 20-24 30M-19 4l-13 2M-27 20l-9 4', '#8E1F52', 3.500)}`)}${vol(rect(-7, -46, 14, 36, 2), '#F3A9C6')}${trait('M-7-37H7M-7-28H7M-7-19H7', NOIR, 3)}${brille(-36, -2, 8)}`,
  paires: `${de(0, -22, 12, 26)}${de(0, 22, -12, 26)}${brille(-26, -30, 9)}${brille(28, 32, 9)}`,
  debut: `${vol(eclat(36, -16, 9, 22, 11), OR, '')}${plat(eclat(36, -16, 9, 12, 6), BLANC)}${vol('M-42-30H16V-35H28V3H16V-2H-42L-50-9V-23z', PLOMB)}${clair('M-40-28H14V-22H-40z', 0.3)}${trait('M-26-30V-2M-4-30V-2', NOIR, 3)}${vol('M-30-6H6L14 8H-38z', BOIS)}${vol(octo(-12, 20, 24), BOIS)}${trait('M-12-1V41M-33 20H9M-27 5L3 35M3 5L-27 35', NOIR, 4)}${trait(octo(-12, 20, 18), NOIR, 3)}${vol(octo(-12, 20, 7), OR)}`,
  glace: `${vol('M-11-32H11L32-16 42 8 33 33 16 43H-16L-33 33-42 8-32-16z', CIEL)}${trait('M-9-32L-18-14M0-32V-18M9-32L18-14', '#3E86BD', 3)}${vol(rect(-18, -47, 36, 16, 4), POING)}${[[-17, 2], [10, -5], [15, 20], [-12, 26]].map(([x, y]) => `<g transform="translate(${x} ${y})">${vol('M-11-5L-3-11 10-7 11 6 2 11-10 6z', '#DDF3FF', '', 3)}${plat('M-8-4L-2-8 7-5.500 0-1z', '#fff')}</g>`).join('')}${brille(-30, -18, 8)}`,
  agent: `${vol('M-30-40L-8-46-4-16H-28z', LUTTE, '')}${vol('M28-42L8-48 2-16H28z', '#5ADB88', '')}${trait('M-21-35L-19-22M19-37L17-22', NOIR, 3)}${vol(rect(-46, -24, 92, 64, 8), BOIS)}${trait('M-46 2H46', NOIR, 4)}${trait('M-36-24V40M36-24V40', '#7A4B1E', 4)}${vol(octo(0, 6, 20), OR)}${chiffre('€', 0, 6, 32)}${brille(32, -14, 7)}`,
  rabais: `${trait('M0-28C-4-40 8-40 4-47', NOIR, 8)}${trait('M0-28C-4-40 8-40 4-47', BLANC, 3.500)}${vol('M-13-40H13L30-22V38L24 45H-24L-30 38V-22z', LUTTE)}${plat(octo(0, -27, 6), NOIR)}${trait('M15-10L-15 34', NOIR, 8)}${trait(octo(-13, -2, 7), NOIR, 6)}${trait(octo(13, 26, 7), NOIR, 6)}`,

  // ---- Peu communes
  unedeux: `${trait('M-50-6H-34M-52-16H-40M-50 44H-40', BLANC, 4)}${poing(-27, 20, 0.62, '#FF7A6B')}${poing(16, -4, 1.08, POING)}`,
  faucheur: `${[[-40, 4], [-24, 10], [-8, 5], [8, 11]].map(([x, y]) => trait(`M${x} ${y + 24}V46`, NOIR, 8) + trait(`M${x} ${y + 22}V45`, '#B9781F', 3) + [0, 1, 2].map((i) => vol(`M${x} ${y + 4 + i * 8}l7 5v7l-7 5-7-5v-7z`, JAMBE, '', 3)).join('')).join('')}${vol(rect(24, -44, 10, 90, 2), BOIS, 'c')}${vol(rect(15, -4, 17, 9, 2), BOIS)}${vol('M37-46V-30H17L-8-23-28-9-48 10-43-13-24-35 4-46z', ACIER)}${trait('M14-38L-6-34-26-22', BLANC, 4)}`,
  corps: scene(PLAQUE, `${vol(eclat(0, -2, 10, 52, 24), BLANC, '')}${plat(eclat(0, -2, 10, 34, 18), OR)}${[[1, CLINCH], [-1, MENTON]].map(([q, c]) => `<g transform="scale(${q} 1)">${vol('M-70-13H-38V19H-70z', PEAU)}${vol('M-50-17H-36V23H-50z', c as string)}${vol('M-38-22H-14L-9-16V18L-14 25H-38z', c as string)}${[-17, -6, 5].map((y) => vol(rect(-18, y, 17, 11, 3), PEAU, 'h', 3)).join('')}${vol('M-34 8H-14L-8 13V19L-13 23H-30L-36 18z', PEAU, 'h', 3)}</g>`).join('')}`),
  rouleau: `${trait('M16-38l-4-7M22-40l2-7', '#8F8983', 4)}${vol(rect(12, -32, 7, 24), PLOMB)}${vol('M-36-40H2V-8H24V16H-40V-8z', LUTTE)}${vol(rect(-29, -33, 23, 21), CIEL)}${plat('M-27-31H-14L-27-18z', BLANC)}${vol(rect(-48, 14, 76, 28, 12), PLOMB)}${[-34, -18, -2, 14].map((x) => vol(octo(x, 28, 6), OR, '', 3)).join('')}${vol(rect(22, 8, 18, 8), ACIER)}${vol('M36-16H50V42H36L42 28V-2z', OR, 'c')}`,
  toile: `${trait('M-46 0H46M0-46V46M-33-33L33 33M33-33L-33 33', BLANC, 2.500)}${[18, 32, 46].map((x) => trait(octo(0, 0, x), BLANC, 2.500)).join('')}${deux(tube('M8-4L22-16 26-31M10 2L28-4 37-15M10 8L28 10 37 22M8 14L20 24 24 37', NOIR, 3) + trait('M8-4L22-16 26-31M10 2L28-4 37-15M10 8L28 10 37 22M8 14L20 24 24 37', SOL, 4.500))}${vol(octo(0, 14, 17), SOL)}${vol(octo(0, -8, 11), SOL)}${plat('M-6-12h5v6h-5zM1-12h5v6H1z', BLANC)}${plat('M-3.500-10h2.500v4h-2.500zM1-10h2.500v4H1z', NOIR)}${plat('M0 4l7 10-7 10-7-10z', POING)}`,
  pivot: `${trait('M-52-14H-42M-50 2H-41M-46 18H-36M52-14H42M50 2H41M46 18H36', BLANC, 4)}${vol(rect(-6, -47, 12, 26, 2), ACIER, 'c')}${vol('M-24-26H24L37-12 31 8 14 27 5 47H-5L-14 27-31 8-37-12z', ESQUIVE, 'c')}${vol('M-36-8H36L31 8H-31z', JAMBE, 'c', 3)}${vol('M-19 22H19L14 27 5 47H-5L-14 27z', ACIER, 'c', 3)}${brille(-16, -17, 7)}`,
  roc: `${plat('M-50 42V10L-36-18-8-42 20-34 40-8 50 42z', MENTON)}${clair('M-36-18L-8-42-2-14-20 6z')}${clair('M-8-42L20-34-2-14z', 0.55)}${ombre('M20-34L40-8 50 42H22L12-2z', 0.42)}${ombre('M-50 42V10L-20 6-14 42z', 0.2)}${trait('M-50 10L-20 6-2-14 12-2 20-34M-20 6L-14 42M12-2L22 42M-2-14L-8-42', NOIR, 3)}${trait('M-50 42V10L-36-18-8-42 20-34 40-8 50 42z', NOIR, 5)}${trait('M-22-14L-8-28', BLANC, 4)}${vol('M-58 44L-56 34-48 31-42 36-43 44z', '#A77BF0', '', 3)}${vol('M40 44L43 33 52 32 58 44z', '#5B2FB0', '', 3)}`,
  apnee: `${[[40, -38, 5], [48, -22, 3.500], [34, -46, 3]].map(([x, y, r]) => vol(octo(x, y, r), CIEL, '', 2.500)).join('')}${deux(vol(octo(-36, -4, 11), OR))}${vol(octo(0, -6, 37), '#D98E2B')}${vol(octo(0, -6, 23), PLOMB)}${vol(octo(0, -6, 17), '#1B4E78', '')}${plat('M-10-16L2-18-10 0z', CIEL)}${serie(8, (i) => { const [x, y] = sommet(i, 32); return boulon(x, y - 6, 3); })}${vol(rect(-38, 29, 76, 17, 5), SOL)}`,
  brelans: `${de(3, 0, -20, 24)}${de(3, -28, 20, 24)}${de(3, 28, 20, 24)}`,
  fin: `${vol(rect(-10, -47, 20, 14, 3), ACIER, 'c')}${vol(rect(-28, -38, 56, 84, 8), PLOMB, 'c')}${plat(rect(-20, -30, 40, 68, 4), NOIR)}${[0, 1, 2, 3].map((i) => vol(rect(-16, 22 - i * 16, 32, 12, 2), i ? LUTTE : POING, 'h', 0)).join('')}${vol('M8-34L-22 8H-4L-10 38 22-6H4z', OR, 'c')}${deux(trait('M36-20L46-26M37-2H49M36 16L46 22', OR, 5))}`,
  finition: `${trait('M-56-14H-48M-60 6H-50M-56 26H-48', BLANC, 4)}${vol(rect(-8, -48, 16, 16, 2), ACIER)}${vol('M24-32l9-9 8 8-9 9z', ACIER, '')}${vol(octo(0, 6, 40), OR)}${vol(octo(0, 6, 29), BLANC, '')}${plat('M0 6V-23H12L29-6V6z', POING)}${trait('M0-23v8M29 6h-8M0 35v-8M-29 6h8', NOIR, 4)}${trait('M0 6V-16M0 6H18', NOIR, 6)}${plat(octo(0, 6, 6), NOIR)}${trait('M-30-8L-14-26', BLANC, 5)}`,
  jambes: scene('#20352A', `${vol('M14-70H46V70H14V4L28-5 28-12 14-24z', BOIS, 'c')}${trait('M38-50V-8M38 14V52M24 26V52M26-50V-30', '#6E431B', 4)}${plat('M14-22L27-12V-5L14 3z', '#F2C88C')}${[[2, -34, 0], [6, 18, 1], [-6, 28, 0]].map(([x, y]) => vol(`M${x} ${y}l8-3 3 6-8 4z`, '#F2C88C', '', 2.500)).join('')}${vol(rect(-28, -42, 12, 86, 3), JAMBE, 'c')}${vol('M-34-30H-14L18-36V15L-14 0H-34z', ACIER)}${trait('M14-31V10', BLANC, 4)}`),
  releve: `${[32, 18, 4].map((y) => tube(`M-21 ${y - 12}L21 ${y - 4}`, '#24743D', 5)).join('')}${[32, 18, 4, -10].map((y) => tube(`M-23 ${y}L23 ${y - 5}`, LUTTE, 6)).join('')}${vol(rect(-33, 34, 66, 11, 3), ACIER)}${vol(rect(-33, -26, 66, 11, 3), ACIER)}${vol('M0-48L17-34H8V-26H-8V-34H-17z', OR, '')}${deux(trait('M42 14V-2M36 24V10', BLANC, 4))}`,
  defense: scene(NUIT, `${plat('M-60-26H60V0H-60z', ESQUIVE)}${trait('M-60-25l10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5 10-5 10 5', BLANC, 4)}${vol('M-70-10H70V38H-70z', ACIER)}${[-46, -16, 14, 44].map((x) => vol(rect(x - 5, -18, 12, 58), PLOMB, 'c', 3)).join('')}${[-30, 0, 30].map((x) => vol(`M${x - 8} 8h16V40h-16z`, CIEL, 'c', 3) + trait(`M${x} 13V36`, BLANC, 3)).join('')}${plat('M-60 38H60V60H-60z', ESQUIVE)}${trait('M-60 40l8-4 8 4 8-4 8 4 8-4 8 4 8-4 8 4 8-4 8 4 8-4 8 4 8-4 8 4 8-4', BLANC, 4)}`),

  // ---- Rares
  relance: `${tube('M-19-6V-26L-9-37H9L19-26V-6', PLOMB, 11)}${vol(octo(0, 13, 33), CARDIO)}${vol('M-7-7H7V6H20V20H7V33H-7V20H-20V6H-7z', BLANC, '', 3)}${deux(trait('M42-4L50-9M43 12H53', BLANC, 4))}${brille(-20, -8, 7)}`,
  carres: `${[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => de(6, x * 22, y * 22, 21)).join('')}${brille(0, 0, 10)}`,
  varie: `${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = -Math.PI / 2 + (i * Math.PI) / 4; return de(i, Math.cos(a) * 37, Math.sin(a) * 37, 14); }).join('')}${vol(etoile(0, 1, 18), OR)}`,
  blesse: `${[[-36, -8], [-13, -24], [13, -24], [36, -8]].map(([x, y]) => `<g transform="translate(${x} ${y})">${vol('M0-24L7-8H-7z', BLANC, '')}${vol('M-5-12H5L11-4V8L5 15H-5L-11 8V-4z', '#9C5A34')}</g>`).join('')}${vol('M-12-2H12L30 18V34L20 45H6L0 40-6 45H-20L-30 34V18z', '#9C5A34')}${vol('M-6 8H6V17H15V29H6V38H-6V29H-15V17H-6z', POING, '', 3)}`,
  chasseur: `${vol('M-7-56H7V56H-7zM-56-7V7H56V-7z', ACIER, '')}${vol(`${octo(0, 0, 41)}${octo(0, 0, 29)}`, POING)}${plat(octo(0, 0, 27), PLAQUE)}${vol(etoile(0, 2, 24), OR)}`,
  serrure: `${tube('M-20 0V-24L-8-37H8L20-24V0', ACIER, 11)}${vol(rect(-38, -10, 76, 55, 10), SOL)}${vol(rect(-19, 1, 38, 34, 7), OR)}${plat(`${octo(0, 13, 7)}M-4 14H4L6 29H-6z`, NOIR)}`,
  contre: `${vol(eclat(26, 0, 9, 24, 11), BLANC, '')}${vol('M-46-38H-6V-46L22-24-6-2V-10H-46z', POING)}${vol('M30 4V36H-12V48L-48 20-12-8V4z', ESQUIVE)}${trait('M22-40H34M28-28H40', BLANC, 4)}`,
  colle: `${tube('M-22 44V24L-16 8 10-2 24-14 22-30 8-36-2-28-2-18', LUTTE, 19)}${[[-22, 38, 7], [-20, 20, 7], [-6, 5, 6.500], [12, -5, 6], [23, -20, 5.500], [14, -33, 4.500]].map(([x, y, q]) => vol(octo(x, y, q), '#D9F5C6', '', 3) + plat(octo(x, y, q * 0.42), '#24743D')).join('')}${[[34, 22, 5], [42, 8, 3.500], [30, 36, 3.500], [-40, -8, 4]].map(([x, y, q]) => vol(octo(x, y, q), CIEL, '', 2.500)).join('')}`,
  recup: `${trait('M-15-22V-38H15V-22', NOIR, 14)}${trait('M-15-20V-38H15V-20', PLOMB, 7)}${vol(rect(-46, -26, 92, 68, 9), BLANC)}${vol('M-9-16H9V-1H24V17H9V32H-9V17H-24V-1H-9z', LUTTE)}${deux(vol(rect(-42, -31, 14, 10, 2), PLOMB))}`,
  marteau: `${vol(eclat(0, 34, 10, 30, 16), OR, '')}${vol('M-9-46H9V6H-9z', BOIS, 'c')}${vol(rect(-11, -47, 22, 22, 2), SOL, 'c')}${vol(rect(-42, 0, 84, 36, 8), ACIER)}${vol('M-14 0H14V36H-14z', PLOMB)}${trait('M-32 6V30M32 6V30', NOIR, 3)}${trait('M-24 5H-18M20 5H27', BLANC, 4)}`,
  coudes: scene(PLAQUE, `${trait('M16-60L70-6M36-60L70-26M0-56L70 14M-4-40L70 34M20 60L70 10M36 60L70 26M0 60L70-10M30-10L70-50', PLOMB, 3.500)}${vol(eclat(26, 22, 10, 30, 15), BLANC, '')}${plat(eclat(26, 22, 10, 19, 9), OR)}${vol('M-70-4H-12V-70H20V20L12 30H-70z', PEAU)}${vol('M-16-70H24V-30H-16z', CLINCH)}${trait('M-16-38H24', BLANC, 5)}${vol('M-8 2L4-8H24V22L14 34H-14V14z', ACIER)}${vol('M6 8H16V18H6z', CLINCH, '', 3)}${vol('M-70-6H-44V32H-70z', CLINCH)}`),
  fort: `${vol('M-34-44H-18V-18L-8-6H8L18-18V-44H34V-12L10 12V46H-10V12L-34-12z', BOIS)}${tube('M-26-36L-9-24M26-36L9-24', POING, 5)}${vol(octo(0, -22, 13), ACIER)}${trait('M-10 22H10M-10 30H10M-10 38H10', '#6E431B', 4)}${brille(-5, -28, 6)}`,
  interets: `${[[-34, 2], [0, 4], [34, 7]].map(([x, n]) => serie(n, (i) => vol(rect(x - 16, 33 - i * 11, 32, 11, 3), OR, 'c', 3))).join('')}${vol('M-30-4V-20H-38L-24-38-10-20H-18V-4z', LUTTE)}${brille(20, -42, 8)}`,

  // ---- Épiques
  sixieme: `${deDePlus(6, CIEL)}${brille(-24, -34, 9)}`,
  garde: `${plat('M-32-46H32L42-36V2L28 28 0 47-28 28-42 2V-36z', ESQUIVE)}${clair('M-32-46H0V47L-28 28-42 2V-36z', 0.25)}${trait('M-25-33H25L29-29V-1L19 18 0 31-19 18-29-1V-29z', BLANC, 5)}${vol(etoile(0, -2, 17), OR)}${trait('M-32-46H32L42-36V2L28 28 0 47-28 28-42 2V-36z', NOIR, 5)}`,
  frappeur: `${de(0, 0, -21, 25)}${de(1, -28, 20, 25)}${de(2, 28, 20, 25)}`,
  grappleur: `${de(3, 0, -21, 25)}${de(4, -28, 20, 25)}${de(7, 28, 20, 25)}`,
  forteresse: `${trait('M0-32V-47', NOIR, 5)}${vol('M2-47H22L17-41 22-35H2z', CARDIO, '', 3)}${deux(vol('M-46 44V-22H-38V-14H-33V-22H-26V-14H-21V-22H-16V44z', ACIER))}${vol('M-22 44V-33H-14V-25H-6V-33H6V-25H14V-33H22V44z', ACIER)}${deux(plat('M-36 0h8v15h-8z', NOIR))}${vol('M-12 44V14L-6 6H6L12 14V44z', BOIS, 'c')}${trait('M0 8V44', '#6E431B', 3)}${plat('M-5-15H5V-3H-5z', OR)}${trait('M-42 22H-34M30 28H38M-18 4H-11M11 30H17', PLOMB, 3)}`,
  gros: `${vol(octo(-3, 3, 43), POING)}${vol(octo(-3, 3, 32), BLANC, '')}${vol(octo(-3, 3, 21), POING, '')}${vol(octo(-3, 3, 10), BLANC, '')}${tube('M-1 1L28-28', OR, 5)}${vol('M22-34L32-44V-32H44L34-22H22z', ESQUIVE, '', 3)}`,
  serie: `${vol('M-2-48L9-25 19-34 33-9 37 14 27 35 12 45H-12L-27 35-37 14-29-11-18-2-14-27z', POING, '')}${plat('M2-22L12-2 20-8 25 14 18 33 8 42H-8L-19 33-25 16-17 2-9 12z', JAMBE)}${plat('M2 4L12 22 10 35 4 42H-5L-12 34-11 22-4 24z', OR)}${plat('M1 24L6 34 2 42H-3L-5 35z', BLANC)}${[[-38, -24], [38, -28], [-24, -40]].map(([x, y]) => plat(`M${x} ${y - 5}l4 5-4 6-4-6z`, OR)).join('')}`,
  titre: `${vol('M-50-16H50V16H-50z', '#3B3230', '')}${trait('M-50-10H50M-50 10H50', OR, 2.500)}${deux(vol(rect(-48, -18, 16, 36, 4), OR) + vol(rect(-44, -12, 8, 24, 2), MENTON, '', 0))}${vol('M-19-30L-23-44-11-39 0-47 11-39 23-44 19-30z', OR)}${vol(octo(0, 3, 35), OR)}${serie(8, (i) => `<polygon points="${tranche(i, 14, 25)}" transform="translate(0 3)" fill="${COULEURS[i]}" stroke="${NOIR}" stroke-width="2.500"/>`)}${plat(octo(0, 3, 14), NOIR)}${plat(etoile(0, 4, 11), '#FFD866')}${brille(-22, -20, 8)}`,
  coach: `${trait('M22-26L26-46M-14-40L26-46 40-30', NOIR, 8)}${trait('M22-26L26-46M-14-40L26-46 40-30', POING, 3.500)}${vol('M-46-18H14V-18H20L38 0V20L20 38H2L-16 20V4H-46z', OR)}${plat('M-20-16H-7V-3H-20z', NOIR)}${vol(octo(11, 11, 14), PLOMB)}${plat(octo(11, 11, 6), NOIR)}${vol(octo(22, -24, 6), ACIER, '', 3)}${trait('M-28-28L-34-38M-14-28V-32M-38 14L-46 20', BLANC, 4)}`,
  eclair: `${vol(eclat(0, 34, 11, 28, 14), OR, '')}${vol('M-20-48H22L14-18H34L0 36-30-6H-10z', LUTTE, 'c')}${plat('M-8-38H8L-2-10H14L2 12-12-16H-2z', BLANC)}${vol('M-32 34H32V44H-32z', PLOMB)}${trait('M-7 34L-13 39-10 44M8 34L15 39 12 44', NOIR, 3.500)}`,
  souffle: scene('#2F2350', `${vol(octo(26, -24, 13), OR, '')}${vol('M-8 60L24-14 64 60z', PLOMB, '')}${ombre('M24-14L64 60H30z')}${plat('M24-14L34 5 28 8 23 2 15 5z', BLANC)}${vol('M-70 60L-14-38 42 60z', '#8E6BD6', '')}${ombre('M-14-38L42 60H-2z', 0.36)}${vol('M-14-38L-30-10-22-4-15-11-7-1 3-9z', BLANC, '', 3)}${plat('M-60 30H-30L-24 35H60V60H-60z', BLANC)}${trait('M-44-22H-30M-48-14H-36M34 8H48M30 15H42', BLANC, 4)}`),

  // ---- Légendaires
  septieme: `${deDePlus(7, '#FFD866')}${brille(-24, -34, 9)}${brille(30, 12, 7)}`,
  joker: `${vol(rect(-38, -44, 56, 80, 7), MENTON)}${trait('M-30-36V28', BLANC, 3)}${vol(rect(-18, -36, 58, 82, 7), BLANC, '')}${vol(etoile(11, 6, 23), OR)}${chiffre('J', -9, -25, 20, POING)}${chiffre('J', 31, 35, 20, POING)}${brille(34, -42, 9)}`,
  mur: scene(NOIR, serie(6, (r) => serie(4, (i) => vol(rect(-82 + i * 40 + (r % 2 ? 20 : 0), -52 + r * 18, 38, 16, 3), r === 2 && i === 2 ? OR : r % 2 ? '#9A5BEA' : MENTON, 'h', 2.500))) + brille(12, -13, 9)),
  machine: `${[[-9, 6, 31, ACIER, 0], [33, -27, 16, JAMBE, 22.500]].map(([x, y, r, c, t]) => { const n = r as number, dents = serie(8, (i) => `<path transform="rotate(${i * 45})" d="M${-n * 0.22} ${-n * 1.36}h${n * 0.44}L${n * 0.3} ${-n * 0.9}h${-n * 0.6}z"/>`); return `<g transform="translate(${x} ${y}) rotate(${t})"><g fill="${NOIR}" stroke="${NOIR}" stroke-width="8">${dents}<path d="${octo(0, 0, n)}"/></g><g fill="${c}">${dents}</g>${vol(octo(0, 0, n), c as string, 'h', 0)}${vol(octo(0, 0, n * 0.48), PLAQUE, '')}${plat(octo(0, 0, n * 0.22), OR)}</g>`; }).join('')}`,
  foudre: `${vol('M6-22H30L8 8H25L-14 47-3 18H-22L-8-22z', OR, 'c')}${vol('M-40-10L-47-19V-29L-38-38H-26L-18-47H6L16-40H32L44-29V-19L35-10z', ACIER)}${trait('M-34-24L-24-32H-14', BLANC, 4)}${trait('M-34 2L-38 14M-26 22L-30 34M38 2L34 14M34 24L30 36', CIEL, 4)}`,
  boa: `${[[-46, 28, 92], [-38, 12, 76], [-30, -4, 60]].map(([x, y, w], k) => vol(rect(x, y, w, 17, 8), k % 2 ? LUTTE : SOL) + serie(Math.floor(w / 22), (i) => plat(`M${x + 14 + i * 21} ${y + 2.500}l7 6-7 6-7-6z`, OR))).join('')}${vol('M-4 2V-16H18V2L12 8H2z', SOL, 'c')}${trait('M-24-26H-38l-8-7M-38-26l-8 7', NOIR, 9)}${trait('M-24-26H-38l-7-6M-38-26l-7 6', POING, 4)}${vol('M-30-32L-16-47H10L22-37V-22L12-13H-16L-30-22z', SOL)}${vol(octo(-5, -33, 7), OR, '', 3)}${plat('M-6.500-38h3v10h-3z', NOIR)}${trait('M-28-24H-10L-6-20', NOIR, 3)}${plat('M-22-23h4l-2 7z', BLANC)}`,
  miracle: `${vol(eclat(0, 0, 12, 52, 37), OR, '')}${plat('M0 37L-33 4V-15L-19-31H-9L0-22 9-31H19L33-15V4z', POING)}${clair('M-33 4V-15L-19-31H-9L-17-15z', 0.4)}${ombre('M0 37L33 4V-15L21 2z', 0.35)}${trait('M0 37L-33 4V-15L-19-31H-9L0-22 9-31H19L33-15V4z', NOIR, 5)}${vol('M-6-16H6V-4H18V8H6V20H-6V8H-18V-4H-6z', BLANC, '', 3)}`,
  jackpot: `${vol(rect(41, -16, 7, 32), ACIER, 'c', 3)}${vol(octo(44.500, -22, 7), POING)}${vol('M-34-46H26L32-37V-28H-40V-37z', OR)}${chiffre('JACKPOT', -4, -36.500, 11)}${vol(rect(-46, -30, 86, 74, 7), POING)}${plat(rect(-40, -18, 74, 38, 2), NOIR)}${[-27, -3, 21].map((x) => vol(rect(x - 10.500, -14, 21, 30, 2), BLANC, 'h', 0) + chiffre('7', x, 1, 31, POING)).join('')}${vol(rect(-28, 26, 50, 13, 3), NOIR, '')}${[-18, -3, 12].map((x) => vol(octo(x, 32, 6), OR, '', 2.500)).join('')}`,

  // ---- Mythiques
  huitieme: `${serie(8, (i) => `<polygon points="${tranche(i, 22, 48)}" fill="${COULEURS[i]}" stroke="${NOIR}" stroke-width="4"/><polygon points="${tranche(i, 39, 46)}" fill="#fff" fill-opacity=".3"/>`)}${vol(octo(0, 0, 25), BLANC, '')}${chiffre('8', 0, 0, 46)}`,
  roi: `${vol('M-44 26V-26L-22-2-12-26 0-42 12-26 22-2 44-26V26z', OR)}${vol(rect(-46, 22, 92, 20, 4), OR)}${[[-44, -28, 7, ESQUIVE], [0, -42, 7, POING], [44, -28, 7, ESQUIVE]].map(([x, y, q, c]) => vol(octo(x as number, y as number, q as number), c as string, '', 3)).join('')}${vol('M0-12L13 3 0 18-13 3z', POING)}${clair('M0-9L9 2H-9z', 0.4)}${[[-30, LUTTE], [-10, CARDIO], [10, CARDIO], [30, LUTTE]].map(([x, c]) => vol(octo(x as number, 32, 6), c as string, '', 3)).join('')}${brille(24, -40, 9)}`,
  limite: `${vol(octo(0, 2, 44), '#2C2726', '')}${[LUTTE, LUTTE, OR, JAMBE, POING].map((c, i) => `<polygon points="${tranche(i - 2, 27, 39)}" transform="translate(0 2)" fill="${c}" stroke="${NOIR}" stroke-width="3"/>`).join('')}${vol(eclat(33, -12, 9, 21, 10), BLANC, '')}${vol('M-5 11L-1-5 35-13 5 14z', POING, '', 3.500)}${vol(octo(0, 5, 10), OR)}${plat(rect(-21, 22, 42, 15, 3), NOIR)}${chiffre('MAX', 0, 29.500, 17, OR)}`,
  legende: `${deux(tube('M-24-34H-42V-16L-34-4H-20', OR, 6))}${vol('M-28-44H28V-12L14 12H-14L-28-12z', OR, 'c')}${vol(etoile(0, -18, 16), BLANC, '', 3)}${vol(rect(-7, 10, 14, 18), OR, 'c')}${vol(rect(-19, 23, 38, 10, 3), OR)}${vol(rect(-27, 32, 54, 14, 3), CARDIO)}${brille(-40, 14, 9)}${brille(40, 22, 7)}`,
  immortel: `${vol('M0-9L-14-25H-36L-50-11V11L-36 25H-14L0 9 14 25H36L50 11V-11L36-25H14zM-19-11H-30L-37-4V4L-30 11H-19L-10 0zM19-11H30L37-4V4L30 11H19L10 0z', OR)}${vol('M0 13L-12 1V-7L-7-12H-3L0-9 3-12H7L12-7V1z', POING, '', 4)}${plat('M-9-5l4-4h2l-4 5z', BLANC)}${[[-25, -36, 8], [25, -36, 8], [-25, 37, 6], [25, 37, 6], [0, -38, 11], [0, 38, 9]].map(([x, y, q]) => brille(x, y, q)).join('')}`,
};

/** Le réglage de chaque dessin, mesuré au pixel : décalage et taille pour qu'il remplisse la plaque sans jamais en sortir. */
const CADRES: Record<string, readonly [number, number, number]> = {
  lourde: [0, 0, 0.94], tibias: [0, 0, 1.05], genoux: [0, 0, 1], double: [0, -5, 0.94], etau: [2, -4, 0.85], appuis: [0, 2, 0.93],
  cou: [0, 11, 0.82], poumons: [0, -8, 0.93], paires: [0, 0, 1], debut: [-6, 4, 0.89], glace: [0, 0, 1.06], agent: [0, -4, 0.95],
  rabais: [0, -1, 1.03], unedeux: [0, -6, 0.82], faucheur: [0, -1, 0.83], corps: [0, 0, 1], rouleau: [-7, -1, 0.83], toile: [0, 0, 1.09],
  pivot: [0, 0, 1], roc: [0, -17, 0.82], apnee: [-2, 0, 0.86], brelans: [0, -8, 0.95], fin: [0, 2, 1.04], finition: [3, 0, 0.91],
  jambes: [0, 0, 1], releve: [0, -3, 0.97], defense: [0, 0, 1], relance: [0, 0, 0.98], carres: [0, 0, 0.96], varie: [0, 0, 0.98],
  blesse: [0, 3, 1.04], chasseur: [0, 0, 0.89], serrure: [0, -4, 1.02], contre: [1, 5, 0.9], colle: [1, -2, 0.97], recup: [0, -4, 0.94],
  marteau: [0, -10, 0.86], coudes: [0, 0, 1], fort: [0, 6, 0.96], interets: [0, -5, 0.83], sixieme: [0, -7, 0.96], garde: [0, 5, 0.94],
  frappeur: [0, -8, 0.93], grappleur: [0, -8, 0.93], forteresse: [0, -10, 0.87], gros: [-5, 0, 0.97], serie: [0, 2, 1.04], titre: [0, 0, 1],
  coach: [-2, 4, 1.01], eclair: [0, -9, 0.88], souffle: [0, 0, 1], septieme: [0, -11, 0.91], joker: [-4, 2, 0.92], mur: [0, 0, 1],
  machine: [-8, 0, 0.82], foudre: [0, 0, 1], boa: [0, -3, 0.89], miracle: [0, 0, 0.93], jackpot: [2, -1, 0.89], huitieme: [0, 0, 1.09],
  roi: [0, -1, 0.85], limite: [-7, 1, 0.96], legende: [0, 8, 0.91], immortel: [0, 0, 1],
};
/** Seize rayons, deux tons : la lumière part du milieu de la carte. */
const RAYONS = serie(8, (i) => { const r = 170, a = (i * Math.PI) / 4 + Math.PI / 16, b = a + Math.PI / 8; return `M0 0L${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}L${(Math.cos(b) * r).toFixed(1)} ${(Math.sin(b) * r).toFixed(1)}z`; });
/** Plus une carte est rare, plus son fond est riche : un aplat, puis des rayons, puis la plaque bordée d'or. */
export function affiche(id: string, rarete: Rarete): string {
  const c = RARETES[rarete].couleur, [x, y, k] = CADRES[id] ?? [0, 0, 1];
  return `<svg class="affiche" viewBox="-59 -59 118 118" aria-hidden="true"><defs><linearGradient id="jour-h" x2="0" y2="1"><stop offset=".3" stop-color="#fff" stop-opacity=".34"/><stop offset=".3" stop-color="#fff" stop-opacity="0"/><stop offset=".7" stop-color="#0D0B0B" stop-opacity="0"/><stop offset=".7" stop-color="#0D0B0B" stop-opacity=".28"/></linearGradient><linearGradient id="jour-c"><stop offset=".3" stop-color="#fff" stop-opacity=".34"/><stop offset=".3" stop-color="#fff" stop-opacity="0"/><stop offset=".68" stop-color="#0D0B0B" stop-opacity="0"/><stop offset=".68" stop-color="#0D0B0B" stop-opacity=".28"/></linearGradient><clipPath id="scene"><path d="${octo(0, 0, 50)}"/></clipPath><clipPath id="plaque"><path d="${octo(0, 0, 56)}"/></clipPath></defs><path d="M-120-90H120V90H-120z" fill="${c}"/>${rarete ? ombre(RAYONS, 0.16 + rarete * 0.03) : ''}<path d="${octo(0, 0, 56)}" fill="${PLAQUE}"${rarete >= 3 ? ` stroke="${rarete === 4 ? '#FFE9A8' : BLANC}" stroke-width="3"` : ''}/>${rarete ? `<path d="${RAYONS}" fill="${c}" fill-opacity="${0.1 + rarete * 0.05}" clip-path="url(#plaque)"/>` : ''}<g transform="scale(${k}) translate(${x} ${y})">${AFFICHES[id] ?? ''}</g></svg>`;
}
