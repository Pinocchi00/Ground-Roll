import { COULEURS } from '../core/donnees.ts';
import { ENSEIGNES } from './icones.ts';

/**
 * L'affiche d'une carte : un seul geste graphique, taillé dans l'octogone, les barres et la coupe à 45°.
 * Trois encres : F le fond, E le dessin, A l'accent. La carte donne la couleur, la rareté dit où elle va. Cadre de 120 × 120, tout déborde exprès.
 */
const o = (x: number, y: number, r: number): string => {
  const a = r * 0.4142;
  return `M${x - a} ${y - r}H${x + a}L${x + r} ${y - a}V${y + a}L${x + a} ${y + r}H${x - a}L${x - r} ${y + a}V${y - a}z`;
};
const f = (d: string, c: 'E' | 'A' | 'F' = 'E', t = ''): string => `<path d="${d}" fill="${c}" fill-rule="evenodd" ${t}/>`;
const l = (d: string, w: number, c: 'E' | 'A' | 'F' = 'E', t = ''): string => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="miter" ${t}/>`;
const anneau = (x: number, y: number, r: number, w: number): string => o(x, y, r) + o(x, y, r - w);
const serie = <T>(n: number, g: (i: number) => T): string => Array.from({ length: n }, (_, i) => g(i)).join('');
const barre = (x: number, y: number, w: number, h: number): string => `M${x} ${y}h${w}v${h}h${-w}z`;
/** Une enseigne posée en très grand, coupée par le cadre. */
const enseigne = (s: number, x: number, y: number, k: number, c: 'E' | 'A' = 'E'): string => `<g transform="translate(${x} ${y}) scale(${k})" fill="${c}">${ENSEIGNES[s].replaceAll('"T"', '"F"')}</g>`;
const rayon = (a: number, r: number): [number, number] => [60 + Math.cos(a) * r, 60 + Math.sin(a) * r];

export const AFFICHES: Record<string, string> = {
  // Le poing tombe, et laisse sa traînée.
  lourde: `${f(serie(4, (i) => barre([23, 46, 69, 92][i] - 12, -4, 14, [44, 34, 34, 44][i])), 'A')}${enseigne(0, 2, 22, 2.42)}`,
  // Cinq coupes parallèles, de plus en plus lourdes.
  tibias: `${[[-26, 3], [-8, 6], [17, 11], [51, 18], [98, 28]].map(([d, w], i) => l(`M${d - 70} 130L${d + 62} -2`, w, i === 3 ? 'A' : 'E', `transform="translate(24 0)"`)).join('')}`,
  // Deux crochets qui tiennent tout le cadre.
  genoux: `${enseigne(2, -13, -13, 3.05)}${f(o(60, 60, 19), 'F')}${f(o(60, 60, 14), 'A')}`,
  // Deux fois la même chute.
  double: `${f('M-4-4h30l34 34 34-34h30v22L60 82-4 18z', 'A')}${f('M-4 30l64 64 64-64v38l-64 64-64-64z')}`,
  // Deux masses, presque plus rien entre elles.
  etau: `${f('M-4-4h46l12 22v84l-12 22H-4z')}${f('M124-4H78L66 18v84l12 22h46z')}${f('M57 22h6v76h-6z', 'A')}`,
  // Les phases : il disparaît.
  appuis: `${serie(5, (i) => f(o(104 - i * 23, 60, 34), i % 2 ? 'F' : 'E'))}${f(o(13, 60, 34), 'A')}`,
  // Le tunnel, plein, jusqu'au noyau.
  cou: `${serie(4, (i) => f(anneau(60, 60, 86 - i * 19, 11)))}${f(o(60, 60, 15), 'A')}`,
  // Le pouls traverse le cadre.
  poumons: `${f(o(60, 60, 46))}${l('M-6 64h36l14-34 26 62 14-28h44', 17, 'F')}${l('M-6 64h36l14-34 26 62 14-28h44', 8, 'A')}`,

  // Les dés : on les compte.
  paires: `${f(o(30, 60, 42))}${f(o(90, 60, 42), 'A')}${f('M60 42.600L72 54.600V65.400L60 77.400 48 65.400V54.600z', 'F')}`,
  brelans: `${f(o(22, 98, 34))}${f(o(60, 60, 34), 'A')}${f(o(98, 22, 34))}${l(o(60, 60, 34), 4, 'F')}`,
  carres: `${serie(4, (i) => f(o(i % 2 ? 91 : 29, i > 1 ? 91 : 29, 29), i === 3 ? 'A' : 'E'))}`,
  varie: `${serie(8, (i) => enseigne(i, 3 + (i % 3) * 40 + (i > 5 ? 20 : 0), 3 + Math.floor(i / 3) * 40, 0.71, i % 3 === 1 ? 'A' : 'E'))}`,
  // Le même dé, tourné encore et encore.
  relance: `${serie(6, (i) => l(o(60, 60, 64 - i * 9.500), 5, i % 2 ? 'A' : 'E', `transform="rotate(${i * 9} 60 60)"`))}${f(o(60, 60, 10))}`,
  // Cinq en ligne, et celui qu'on n'attendait pas.
  sixieme: `${serie(5, (i) => f(o(12 + i * 24, 104, 10)))}${f(o(60, 42, 44), 'A')}${f(`${o(60, 42, 34)}${o(60, 42, 27)}`)}${f(o(60, 42, 14))}`,

  // Les affaires.
  agent: `${serie(5, (i) => f(barre(4 + i * 24, 98 - i * i * 4 - i * 6, 18, 130), i === 4 ? 'A' : 'E'))}`,
  rabais: `${f('M41 10h38l27 27-46 23 34 44-15 2H41L10 79V41z')}${f('M118 47v36l-22 22-30-39z', 'A')}`,
  // La ligne d'arrivée coupe tout.
  finition: `${serie(5, (i) => f(barre(8 + i * 22, -4, 13, 130)))}${f('M-4 76L124 26v30L-4 106z', 'F')}${f('M-4 82L124 32v18L-4 100z', 'A')}`,

  // Les rounds : le premier est énorme, ou le dernier.
  debut: `${f('M8 8h48l10 10v84l-10 10H8L-2 102V18z', 'A')}${f('M76 46h12l5 5v56l-5 5H76l-5-5V51zM104 70h8l4 4v34l-4 4h-8l-4-4V74z')}`,
  fin: `${f('M64 8h48l10 10v84l-10 10H64l-10-10V18z', 'A')}${f('M32 46h12l5 5v56l-5 5H32l-5-5V51zM8 70h8l4 4v34l-4 4H8l-4-4V74z')}`,
  // Ouvert en deux, et plus gros qu'avant.
  blesse: `${f('M39 8h30L58 46l16 10-20 56H39L8 81V39z')}${f('M80 8h1l31 31v42l-31 31H66l20-58-16-10z', 'A')}`,
  // Les huit faces volent en éclats.
  chasseur: `${serie(8, (i) => {
    const a = -Math.PI * 0.625 + (i * Math.PI) / 4, m = a + Math.PI / 8, d = [10, 16, 12, 22, 10, 14, 20, 12][i], [x, y] = [Math.cos(m) * d, Math.sin(m) * d];
    const [p, q, r] = [rayon(m, 6), rayon(a + 0.04, 44), rayon(a + 0.745, 44)];
    return f(`M${(p[0] + x).toFixed(1)} ${(p[1] + y).toFixed(1)}L${(q[0] + x).toFixed(1)} ${(q[1] + y).toFixed(1)}L${(r[0] + x).toFixed(1)} ${(r[1] + y).toFixed(1)}z`, i === 1 ? 'A' : 'E');
  })}`,
  // Deux anneaux pris l'un dans l'autre.
  serrure: `${f(anneau(40, 60, 38, 13))}${f(anneau(80, 60, 38, 13), 'A')}${f('M55 22h14l-2 13H50zM64.300 22L78 35.700 69 45 55.700 31.500z')}`,
  // Des troncs, tranchés d'un trait.
  jambes: `${serie(6, (i) => f(`M${2 + i * 20} ${74 - i * 12}l14-8.400V130h-14z`))}${serie(6, (i) => f(`M${2 + i * 20} -4h14V${44 - i * 12}l-14 8.400z`, 'A'))}`,
  // Ce qui arrive repart plus fort.
  contre: `${f('M-4 14h34l20 20-20 20H-4l20-20z')}${f('M124 40H84L46 78l38 38h40L86 78z', 'A')}`,
  // Le tapis tient.
  colle: `${f('M-4-4h128v34H-4z')}${[[2, 60], [20, 92], [38, 50], [56, 76], [74, 44], [92, 100], [108, 58]].map(([x, h], i) => f(`M${x} 28h11v${h - 8}l-3 4h-5l-3-4z`, i === 3 ? 'A' : 'E')).join('')}`,
  // Ça se remplit par le bas.
  recup: `${f('M41 8h38l3 3H38zM26 23h68l5 6H21zM12 41h96l2 8H10z')}${f('M10 59h100v14H10z')}${f('M10 81l1 1 28 30h42l28-30 1-1z', 'A')}`,
  // Il se relève à l'horizon.
  miracle: `${f('M4 80V52L36 20h48l32 32v28z', 'A')}${f('M22 80V60L44 38h32l22 22v20z', 'F')}${f('M40 80V67l12-11h16l12 11v13z')}${f('M-4 80h128v12H-4zM-4 99h128v8H-4zM-4 113h128v4H-4z')}`,
  // L'éclair va du haut au tapis.
  eclair: `${f('M-4-4h40v46l30 30v52H26V88L-4 58z')}${f('M44-4h40v30l40 40v58H84V82L44 42z', 'A')}`,
  // Rien ne passe.
  mur: `${serie(5, (r) => serie(4, (i) => { const x = -22 + i * 42 + (r % 2 ? 21 : 0), y = 1 + r * 24; return f(`M${x + 5} ${y}h28l5 5v12l-5 5h-28l-5-5v-12z`, r === 2 && i === 1 ? 'A' : 'E'); }))}`,
};

/** La couleur de chaque carte : celle de la statistique qu'elle touche, ou la plus proche de son sujet. */
const TEINTES: Record<string, number> = {
  lourde: 0, tibias: 1, genoux: 2, double: 3, etau: 4, appuis: 5, cou: 6, poumons: 7,
  paires: 5, brelans: 6, agent: 3, rabais: 1, relance: 5, carres: 6, varie: 4, debut: 0, fin: 7, blesse: 1,
  chasseur: 0, serrure: 4, jambes: 1, contre: 5, colle: 3, recup: 7, finition: 0,
};
const NOIR = '#0D0B0B', BLANC = '#E9E6E1';
export const teinte = (id: string, rarete: 0 | 1 | 2): string => (rarete === 2 ? '#F0B220' : COULEURS[TEINTES[id] ?? 0]);
/** Commune : la couleur à plein, dessin noir. Rare : l'inverse, la couleur sort du noir. Légendaire : tout en or. */
export function affiche(id: string, rarete: 0 | 1 | 2): string {
  const k = teinte(id, rarete), [papier, encre, accent] = rarete === 1 ? [NOIR, k, BLANC] : [k, NOIR, BLANC];
  return `<svg class="affiche" viewBox="0 0 120 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="M0 0h120v120H0z" fill="${papier}"/>${(AFFICHES[id] ?? '').replaceAll('"E"', `"${encre}"`).replaceAll('"A"', `"${accent}"`).replaceAll('"F"', `"${papier}"`).replaceAll('currentColor', encre)}</svg>`;
}
