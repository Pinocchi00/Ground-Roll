import { garderPareils, points } from '../core/camp.ts';
import { COULEURS, niveau, STATS, type Stats } from '../core/donnees.ts';
import { adversaire, chancesContre, declin, gainsCamp, monterDansLaCage, prixSeance, relancer, statsApresCamp, type Partie } from '../core/partie.ts';
import { $, $$, anime, app, argent, arrivee, badge, bouton, centrerFond, claquer, compter, confettis, ecouter, entete, esc, largeur, pourcent, rebond, taille, vibrer, voler } from './commun.ts';
import { cote } from './ecranHub.ts';
import { ico, icoStat } from './icones.ts';
import { Roue } from './roue.ts';
import { jouerSon, type Son } from './sons.ts';
import { filCourant } from './temps.ts';
import { reglages } from './reglages.ts';

const COMBIEN = ['', '', 'Deux', 'Trois', 'Quatre', 'Cinq', 'Six', 'Sept'] as const;
const face = (f: number): string => `<span class="de-f octr" style="--k:${COULEURS[f]}">${icoStat(f, 34)}<b>${STATS[f].nom}</b></span>`;

export function ecranCamp(p: Partie, sauver: () => void, suite: () => void): void {
  const c = p.camp!, a = adversaire(p), fil = filCourant(), avant: Stats = [...p.stats], perte = declin(p);
  const zone = app(), place = largeur() / 2 - 80, depart = chancesContre(p, a);
  let occupe = false, vu = depart, tour = 0;
  zone.className = 'camp';
  zone.innerHTML = `${entete('Camp', p.argent)}
    <div class="duel arrive"><span class="duel-c">${badge(niveau(avant), 'moi', 46)}<strong style="${taille(p.identite.nom, 28, place)}">${esc(p.identite.nom)}</strong></span><span class="duel-c d"><strong style="${taille(a.identite.nom, 28, place)}">${esc(a.identite.nom)}</strong>${badge(niveau(a.stats), 'lui', 46)}</span>
      <div class="chances"><i></i><span><b data-ch>${pourcent(vu)}</b><small></small></span></div></div>
    <div class="trou arrive"></div><div class="annonce" aria-live="polite"></div>
    <div class="table  arrive"><div class="table-i"><div class="des n${c.des.length}">${c.des.map((f, i) => `<button class="de" data-a="de" data-i="${i}">${face(f)}</button>`).join('')}</div>
      <div class="bareme" role="img" aria-label="Un dé rapporte 1 point, deux pareils 3, trois 6, quatre 10, cinq 15">${Array.from({ length: Math.max(5, c.des.length) }, (_, i) => `<span data-n="${i + 1}"><small>${i ? `${i + 1} pareils` : '1 dé'}</small><b>+${points(i + 1)}</b></span>`).join('')}</div></div></div>
    <div class="action deux"></div>`;
  const roue = new Roue(avant, a.stats);
  $('.trou', zone).append(roue.el);
  centrerFond(roue.el);
  if (perte) $('.trou', zone).insertAdjacentHTML('beforeend', `<p class="age-m">L’âge : −${perte} points</p>`);

  const gardes = (): number => c.garde.filter(Boolean).length;
  const direDe = (el: HTMLElement, i: number): void => {
    el.classList.toggle('garde', c.garde[i]);
    el.setAttribute('aria-pressed', String(c.garde[i]));
    el.setAttribute('aria-label', `${STATS[c.des[i]].nom}, ${c.garde[i] ? 'gardé' : 'à relancer'}`);
  };
  function boutons(): void {
    const reste = c.des.length - gardes(), prix = prixSeance(p), gratuit = c.relances > 0;
    const detail = !reste ? 'Tout est gardé' : `${reste} dé${reste > 1 ? 's' : ''}, encore ${c.relances}`;
    $('.action', zone).innerHTML = bouton(`<span>Relancer<small>${gratuit || !reste ? detail : `Pour ${argent(prix)}`}</small></span>`, `data-a="relancer" ${!reste || (!gratuit && p.argent < prix) ? 'disabled' : ''}`, gratuit && reste ? 'jaune' : '')
      + bouton(`Combattre ${ico('fleche', 18)}`, 'data-a="cage"', gratuit && reste ? '' : 'jaune');
    $('[data-argent]', zone).textContent = argent(p.argent);
  }
  function montrerChance(x: number, anim: boolean): void {
    const [mot, ton] = cote(x), de = vu;
    vu = x;
    void compter($('[data-ch]', zone), de * 100, x * 100, anim ? 480 : 0, (v) => pourcent(v / 100));
    $('.chances', zone).className = `chances  ${ton}`;
    $('.chances small', zone).textContent = mot;
    $('.chances', zone).style.setProperty('--x', `${x * 100}%`);
    if (anim && Math.abs(x - de) > 0.015) rebond($('.chances span', zone), x > de ? 1.3 : 0.85);
  }
  const marquer = (): void => {
    const gros = Math.max(...gainsCamp(p).map((g) => g.n));
    $$('.de', zone).forEach(direDe);
    $$('.bareme span', zone).forEach((s) => s.classList.toggle('on', Number(s.dataset.n) === gros));
  };
  /** Les points sautent des dés vers la roue, groupe par groupe, le plus gros d'abord. */
  async function compterPoints(anim: boolean): Promise<void> {
    const moment = ++tour, g = gainsCamp(p), apres = statsApresCamp(p), x = chancesContre(p, a, apres), de = [...avant];
    if (perte) apres.forEach((v, i) => { const gain = g.find((y) => y.stat === i)?.points ?? 0; de[i] = Math.max(1, v - gain); });
    marquer();
    roue.viser(anim ? de : apres);
    if (!anim) { montrerChance(x, false); return; }
    const els = $$('.de', zone), gros = g[0];
    if (gros.n >= 2) jouerSon(`pareils${Math.min(gros.n, 5) as 2 | 3 | 4 | 5}`);
    if (gros.n >= 3) {
      $('.annonce', zone).innerHTML = `<span style="--k:${COULEURS[gros.stat]}"><b>${COMBIEN[gros.n]} pareils</b><em>+${gros.points}</em></span>`;
      claquer($('.annonce span', zone), 2.2);
      if (gros.n >= 4) { confettis(gros.n * 24); vibrer([40, 40, 100]); } else vibrer(40);
    }
    await Promise.all(g.map(async (y, k) => {
      const sources = els.filter((_, i) => c.des[i] === y.stat);
      sources.forEach((s) => rebond(s.firstElementChild, 1.12 + y.n * 0.05));
      await voler(sources[0], roue.place(y.stat), `+${y.points}`, COULEURS[y.stat], k * 110);
      if (moment !== tour) return;
      jouerSon('jeton');
      de[y.stat] = apres[y.stat];
      roue.viser(de);
      claquer(roue.place(y.stat), 1.5);
      if (y.n > 1) vibrer(12);
    }));
    if (moment !== tour) return;
    roue.viser(apres);
    montrerChance(x, true);
    void fil.attendre(500).then(() => { if (moment === tour) $('.annonce', zone).innerHTML = ''; });
  }
  /** Chaque face a sa note : des dés pareils chantent la même. */
  const note = (i: number): Son => `face${c.des[i]}`;
  /** Les dés roulent et se posent l'un après l'autre ; un dé pareil à un autre le fait remarquer. */
  async function rouler(quels: boolean[]): Promise<void> {
    occupe = true;
    tour++;
    $$('.jeton', zone).forEach((j) => j.remove());
    $('.annonce', zone).innerHTML = '';
    roue.viser(avant);
    zone.classList.add('roule');
    jouerSon('roule');
    const els = $$('.de', zone), poses = c.des.filter((_, i) => !quels[i]), aller = c.des.map((_, i) => i).filter((i) => quels[i]);
    if (reglages.effets) {
      const roulent = new Set(aller), fin = 360 + aller.length * 120;
      let tic = 0;
      for (const i of aller) els[i].classList.add('vole');
      await fil.animer(fin, (t) => {
        const ms = t * fin;
        aller.forEach((i, k) => {
          if (!roulent.has(i)) return;
          const u = Math.min(1, ms / (360 + k * 120));
          if (u < 1) {
            els[i].style.transform = `translateY(${-Math.abs(Math.sin(u * Math.PI * 2.5)) * 70 * (1 - u)}px) rotate(${(1 - u) * 720 * (i % 2 ? 1 : -1)}deg) scale(${1 + 0.18 * (1 - u)})`;
            return;
          }
          roulent.delete(i);
          els[i].classList.remove('vole');
          els[i].style.transform = '';
          els[i].innerHTML = face(c.des[i]);
          const n = poses.filter((f) => f === c.des[i]).length;
          poses.push(c.des[i]);
          claquer(els[i].firstElementChild, 1.4);
          jouerSon(note(i));
          vibrer(n ? 28 : 8);
          if (n) els.forEach((e, j) => { if (c.des[j] === c.des[i] && !roulent.has(j) && j !== i) rebond(e.firstElementChild, 1.14 + n * 0.08); });
        });
        if (Math.floor(ms / 65) !== tic) { tic = Math.floor(ms / 65); for (const i of roulent) els[i].innerHTML = face((tic * 3 + i * 5) % 8); }
      });
    } else aller.forEach((i, k) => { els[i].innerHTML = face(c.des[i]); jouerSon(note(i), k * 0.08); });
    c.garde = garderPareils(c.des);
    zone.classList.remove('roule');
    occupe = false;
    sauver();
    boutons();
    void compterPoints(reglages.effets);
  }

  ecouter(zone, (act, el) => {
    if (occupe) return;
    if (act === 'de') {
      const i = Number(el.dataset.i);
      c.garde[i] = !c.garde[i];
      sauver();
      direDe(el, i);
      boutons();
    } else if (act === 'relancer') {
      const quels = c.garde.map((g) => !g);
      if (relancer(p)) { sauver(); boutons(); void rouler(quels); }
    } else if (act === 'cage') {
      occupe = true;
      monterDansLaCage(p);
      sauver();
      suite();
    }
  });
  boutons();
  montrerChance(depart, false);
  arrivee(zone);
  anime($('.table', zone), [{ transform: 'translateY(60%)', opacity: 0 }, { transform: 'none', opacity: 1 }], 320);
  // Le premier lancer roule ; un camp repris en cours retrouve ses dés posés.
  if (c.pose) void compterPoints(false); else { c.pose = true; sauver(); void rouler(c.des.map(() => true)); }
}
