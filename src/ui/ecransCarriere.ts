import { BOURSES, ETAGES, FORCE, niveau, STATS, style, STYLES } from '../core/donnees.ts';
import { age, orgDe, statsDe, tirerIdentite, victoires, type Identite, type Partie } from '../core/partie.ts';
import type { Hasard } from '../core/rng.ts';
import { $, anime, app, argent, arrivee, badge, bilan, bloc, bouton, centrerFond, claquer, ecouter, entete, esc, fenetre, largeur, taille } from './commun.ts';
import { ico, tuile } from './icones.ts';
import { Barres } from './barres.ts';
import { reglages } from './reglages.ts';

export function ecranAccueil(p: Partie | null, nouvelle: () => void, reprendre: () => void): void {
  const z = app();
  z.className = 'accueil';
  z.innerHTML = `<div class="acc-r"><div class="acc-c" aria-hidden="true">${STATS.map((_, i) => `<span style="--i:${i}">${tuile(i, 96)}</span>`).join('')}</div><h1>Ground <small>and</small> Roll</h1></div><p class="acc-p">Une carrière de MMA aux dés</p>
    <div class="acc-m arrive">${p ? `${bouton(`<span>Reprendre<small>${esc(p.identite.nom)}, ${bilan(p)}, ${orgDe(p).nom}</small></span>${ico('fleche', 20)}`, 'data-a="reprendre"', 'jaune')}${bouton('Nouvelle carrière', 'data-a="nouvelle"')}` : bouton(`Nouvelle carrière ${ico('fleche', 20)}`, 'data-a="nouvelle"', 'jaune')}
    <p class="sous">${reglages.record ? `Ton record : ${esc(reglages.record.texte)}` : 'Dans l’univers de Cage Legacy'}</p></div>`;
  centrerFond($('.acc-r', z));
  arrivee(z);
  anime($('h1', z), [{ transform: 'scale(2.4)', opacity: 0 }, { transform: 'none', opacity: 1 }], 300, 'ease-in');
  ecouter(z, (a) => { if (a === 'reprendre') reprendre(); if (a === 'nouvelle') { if (p) effacer(p, nouvelle); else nouvelle(); } });
}
/** Une seule carrière à la fois : on prévient avant d'écraser celle en cours. */
function effacer(p: Partie, nouvelle: () => void): void {
  const f = fenetre(`<h2>Nouvelle carrière</h2><p>Elle remplacera celle de ${esc(p.identite.nom)}, ${bilan(p)}.</p>${bouton('Garder la mienne', 'data-v="non"', 'jaune')}${bouton('Recommencer', 'data-v="oui"')}`);
  f.el.addEventListener('click', (e) => {
    const v = (e.target as HTMLElement).closest<HTMLElement>('[data-v]')?.dataset.v;
    if (!v) return;
    f.fermer();
    if (v === 'oui') nouvelle();
  });
}

