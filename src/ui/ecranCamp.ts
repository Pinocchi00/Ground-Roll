import { FAILLE, forme as formeDe, formeTotale, points, type Gain } from '../core/camp.ts';
import { modele } from '../core/cartes.ts';
import { COULEURS, STATS, type Stats } from '../core/donnees.ts';
import { adversaire, cartesDuCamp, declin, failles, formeCamp, gainsCamp, monNiveau, monterDansLaCage, niveauDe, prixSeance, relancer, statsApresCamp, statsVues, mesEffets, type Partie } from '../core/partie.ts';
import { $, $$, anime, app, argent, arrivee, badge, Bande, bilan, bouton, centre, centrerFond, claquer, compter, confettis, ecouter, entete, esc, largeur, pourcent, rebond, taille, vibrer, voler } from './commun.ts';
import { calculerCote, coteConnue } from './cotes.ts';
import { cote } from './ecranHub.ts';
import { ico, icoStat, tuile } from './icones.ts';
import { reglages } from './reglages.ts';
import { Roue } from './roue.ts';
import { jouerSon, type Son } from './sons.ts';
import { filCourant } from './temps.ts';

const COMBIEN = ['', '', 'Deux', 'Trois', 'Quatre', 'Cinq', 'Six', 'Sept', 'Huit'] as const;
const face = (f: number): string => `<span class="de-f octr" style="--k:${COULEURS[f]}">${icoStat(f, 34)}<b>${STATS[f].nom}</b></span>`;
const pc = (x: number): string => `+${Math.round(x * 100)}\u00a0%`;
/** La bande qui défile pendant qu'un dé roule : dessinée une fois, seulement déplacée ensuite. */
const BANDE = `<span class="de-r octr" aria-hidden="true"><span>${[0, 3, 6, 1, 4, 7, 2, 5, 0].map((f) => `<i style="background:${COULEURS[f]}">${icoStat(f, 30)}</i>`).join('')}</span></span>`;

