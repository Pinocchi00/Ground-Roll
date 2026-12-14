import { COULEURS, COUT_DEFAITE, NON_CLASSE, type Stats } from '../core/donnees.ts';
import { affiche } from './affiches.ts';
import { modele, RARETES, texteCarte, type Carte, type Rarete } from '../core/cartes.ts';
import type { Declic } from '../core/combat.ts';
import { DUREE, palmares, resteAFaire, type Issue, type Partie } from '../core/partie.ts';
import { embleme, ico } from './icones.ts';
import { chaqueImage, filCourant } from './temps.ts';
import { reglages } from './reglages.ts';

export const app = (): HTMLElement => document.getElementById('app')!;
export const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document): T => r.querySelector<T>(s)!;
export const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document): T[] => [...r.querySelectorAll<T>(s)];
export const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const largeur = (): number => Math.min(innerWidth, 520);

const NBSP = '\u00a0';
export const nb = (n: number): string => Math.round(n).toLocaleString('fr-FR').replace(/\s/g, NBSP);
export const argent = (n: number): string => `${nb(n)}${NBSP}€`;
/** Une chance n'est jamais sûre, ni nulle : le combat reste à faire. */
export const pourcent = (x: number): string => `${Math.max(1, Math.min(99, Math.round(x * 100)))}${NBSP}%`;
/** Un nom n'est jamais coupé : il rétrécit pour tenir dans sa largeur. */
export const taille = (nom: string, base: number, place: number): string => `font-size:${Math.min(base, Math.floor(place / (Math.max(3, nom.length) * 0.43)))}px`;

// ---- Les pièces ----
/** Le titre laisse toujours sa place à l'argent. */
export const tailleTitre = (titre: string, somme: number | null): string => taille(titre, 30, (largeur() - (somme === null ? 104 : 168 + argent(somme).length * 10)) * 1.2);
/** L'en-tête : l'emblème ouvre le menu, l'argent est toujours à droite. `salle` : le toucher mène à la salle. */
export const entete = (titre: string, somme: number | null, salle = false): string => `<header class="entete"><button class="logo" data-a="menu" aria-label="Menu">${embleme(42)}</button><h1 style="${tailleTitre(titre, somme)}">${titre}</h1>${somme === null ? '' : `<${salle ? 'button data-a="onglet" data-o="salle" aria-label="Ton argent, ouvrir la salle"' : 'span aria-label="Argent"'} class="bourse">${ico('piece', 26)}<b data-argent>${argent(somme)}</b></${salle ? 'button' : 'span'}>`}</header>`;
/** Le panneau de Cage Legacy. */
export const bloc = (contenu: string, o: { titre?: string; ment?: string; cls?: string } = {}): string =>
  `<section class="bloc  ${o.cls ?? ''}"><div class="bloc-i">${o.titre ? `<div class="bloc-t"><h2>${o.titre}</h2>${o.ment ? `<span>${o.ment}</span>` : ''}</div>` : ''}${contenu}</div></section>`;
/** Un bloc plein. Un seul jaune par écran : l'action principale. */
export const bouton = (texte: string, attr: string, cls = ''): string => `<button class="btn  ${cls}" ${attr}><span>${texte}</span></button>`;
export const marques = (l: readonly Issue[]): string => `<span class="marques" role="img" aria-label="Derniers combats, du plus récent au plus ancien : ${l.map((x) => (x === 'V' ? 'victoire' : 'défaite')).join(', ') || 'aucun'}">${l.map((x) => `<i class="octr ${x === 'V' ? 'v' : 'd'}">${x}</i>`).join('')}</span>`;
/** Le niveau : jaune pour toi, rouge pour lui. Les deux couleurs ne changent jamais de camp. */
export const badge = (n: number, qui: 'moi' | 'lui', t = 52): string => `<span class="niv octr ${qui}" style="--t:${t}px"><b>${n}</b>${t < 42 ? '' : '<small>NIV</small>'}</span>`;
export const texteRang = (rang: number): string => (rang === 0 ? 'Champion' : rang >= NON_CLASSE ? 'Non classé' : `N°${NBSP}${rang}`);
export const bilan = (p: Partie): string => palmares(p).join('-');
export const extremes = (s: Stats): [number, number] => [s.indexOf(Math.max(...s)), s.indexOf(Math.min(...s))];
/** Une rareté, écrite sur sa couleur. */
export const rarete = (r: Rarete, suite = ''): string => `<span class="rar" style="--k:${RARETES[r].couleur}">${ico('cartes', 15, RARETES[r].couleur)}${RARETES[r].nom}${suite}</span>`;

