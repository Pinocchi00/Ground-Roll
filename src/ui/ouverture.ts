import { modele, RARETES, type Carte } from '../core/cartes.ts';
import { $, anime, app, confettis, vibrer } from './commun.ts';
import { boutonChoix, brancherChoix, htmlChoix, retourner } from './choix.ts';
import { Rayons } from './rayons.ts';
import { reglages } from './reglages.ts';
import { jouerSon } from './sons.ts';
import { filCourant } from './temps.ts';

/**
 * Ouvrir un pack : le sachet tombe, tu le touches, il se déchire, les cartes jaillissent et se retournent une à une.
 * Un toucher pendant la suite l'accélère. `neuf` : faux quand on retrouve un pack déjà ouvert.
 */
export function ouvrirSachet(o: { nom: string; couleur: string; sachet: string; choix: readonly string[]; deck: readonly Carte[]; neuf: boolean; prendre: (id: string) => void }): void {
  const el = document.createElement('div'), fil = filCourant();
  el.className = 'ouverture';
  el.style.setProperty('--k', o.couleur);
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', `Pack ${o.nom}`);
  el.innerHTML = `<canvas class="rayons" aria-hidden="true"></canvas>
    <button class="ouv-s" data-a="dechirer" aria-label="Ouvrir le pack ${o.nom}"><span class="ouv-l">${['bas-p', 'haut-p'].map((c) => `<span class="${c}"><span class="pack geant">${o.sachet}</span></span>`).join('')}</span><b>Touche pour ouvrir</b></button>
    <div class="ouv-r"><div class="tt"><h2>${o.choix.length > 1 ? 'Gardes-en une' : 'Ta carte'}</h2></div>${htmlChoix(o.choix, o.deck)}${boutonChoix()}</div><i class="eclair" aria-hidden="true"></i>`;
  app().append(el);
  const s = $('.ouv-s', el), r = $('.ouv-r', el), fond = new Rayons($<HTMLCanvasElement>('.rayons', el), o.couleur, () => innerHeight * 0.45);
  const devant = brancherChoix(el, o.choix, (id) => {
    const fin = (): void => { el.remove(); o.prendre(id); };
    if (reglages.effets) void el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' }).finished.then(fin); else fin();
  });
  const montrer = (): void => { s.remove(); r.classList.add('la'); };
  if (!o.neuf || !reglages.effets) { montrer(); el.querySelectorAll('.dos').forEach((d) => d.remove()); devant(); if (o.neuf) jouerSon('caisse'); return; }

  anime($('.ouv-l', s), [{ transform: 'translateY(-110vh) scale(1.2)' }, { transform: 'translateY(0) scale(1.05,.9)', offset: 0.62 }, { transform: 'translateY(-16px) scale(.98,1.03)', offset: 0.8 }, { transform: 'none' }], 560, 'ease-in');
  void fil.attendre(340).then(() => vibrer(30));
  s.focus({ preventScroll: true });
  s.addEventListener('click', () => void dechirer(), { once: true });

  async function dechirer(): Promise<void> {
    const haut = $('.haut-p', s), bas = $('.bas-p', s), eclair = $('.eclair', el);
    s.classList.add('ouvre');
    jouerSon('caisse');
    vibrer([20, 30, 20, 30, 40]);
    const fin = (e: Element, cles: Keyframe[], duration: number, easing: string, delay = 0): void => { e.animate(cles, { duration, delay, easing, fill: 'forwards' }); };
    // Il tremble de plus en plus fort, la lumière sort par la fente, puis la bande s'arrache.
    fin($('.ouv-l', s), [0, -3, 4, -6, 7, -9, 9, 0].map((d, k) => ({ transform: `translateX(${d}px) scale(${1 + k * 0.016})` })), 380, 'linear');
    await fil.attendre(370);
    s.classList.add('ouvert');
    fin(haut, [{ transform: 'none' }, { transform: 'translate(30px,-60px) rotate(9deg)', offset: 0.35 }, { transform: 'translate(150px,-70vh) rotate(70deg)' }], 460, 'cubic-bezier(.2,.6,.5,1)');
    eclair.animate([{ opacity: 0.95 }, { opacity: 0 }], { duration: 360, easing: 'ease-out' });
    fond.virer(o.couleur);
    confettis(46, el);
    vibrer(50);
    fin(bas, [{ transform: 'none' }, { transform: 'translateY(16px) scale(1.04,.96)', offset: 0.25 }, { transform: 'translateY(90vh) scale(.9)' }], 440, 'cubic-bezier(.5,0,.9,.5)', 60);
    r.classList.add('la');
    // Un toucher ailleurs que sur une carte presse le pas, et jamais ne choisit à ta place.
    const presser = (): void => { fil.vitesse = 4; };
    el.addEventListener('pointerdown', presser);
    const cel = [...r.querySelectorAll<HTMLElement>('.cel')], ou = cel.map((c) => { const q = c.getBoundingClientRect(); return [innerWidth / 2 - q.left - q.width / 2, innerHeight * 0.45 - q.top - q.height / 2]; });
    cel.forEach((c, i) => anime(c, [{ transform: `translate(${ou[i][0]}px,${ou[i][1]}px) scale(.4)`, opacity: 0 }, { transform: `translate(${ou[i][0] * 0.9}px,${ou[i][1] - 70}px) scale(1.08)`, opacity: 1, offset: 0.45 }, { transform: 'none', opacity: 1 }], 480, 'cubic-bezier(.2,.8,.3,1)', i * 70));
    anime($('.tt', r), [{ opacity: 0 }, { opacity: 1 }], 300, undefined, 420);
    await fil.attendre(520 + cel.length * 70);
    s.remove();
    $('.carte', r).focus({ preventScroll: true });
    await retourner(el, o.choix, (c) => fond.virer(c));
    el.removeEventListener('pointerdown', presser);
    fil.vitesse = 1;
    devant();
    // Le fond garde la couleur de la plus belle.
    const mieux = Math.max(...o.choix.map((id) => modele(id).rar));
    if (mieux < 3) fond.virer(RARETES[mieux].couleur);
  }
}
