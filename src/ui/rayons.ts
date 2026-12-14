import { chaqueImage } from './temps.ts';
import { reglages } from './reglages.ts';

const NOIR = [13, 11, 11];
const lire = (c: string): number[] => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const melange = (c: number[], part: number): string => `rgb(${c.map((v, i) => Math.round(v * part + NOIR[i] * (1 - part))).join(',')})`;
const ressort = (t: number): number => 1 - (1 - Math.min(1, Math.max(0, t))) ** 4;

/**
 * Le fond des grands moments : des octogones s'ouvrent autour d'un point, seize rayons tournent derrière.
 * Tout tient dans un seul dessin : huit grands calques découpés et animés faisaient saccader le téléphone.
 */
export class Rayons {
  private c: CanvasRenderingContext2D;
  private l = 0;
  private h = 0;
  private t = 0;
  private tour = 0;
  private attente = 0;
  private eclat = 0;
  private teinte: number[];
  private cv: HTMLCanvasElement;
  private y = 0;
  private centre: () => number;

  /** `centre` : la hauteur d'où tout s'ouvre, relue quand l'écran change de taille. */
  constructor(cv: HTMLCanvasElement, couleur: string, centre: () => number) {
    this.cv = cv;
    this.centre = centre;
    this.c = cv.getContext('2d')!;
    this.teinte = lire(couleur);
    this.mesurer();
    const taille = new ResizeObserver(() => { this.mesurer(); this.dessiner(); });
    taille.observe(cv);
    if (!reglages.effets) { this.t = 10; this.dessiner(); return; }
    this.dessiner();
    const arreter = chaqueImage((ms) => {
      if (!cv.isConnected) { arreter(); taille.disconnect(); return; }
      this.t += ms / 1000;
      this.tour += (ms / 1000) * (0.13 + this.eclat * 3);
      this.eclat = Math.max(0, this.eclat - ms / 900);
      // Une fois ouvert, tout est lent : une image sur deux suffit.
      this.attente += ms;
      if (this.t > 1.4 && !this.eclat && this.attente < 30) return;
      this.attente = 0;
      this.dessiner();
    });
  }
  /** Change de couleur dans un éclair : la rareté se devine avant que la carte se retourne. */
  virer(couleur: string): void { this.teinte = lire(couleur); this.eclat = 1; }

  private mesurer(): void {
    // De grands aplats qui bougent : la pleine résolution ne se voit pas, et coûterait quatre fois plus.
    const k = Math.min(1.25, devicePixelRatio || 1);
    this.l = this.cv.clientWidth; this.h = this.cv.clientHeight; this.y = this.centre();
    this.cv.width = this.l * k; this.cv.height = this.h * k;
    this.c.setTransform(k, 0, 0, k, 0, 0);
  }
  private dessiner(): void {
    const { c, l, h, y } = this, x = l / 2, g = Math.max(l, h);
    c.fillStyle = melange(NOIR, 1);
    c.fillRect(0, 0, l, h);
    for (let i = 0; i < 6; i++) {
      const r = g * 1.125 * (1 - 0.162 * i) * ressort((this.t - i * 0.07) / 0.9), a = r * 0.4142;
      if (r <= 0) continue;
      c.fillStyle = i % 2 ? melange(NOIR, 1) : melange(this.teinte, Math.min(1, 0.18 + 0.13 * i + this.eclat * 0.3));
      c.beginPath();
      for (const [u, v] of [[-a, -r], [a, -r], [r, -a], [r, a], [a, r], [-a, r], [-r, a], [-r, -a]]) c.lineTo(x + u, y + v);
      c.fill();
    }
    const d = c.createRadialGradient(x, y, 0, x, y, g * 0.5), fort = 0.13 + this.eclat * 0.4;
    d.addColorStop(0.25, `rgba(255,255,255,${fort})`);
    d.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = d;
    c.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = this.tour + (i * Math.PI) / 8;
      c.moveTo(x, y);
      c.lineTo(x + Math.cos(a) * g, y + Math.sin(a) * g);
      c.lineTo(x + Math.cos(a + Math.PI / 16) * g, y + Math.sin(a + Math.PI / 16) * g);
    }
    c.fill();
  }
}