/** Les mots qui comptent, chacun sa couleur, les mêmes que les barres du combat : ce que fait une carte se voit avant de se lire. */
const MOTS: readonly (readonly [RegExp, string])[] = [
  [/(?:\d+|\+[\d,]+\u00a0% de|[\d,]+ fois plus de) dégâts/g, '#FF6A5B'], [/\+?\d+ de vie(?: et de souffle)?/g, '#5ADB88'], [/forme(?: \+[\d,]+\u00a0%)?/g, '#F0B220'], [/toutes tes stats \+[\d,]+\u00a0%/gi, '#F0B220'],
  [/[Ss]ouffle|s’essouffle(?:s)?/g, '#7CC4FF'], [/[Bb]ourses?(?: \+[\d,]+\u00a0%| ×\d)?/g, '#F0B220'],
];
export const effet = (c: Carte): string => {
  let t = texteCarte(c);
  // Chaque mot colorié est mis de côté : le suivant ne repasse pas dessus.
  const faits: string[] = [];
  for (const [r, k] of MOTS) t = t.replace(r, (mot) => `\u0001${faits.push(`<b style="--s:${k}">${mot}</b>`) - 1}\u0002`);
  return t.replace(/\u0001(\d+)\u0002/g, (_, i: string) => faits[Number(i)]);
};
/** Une carte à jouer : le tour, l'affiche et le bandeau du bas ont la couleur de sa rareté. Le niveau est écrit. */
export function carte(c: Carte, o: { attr?: string; cls?: string; tag?: string } = {}): string {
  const m = modele(c.id), balise = o.attr ? 'button' : 'div';
  return `<${balise} class="carte r${m.rar} ${o.cls ?? ''}" style="--k:${RARETES[m.rar].couleur}" ${o.attr ?? ''}><span class="carte-i">${affiche(c.id, m.rar)}<span class="carte-n" role="img" aria-label="Niveau ${c.niv} sur ${m.max}">${Array.from({ length: m.max }, (_, i) => `<i class="${i < c.niv ? 'on' : ''}${o.tag && i === c.niv - 1 ? ' neuf' : ''}"></i>`).join('')}</span>${o.tag ? `<span class="carte-tag">${o.tag}</span>` : ''}
    <b>${m.nom}</b><span class="carte-t">${effet(c)}</span><span class="carte-b">${RARETES[m.rar].nom}</span></span></${balise}>`;
}

/** Une carte réduite à son dessin et à sa couleur. */
export const mini = (c: Carte): string => { const { rar } = modele(c.id); return `<span class="mini" style="--k:${RARETES[rar].couleur}"><i>${affiche(c.id, rar)}</i></span>`; };
/** Tes cartes en petit, sous la main : chacune se soulève et dit ce qu'elle fait quand elle joue. */
export class Bande {
  readonly el = document.createElement('div');
  private cartes: readonly Carte[];
  constructor(cartes: readonly Carte[], cls = '') {
    this.cartes = cartes;
    this.el.className = `bande ${cls}`;
    this.el.setAttribute('aria-hidden', 'true');
    this.el.innerHTML = cartes.map(mini).join('');
  }
  jouer(l: readonly Declic[]): void {
    for (const { cle, mot } of l) this.cartes.forEach((c, i) => { if (modele(c.id).cle === cle) this.lever(this.el.children[i], mot, l.length); });
  }
  private lever(m: Element, mot: string, n: number): void {
    const b = document.createElement('b');
    b.textContent = mot;
    m.querySelector('b')?.remove();
    m.append(b);
    m.classList.add('joue');
    anime(m, [{ transform: 'none' }, { transform: 'translateY(-9px) scale(1.22)', offset: 0.22 }, { transform: 'translateY(-9px) scale(1.16)', offset: 0.75 }, { transform: 'none' }], 620);
    void filCourant().attendre(n > 1 ? 900 : 720).then(() => { if (b.isConnected) { b.remove(); m.classList.remove('joue'); } });
  }
}
/** La carrière d'un coup d'œil : une case par demi-année. Une défaite en prend trois : on voit ce qu'elle coûte. */
export function frise(p: Partie): string {
  const cases = p.carriere.flatMap((l) => (l.issue === 'V' ? [l.titre ? 't' : 'v'] : ['d', ...Array<string>(COUT_DEFAITE).fill('x')])), reste = p.phase === 'fin' ? 0 : resteAFaire(p);
  return `<div class="frise" role="img" aria-label="${reste ? `Encore ${reste} combat${reste > 1 ? 's' : ''} au plus` : 'Carrière finie'}">${cases.slice(0, DUREE - reste).map((c) => `<i class="${c}"></i>`).join('')}${'<i></i>'.repeat(Math.max(0, reste))}</div>`;
}

