import { modele, RARETES, rarete, type Carte } from '../core/cartes.ts';
import { $, $$, anime, bouton, carte, confettis, rebond, vibrer } from './commun.ts';
import { embleme } from './icones.ts';
import { reglages } from './reglages.ts';
import { jouerSon } from './sons.ts';
import { filCourant } from './temps.ts';

/** Les cartes proposées, face cachée. Une carte que tu as déjà montre le niveau qu'elle prendrait. */
export const htmlChoix = (ids: readonly string[], deck: readonly Carte[]): string => `<div class="choix n${ids.length}">${ids.map((id, k) => {
  const deja = deck.find((c) => c.id === id);
  return `<div class="cel" style="--k:${RARETES[deja ? rarete(deja) : modele(id).rar].couleur}">${carte(deja ? { ...deja, niv: deja.niv + 1 } : { id, niv: 1 }, { attr: `data-a="elire" data-i="${k}" aria-pressed="false"`, tag: deja ? `Niveau ${deja.niv} → ${deja.niv + 1}` : '' })}<span class="dos" aria-hidden="true"><span>${embleme(60)}</span></span></div>`;
}).join('')}</div>`;
/** Le bouton du bas : éteint tant qu'aucune carte n'est devant. */
export const boutonChoix = (): string => bouton('Touche une carte', 'data-a="valider" disabled', 'jaune');

/**
 * Les cartes se retournent une à une, la plus rare en dernier. Dès l'épique, le dos tremble et prend sa couleur avant de céder.
 * `rare` est prévenu juste avant, pour que le fond suive.
 */
export async function retourner(zone: HTMLElement, ids: readonly string[], rare: (couleur: string) => void = () => {}): Promise<void> {
  const cel = $$('.choix .cel', zone), dos = cel.map((e) => $('.dos', e));
  if (!reglages.effets) { dos.forEach((d) => d.remove()); return; }
  const fil = filCourant(), fini = (): boolean => !cel[0].isConnected || cel[0].parentElement!.classList.contains('pris'), ordre = [...ids.keys()].sort((a, b) => modele(ids[a]).rar - modele(ids[b]).rar || a - b);
  for (const i of ordre) {
    if (fini()) return;
    const { rar } = modele(ids[i]);
    if (rar >= 3) {
      rare(RARETES[rar].couleur);
      dos[i].classList.add('vif');
      vibrer([15, 30, 15, 30, 15]);
      anime(cel[i], [0, -3, 4, -5, 6, -6, 5, 0].map((d, k) => ({ transform: `translateX(${d}px) scale(${1 + k * 0.012})` })), 360 + rar * 60, 'linear');
      await fil.attendre(360 + rar * 60);
      if (fini()) return;
    }
    jouerSon('carte', 0, 0.8);
    anime(dos[i], [{ transform: 'none' }, { transform: 'rotateY(90deg) scale(1.08)' }], 110, 'ease-in');
    await fil.attendre(105);
    if (fini()) return;
    dos[i].remove();
    anime($('.carte', cel[i]), [{ transform: 'rotateY(-90deg) scale(1.08)' }, { transform: 'rotateY(12deg) scale(1.05)', offset: 0.6 }, { transform: 'none' }], 260, 'cubic-bezier(.2,.9,.3,1)');
    if (rar >= 3) { rebond(cel[i], 1.1 + rar * 0.03); vibrer(30); }
    if (rar >= 4) { jouerSon('legendaire'); confettis(60 + rar * 20); }
    await fil.attendre(rar >= 3 ? 320 : 130);
  }
}

/** Un toucher met une carte devant, un autre l'échange, et seul le bouton la prend : jamais de carte choisie par erreur. Rend de quoi mettre devant une carte seule, une fois retournée : il n'y a rien à choisir. */
export function brancherChoix(zone: HTMLElement, ids: readonly string[], prendre: (id: string) => void): () => void {
  const cel = $$('.choix .cel', zone), b = $<HTMLButtonElement>('[data-a=valider]', zone);
  let vue = -1, pris = false;
  const devant = (i: number): void => {
    if (i === vue || pris) return;
    vue = i;
    $('.choix', zone).classList.add('elu');
    cel.forEach((c, k) => { c.classList.toggle('on', k === i); $('.carte', c).setAttribute('aria-pressed', String(k === i)); });
    rebond(cel[i], 1.07);
    vibrer(10);
    const neuf = b.disabled;
    b.disabled = false;
    $('span', b).innerHTML = `<span>Prendre<small>${modele(ids[i]).nom}</small></span>`;
    if (neuf) rebond(b, 1.06);
  };
  zone.addEventListener('click', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-a]');
    if (!el || pris) return;
    if (el.dataset.a === 'elire') devant(Number(el.dataset.i));
    else if (el === b && vue >= 0) {
      pris = true;
      $('.choix', zone).classList.add('pris');
      b.disabled = true;
      jouerSon('carte');
      void envoler(cel, vue).then(() => prendre(ids[vue]));
    }
  });
  return () => { if (ids.length === 1) devant(0); };
}
/** Les autres tombent ; la tienne vient au centre, claque, et file dans le deck. */
async function envoler(cel: HTMLElement[], i: number): Promise<void> {
  if (!reglages.effets) return;
  const r = cel[i].getBoundingClientRect(), x = innerWidth / 2 - r.left - r.width / 2, y = innerHeight * 0.44 - r.top - r.height / 2, k = Math.min(1.7, (innerWidth * 0.62) / r.width);
  cel.forEach((c, j) => { if (j !== i) c.animate([{ transform: 'none', opacity: 0.5 }, { transform: 'translateY(90px) scale(.8)', opacity: 0 }], { duration: 200, fill: 'forwards', easing: 'ease-in' }); });
  cel[i].style.zIndex = '30';
  vibrer(25);
  await cel[i].animate([
    { transform: 'translateY(-6px) scale(1.03)', easing: 'cubic-bezier(.16,1,.3,1)' },
    { transform: `translate(${x}px,${y}px) scale(${k})`, offset: 0.4 },
    { transform: `translate(${x}px,${y}px) scale(${k * 0.97})`, offset: 0.66, easing: 'cubic-bezier(.6,0,.9,.4)' },
    { transform: `translate(${x}px,${innerHeight - r.top}px) scale(.25)` },
  ], { duration: 620, fill: 'forwards' }).finished;
}
