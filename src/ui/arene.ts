import type { Cote, Fait, Position } from '../core/combat.ts';
import { MODELES, RARETES, type Cle } from '../core/cartes.ts';
import { CARDIO, CLINCH, COULEURS, ESQUIVE, JAMBES, LUTTE, MENTON, POINGS, SOL } from '../core/donnees.ts';
import { reglages } from './reglages.ts';

/**
 * Les huit côtés de la cage sont les huit statistiques, dans l'ordre de la roue (poings en haut, puis dans le sens des aiguilles d'une montre).
 * Chaque geste du combat allume son côté, comme une note qui tombe : rien d'écrit, juste de la lumière qui décore et qui répond à ce qui se passe.
 */
const LUEUR = 2.6;
/** Les coups de pied, par leur nom : tout le reste, debout, est un coup de poing. */
const COUPS_DE_PIED = new Set(['Low kick', 'Middle kick', 'High kick']);
/** La statistique que sollicite un coup, selon son nom et l'endroit où il tombe. */
export const statDuCoup = (nom: string, pos: Position): number => (COUPS_DE_PIED.has(nom) ? JAMBES : pos === 'cage' ? CLINCH : pos === 'sol' ? SOL : POINGS);

/**
 * La cage vue du plafond, en pleine lumière, au cœur du tunnel d'octogones à la couleur de l'organisation :
 * toi en jaune, lui en rouge, et les dégâts qui sautent à chaque coup. Le tunnel bat plus fort quand ça cogne.
 * Ce fichier peint ; il ne décide rien. Unité : la distance du centre de la cage au milieu d'un côté.
 */
