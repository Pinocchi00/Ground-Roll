import { COULEURS, STATS, type Stats } from '../core/donnees.ts';
import { tuile } from './icones.ts';

/**
 * Les huit statistiques debout, côte à côte : la tienne dans sa couleur, la sienne en rouge derrière.
 * Plus court que la roue : pour choisir un adversaire ou un style d'un coup d'œil.
 */
export class Barres {
  readonly el = document.createElement('div');
  private cases: HTMLElement[];

  constructor() {
    this.el.className = 'barres';
    this.el.innerHTML = STATS.map((s, i) => `<span class="bx" style="--k:${COULEURS[i]}"><span class="bx-g"><i class="bx-m"><b></b></i><i class="bx-l"><b></b></i></span>${tuile(i, 27)}<small>${s.nom}</small></span>`).join('');
    this.cases = [...this.el.querySelectorAll<HTMLElement>('.bx')];
  }
  montrer(moi: Stats, lui: Stats | null): void {
    const tout = [...moi, ...(lui ?? [])], bas = Math.max(0, Math.min(...tout) - 10), haut = Math.max(...tout), part = (v: number): string => ((v - bas) / Math.max(1, haut - bas)).toFixed(3);
    this.cases.forEach((c, i) => {
      c.classList.toggle('seul', !lui);
      c.classList.toggle('mieux', !!lui && moi[i] > lui[i]);
      c.classList.toggle('moins', !!lui && moi[i] < lui[i]);
      c.style.setProperty('--m', part(moi[i]));
      c.style.setProperty('--l', lui ? part(lui[i]) : '0');
      c.querySelector('.bx-m b')!.textContent = String(moi[i]);
      c.querySelector('.bx-l b')!.textContent = lui ? String(lui[i]) : '';
    });
  }
}