export function ecranCreation(h: Hasard, commencer: (i: Identite) => void): void {
  let id = tirerIdentite(h);
  const z = app();
  z.className = 'creation';
  const champ = (cle: 'prenom' | 'surnom' | 'nom', nom: string, cls = ''): string => `<label class="${cls}"><span>${nom}</span><input name="${cle}" maxlength="16" value="${esc(id[cle])}" autocomplete="off" spellcheck="false"></label>`;
  z.innerHTML = `${entete('Ton combattant', null)}<div class="corps">
      ${bloc(`<div class="cre">${champ('prenom', 'Prénom')}${champ('surnom', 'Surnom')}${champ('nom', 'Nom', 'gros')}${bouton(ico('de', 30), 'data-a="nom" aria-label="Tirer un autre nom"', 'petit')}</div>`)}
      <div class="tt"><h2>Son style</h2></div>
      <div class="styles arrive">${STYLES.map((x) => `<button class="sty" data-a="style" data-i="${x.id}"><span>${tuile(x.fort[0], 26)}${tuile(x.fort[1], 26)}</span><b>${x.nom}</b></button>`).join('')}</div>
      <p class="sty-t arrive"></p><div class="face arrive"></div>
      </div><div class="action">${bouton(`Commencer ${ico('fleche', 20)}`, 'data-a="go"', 'jaune')}</div>`;
  const barres = new Barres();
  $('.face', z).append(barres.el);
  function montrer(): void {
    const s = style(id.style);
    z.querySelectorAll<HTMLElement>('.sty').forEach((b) => { const on = b.dataset.i === id.style; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    $('.sty-t', z).innerHTML = `Fort en <b>${s.fort.map((x) => STATS[x].nom.toLowerCase()).join(' et ')}</b>, faible en <b>${s.faible.map((x) => STATS[x].nom.toLowerCase()).join(' et ')}</b>`;
    barres.montrer(statsDe({ s: 1 }, id.style, 27, 10, 0), null);
  }
  const entree = (k: string): HTMLInputElement => $<HTMLInputElement>(`[name=${k}]`, z);
  ecouter(z, (a, el) => {
    if (a === 'go') { for (const k of ['prenom', 'nom', 'surnom'] as const) id[k] = entree(k).value.trim().slice(0, 16) || id[k]; commencer(id); }
    if (a === 'nom') { id = { ...tirerIdentite(h), style: id.style }; for (const k of ['prenom', 'nom', 'surnom'] as const) entree(k).value = id[k]; claquer($('.gros input', z), 1.15); }
    if (a === 'style') { id.style = el.dataset.i!; montrer(); claquer(el, 1.12); }
  });
  montrer();
  arrivee(z);
}

export function ecranOffres(p: Partie, signer: (i: number) => void): void {
  const z = app(), e = p.etage + 1;
  z.className = 'offres';
  const cellule = (t: string, v: string): string => `<span><small>${t}</small><b>${v}</b></span>`;
  z.innerHTML = `${entete('Contrats', p.argent)}<div class="corps">
    <div class="tt arrive"><h2>${p.etage ? 'L’étage au-dessus t’appelle' : 'Tu passes pro'}</h2></div><p class="sous arrive">Deux contrats, une signature. Tu es niveau ${niveau(p.stats)}.</p>
    ${ETAGES[e].map((o, i) => `<button class="contrat  arrive" style="--k:${o.couleur}" data-a="signer" data-i="${i}"><span><strong style="${taille(o.nom, 52, largeur() - 60)}">${o.nom}</strong><em>${o.texteRegle}</em>
      <span class="bilans">${cellule('Adversaires', `Niv ${FORCE[e].bas} à ${FORCE[e].haut}`)}${cellule('Bourses dès', argent(BOURSES[e] * (o.regle === 'bourses' ? 1.5 : 1)))}</span><span class="signer">Signer ici ${ico('fleche', 18)}</span></span></button>`).join('')}</div>`;
  arrivee(z);
  ecouter(z, (a, el) => { if (a === 'signer') signer(Number(el.dataset.i)); });
}

export const ceintures = (p: Partie): string => `<div class="ceintures">${p.ceintures.map((c) => `<span style="--k:${c.couleur}">${ico('ceinture', 34, c.couleur)}${c.org}</span>`).join('')}</div>`;
/** La courbe de la carrière : ton niveau combat après combat, et chaque adversaire à son niveau. */
function courbe(p: Partie): string {
  const l = p.carriere, W = 320, H = 120, n = Math.max(1, l.length - 1), tous = l.flatMap((x) => [x.moi, x.niveau]), max = Math.max(...tous) + 4, min = Math.max(0, Math.min(...tous) - 4);
  const X = (i: number): string => (8 + (i / n) * (W - 16)).toFixed(1), Y = (v: number): string => (H - 8 - ((v - min) / (max - min)) * (H - 16)).toFixed(1);
  return `<svg class="courbe" viewBox="0 0 ${W} ${H}" role="img" aria-label="Ton niveau, de ${l[0].moi} au premier combat à ${l[l.length - 1].moi} au dernier"><polyline points="${l.map((x, i) => `${X(i)},${Y(x.moi)}`).join(' ')}"/>${l.map((x, i) => `<circle cx="${X(i)}" cy="${Y(x.niveau)}" r="${x.titre ? 5 : 3}" class="${x.issue === 'V' ? 'v' : 'd'}"/>`).join('')}</svg><p class="cle"><span><i class="m"></i>Ton niveau</span><span><i class="ok"></i>Battu</span><span><i class="l"></i>Il t’a battu</span></p>`;
}
const etageDe = (nom: string): number => ETAGES.findIndex((e) => e.some((o) => o.nom === nom));
export const resume = (p: Partie): string => {
  const haute = [...p.ceintures].sort((a, b) => etageDe(b.org) - etageDe(a.org))[0];
  return `${bilan(p)}${haute ? `, champion ${haute.org}` : ''}`;
};

export function ecranFin(p: Partie, record: boolean, nouvelle: () => void): void {
  const z = app(), belle = p.carriere.filter((l) => l.issue === 'V').sort((a, b) => b.niveau - a.niveau)[0];
  const cellule = (t: string, v: string | number): string => `<span><small>${t}</small><b>${v}</b></span>`;
  z.className = 'fin';
  z.innerHTML = `${entete('Fin de carrière', null)}<div class="corps">
    <div class="verdict"><div class="verdict-i"><strong class="v-nom" style="${taille(p.identite.nom, 74, largeur() - 60)}">${esc(p.identite.nom)}</strong><span class="v-com"><b>${bilan(p)}</b>${victoires(p)} victoires en ${p.carriere.length} combats</span>${badge(p.niveauMax, 'moi', 60)}</div></div>
    ${record ? `<div class="suite  or">${ico('ko', 26)}Ta meilleure carrière</div>` : ''}
    <div class="bilans arrive">${cellule('Âge', `${age(p)} ans`)}${cellule('Niveau max', p.niveauMax)}${cellule('Finitions', p.carriere.filter((l) => l.issue === 'V' && !l.methode.startsWith('D')).length)}</div>
    ${bloc(p.ceintures.length ? ceintures(p) : '<p class="vide">Aucune ceinture cette fois.</p>', { titre: 'Ceintures', ment: `${p.ceintures.length} sur 8` })}
    ${p.carriere.length ? bloc(`${courbe(p)}${belle ? `<p>Plus belle victoire : <b>${esc(belle.nom)}</b>, niveau ${belle.niveau}, chez ${belle.org}</p>` : ''}`, { titre: 'La courbe' }) : ''}
    </div><div class="action">${bouton(`Nouvelle carrière ${ico('fleche', 20)}`, 'data-a="nouvelle"', 'jaune')}</div>`;
  arrivee(z);
  claquer($('.verdict', z), 1.4);
  ecouter(z, (a) => { if (a === 'nouvelle') nouvelle(); });
}