const TAU = Math.PI * 2, SEG = Math.PI / 4;
const MOI = [240, 178, 32], LUI = [226, 58, 43], NOIR = '#0D0B0B', BLANC = '#F6F3EE';
const FONT = '"Saira Extra Condensed","Arial Narrow",sans-serif';
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const ease = (t: number): number => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };
const hache = (n: number): number => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const rgb = (h: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
const melange = (a: readonly number[], b: readonly number[], t: number): string => `rgb(${a.map((x, i) => Math.round(lerp(x, b[i], Math.max(0, Math.min(1, t))))).join(',')})`;

const PAR_CLE = new Map(MODELES.map((m) => [m.cle, m]));
export const TUNNEL = new Image();
TUNNEL.src = /url\(["']?(.*?)["']?\)/s.exec(getComputedStyle(document.documentElement).getPropertyValue('--tunnel'))?.[1] ?? '';

/** Peint le tunnel à une couleur, une fois pour toutes. */
export function teindreTunnel(cv: HTMLCanvasElement, couleur: string): void {
  const c = cv.getContext('2d')!, n = TUNNEL.naturalWidth;
  cv.width = cv.height = n;
  c.fillStyle = couleur;
  c.fillRect(0, 0, n, n);
  c.globalCompositeOperation = 'destination-in';
  c.drawImage(TUNNEL, 0, 0);
}

interface Point { x: number; y: number }
type Genre = 'trait' | 'eclat' | 'petit' | 'onde' | 'anneau' | 'tape';
interface Effet { k: Genre; x: number; y: number; x1: number; y1: number; t: number; q: Cote }
const DUREE_EFFET: Record<Genre, number> = { trait: 0.28, eclat: 0.42, petit: 0.26, onde: 0.8, anneau: 0.7, tape: 0.35 };
interface Pop { q: Cote; texte: string; coul: string; x: number; dx: number; t: number }
interface Saut { q: Cote; texte: string; px: number; t: number; dx: number }
interface Pion extends Point { vx: number; vy: number; elan: number; gris: number; tremble: number }

export interface Decor { initiales: [string, string]; noms: [string, string]; couleur: string; enseigne: string; numero: string }

export class Arene {
  private ctx: CanvasRenderingContext2D;
  private t = 0;
  private w = 0;
  private h = 0;
  private k = 1;
  private Z = 100;
  private centre: Point = { x: 0, y: 0 };
  private salle = document.createElement('canvas');
  private sol: HTMLCanvasElement | null = null;
  private pions: [Pion, Pion] = [0, 1].map((i) => ({ x: i ? 0.6 : -0.6, y: i ? -0.16 : 0.16, vx: 0, vy: 0, elan: 0, gris: 0, tremble: 0 })) as [Pion, Pion];
  private arbitre: Point = { x: 0.05, y: 0.62 };
  private effets: Effet[] = [];
  private sauts: Saut[] = [];
  private pops: Pop[] = [];
  private cam = { x: 0, y: 0, z: 1 };
  private zoom = 1;
  private pos: Position = 'debout';
  private dessus: Cote = 0;
  private angle = 0.5;
  private coin = Math.PI / 2;
  private coins = true;
  private ambiance = 0.2;
  private secousse = 0;
  private prise = -1;
  private prisePour = 0;
  private fleche: { de: Point; a: Point; t: number } | null = null;
  private etiquette: { q: Cote; texte: string; t: number; fort: boolean } | null = null;
  private fini: Cote | null = null;
  /** L'éclat de chacun des huit côtés, de 0 (éteint) à 1 (plein). */
  private lueurs: number[] = new Array<number>(8).fill(0);
  private statCoup = POINGS;
  private graine = 1;
  private cv: HTMLCanvasElement;
  private d: Decor;

  constructor(cv: HTMLCanvasElement, d: Decor) {
    this.cv = cv;
    this.d = d;
    this.ctx = cv.getContext('2d')!;
    this.mesurer();
    if (TUNNEL.complete) this.teindre(); else TUNNEL.addEventListener('load', () => this.teindre(), { once: true });
  }

  /** Recale le dessin sur la place réelle : `haut` et `bas` sont pris par le tableau d'affichage et la frise. */
  mesurer(haut = 0, bas = 0): void {
    const b = this.cv.getBoundingClientRect();
    this.w = b.width || 375;
    this.h = b.height || 600;
    this.k = Math.min(2, devicePixelRatio || 1);
    this.cv.width = Math.round(this.w * this.k);
    this.cv.height = Math.round(this.h * this.k);
    const libre = this.h - haut - bas;
    this.Z = Math.max(70, Math.min(this.w * 0.455, libre * 0.455));
    this.centre = { x: this.w / 2, y: haut + libre / 2 };
    this.sol = null;
  }

  /** Le tunnel, une fois pour toutes, à la couleur de l'organisation. */
  private teindre(): void {
    teindreTunnel(this.salle, this.d.couleur);
  }

  // ---- Ce que le déroulé demande ----
  /** `q` : celui qui le provoque, dont l'effet prend la couleur. */
  private lancer(k: Genre, p: Point, de: Point = p, q: Cote = 0): void {
    this.effets.push({ k, x: p.x, y: p.y, x1: de.x, y1: de.y, t: 0, q });
  }
  /** Joue un fait : place les pions et lance les effets. Le texte à l'écran est l'affaire de l'écran. */
  jouer(f: Fait, pos: Position, dessus: Cote): void {
    const avant = this.pos;
    this.pos = pos;
    this.dessus = dessus;
    if (pos === 'cage' && avant !== 'cage') this.coin = Math.PI * (0.18 + 0.64 * hache(++this.graine));
    if (f.t !== 'soumission') this.prise = -1;
    this.etiquette = null;
    this.noter(f, pos);
    switch (f.t) {
      case 'round':
        this.coins = false;
        this.zoom = 1;
        this.angle = hache(++this.graine) * TAU;
        break;
      case 'cloche':
        this.coins = true;
        this.zoom = 1;
        this.lancer('anneau', { x: 0, y: 0 });
        break;
      case 'coup': this.etiquette = { q: f.q, texte: f.nom.toUpperCase(), t: 0, fort: f.fort }; break;
      case 'knockdown':
        this.choc(f.q ? 0 : 1);
        this.zoom = 1.18;
        break;
      case 'ralenti': this.pions[f.q].tremble = 1; break;
      case 'amenee': case 'fauche':
        if (f.t === 'fauche' || f.ok) {
          const de = this.pions[f.q], a = this.pions[f.q ? 0 : 1];
          this.fleche = { de: { x: de.x, y: de.y }, a: { x: a.x, y: a.y }, t: 0 };
          this.zoom = 1.12;
          this.ambiance = Math.min(1, this.ambiance + 0.15);
        } else { this.pions[f.q].elan = 1; this.ecarter(f.q ? 0 : 1); }
        break;
      case 'cage': if (!f.ok) { this.pions[f.q].elan = 1; this.ecarter(f.q ? 0 : 1); } break;
      case 'renverse': this.lancer('onde', this.pions[f.q], this.pions[f.q ? 0 : 1], f.q); this.zoom = 1.12; this.ambiance = Math.min(1, this.ambiance + 0.15); break;
      case 'releve': case 'sortie':
        this.zoom = 1;
        this.lancer('anneau', this.pions[f.q]);
        break;
      case 'soumission':
        this.prise = 0;
        this.prisePour = f.serre;
        this.zoom = 1.2;
        this.ambiance = Math.min(1, this.ambiance + 0.25);
        break;
      case 'miracle': this.lancer('onde', this.pions[f.q]); this.ambiance = 1; break;
      case 'fin':
        this.ambiance = 1;
        this.zoom = 1.1;
        if (f.methode.startsWith('D')) { this.coins = true; this.zoom = 1; } else {
          this.fini = f.q ? 0 : 1;
          if (f.methode === 'Soumission') for (let i = 0; i < 3; i++) setTimeout(() => this.lancer('tape', this.pions[this.fini!]), i * 170);
          else this.choc(this.fini);
        }
        break;
    }
  }
  /** Allume un côté : `force` de 0 à 1. Un côté déjà plus clair n'est pas éteint. */
  allumer(stat: number, force = 1): void {
    if (reglages.effets) this.lueurs[stat] = Math.max(this.lueurs[stat], Math.min(1, force));
  }
  /** Une vague qui fait le tour de la cage, à partir d'un côté : pour la fin du combat. */
  private vague(depart: number): void {
    for (let i = 0; i < 8; i++) setTimeout(() => this.allumer((depart + i) % 8, 0.55), i * 75);
  }
  /** Ce que chaque fait allume. Les coups, eux, allument côté par côté dans `frapper`. */
  private noter(f: Fait, pos: Position): void {
    switch (f.t) {
      case 'coup': this.statCoup = statDuCoup(f.nom, pos); break;
      case 'amenee': this.allumer(LUTTE, f.ok ? 1 : 0.45); break;
      case 'renverse': this.allumer(SOL, 0.9); break;
      case 'cage': this.allumer(CLINCH, f.ok ? 1 : 0.4); break;
      case 'sortie': this.allumer(CLINCH, 0.4); break;
      case 'releve': this.allumer(LUTTE, 0.4); break;
      case 'soumission': this.allumer(SOL, f.ok ? 1 : 0.8); break;
      case 'knockdown': this.allumer(MENTON, 1); this.allumer(this.statCoup, 1); break;
      case 'fauche': this.allumer(JAMBES, 1); this.allumer(MENTON, 0.6); break;
      case 'ralenti': this.allumer(CARDIO, 0.8); break;
      case 'miracle': this.allumer(MENTON, 1); this.allumer(CARDIO, 1); break;
      case 'cloche': this.allumer(CARDIO, 0.9); break;
      case 'round': this.vague(0); break;
      case 'fin': this.vague(f.methode === 'Soumission' ? SOL : f.methode.startsWith('D') ? CARDIO : this.statCoup); break;
    }
  }
  /** Un seul coup d'un enchaînement : il part, il arrive ou il passe à côté. */
  frapper(q: Cote, touche: boolean, fort: boolean): void {
    const a = this.pions[q], b = this.pions[q ? 0 : 1], biais = (hache(++this.graine) - 0.5) * 0.14;
    const cible = { x: b.x + biais, y: b.y - biais };
    a.elan = 1;
    this.lancer('trait', cible, a, q);
    this.allumer(this.statCoup, touche ? (fort ? 1 : 0.7) : 0.35);
    if (touche && fort) this.allumer(MENTON, 0.7);
    if (!touche && this.pos === 'debout') this.allumer(ESQUIVE, 0.6);
    if (touche) {
      this.lancer(fort ? 'eclat' : 'petit', cible, a, q);
      b.tremble = fort ? 1 : Math.max(b.tremble, 0.5);
      if (fort) this.secousse = 0.5;
      this.ambiance = Math.min(1, this.ambiance + (fort ? 0.2 : 0.03));
    } else if (this.pos === 'debout') this.ecarter(q ? 0 : 1);
  }
  /** Une carte se déclenche : son nom saute au-dessus de celui qui la joue, et un « ×2 » la suit quand la machine la fait agir de nouveau. */
  carte(q: Cote, cle: Cle, x: number): void {
    const m = PAR_CLE.get(cle);
    if (!m) return;
    this.pops.push({ q, texte: m.nom.toUpperCase(), coul: RARETES[m.rar].couleur, x, dx: ((this.pops.length % 3) - 1) * 96 + (hache(++this.graine) - 0.5) * 24, t: 0 });
    this.pions[q].elan = Math.max(this.pions[q].elan, 0.5);
    this.ambiance = Math.min(1, this.ambiance + 0.04 * x);
    if (x > 1) this.secousse = Math.max(this.secousse, 0.12 * x);
  }
  /** Les dégâts sautent au-dessus de celui qui encaisse ; plus le coup est lourd, plus le nombre est gros. */
  degats(q: Cote, points: number, fort: boolean): void {
    const n = Math.round(points);
    if (n < 1) return;
    this.sauts.push({ q, texte: `−${n}`, px: Math.min(74, (fort ? 40 : 24) + n * 1.7), t: 0, dx: (hache(++this.graine) - 0.5) * 70 });
  }
  private choc(q: Cote): void {
    const autre: Cote = q ? 0 : 1;
    this.lancer('onde', this.pions[q], this.pions[autre], autre);
    this.lancer('eclat', this.pions[q], this.pions[autre], autre);
    this.pions[q].tremble = 1;
    this.secousse = 1;
    this.ambiance = 1;
  }
  private ecarter(q: Cote): void {
    const p = this.pions[q], a = this.angle + Math.PI / 2 * (hache(++this.graine) > 0.5 ? 1 : -1);
    p.vx += Math.cos(a) * 1.5;
    p.vy += Math.sin(a) * 1.5;
  }

  // ---- L'image ----
  private cibles(): [Point, Point] {
    if (this.fini !== null) {
      const v = this.pions[this.fini], u = Math.atan2(-v.y, -v.x);
      const g = { x: v.x + Math.cos(u) * 0.46, y: v.y + Math.sin(u) * 0.46 };
      return this.fini === 0 ? [v, g] : [g, v];
    }
    if (this.coins) return [{ x: -0.62, y: 0.16 }, { x: 0.62, y: -0.16 }];
    if (this.pos === 'cage') {
      const c = Math.cos(this.coin), s = Math.sin(this.coin), colle = { x: c * 0.81, y: s * 0.81 }, dom = { x: c * 0.55, y: s * 0.55 };
      return this.dessus === 0 ? [dom, colle] : [colle, dom];
    }
    if (this.pos === 'sol') {
      const m = { x: (this.pions[0].x + this.pions[1].x) / 2, y: (this.pions[0].y + this.pions[1].y) / 2 };
      const r = Math.hypot(m.x, m.y), k = r > 0.58 ? 0.58 / r : 1, o = 0.092;
      const haut = { x: m.x * k - o * 0.5, y: m.y * k - o }, bas = { x: m.x * k + o * 0.5, y: m.y * k + o };
      return this.dessus === 0 ? [haut, bas] : [bas, haut];
    }
    const c = { x: 0.16 * Math.sin(this.t * 0.5), y: 0.12 * Math.cos(this.t * 0.37) }, d = 0.24 + 0.025 * Math.sin(this.t * 2.2);
    const u = { x: Math.cos(this.angle) * d, y: Math.sin(this.angle) * d };
    return [{ x: c.x - u.x, y: c.y - u.y }, { x: c.x + u.x, y: c.y + u.y }];
  }

  image(ms: number): void {
    const dt = Math.min(0.05, ms / 1000), c = this.ctx, calme = !reglages.effets;
    this.t += dt;
    this.angle += dt * 0.55;
    const cible = this.cibles(), raide = this.pos === 'debout' ? 60 : 95;
    for (const i of [0, 1] as const) {
      const p = this.pions[i], q = cible[i];
      p.vx += (q.x - p.x) * raide * dt; p.vy += (q.y - p.y) * raide * dt;
      const f = Math.exp(-11 * dt);
      p.vx *= f; p.vy *= f;
      p.x += p.vx * dt * 1.6; p.y += p.vy * dt * 1.6;
      p.elan = Math.max(0, p.elan - dt * 4.5);
      p.tremble = Math.max(0, p.tremble - dt * 1.8);
      p.gris += ((this.fini === i ? 1 : 0) - p.gris) * Math.min(1, dt * 7);
    }
    const [a, b] = this.pions, m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const loin = this.fini !== null ? 0.24 : 0.54, ar = this.fini !== null ? this.pions[this.fini] : m;
    const va = this.coins ? { x: 0.02, y: 0.02 } : { x: ar.x * 0.75 + (ar.x > 0.1 ? -loin : loin) * 0.9, y: ar.y * 0.75 + (ar.y > 0 ? -loin * 0.35 : loin * 0.8) };
    this.arbitre.x += (va.x - this.arbitre.x) * Math.min(1, dt * 3);
    this.arbitre.y += (va.y - this.arbitre.y) * Math.min(1, dt * 3);
    const z = calme ? 1 : this.zoom, kc = Math.min(1, dt * 4);
    this.cam.z += (z - this.cam.z) * kc;
    // De près, l'action se cale sous le mot en travers de l'écran, jamais derrière.
    this.cam.x += ((z > 1 ? m.x * 0.6 : 0) - this.cam.x) * kc;
    this.cam.y += ((z > 1 ? m.y * 0.8 - 46 / this.Z : 0) - this.cam.y) * kc;
    for (let i = 0; i < 8; i++) this.lueurs[i] = Math.max(i === SOL && this.prise >= 0 ? 0.55 : 0, this.lueurs[i] - dt * LUEUR);
    this.ambiance = Math.max(0.15, this.ambiance - dt * 0.16);
    this.secousse = Math.max(0, this.secousse - dt * 2.6);
    if (this.prise >= 0) this.prise = Math.min(this.prisePour, this.prise + dt * 1.05);

    const Z = this.Z * this.cam.z, s = calme ? 0 : this.secousse * 5;
    const ox = this.centre.x + Math.sin(this.t * 71) * s, oy = this.centre.y + Math.cos(this.t * 83) * s;
    const X = (x: number): number => ox + (x - this.cam.x) * Z, Y = (y: number): number => oy + (y - this.cam.y) * Z;
    c.setTransform(this.k, 0, 0, this.k, 0, 0);
    const chaud = this.ambiance, cote = Math.hypot(this.w, this.h) * 1.16 * this.cam.z * (calme ? 1 : 1 + 0.05 * chaud + 0.012 * Math.sin(this.t * 2.4));
    c.fillStyle = melange([13, 11, 11], rgb(this.d.couleur), 0.12 + 0.3 * chaud);
    c.fillRect(0, 0, this.w, this.h);
    c.globalAlpha = 0.6 + 0.4 * chaud;
    if (this.salle.width > 300) c.drawImage(this.salle, X(0) - cote / 2, Y(0) - cote / 2, cote, cote);
    c.globalAlpha = 1;
    this.poserTapis(c, X, Y, Z);
    this.peindreLueurs(c, X, Y);
    if (this.fleche) this.peindreFleche(c, X, Y, dt);
    const r = 0.155;
    this.pion(c, X(this.arbitre.x), Y(this.arbitre.y), 0.08 * Z, BLANC, NOIR, '', NOIR, null);
    // L'arbitre : un petit pion rayé, sans lettre, pour qu'on ne le prenne jamais pour un combattant.
    c.fillStyle = NOIR;
    for (const d of [-0.034, 0, 0.034]) c.fillRect(X(this.arbitre.x + d) - 0.007 * Z, Y(this.arbitre.y) - 0.05 * Z, 0.014 * Z, 0.1 * Z);
    const ordre: Cote[] = this.pos === 'sol' && this.dessus === 0 ? [1, 0] : this.fini === 1 ? [1, 0] : [0, 1];
    if (this.pos === 'sol' && this.fini === null && !this.coins) {
      c.strokeStyle = NOIR; c.lineWidth = 3; c.setLineDash([9, 8]); c.lineDashOffset = calme ? 0 : -this.t * 26;
      c.beginPath(); c.arc(X(m.x), Y(m.y), 0.3 * Z, 0, TAU); c.stroke(); c.setLineDash([]);
    }
    for (const i of ordre) {
      const p = this.pions[i], q = this.pions[i ? 0 : 1], face = Math.atan2(q.y - p.y, q.x - p.x), e = Math.sin(p.elan * Math.PI) * 0.085;
      const x = X(p.x + Math.cos(face) * e) + (calme ? 0 : Math.sin(this.t * 60) * 3.5 * p.tremble), y = Y(p.y + Math.sin(face) * e);
      const col = melange(i ? LUI : MOI, [168, 162, 155], p.gris), dark = melange([13, 11, 11], [110, 104, 99], p.gris);
      this.pion(c, x, y, r * Z * (1 - 0.1 * p.gris), col, dark, this.d.initiales[i], NOIR, p.gris > 0.5 ? null : face);
    }
    if (this.prise >= 0) {
      const arc = (bout: number, l: number, coul: string): void => { c.strokeStyle = coul; c.lineWidth = l; c.beginPath(); c.arc(X(m.x), Y(m.y), 0.36 * Z, -Math.PI / 2, -Math.PI / 2 + TAU * bout); c.stroke(); };
      arc(0.999, 15, NOIR);
      arc(Math.max(0.001, Math.min(0.995, this.prise)), 9, melange(this.dessus ? LUI : MOI, LUI, 0));
    }
    this.peindreEffets(c, X, Y, dt);
    for (const i of [0, 1] as const) this.plaque(c, this.d.noms[i], X(this.pions[i].x), Y(this.pions[i].y) + this.decalageNom(i) * Z, 14, NOIR, i ? '#FF8375' : '#FFC93C');
    if (this.etiquette) {
      // Au-delà du nom du frappeur : le mot ne couvre ni l'un ni l'autre.
      const e = this.etiquette, p = this.pions[e.q], d = this.decalageNom(e.q);
      e.t += dt;
      this.plaque(c, e.texte, X(p.x), Y(p.y) + d * Z + Math.sign(d) * (e.fort ? 24 : 20), (e.fort ? 22 : 16) * (1 + 0.35 * Math.max(0, 1 - e.t / 0.1)), BLANC, NOIR);
    }
    this.peindreSauts(c, X, Y, Z, dt);
    this.peindrePops(c, X, Y, Z, dt);
  }
  /** Les côtés allumés : un liseré clair sur le bord, un voile de sa couleur qui entre un peu dans le tapis. */
  private peindreLueurs(c: CanvasRenderingContext2D, X: (x: number) => number, Y: (y: number) => number): void {
    const demi = SEG / 2, vers = (a: number, apotheme: number): [number, number] => [X(Math.cos(a) * apotheme / Math.cos(demi)), Y(Math.sin(a) * apotheme / Math.cos(demi))];
    for (let i = 0; i < 8; i++) {
      const l = this.lueurs[i];
      if (l < 0.02) continue;
      const mid = -Math.PI / 2 + i * SEG, couleur = COULEURS[i], gonfle = 0.02 * l;
      const bande = (a0: number, a1: number): [number, number][] => [vers(mid - demi, a0), vers(mid + demi, a0), vers(mid + demi, a1), vers(mid - demi, a1)];
      const poly = (pts: [number, number][]): void => { c.beginPath(); pts.forEach(([x, y]) => c.lineTo(x, y)); c.closePath(); };
      // Le voile : de la couleur du côté, il s'efface en entrant dans la cage.
      const dx = Math.cos(mid), dy = Math.sin(mid), g = c.createLinearGradient(X(dx), Y(dy), X(dx * 0.84), Y(dy * 0.84));
      g.addColorStop(0, `${couleur}${Math.round(88 * l).toString(16).padStart(2, '0')}`);
      g.addColorStop(1, `${couleur}00`);
      poly(bande(1, 0.84)); c.fillStyle = g; c.fill();
      // Le bord : toute la bande de la couleur, un trait clair au milieu.
      poly(bande(1.02, 1.1 + gonfle)); c.globalAlpha = Math.min(1, 0.55 * l); c.fillStyle = couleur; c.fill();
      poly(bande(1.045, 1.075)); c.globalAlpha = Math.min(1, 0.7 * l); c.fillStyle = '#FFFFFF'; c.fill();
      c.globalAlpha = 1;
    }
  }
  /** Le nom se met du côté opposé à l'adversaire : les deux plaques ne se chevauchent jamais. */
  private decalageNom(i: Cote): number {
    const p = this.pions[i], q = this.pions[i ? 0 : 1];
    const sens = p.y > q.y || (p.y === q.y && i === 1) ? 1 : -1;
    // Au sol, les noms passent à l'extérieur de l'anneau, au-dessus et en dessous du tas.
    return this.pos === 'sol' && this.fini === null && !this.coins ? (p.y + q.y) / 2 - p.y + sens * 0.5 : sens * 0.245;
  }

  private octogone(c: CanvasRenderingContext2D, X: (x: number) => number, Y: (y: number) => number, r: number): void {
    c.beginPath();
    for (let i = 0; i < 8; i++) { const a = SEG / 2 + i * SEG, q = r / Math.cos(SEG / 2); c.lineTo(X(Math.cos(a) * q), Y(Math.sin(a) * q)); }
    c.closePath();
  }
  /** Un octogone en pixels, autour d'un point. */
  private anneau(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
    c.beginPath();
    for (let i = 0; i < 8; i++) c.lineTo(x + Math.cos(SEG / 2 + i * SEG) * r, y + Math.sin(SEG / 2 + i * SEG) * r);
    c.closePath();
  }
  /** Une entaille : longue, fine, pointue aux deux bouts. */
  private entaille(c: CanvasRenderingContext2D, x: number, y: number, a: number, l: number, e: number, coul: string): void {
    const u = Math.cos(a), v = Math.sin(a);
    c.beginPath();
    for (const [d, w] of [[-l, 0], [-l * 0.2, e], [l, 0], [l * 0.1, -e]]) c.lineTo(x + u * d - v * w, y + v * d + u * w);
    c.closePath();
    c.fillStyle = coul;
    c.fill();
  }
  /** Le tapis ne bouge pas : il est peint une fois, à la taille du plus gros plan, puis seulement posé. Les polices ont eu le temps d'arriver. */
  private poserTapis(c: CanvasRenderingContext2D, X: (x: number) => number, Y: (y: number) => number, Z: number): void {
    if (this.t < 0.4) { this.tapis(c, X, Y, Z); return; }
    const demi = 1.3;
    if (!this.sol) {
      const grand = this.Z * 1.2 * this.k;
      this.sol = document.createElement('canvas');
      this.sol.width = this.sol.height = Math.ceil(2 * demi * grand);
      // Les traits gardent l'épaisseur qu'ils ont à l'écran.
      const d = this.sol.getContext('2d')!, pos = (v: number): number => (v + demi) * grand / this.k;
      d.scale(this.k, this.k);
      this.tapis(d, pos, pos, grand / this.k);
    }
    c.drawImage(this.sol, X(-demi), Y(-demi), 2 * demi * Z, 2 * demi * Z);
  }
  private tapis(c: CanvasRenderingContext2D, X: (x: number) => number, Y: (y: number) => number, Z: number): void {
    const rempli = (r: number, f: string | CanvasGradient): void => { this.octogone(c, X, Y, r); c.fillStyle = f; c.fill(); };
    rempli(1.17, NOIR);
    // Le bord matelassé prend la couleur de l'organisation, le tapis prend la lumière.
    rempli(1.09, NOIR);
    rempli(1.07, this.d.couleur);
    const jour = c.createRadialGradient(X(0), Y(-0.1), 0, X(0), Y(0), Z * 1.1);
    jour.addColorStop(0, '#FFFFFF'); jour.addColorStop(0.6, '#EEEBE7'); jour.addColorStop(1, '#C9C4BE');
    rempli(1, jour);
    this.octogone(c, X, Y, 0.62); c.strokeStyle = this.d.couleur; c.globalAlpha = 0.5; c.lineWidth = 0.035 * Z; c.stroke(); c.globalAlpha = 1;
    c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    c.globalAlpha = 0.34; c.fillStyle = this.d.couleur;
    c.font = `800 ${0.5 * Z}px ${FONT}`; c.fillText(this.d.numero, X(0), Y(0.28));
    c.globalAlpha = 0.5; c.fillStyle = '#5F5955';
    c.font = `800 ${0.135 * Z}px ${FONT}`; c.fillText(this.d.enseigne.toUpperCase(), X(0), Y(-0.17));
    c.globalAlpha = 1;
    this.octogone(c, X, Y, 1);
    c.strokeStyle = NOIR; c.lineWidth = 5; c.stroke();
    for (let i = 0; i < 8; i++) {
      const a = SEG / 2 + i * SEG, q = 1.04 / Math.cos(SEG / 2), x = X(Math.cos(a) * q), y = Y(Math.sin(a) * q), t = Math.max(6, 0.05 * Z);
      c.fillStyle = NOIR; c.beginPath(); c.arc(x, y, t, 0, TAU); c.fill();
    }
  }

  private pion(c: CanvasRenderingContext2D, x: number, y: number, r: number, col: string, dark: string, lettre: string, encre: string, face: number | null): void {
    c.fillStyle = 'rgba(40,30,20,.32)'; c.beginPath(); c.ellipse(x + r * 0.2, y + r * 0.34, r * 1.02, r * 0.95, 0, 0, TAU); c.fill();
    if (face !== null) { c.strokeStyle = dark; c.lineWidth = Math.max(2.5, r * 0.2); c.beginPath(); c.moveTo(x + Math.cos(face) * r * 0.9, y + Math.sin(face) * r * 0.9); c.lineTo(x + Math.cos(face) * r * 1.34, y + Math.sin(face) * r * 1.34); c.stroke(); }
    c.fillStyle = dark; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    c.fillStyle = col; c.beginPath(); c.arc(x, y, r * 0.84, 0, TAU); c.fill();
    c.fillStyle = encre; c.font = `800 ${r * (lettre.length > 1 ? 0.95 : 1.15)}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(lettre, x, y + r * 0.06);
  }
  private plaque(c: CanvasRenderingContext2D, txt: string, x: number, y: number, px: number, fond: string, encre: string): void {
    c.font = `800 ${px}px ${FONT}`;
    const w = c.measureText(txt).width + px * 0.8, X = Math.max(w / 2 + 4, Math.min(this.w - w / 2 - 4, x));
    c.fillStyle = fond; c.fillRect(X - w / 2, y - px * 0.62, w, px * 1.24);
    c.fillStyle = encre; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, X, y + px * 0.06);
  }
  private peindreFleche(c: CanvasRenderingContext2D, X: (x: number) => number, Y: (y: number) => number, dt: number): void {
    const f = this.fleche!;
    f.t += dt;
    const al = Math.max(0, 1 - f.t / 0.5), x0 = X(f.de.x), y0 = Y(f.de.y), k = ease(f.t / 0.2), x1 = lerp(x0, X(f.a.x), k), y1 = lerp(y0, Y(f.a.y), k), a = Math.atan2(y1 - y0, x1 - x0);
    c.globalAlpha = al; c.strokeStyle = c.fillStyle = NOIR; c.lineWidth = 6; c.setLineDash([10, 7]);
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); c.setLineDash([]);
    c.beginPath(); c.moveTo(x1 + Math.cos(a) * 14, y1 + Math.sin(a) * 14); c.lineTo(x1 + Math.cos(a + 2.5) * 13, y1 + Math.sin(a + 2.5) * 13); c.lineTo(x1 + Math.cos(a - 2.5) * 13, y1 + Math.sin(a - 2.5) * 13); c.fill();
    c.globalAlpha = 1;
    if (al <= 0) this.fleche = null;
  }
  private peindreEffets(c: CanvasRenderingContext2D, X: (x: number) => number, Y: (y: number) => number, dt: number): void {
    for (const e of this.effets) {
      e.t += dt;
      const x = X(e.x), y = Y(e.y), u = e.t, al = Math.max(0, 1 - u / DUREE_EFFET[e.k]);
      c.globalAlpha = al;
      const coul = melange(e.q ? LUI : MOI, LUI, 0), dir = Math.atan2(y - Y(e.y1), x - X(e.x1)), Zz = this.Z;
      if (e.k === 'trait') this.entaille(c, lerp(X(e.x1), x, 0.55), lerp(Y(e.y1), y, 0.55), dir, Math.hypot(x - X(e.x1), y - Y(e.y1)) * 0.75, 0.035 * Zz * al, NOIR);
      else if (e.k === 'petit') { c.globalAlpha = 1; this.entaille(c, x, y, dir + 1.2, 0.34 * Zz, 0.05 * Zz * al, NOIR); this.entaille(c, x, y, dir + 1.2, 0.27 * Zz, 0.028 * Zz * al, coul); }
      else if (e.k === 'eclat') {
        // Deux entailles qui se croisent sur l'impact, puis se referment.
        c.globalAlpha = 1;
        const p = Math.min(1, u / 0.05);
        for (const [a, l] of [[dir + 1.05, 1], [dir + 2.35, 0.7]]) {
          this.entaille(c, x, y, a, 0.95 * Zz * l * p, 0.15 * Zz * al, NOIR);
          this.entaille(c, x, y, a, 0.86 * Zz * l * p, 0.105 * Zz * al, coul);
          this.entaille(c, x, y, a, 0.6 * Zz * l * p, 0.04 * Zz * al, BLANC);
        }
      } else if (e.k === 'onde') { c.strokeStyle = NOIR; c.lineWidth = 18 * al + 1; this.anneau(c, x, y, 16 + u * 300); c.stroke(); }
      else { c.strokeStyle = e.k === 'tape' ? '#D22B1C' : NOIR; c.lineWidth = e.k === 'tape' ? 6 : 4; this.anneau(c, x, y, (e.k === 'tape' ? 26 : 12) + u * 90); c.stroke(); }
    }
    c.globalAlpha = 1;
    this.effets = this.effets.filter((e) => e.t < DUREE_EFFET[e.k]);
  }
  /** Les cartes qui se déclenchent : un petit mot qui monte, à la couleur de leur rareté, et le nombre de fois en gros s'il y en a plusieurs. */
  private peindrePops(c: CanvasRenderingContext2D, X: (x: number) => number, Y: (y: number) => number, Z: number, dt: number): void {
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'miter'; c.miterLimit = 2.5;
    for (const s of this.pops) {
      s.t += dt;
      const p = this.pions[s.q], k = Math.min(1, s.t / 0.1), haut = s.q ? 1 : -1;
      const x = Math.max(60, Math.min(this.w - 60, X(p.x) + s.dx)), y = Y(p.y) + haut * (0.52 * Z + ease(s.t / 0.9) * 40);
      c.globalAlpha = Math.max(0, Math.min(1, (0.95 - s.t) / 0.3));
      const px = 15 * (1 + 0.4 * (1 - k)) + (s.x > 1 ? 3 : 0);
      c.font = `800 ${px}px ${FONT}`;
      c.strokeStyle = NOIR; c.lineWidth = px * 0.34; c.strokeText(s.texte, x, y);
      c.fillStyle = s.coul; c.fillText(s.texte, x, y);
      if (s.x > 1) {
        const g = 30 * (1 + 0.6 * (1 - k)), t = `×${s.x}`;
        c.font = `800 ${g}px ${FONT}`;
        c.strokeStyle = NOIR; c.lineWidth = g * 0.3; c.strokeText(t, x, y + haut * 26);
        c.fillStyle = BLANC; c.fillText(t, x, y + haut * 26);
      }
    }
    c.globalAlpha = 1;
    this.pops = this.pops.filter((s) => s.t < 0.95);
  }
  private peindreSauts(c: CanvasRenderingContext2D, X: (x: number) => number, Y: (y: number) => number, Z: number, dt: number): void {
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'miter'; c.miterLimit = 2.5;
    for (const s of this.sauts) {
      s.t += dt;
      const p = this.pions[s.q], k = Math.min(1, s.t / 0.12), px = s.px * (1 + 0.5 * (1 - k));
      const q = this.pions[s.q ? 0 : 1], cote = p.x >= q.x ? 1 : -1; // du côté où il n'y a personne
      const x = Math.max(40, Math.min(this.w - 40, X(p.x) + cote * (0.24 * Z + px * 0.5) + s.dx * 0.4)), y = Y(p.y) - ease(s.t / 0.9) * 54;
      c.globalAlpha = Math.max(0, Math.min(1, (1 - s.t) / 0.3));
      c.font = `800 ${px}px ${FONT}`;
      c.strokeStyle = NOIR; c.lineWidth = px * 0.3; c.strokeText(s.texte, x, y);
      c.fillStyle = s.q ? '#FFC93C' : '#FF6B5E'; c.fillText(s.texte, x, y);
    }
    c.globalAlpha = 1;
    this.sauts = this.sauts.filter((s) => s.t < 1);
  }
}
