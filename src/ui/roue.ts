import { COULEURS, niveau, STATS, type Stats } from '../core/donnees.ts';
import { icoStat, sommet, tranche } from './icones.ts';
import { reglages } from './reglages.ts';
import { chaqueImage } from './temps.ts';

/**
 * La roue : huit faces, huit couleurs. Chaque tranche se remplit avec ta statistique ; le trait rouge marque la sienne.
 * Une tranche qui dépasse le trait, c'est un avantage : ça se voit sans lire un chiffre.
 */
const V = 330, R = 112, BORD = 84, CENTRE = 27;
/** Du centre au milieu d'un côté, un octogone est plus court que jusqu'à un sommet. */
const PLAT = Math.cos(Math.PI / 8);
const trait = (i: number, r: number): string => [sommet(i, r), sommet(i + 1, r)].map((p) => p.map((x) => x.toFixed(1)).join(',')).join(' ');

export class Roue {
  readonly el = document.createElement('div');
  private vu: number[];
  private vit = new Array<number>(8).fill(0);
  private but: Stats;
  private depart: Stats;
  private etiquettes: HTMLElement[];

  constructor(moi: Stats, lui: Stats | null, avant: Stats = moi) {
    const tout = [...avant, ...(lui ?? [])], bas = Math.max(0, Math.min(...tout) - 16), haut = Math.min(99, Math.max(...tout) + 9);
    const r = (v: number): number => CENTRE + 4 + Math.max(0, Math.min(1, (v - bas) / (haut - bas))) * (BORD - CENTRE - 6);
    this.but = moi;
    this.depart = avant;
    this.vu = moi.map(() => bas);
    this.el.className = 'roue';
    this.el.innerHTML = `<svg viewBox="${-V / 2} ${-V / 2} ${V} ${V}" aria-hidden="true">
      <polygon class="sol" points="${STATS.map((_, i) => sommet(i, R).map((x) => x.toFixed(1)).join(',')).join(' ')}"/>
      ${COULEURS.map((c, i) => `<polygon class="creux" points="${tranche(i, CENTRE, BORD)}" style="fill:${c}"/>`).join('')}
      ${COULEURS.map((c, i) => `<polygon class="plein" data-i="${i}" style="fill:${c}"/>`).join('')}
      ${COULEURS.map((c, i) => `<polygon class="face" points="${tranche(i, BORD, R)}" style="fill:${c}"/>`).join('')}
      ${lui ? STATS.map((_, i) => `<polyline class="lui-b" points="${trait(i, r(lui[i]))}"/>`).join('') + STATS.map((_, i) => `<polyline class="lui" points="${trait(i, r(lui[i]))}"/>`).join('') : ''}
      <polygon class="moyeu" points="${STATS.map((_, i) => sommet(i, CENTRE).map((x) => x.toFixed(1)).join(',')).join(' ')}"/></svg>
      <span class="roue-n"><b>${niveau(moi)}</b><small>NIV</small></span>
      ${STATS.map((s, i) => {
        const a = -Math.PI / 2 + (i * Math.PI) / 4, pos = (d: number, e = d): string => `left:${(50 + (Math.cos(a) * d * 100) / V).toFixed(1)}%;top:${(50 + (Math.sin(a) * e * 100) / V).toFixed(1)}%`;
        return `<span class="roue-p" style="${pos(((R + BORD) / 2) * PLAT)}">${icoStat(i, 20)}</span><span class="rs" data-i="${i}" style="${pos(i % 2 ? 140 : 134, i % 2 ? 140 : 125)}"><span class="rs-v"><em>${moi[i]}</em>${lui ? `<i>${lui[i]}</i>` : ''}</span><small>${s.nom}</small></span>`;
      }).join('')}`;
    this.etiquettes = [...this.el.querySelectorAll<HTMLElement>('.rs')];
    const pleins = [...this.el.querySelectorAll('.plein')];
    const tracer = (): void => pleins.forEach((p, i) => p.setAttribute('points', tranche(i, CENTRE, r(this.vu[i]))));
    if (!reglages.effets) this.vu = [...moi];
    tracer();
    this.ecrire();
    let vu = false;
    const arreter = chaqueImage((dt) => {
      if (!this.el.isConnected) { if (vu) arreter(); return; }
      vu = true;
      const pas = Math.min(dt, 32) / 16;
      let bouge = false;
      for (let i = 0; i < 8; i++) {
        const reste = this.but[i] - this.vu[i];
        this.vit[i] = reglages.effets ? (this.vit[i] + reste * 0.16 * pas) * 0.7 ** pas : reste / pas;
        if (Math.abs(this.vit[i]) > 0.002 || Math.abs(reste) > 0.02) { this.vu[i] += this.vit[i] * pas; bouge = true; }
      }
      if (bouge) tracer();
    });
  }

  private ecrire(): void {
    this.etiquettes.forEach((el, i) => {
      const d = this.but[i] - this.depart[i];
      el.querySelector('em')!.textContent = String(this.but[i]);
      el.classList.toggle('plus', d > 0);
      el.classList.toggle('moins', d < 0);
    });
    this.el.querySelector('.roue-n b')!.textContent = String(niveau(this.but));
  }
  /** Fait bouger la roue vers de nouvelles statistiques. Ce qui a monté depuis le départ s'écrit en vert. */
  viser(apres: Stats): void {
    this.but = [...apres];
    this.ecrire();
  }
  /** L'étiquette d'une statistique : c'est là que les points arrivent. */
  place(i: number): HTMLElement { return this.etiquettes[i]; }
}
