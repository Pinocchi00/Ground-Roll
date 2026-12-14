/** Le temps du jeu : une seule horloge, que le joueur accélère en touchant l'écran. */
export type Courbe = (t: number) => number;
export const doux: Courbe = (t) => 1 - (1 - t) ** 3;
export const ressort: Courbe = (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
export const lineaire: Courbe = (t) => t;

interface Tache { reste: number; duree: number; pas?: (t: number) => void; fin: () => void }

/** Le fil d'un écran. Quand l'écran change, il est coupé : ses attentes ne reprennent jamais. */
export class Fil {
  vitesse = 1;
  private taches: Tache[] = [];
  private coupe = false;

  attendre(ms: number): Promise<void> { return this.animer(ms); }

  animer(ms: number, pas?: (t: number) => void, courbe: Courbe = lineaire): Promise<void> {
    return new Promise((fin) => {
      if (this.coupe) return;
      this.taches.push({ reste: ms, duree: ms, pas: pas && ((t) => pas(courbe(t))), fin });
      reveiller();
    });
  }

  get occupe(): boolean { return this.taches.length > 0; }

  avancer(dt: number): void {
    if (!this.taches.length) return;
    const d = dt * this.vitesse;
    const finies: Tache[] = [];
    for (const t of [...this.taches]) {
      t.reste -= d;
      t.pas?.(Math.min(1, 1 - Math.max(0, t.reste) / Math.max(1, t.duree)));
      if (t.reste <= 0) finies.push(t);
    }
    if (finies.length) {
      this.taches = this.taches.filter((t) => !finies.includes(t));
      for (const t of finies) t.fin();
    }
  }

  couper(): void { this.coupe = true; this.taches = []; }
}

let fil = new Fil();
export const filCourant = (): Fil => fil;
export function nouveauFil(): Fil {
  fil.couper();
  fil = new Fil();
  return fil;
}

type Boucle = (dt: number) => void;
const boucles = new Set<Boucle>();
export const chaqueImage = (f: Boucle): (() => void) => { boucles.add(f); reveiller(); return () => boucles.delete(f); };

/** L'horloge dort dès que rien ne bouge : une image demandée pour rien use la batterie et gêne celles qui comptent. */
let dernier = 0, eveillee = false;
function reveiller(): void {
  if (eveillee) return;
  eveillee = true;
  // Réveillée aussitôt endormie, elle garde son élan ; après une pause, elle repart de zéro.
  if (performance.now() - dernier > 40) dernier = 0;
  requestAnimationFrame(image);
}
function image(t: number): void {
  // Un retour d'arrière-plan ne doit pas faire sauter toute la scène d'un coup.
  const dt = Math.min(64, t - (dernier || t));
  dernier = t;
  fil.avancer(dt);
  for (const f of [...boucles]) f(dt);
  eveillee = fil.occupe || boucles.size > 0;
  if (eveillee) requestAnimationFrame(image);
}