// ---- Le mouvement ----
/** Animation d'un élément, à la vitesse du fil en cours. Sans les effets, tout se pose d'un coup. */
export function anime(el: Element | null, cles: Keyframe[], duree: number, easing = 'cubic-bezier(.2,.9,.2,1)', delay = 0, composite: CompositeOperation = 'replace'): void {
  if (!el || !reglages.effets) return;
  const v = filCourant().vitesse;
  el.animate(cles, { duration: duree / v, easing, delay: delay / v, fill: 'backwards', composite });
}
export function arrivee(zone: ParentNode): void {
  $$('.entete', zone).forEach((e) => anime(e, [{ transform: 'translateX(-60px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 240));
  $$('.bloc, .arrive', zone).forEach((e, n) => anime(e, [{ transform: 'translateY(26px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 300, 'cubic-bezier(.16,1,.3,1)', 40 + Math.min(n, 8) * 45));
}
/** Le tunnel se centre sur ce qui compte à l'écran. */
export function centrerFond(el: Element | null): void {
  const s = document.documentElement.style;
  if (!el) { s.removeProperty('--cy'); return; }
  const r = el.getBoundingClientRect();
  s.setProperty('--cy', `${Math.round(r.top + r.height / 2)}px`);
}
/** Le passage d'un écran à l'autre : trois blocs traversent, l'écran change derrière le noir. Une seule traversée à la fois. */
let traverse = false;
export function iris(milieu: () => void): void {
  if (!reglages.effets) { milieu(); return; }
  if (traverse) return;
  traverse = true;
  const v = document.createElement('div');
  v.className = 'lames';
  v.setAttribute('aria-hidden', 'true');
  v.innerHTML = ['var(--org)', '#E9E6E1', '#0D0B0B'].map((c) => `<i style="background:${c}"></i>`).join('');
  document.body.append(v);
  const x = (n: number): string => `translateX(${n}%)`, l = $$('i', v), entree = 430, ecart = 75;
  const pousser = (de: number, a: number, easing: string): Promise<unknown> => Promise.all(l.map((e, i) => e.animate([{ transform: x(de) }, { transform: x(a) }], { duration: entree, delay: i * ecart, easing, fill: 'both' }).finished));
  // L'écran neuf se construit pendant que tout est couvert ; la sortie n'attend que sa première image.
  void pousser(-101, 0, 'cubic-bezier(.45,0,.15,1)').then(() => {
    try { milieu(); } finally {
      requestAnimationFrame(() => requestAnimationFrame(() => {
        traverse = false;
        void pousser(0, 101, 'cubic-bezier(.6,0,.3,1)').then(() => v.remove());
      }));
    }
  });
}
/** Ces deux-là s'ajoutent à la place de l'élément : une étiquette déjà décalée le reste. */
export const claquer = (el: Element | null, de = 1.9): void =>
  anime(el, [{ transform: `scale(${de})` }, { transform: 'scale(.95)', offset: 0.7 }, { transform: 'scale(1)' }], 240, 'ease-in', 0, 'add');
export const rebond = (el: Element | null, k = 1.22): void => anime(el, [{ transform: `scale(${k})` }, { transform: 'scale(1)' }], 240, 'cubic-bezier(.16,1,.3,1)', 0, 'add');
/** Fait monter un nombre à l'écran. */
export function compter(el: HTMLElement, de: number, a: number, ms: number, format: (n: number) => string): Promise<void> {
  el.textContent = format(reglages.effets ? de : a);
  return filCourant().animer(reglages.effets ? ms : 0, (t) => { el.textContent = format(de + (a - de) * (1 - (1 - t) ** 3)); });
}
/** Où est un élément dans l'écran du jeu. À lire avant de toucher à la page : lire après avoir écrit refait toute la mise en page. */
export const centre = (el: Element): [number, number] => { const r = el.getBoundingClientRect(), o = app().getBoundingClientRect(); return [r.left + r.width / 2 - o.left, r.top + r.height / 2 - o.top]; };
/** Un jeton part d'un point et vient taper dans un autre. Rend la main à l'arrivée. */
export async function voler(de: readonly [number, number], vers: readonly [number, number], texte: string, couleur: string, retard = 0): Promise<void> {
  if (!reglages.effets) return;
  const [x0, y0] = de, [x1, y1] = vers, j = document.createElement('div'), fil = filCourant();
  j.className = 'jeton octr';
  j.style.background = couleur;
  j.textContent = texte;
  j.style.opacity = '0';
  app().append(j);
  await fil.animer(130 + retard, (t) => {
    const k = Math.max(0, (t * (130 + retard) - retard) / 130);
    j.style.opacity = String(Math.min(1, k * 2));
    j.style.transform = `translate(${x0}px,${y0 - 26 * k}px) translate(-50%,-50%) scale(${0.5 + 0.7 * k})`;
  });
  await fil.animer(300, (t) => {
    const u = t * t * (3 - 2 * t), x = x0 + (x1 - x0) * u, y = y0 - 26 + (y1 - y0 + 26) * u - Math.sin(u * Math.PI) * 34;
    j.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) scale(${1.2 - 0.35 * u})`;
  });
  j.remove();
}
/** Une volée d'éclats, réservée aux grands moments : finition, ceinture, légendaire, quatre dés pareils. */
export function confettis(n = 90, zone: HTMLElement = document.body): void {
  if (!reglages.effets) return;
  const cv = document.createElement('canvas'), k = Math.min(2, devicePixelRatio || 1), w = innerWidth, h = innerHeight, c = cv.getContext('2d')!;
  cv.className = 'confettis';
  cv.width = w * k; cv.height = h * k;
  zone.append(cv);
  const l = Array.from({ length: n }, (_, i) => ({ x: w / 2 + (Math.random() - 0.5) * 120, y: h * 0.42, vx: (Math.random() - 0.5) * 760, vy: -260 - Math.random() * 620, r: 6 + Math.random() * 11, a: Math.random() * 6, va: (Math.random() - 0.5) * 12, c: COULEURS[i % 8] }));
  let t = 0;
  const arreter = chaqueImage((ms) => {
    const dt = ms / 1000;
    t += dt;
    c.setTransform(k, 0, 0, k, 0, 0);
    c.clearRect(0, 0, w, h);
    c.globalAlpha = Math.max(0, Math.min(1, (2.1 - t) / 0.5));
    for (const p of l) {
      p.vy += 1150 * dt; p.vx *= 1 - dt * 0.9; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt;
      c.fillStyle = p.c;
      c.beginPath();
      // Un éclat : un triangle long et net.
      for (const [d, l2] of [[0, 1.5], [2.5, 0.8], [3.5, 0.55]]) c.lineTo(p.x + Math.cos(p.a + d) * p.r * l2, p.y + Math.sin(p.a + d) * p.r * l2);
      c.fill();
    }
    if (t > 2.1) { arreter(); cv.remove(); }
  });
}

// ---- Les écoutes ----
export function ecouter(zone: HTMLElement, f: (action: string, el: HTMLElement) => void): void {
  zone.addEventListener('click', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-a]');
    if (el && zone.contains(el) && !(el as HTMLButtonElement).disabled) f(el.dataset.a!, el);
  });
}
/** Fenêtre posée sur l'écran ; un toucher à côté ou Échap la ferme, sauf si elle attend une réponse. */
export function fenetre(html: string, o: { cls?: string; bloquee?: boolean; aLaFermeture?: () => void } = {}): { el: HTMLElement; fermer: () => void } {
  const el = document.createElement('div');
  el.className = 'voile';
  el.innerHTML = `<div class="fen ${o.cls ?? ''}" role="dialog" aria-modal="true">${bloc(html)}</div>`;
  const avant = document.activeElement as HTMLElement | null;
  const touche = (e: KeyboardEvent): void => { if (e.key === 'Escape' && !o.bloquee) fermer(); };
  let ouverte = true;
  const fermer = (): void => {
    if (!ouverte) return;
    ouverte = false;
    el.remove();
    removeEventListener('keydown', touche);
    if (avant?.isConnected) avant.focus({ preventScroll: true });
    o.aLaFermeture?.();
  };
  addEventListener('keydown', touche);
  el.addEventListener('click', (e) => { if (e.target === el && !o.bloquee) fermer(); });
  app().append(el);
  el.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
  anime(el.firstElementChild, [{ transform: 'translateY(40px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 320, 'cubic-bezier(.16,1,.3,1)');
  return { el, fermer };
}
export const vibrer = (m: number | number[]): void => { if (reglages.effets) try { navigator.vibrate?.(m); } catch { /* vibration refusée */ } };
