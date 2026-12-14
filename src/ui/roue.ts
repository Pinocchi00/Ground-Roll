import { COULEURS, STATS, type Stats } from '../core/donnees.ts';
import { duo } from './barres.ts';
import { icoStat, sommet, tranche } from './icones.ts';
import { reglages } from './reglages.ts';
import { chaqueImage } from './temps.ts';

/**
 * La roue : huit faces, huit couleurs. Chaque part se remplit du centre vers le bord avec ta statistique ;
 * la barre rouge marque la sienne. Autour, le chiffre du meneur est plein, celui de l'autre reste éteint.
 */
const V = 348, BORD = 112, CENTRE = 30;
const trait = (i: number, r: number): string => {
  const [a, b] = [sommet(i, r), sommet(i + 1, r)], k = 0.1;
  // La barre s'arrête avant les bords de la part : deux voisines ne se touchent jamais.
  return [[a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], [b[0] + (a[0] - b[0]) * k, b[1] + (a[1] - b[1]) * k]].map((p) => p.map((x) => x.toFixed(1)).join(',')).join(' ');
};

export class Roue {
  readonly el = document.createElement('div');
  private vu: number[];
  private vit = new Array<number>(8).fill(0);
  private but: Stats;
  private depart: Stats;
  private etiquettes: HTMLElement[];
  private lui: Stats | null;
  private niv: number;
  private ecrit: number[] = [];
  private tracer: () => void;
  private arreter: (() => void) | null = null;

  constructor(moi: Stats, lui: Stats | null, niv: number) {
    this.niv = niv;
    const tout = [...moi, ...(lui ?? [])], bas = Math.max(0, Math.min(...tout) * 0.55), haut = Math.max(...tout) * 1.14;
    const r = (v: number): number => CENTRE + 6 + Math.max(0, Math.min(1, (v - bas) / (haut - bas))) * (BORD - CENTRE - 9);
    this.lui = lui;
    this.but = moi;
    this.depart = moi;
    this.vu = moi.map(() => bas);
    this.el.className = 'roue';
    this.el.innerHTML = `<svg viewBox="${-V / 2} ${-V / 2} ${V} ${V}" aria-hidden="true">
      <polygon class="sol" points="${STATS.map((_, i) => sommet(i, BORD + 7).map((x) => x.toFixed(1)).join(',')).join(' ')}"/>
      ${COULEURS.map((c, i) => `<polygon class="creux" points="${tranche(i, CENTRE, BORD)}" style="fill:${c}"/>`).join('')}
      ${COULEURS.map((c, i) => `<polygon class="plein" data-i="${i}" style="fill:${c}"/>`).join('')}
      ${lui ? STATS.map((_, i) => `<polyline class="lui-b" points="${trait(i, r(lui[i]))}"/><polyline class="lui" points="${trait(i, r(lui[i]))}"/>`).join('') : ''}
      <polygon class="moyeu" points="${STATS.map((_, i) => sommet(i, CENTRE).map((x) => x.toFixed(1)).join(',')).join(' ')}"/></svg>
      <span class="roue-n"><b></b><small>NIV</small></span>
      ${STATS.map((s, i) => {
        const a = -Math.PI / 2 + (i * Math.PI) / 4, x = Math.cos(a) * 139, y = Math.sin(a) * (i % 4 ? 132 : 145);
        return `<span class="rs" data-i="${i}" style="left:${(50 + (x * 100) / V).toFixed(1)}%;top:${(50 + (y * 100) / V).toFixed(1)}%"><span class="rs-t" style="--k:${COULEURS[i]}">${icoStat(i, 12)}${s.nom}</span><span class="rs-v"></span></span>`;
      }).join('')}`;
    this.etiquettes = [...this.el.querySelectorAll<HTMLElement>('.rs')];
    const pleins = [...this.el.querySelectorAll('.plein')];
    this.tracer = () => pleins.forEach((p, i) => p.setAttribute('points', tranche(i, CENTRE, r(this.vu[i]))));
    if (!reglages.effets) this.vu = [...moi];
    this.tracer();
    this.ecrire();
    this.bouger();
  }

  /** Les parts rejoignent leur but comme au bout d'un ressort, puis la roue ne demande plus rien. */
  private bouger(): void {
    this.arreter?.();
    const arreter = this.arreter = chaqueImage((dt) => {
      // À la première image, le temps n'a pas encore avancé.
      if (!dt) return;
      const pas = Math.min(dt, 32) / 16;
      let bouge = false;
      for (let i = 0; i < 8; i++) {
        const reste = this.but[i] - this.vu[i];
        this.vit[i] = reglages.effets ? (this.vit[i] + reste * 0.16 * pas) * 0.7 ** pas : reste / pas;
        if (Math.abs(this.vit[i]) > 0.01 || Math.abs(reste) > 0.05) { this.vu[i] += this.vit[i] * pas; bouge = true; }
      }
      if (bouge) this.tracer();
      if (!bouge || !this.el.isConnected) arreter();
    });
  }

  /** N'écrit que ce qui change : réécrire les huit étiquettes refait la mise en page pour rien. */
  private ecrire(): void {
    this.etiquettes.forEach((el, i) => {
      if (this.ecrit[i] === this.but[i]) return;
      this.ecrit[i] = this.but[i];
      const d = this.but[i] - this.depart[i];
      el.querySelector('.rs-v')!.innerHTML = duo(this.but[i], this.lui?.[i] ?? null);
      el.classList.toggle('plus', d > 0);
      el.classList.toggle('moins', d < 0);
    });
    this.el.querySelector('.roue-n b')!.textContent = String(this.niv);
  }
  /** Fait bouger la roue vers de nouvelles statistiques. Ce qui a monté depuis le départ s'entoure de vert. */
  viser(apres: Stats, niv: number): void {
    this.niv = niv;
    this.but = [...apres];
    this.ecrire();
    this.bouger();
  }
  /** L'étiquette d'une statistique : c'est là que les points arrivent. */
  place(i: number): HTMLElement { return this.etiquettes[i]; }
}
