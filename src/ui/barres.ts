import { COULEURS, STATS, type Stats } from '../core/donnees.ts';
import { tuile } from './icones.ts';

/** Deux chiffres face à face : celui du meneur est plein, à sa couleur ; l'autre reste éteint. À égalité, les deux sont éteints. */
export const duo = (moi: number, lui: number | null): string => `<b class="m ${lui === null || moi > lui ? 'on' : ''}">${moi}</b>${lui === null ? '' : `<b class="l ${lui > moi ? 'on' : ''}">${lui}</b>`}`;

/**
 * Les huit statistiques debout, côte à côte : la tienne en jaune, la sienne en rouge.
 * Plus court que la roue : pour choisir un adversaire ou un style d'un coup d'œil.
 */
export class Barres {
  readonly el = document.createElement('div');
  private cases: HTMLElement[];

  constructor() {
    this.el.className = 'barres';
    this.el.innerHTML = STATS.map((s, i) => `<span class="bx" style="--k:${COULEURS[i]}"><span class="bx-g"><i class="bx-m"></i><i class="bx-l"></i></span><span class="bx-v"></span>${tuile(i, 24)}<small>${s.nom}</small></span>`).join('');
    this.cases = [...this.el.querySelectorAll<HTMLElement>('.bx')];
  }
  montrer(moi: Stats, lui: Stats | null): void {
    const tout = [...moi, ...(lui ?? [])], bas = Math.min(...tout) * 0.6, haut = Math.max(...tout), part = (v: number): string => ((v - bas) / Math.max(1, haut - bas)).toFixed(3);
    this.cases.forEach((c, i) => {
      c.classList.toggle('seul', !lui);
      c.classList.toggle('mieux', !!lui && moi[i] > lui[i]);
      c.classList.toggle('moins', !!lui && moi[i] < lui[i]);
      c.style.setProperty('--m', part(moi[i]));
      c.style.setProperty('--l', lui ? part(lui[i]) : '0');
      c.querySelector('.bx-v')!.innerHTML = duo(moi[i], lui?.[i] ?? null);
    });
  }
}
