import { RARETES, type Rarete } from '../core/cartes.ts';
import { ENSEIGNES } from './icones.ts';

/**
 * L'affiche d'une carte : un seul geste graphique, taillé dans l'octogone, les barres et la coupe à 45°.
 * Trois encres : F le fond, E le dessin, A l'accent. La rareté donne la couleur. Cadre de 120 × 120, tout déborde exprès.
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

  // La glace, taillée net.
  glace: `${f('M60 4l34 24v50L60 116 26 78V28z')}${f('M60 4l34 24-34 14-34-14z', 'A')}${l('M60 42v74M26 28l34 14 34-14M26 78l34-36 34 36', 4, 'F')}`,
  // Petit, puis grand.
  unedeux: `${enseigne(0, -8, 44, 1.3, 'A')}${enseigne(0, 38, -6, 1.9)}`,
  // La lame passe à ras.
  faucheur: `${serie(6, (i) => f(barre(6 + i * 20, 18, 10, 66)))}${f('M-4 92L124 44v26L-4 118z', 'F')}${f('M-4 98L124 50v14L-4 112z', 'A')}`,
  corps: `${f(o(40, 60, 46))}${f(o(80, 60, 46), 'A')}${f('M60 26l14 14v40L60 94 46 80V40z', 'F')}`,
  // Un cylindre qui avance sur tout.
  rouleau: `${serie(5, (i) => f(barre(-4, 4 + i * 24, 128, 12), i === 2 ? 'A' : 'E'))}${f(o(74, 60, 42), 'F')}${f(anneau(74, 60, 36, 12))}${f(o(74, 60, 12), 'A')}`,
  toile: `${serie(4, (i) => l(o(60, 60, 14 + i * 16), 4))}${l('M60-4v128M-4 60h128M14 14l92 92M106 14l-92 92', 4)}${f(o(60, 60, 11), 'A')}`,
  pivot: `${f('M60 6l40 18 14 40-22 8-8-24-24-10z')}${f('M60 114L20 96 6 56l22-8 8 24 24 10z', 'A')}${f(o(60, 60, 11))}`,
  roc: `${f('M12 112V58l20-28 26-18 34 14 18 34v52z')}${f('M58 12l34 14-14 26-28 4zM110 60v52H84l-6-60z', 'A')}${l('M32 30l18 26-14 56', 4, 'F')}`,
  apnee: `${serie(4, (i) => l(`M-6 ${22 + i * 14}l22 10 22-10 22 10 22-10 22 10 22-10`, 6))}${f(o(60, 94, 17), 'A')}${f(o(92, 84, 7))}${f(o(30, 88, 5))}`,
  releve: `${serie(5, (i) => l(`M18 ${112 - i * 17}h84`, 8, i === 4 ? 'A' : 'E'))}${f('M60-2l34 34H76v10H44V32H26z', 'A')}`,
  defense: `${serie(4, (i) => f(barre(6 + i * 29, 10, 20, 100)))}${f(barre(-4, 44, 128, 30), 'F')}${f(barre(-4, 50, 128, 18), 'A')}`,
  marteau: `${f('M12 10h96v44H74L66 64H54l-8-10H12z')}${f('M50 64h20v56H50z', 'A')}`,
  coudes: `${f('M-4 24h60l34 34-34 34-22-22 12-12-12-12H-4z')}${f('M92 8h14l14 14v76l-14 14H92z', 'A')}`,
  // Le petit devant le très grand.
  fort: `${f('M34 124V40L52 14h44l22 26v84z')}${f('M4 124V96l8-10h14l8 10v28z', 'A')}`,
  interets: `${serie(4, (i) => f(`M${14 + i * 4} ${100 - i * 26}h${92 - i * 8}l6 8v10H${8 + i * 4}v-10z`, i === 3 ? 'A' : 'E'))}`,
  garde: `${f('M10 10h42v80L38 112 10 84z')}${f('M110 10H68v80l14 22 28-28z')}${f('M54 30h12v46H54z', 'A')}`,
  frappeur: `${enseigne(0, -4, -4, 1.25)}${enseigne(1, 60, -2, 1.25, 'A')}${enseigne(2, 26, 58, 1.35)}`,
  grappleur: `${enseigne(3, -4, -2, 1.25)}${enseigne(4, 62, -2, 1.25, 'A')}${enseigne(7, 28, 58, 1.35)}`,
  forteresse: `${f('M4 120V34h16V18h16v16h12V18h24v16h12V18h16v16h16v86z')}${f('M46 120V84l14-14 14 14v36z', 'A')}`,
  gros: `${f(o(60, 64, 54))}${f(o(60, 64, 40), 'F')}${f(o(60, 64, 30), 'A')}${f(o(16, 14, 10))}${f(o(104, 14, 10))}`,
  serie: `${serie(6, (i) => f(`M${-6 + i * 22} ${108 - i * 14}l14-14 14 14v26h-28z`, i === 5 ? 'A' : 'E'))}`,
  titre: `${f('M-4 44h36v34H-4zM88 44h36v34H88z')}${f('M42 22h36l18 18v42l-18 18H42L24 82V40z', 'A')}${f(o(60, 61, 17), 'F')}${f(o(60, 61, 9))}`,
  coach: `${f('M60 6a30 30 0 0 1 30 30v10H30V36A30 30 0 0 1 60 6zM10 124V92l22-30h56l22 30v32z')}${f('M52 62h16l8 26-16 22-16-22z', 'A')}`,
  souffle: `${f('M-4 124L38 40l20 34 22-60 44 110z')}${f('M80 14l17 42-10 8-9-9-11 7z', 'A')}${f('M38 40l12 20-8 6-6-5-7 1z', 'A')}`,
  septieme: `${serie(6, (i) => f(o(14 + i * 18.400, 106, 8)))}${f(o(60, 44, 46), 'A')}${f('M36 22h48v14L64 74H48l18-36H36z')}`,
  joker: `${f(o(60, 60, 54))}${f('M60 14l11 30 31-3-24 20 14 29-32-16-32 16 14-29-24-20 31 3z', 'A')}`,
  machine: `${serie(8, (i) => f('M50-6h20v30H50z', 'E', `transform="rotate(${i * 45} 60 60)"`))}${f(o(60, 60, 42))}${f(o(60, 60, 25), 'F')}${f(o(60, 60, 15), 'A')}`,
  foudre: `${f('M70-6L18 66h28l-12 60 68-80H68L92-6z', 'A')}${f('M8 8l22 14-8 12zM112 108l-24-10 10-12zM100 8l12 10-14 6zM14 108l4-16 10 10z')}`,
  boa: `${l('M14 124V92q0-22 24-22h44q22 0 22-22t-22-22H30', 20)}${f('M36 8L6 26l30 18z', 'A')}`,
  jackpot: `${serie(3, (i) => f(`M${3 + i * 40} 26h34v68H${3 + i * 40}z`, i === 1 ? 'A' : 'E'))}${serie(3, (i) => f('M-11-18h22v8L4 18H-7l9-26h-13z', 'F', `transform="translate(${20 + i * 40} 60)"`))}${f('M-4 8h128v8H-4zM-4 104h128v8H-4z')}`,
  huitieme: `${serie(8, (i) => f(`M60 60L${rayon(-Math.PI * 0.625 + i * Math.PI / 4, 62).map((x) => x.toFixed(1)).join(' ')}L${rayon(-Math.PI * 0.375 + i * Math.PI / 4, 62).map((x) => x.toFixed(1)).join(' ')}z`, i % 2 ? 'A' : 'E'))}${l(o(60, 60, 30), 7, 'F')}`,
  roi: `${f('M6 100V28l28 28L60 12l26 44 28-28v72z')}${f('M6 106h108v10H6z', 'A')}${f(o(60, 74, 13), 'A')}`,
  // Le cadre ne suffit plus.
  limite: `${l('M22 124V40h76v84', 12)}${f('M60-8l38 44H76v70H44V36H22z', 'A')}`,
  legende: `${serie(12, (i) => f('M56-20h8l4 48h-16z', i % 3 ? 'E' : 'A', `transform="rotate(${i * 30} 60 60)"`))}${f(o(60, 60, 28))}${f(o(60, 60, 14), 'A')}`,
  immortel: `${f('M38 60a22 22 0 1 1-44 0 22 22 0 0 1 44 0z', 'F')}${l('M60 60L40 40H20L4 52v16l16 12h20l40-40h20l16 12v16l-16 12H80z', 15)}${f(o(60, 60, 11), 'A')}`,
};

const NOIR = '#0D0B0B', BLANC = '#F6F3EE';
/** Le papier a la couleur de la rareté, le dessin est noir, l'accent blanc. Une seule règle, du gris commun au mythique. */
export function affiche(id: string, rarete: Rarete): string {
  const papier = RARETES[rarete].couleur;
  return `<svg class="affiche" viewBox="0 0 120 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="M0 0h120v120H0z" fill="${papier}"/>${(AFFICHES[id] ?? '').replaceAll('"E"', `"${NOIR}"`).replaceAll('"A"', `"${BLANC}"`).replaceAll('"F"', `"${papier}"`).replaceAll('currentColor', NOIR)}</svg>`;
}