export function ecranCamp(p: Partie, sauver: () => void, suite: () => void): void {
  const c = p.camp!, a = adversaire(p), fil = filCourant(), avant: Stats = [...p.stats], perte = declin(p), n = c.des.length;
  // Ses points faibles, et tout ce que tes cartes changent à leur règle.
  const e = mesEffets(p), faibles = e.toutFaille ? STATS.map((_, i) => i) : failles(a), fois = (FAILLE + e.faille).toLocaleString('fr-FR'), bande = new Bande(p.main.filter((x) => modele(x.id).fam === 'Camp'), 'haute');
  const zone = app(), place = largeur() / 2 - 74, depart = coteConnue(p, a);
  let occupe = false, vu = depart ?? 0.5, tour = 0, enForme = 0;
  const cote2 = (nom: string, sous: string, niv: number, qui: 'moi' | 'lui'): string => `<span class="duel-c ${qui === 'lui' ? 'd' : ''}">${badge(niv, qui, 42)}<span><strong style="${taille(nom, 25, place)}">${esc(nom)}</strong><small>${sous}</small></span></span>`;
  zone.className = 'camp';
  zone.innerHTML = `${entete('Camp', p.argent)}
    <div class="duel arrive">${cote2(p.identite.nom, bilan(p), monNiveau(p), 'moi')}${cote2(a.identite.nom, `${a.v}-${a.d}`, niveauDe(a), 'lui')}
      <div class="chances"><i></i><span><b data-ch>…</b><small></small></span></div></div>
    <div class="trou arrive"></div><div class="annonce" aria-live="polite"></div>
    <div class="table arrive"><div class="table-i"><div class="soir"><span class="faible"><small>Points faibles, forme ×${fois}</small>${e.toutFaille ? '<b>Toutes les faces</b>' : faibles.map((i) => `${tuile(i, 24)}<b>${STATS[i].nom}</b>`).join('')}</span><span class="forme"><small>Forme ce soir</small><b>+0\u00a0%</b></span></div><div class="des n${n}">${c.des.map((f, i) => `<button class="de" data-a="de" data-i="${i}"><span class="de-c"><i class="de-g octr" aria-hidden="true"></i>${BANDE}${face(f)}</span><em></em><small></small></button>`).join('')}</div>
      <div class="bareme" role="img" aria-label="Un dé seul : 1 point. ${Array.from({ length: Math.max(5, n) - 1 }, (_, i) => `${i + 2} pareils : forme ${pc(formeDe(i + 2))}, ${points(i + 2)} points`).join('. ')}">${Array.from({ length: Math.max(5, n) - 1 }, (_, i) => i + 2).map((i) => `<span data-n="${i}"><small>${i} pareils</small><b>${pc(formeDe(i))}</b><em>+${points(i)} pts</em></span>`).join('')}</div></div></div>
    <div class="action deux"></div>`;
  const roue = new Roue(statsVues(p, avant), a.stats, monNiveau(p));
  /** Tes statistiques du moment : la roue et ton niveau bougent ensemble. */
  const viser = (s: Stats): void => { const n = monNiveau(p, s); roue.viser(statsVues(p, s), n); $('.duel .niv.moi b', zone).textContent = String(n); };
  $('.trou', zone).append(roue.el);
  if (bande.el.childElementCount) $('.trou', zone).append(bande.el);
  faibles.forEach((i) => roue.place(i).classList.add('faible'));
  centrerFond(roue.el);
  if (perte) $('.trou', zone).insertAdjacentHTML('beforeend', `<p class="age-m">L’âge : −${perte}</p>`);

  const gardes = (): number => c.garde.filter(Boolean).length;
  const direDe = (el: HTMLElement, i: number): void => {
    el.classList.toggle('garde', c.garde[i]);
    el.setAttribute('aria-pressed', String(c.garde[i]));
    $('em', el).textContent = faibles.includes(c.des[i]) ? `×${fois}` : '';
    $('small', el).textContent = c.garde[i] ? 'Gardé' : 'Relance';
    el.setAttribute('aria-label', `${STATS[c.des[i]].nom}${faibles.includes(c.des[i]) ? ', son point faible' : ''}, ${c.garde[i] ? 'gardé' : 'à relancer'}`);
  };
  function boutons(): void {
    const reste = n - gardes(), prix = prixSeance(p), gratuit = c.relances > 0;
    const detail = !reste ? 'Touche un dé à relancer' : gratuit ? `${c.relances} relance${c.relances > 1 ? 's' : ''}` : argent(prix);
    $('.action', zone).innerHTML = bouton(`<span>${reste ? `Relancer ${reste} dé${reste > 1 ? 's' : ''}` : 'Relancer'}<small>${detail}</small></span>`, `data-a="relancer" ${!reste || (!gratuit && p.argent < prix) ? 'disabled' : ''}`, gratuit && reste ? 'jaune' : '')
      + bouton(`Combattre ${ico('fleche', 18)}`, 'data-a="cage"', gratuit && reste ? '' : 'jaune');
    $('[data-argent]', zone).textContent = argent(p.argent);
  }
  function montrerChance(x: number, anim: boolean): void {
    const [mot, ton] = cote(x), de = vu;
    vu = x;
    void compter($('[data-ch]', zone), de * 100, x * 100, anim ? 480 : 0, (v) => pourcent(v / 100));
    $('.chances', zone).className = `chances ${ton}`;
    $('.chances small', zone).textContent = mot;
    $('.chances', zone).style.setProperty('--x', `${x * 100}%`);
    if (anim && Math.abs(x - de) > 0.015) rebond($('.chances span', zone), x > de ? 1.3 : 0.85);
  }
  /** La forme du soir monte, d'autant plus grosse et plus chaude qu'elle est haute. */
  function montrerForme(x: number, anim: boolean): void {
    const el = $('.forme', zone), b = $('b', el), de = enForme;
    enForme = x;
    el.className = `forme ${x >= 0.25 ? 'feu' : x >= 0.08 ? 'chaud' : ''}`;
    if (!anim || x === de) { b.textContent = pc(x); return; }
    void compter(b, de, x, 420, pc).then(() => { if (x > de) claquer(el, 1.15 + Math.min(0.25, (x - de) * 1.2)); });
  }
  /** Le barème s'allume sur le plus gros groupe. */
  const allumer = (gros: number): void => $$('.bareme span', zone).forEach((s) => s.classList.toggle('on', Number(s.dataset.n) === gros));
  /** Où sont les dés et les cases de la roue : lu une seule fois par lancer, quand rien ne bouge encore. */
  type Places = { des: [number, number][]; roue: [number, number][] };
  const reperer = (): Places => ({ des: $$('.de-c', zone).map(centre), roue: STATS.map((_, i) => centre(roue.place(i))) });
  /** Les points sautent des dés vers la roue, groupe par groupe, le plus gros d'abord. Sans `ou`, tout se pose d'un coup. */
  async function compterPoints(ou: Places | null, relance = false): Promise<void> {
    const moment = ++tour, g = gainsCamp(p), apres = statsApresCamp(p), soir = formeTotale(g), calcul = calculerCote(p, a, apres, soir), de = [...avant];
    if (perte) apres.forEach((v, i) => { const gain = g.find((y) => y.stat === i)?.points ?? 0; de[i] = Math.max(1, v - gain); });
    $$('.de', zone).forEach(direDe);
    allumer(Math.max(...g.map((y) => y.n)));
    viser(ou ? de : apres);
    if (!ou) montrerForme(soir, false);
    if (!ou) { const x = await calcul; if (moment === tour) montrerChance(x, false); return; }
    const els = $$('.de', zone), gros = [...g].sort((x, y) => y.n - x.n || y.forme - x.forme || y.points - x.points)[0];
    if (gros.n >= 2) jouerSon(`pareils${Math.min(gros.n, 5) as 2 | 3 | 4 | 5}`);
    if (gros.n >= 3) {
      $('.annonce', zone).innerHTML = `<span style="--k:${COULEURS[gros.stat]}"><b>${COMBIEN[gros.n]} pareils<small>${dire(gros)}</small></b><em>${pc(gros.forme)}</em></span>`;
      claquer($('.annonce span', zone), 2.2);
      if (gros.n >= 4) { confettis(gros.n * 20); vibrer([40, 40, 100]); } else vibrer(40);
    }
    montrerForme(soir, true);
    bande.jouer(cartesDuCamp(p, relance));
    await Promise.all(g.map(async (y, k) => {
      const sources = els.filter((_, i) => c.des[i] === y.stat);
      sources.forEach((s) => rebond($('.de-c', s), 1.12 + y.n * 0.05));
      await voler(ou.des[c.des.indexOf(y.stat)], ou.roue[y.stat], `+${y.points}`, COULEURS[y.stat], k * 110);
      if (moment !== tour) return;
      jouerSon('jeton');
      de[y.stat] = apres[y.stat];
      viser(de);
      claquer(roue.place(y.stat), 1.4);
      if (y.n > 1) vibrer(12);
    }));
    if (moment !== tour) return;
    viser(apres);
    const x = await calcul;
    if (moment !== tour) return;
    montrerChance(x, true);
    void fil.attendre(600).then(() => { if (moment === tour) $('.annonce', zone).innerHTML = ''; });
  }
  /** Ce que l'annonce ajoute au gros chiffre : le point faible touché, et ce qui reste pour toujours. */
  const dire = (y: Gain): string => `${y.faille ? 'Point faible touché, ' : ''}${STATS[y.stat].nom.toLowerCase()} +${y.points}`;
  /** Chaque face a sa note : des dés pareils chantent la même. */
  const note = (i: number): Son => `face${c.des[i]}`;
  /** Les dés roulent et se posent l'un après l'autre ; un dé pareil à un autre le fait remarquer. Tout le mouvement est confié au navigateur : aucun dessin pendant le lancer. */
  async function rouler(quels: boolean[], ou: Places, relance = false): Promise<void> {
    occupe = true;
    tour++;
    $$('.jeton', zone).forEach((j) => j.remove());
    $('.annonce', zone).innerHTML = '';
    viser(avant);
    zone.classList.add('roule');
    jouerSon('roule');
    // Les dés sont déjà tirés : les chances se calculent pendant qu'ils roulent, pas à l'instant où ils se posent.
    void calculerCote(p, a, statsApresCamp(p), formeCamp(p));
    const els = $$('.de', zone), poses = c.des.filter((_, i) => !quels[i]), aller = [...c.des.keys()].filter((i) => quels[i]);
    const poser = (i: number): void => { $('.de-f', els[i]).outerHTML = face(c.des[i]); };
    if (reglages.effets) {
      await Promise.all(aller.map(async (i, k) => {
        const duree = 430 + k * 110, sens = i % 2 ? 1 : -1;
        poser(i);
        els[i].classList.remove('garde');
        els[i].classList.add('vole');
        $('.de-c', els[i]).animate([
          { transform: `rotate(${sens * 620}deg) scale(1.16)`, easing: 'cubic-bezier(.2,.7,.4,1)' },
          { transform: `translateY(-64px) rotate(${sens * 330}deg) scale(1.2)`, offset: 0.34, easing: 'cubic-bezier(.6,0,.8,.4)' },
          { transform: `rotate(${sens * 130}deg) scale(1.08)`, offset: 0.64, easing: 'cubic-bezier(.2,.7,.4,1)' },
          { transform: `translateY(-18px) rotate(${sens * 50}deg) scale(1.05)`, offset: 0.82, easing: 'cubic-bezier(.6,0,.8,.4)' },
          { transform: 'none' },
        ], { duration: duree / fil.vitesse });
        await fil.attendre(duree);
        // Le dé se pose avec son contour : on voit tout de suite s'il est gardé, sans attendre les autres.
        els[i].classList.remove('vole');
        direDe(els[i], i);
        const n = poses.filter((f) => f === c.des[i]).length;
        poses.push(c.des[i]);
        allumer(Math.max(...poses.map((f) => poses.filter((y) => y === f).length)));
        claquer($('.de-c', els[i]), 1.35);
        jouerSon(note(i));
        vibrer(n ? 28 : 8);
        if (n) els.forEach((e, j) => { if (j !== i && c.des[j] === c.des[i] && !e.classList.contains('vole')) rebond($('.de-c', e), 1.14 + n * 0.08); });
      }));
    } else aller.forEach((i, k) => { poser(i); jouerSon(note(i), k * 0.08); });
    zone.classList.remove('roule');
    occupe = false;
    boutons();
    // Les points partent à l'image suivante : deux petits calculs passent inaperçus, un gros fait sauter le mouvement.
    const moment = tour;
    await fil.attendre(1);
    if (moment === tour) void compterPoints(reglages.effets ? ou : null, relance);
  }

  ecouter(zone, (act, el) => {
    // Pendant le lancer, un dé déjà posé se choisit ; le reste attend.
    if (occupe && (act !== 'de' || el.classList.contains('vole'))) return;
    if (act === 'de') {
      const i = Number(el.dataset.i);
      c.garde[i] = !c.garde[i];
      sauver();
      direDe(el, i);
      rebond($('.de-c', el), 1.1);
      if (!occupe) boutons();
    } else if (act === 'relancer') {
      const quels = c.garde.map((g) => !g);
      if (relancer(p)) { const ou = reperer(); sauver(); boutons(); void rouler(quels, ou, true); }
    } else if (act === 'cage') {
      occupe = true;
      monterDansLaCage(p);
      sauver();
      suite();
    }
  });
  boutons();
  const places = reperer();
  if (depart !== undefined) montrerChance(depart, false);
  arrivee(zone);
  anime($('.table', zone), [{ transform: 'translateY(60%)', opacity: 0 }, { transform: 'none', opacity: 1 }], 380);
  // Le premier lancer roule ; un camp repris en cours retrouve ses dés posés.
  if (c.pose) void compterPoints(null); else { c.pose = true; sauver(); void rouler(c.des.map(() => true), places); }
}
