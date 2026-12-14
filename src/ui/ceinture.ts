import { COULEURS } from '../core/donnees.ts';
import { sommet, tranche } from './icones.ts';

/** Deux ors et un cuir : la ceinture est taillée à plat, comme tout le reste du jeu. */
const OR = '#F0B220', CLAIR = '#FFD866', SOMBRE = '#B97A0C', NOIR = '#0D0B0B';
const octo = (r: number): string => Array.from({ length: 8 }, (_, i) => sommet(i, r).map((x) => x.toFixed(1)).join(',')).join(' ');
/** Un rectangle aux quatre coins coupés, centré. */
const coupe = (x: number, y: number, w: number, h: number, c: number): string =>
  `M${x - w / 2 + c} ${y - h / 2}h${w - 2 * c}l${c} ${c}v${h - 2 * c}l${-c} ${c}h${2 * c - w}l${-c} ${-c}v${2 * c - h}z`;
/** Chaque facette de la plaque prend la lumière à sa façon : claire en haut, sombre en bas. */
const FACETTES = [CLAIR, '#F8C440', OR, '#CF8F12', SOMBRE, '#CF8F12', OR, '#F8C440'];

/** La ceinture d'une organisation : cuir cousu, quatre plaques, et la grande au milieu avec les huit couleurs du jeu. */
export function ceintureOr(nom: string, couleur: string): string {
  const px = Math.min(27, 178 / (nom.length * 0.43));
  const plaque = (x: number, w: number, h: number): string => [1, -1].map((s) => `<path d="${coupe(s * x, 0, w, h, 11)}" fill="${OR}" stroke="${NOIR}" stroke-width="4"/><path d="${coupe(s * x, 0, w - 13, h - 13, 8)}" fill="${NOIR}"/><path d="${coupe(s * x, 0, w - 21, h - 21, 6)}" fill="${couleur}"/><path d="M${s * x - 8} 0l8-12 8 12-8 12z" fill="${NOIR}"/>`).join('');
  return `<svg class="ceinture-or" viewBox="-200 -118 400 236" role="img" aria-label="La ceinture ${nom}">
    <path d="M-260-46H260V46H-260z" fill="#2C2726" stroke="${NOIR}" stroke-width="6"/><path d="M-260-36H260M-260 36H260" stroke="${OR}" stroke-width="4" stroke-dasharray="13 7"/>
    ${plaque(170, 42, 74)}${plaque(118, 50, 92)}
    <path d="M-52-84L-60-112-32-100 0-118 32-100 60-112 52-84z" fill="${OR}" stroke="${NOIR}" stroke-width="5"/>
    <polygon points="${octo(103)}" fill="${NOIR}"/>
    ${FACETTES.map((c, i) => `<polygon points="${tranche(i, 60, 98)}" fill="${c}"/>`).join('')}
    ${COULEURS.map((c, i) => `<polygon points="${tranche(i, 40, 64)}" fill="${c}" stroke="${NOIR}" stroke-width="4"/>`).join('')}
    <polygon points="${octo(41)}" fill="${NOIR}"/>
    <path d="M0-30l8.500 19.500 21 1.700-16 13.900 4.900 20.600L0 14.700l-18.400 11 4.900-20.600-16-13.900 21-1.700z" fill="${CLAIR}"/>
    <path d="${coupe(0, 76, 206, 42, 10)}" fill="${NOIR}"/><path d="${coupe(0, 76, 196, 32, 7)}" fill="${CLAIR}"/>
    <clipPath id="or"><polygon points="${octo(103)}"/></clipPath><g clip-path="url(#or)"><path class="lueur" d="M-30-110h60v220h-60z" fill="#fff" fill-opacity=".5"/></g>
    <text x="0" y="${(76 + px * 0.36).toFixed(1)}" font-size="${px.toFixed(1)}" text-anchor="middle">${nom}</text></svg>`;
}
