import { DEFAITES_FIN, GLOIRES, NIVEAU_DEPART, titreGloire, ORGS, STATS, style, STYLES } from '../core/donnees.ts';
import {
  age, bourseBase, chancesNego, CLAUSES, defaitesDeSuite, monNiveau, negocier, orgDe, orgLigne, palmares, primeSignature, pro, rangTitre, statsDe, tirerIdentite, victoires, defaites,
  type Clause, type Depart, type Identite, type Ligne, type Partie,
} from '../core/partie.ts';
import type { Hasard } from '../core/rng.ts';
import { RARETES } from '../core/cartes.ts';
import { carteDe, DEPARTS, SUCCES, type Succes } from '../core/succes.ts';
import { $, $$, anime, app, argent, arrivee, badge, bilan, bloc, bouton, centrerFond, claquer, confettis, ecouter, entete, esc, fenetre, largeur, frise, mini, nb, pourcent, taille, texteRang, vibrer } from './commun.ts';
import { Barres } from './barres.ts';
import { ico, tuile } from './icones.ts';
import { reglages } from './reglages.ts';
import { jouerAir, jouerSon } from './sons.ts';
import { filCourant } from './temps.ts';

export function ecranAccueil(p: Partie | null, nouvelle: () => void, reprendre: () => void): void {
  const z = app();
  z.className = 'accueil';
  z.innerHTML = `<div class="acc-r"><div class="acc-c" aria-hidden="true">${STATS.map((_, i) => `<span style="--i:${i}">${tuile(i, 96)}</span>`).join('')}</div><h1>Ground <small>and</small> Roll</h1></div><p class="acc-p">Une carrière de MMA aux dés</p>
    <div class="acc-m arrive">${p ? `${bouton(`<span>Reprendre<small>${esc(p.identite.nom)}, ${bilan(p)}, ${orgDe(p).nom}</small></span>${ico('fleche', 20)}`, 'data-a="reprendre"', 'jaune')}${bouton('Nouvelle carrière', 'data-a="nouvelle"')}` : bouton(`Nouvelle carrière ${ico('fleche', 20)}`, 'data-a="nouvelle"', 'jaune')}
    <p class="sous">${reglages.record ? `Record : ${esc(reglages.record.texte)}` : 'Dans l’univers de Cage Legacy'}</p></div>`;
  centrerFond($('.acc-r', z));
  arrivee(z);
  anime($('h1', z), [{ transform: 'scale(2.4)', opacity: 0 }, { transform: 'none', opacity: 1 }], 380, 'ease-in');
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

export function ecranCreation(h: Hasard, commencer: (i: Identite, d: Depart) => void): void {
  let id = tirerIdentite(h), depart: Depart = [...DEPARTS].reverse().find((d) => d.succes <= reglages.succes.length)!.id;
  const z = app(), ouverts = reglages.succes.length >= DEPARTS[1].succes;
  z.className = 'creation';
  const champ = (cle: 'prenom' | 'surnom' | 'nom', nom: string, cls = ''): string => `<label class="${cls}"><span>${nom}</span><input name="${cle}" maxlength="16" value="${esc(id[cle])}" autocomplete="off" spellcheck="false"></label>`;
  z.innerHTML = `${entete('Ton combattant', null)}<div class="corps">
      ${bloc(`<div class="cre">${champ('prenom', 'Prénom')}${champ('surnom', 'Surnom')}${champ('nom', 'Nom', 'gros')}${bouton(ico('de', 30), 'data-a="nom" aria-label="Tirer un autre nom"', 'petit')}</div>`)}
      <div class="tt"><h2>Son style</h2></div>
      <div class="styles arrive">${STYLES.map((x) => `<button class="sty" data-a="style" data-i="${x.id}"><span>${tuile(x.fort[0], 26)}${tuile(x.fort[1], 26)}</span><b>${x.nom}</b></button>`).join('')}</div>
      <p class="sty-t arrive"></p><div class="face arrive"></div>
      ${ouverts ? `<div class="tt"><h2>Son départ</h2></div><div class="departs arrive">${DEPARTS.map((d) => { const ferme = d.succes > reglages.succes.length; return `<button data-a="depart" data-i="${d.id}" ${ferme ? 'disabled' : ''}><b>${d.nom}</b><small>${ferme ? `${d.succes} succès` : d.texte}</small></button>`; }).join('')}</div>` : ''}
      </div><div class="action">${bouton(`Commencer ${ico('fleche', 20)}`, 'data-a="go"', 'jaune')}</div>`;
  const barres = new Barres();
  $('.face', z).append(barres.el);
  function montrer(): void {
    const s = style(id.style);
    const choisi = (sel: string, v: string): void => $$(sel, z).forEach((b) => { const on = b.dataset.i === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    choisi('.sty', id.style);
    choisi('.departs button', depart);
    $('.sty-t', z).innerHTML = `Fort en <b>${s.fort.map((x) => STATS[x].nom.toLowerCase()).join(' et ')}</b>, faible en <b>${s.faible.map((x) => STATS[x].nom.toLowerCase()).join(' et ')}</b>`;
    barres.montrer(statsDe({ s: 1 }, id.style, NIVEAU_DEPART, 0.3, 0), null);
  }
  const entree = (k: string): HTMLInputElement => $<HTMLInputElement>(`[name=${k}]`, z);
  ecouter(z, (a, el) => {
    if (a === 'go') { for (const k of ['prenom', 'nom', 'surnom'] as const) id[k] = entree(k).value.trim().slice(0, 16) || id[k]; commencer(id, depart); }
    if (a === 'nom') { id = { ...tirerIdentite(h), style: id.style }; for (const k of ['prenom', 'nom', 'surnom'] as const) entree(k).value = id[k]; claquer($('.gros input', z), 1.15); }
    if (a === 'style') { id.style = el.dataset.i!; montrer(); claquer(el, 1.12); }
    if (a === 'depart') { depart = el.dataset.i as Depart; montrer(); claquer(el, 1.08); }
  });
  montrer();
  arrivee(z);
}

// ---- Les contrats ----
const nomClause = (p: Partie, org: number, c: Clause, force: number): [string, string] => ({
  prime: ['Prime', argent(primeSignature(org, force))] as [string, string],
  bourse: ['Bourses', `+${20 * force} %`] as [string, string],
  titre: ['Ceinture', `dès le top ${rangTitre({ ...p, contrat: { clause: 'titre', force: force as 0 | 1 | 2 } })}`] as [string, string],
})[c];
export function ecranOffres(p: Partie, signer: (org: number, c: Clause) => void, rester: () => void, sauver: () => void): void {
  const z = app(), choix = new Map<number, Clause>(p.contrats.map((c) => [c.org, c.contrat?.clause ?? 'prime'])), n = monNiveau(p), ici = orgDe(p);
  z.className = 'offres';
  z.innerHTML = `${entete(p.org || pro(p).length ? 'Contrats' : 'Tu passes pro', p.argent)}<div class="corps"></div>${p.org ? `<div class="action">${bouton(`<span>Rester ici<small>${ici.nom}, ${texteRang(p.rang).toLowerCase()}. ${ici.texte}</small></span>`, 'data-a="rester"')}</div>` : ''}`;
  function peindre(): void {
    $('.corps', z).innerHTML = p.contrats.map(({ org, contrat }) => {
      const o = ORGS[org], c = choix.get(org)!, refuse = contrat?.force === 0, ecart = Math.round(o.bas) - n;
      return `<section class="contrat arrive" style="--k:${o.couleur}" data-org="${org}"><div class="ct">
        <strong style="${taille(o.nom, 46, largeur() - 76)}">${o.nom}</strong>
        <div class="bilans"><span><small>Adversaires</small><b>${o.bas} à ${o.haut}</b><em class="${ecart > 3 ? 'd' : 'v'}">Tu es niveau ${n}</em></span><span><small>Bourses</small><b>${argent(bourseBase(org, 15))}</b><em>à ${argent(bourseBase(org, 1))}</em></span></div>
        <p class="ct-b">${ico('ko', 18)}${o.texte}</p>
        <div class="clauses">${CLAUSES.map((x) => { const on = x === c, force = contrat && on ? contrat.force : 1, [t, v] = nomClause(p, org, x, force || 1); return `<button data-a="clause" data-o="${org}" data-i="${x}" aria-pressed="${on}" class="${on ? 'on' : ''} ${on && refuse ? 'non' : ''}" ${contrat ? 'disabled' : ''}><small>${t}</small><b>${v}</b></button>`; }).join('')}</div>
        <div class="ct-a">${contrat ? `<p class="nego ${refuse ? 'd' : 'v'}">${refuse ? 'Refusé, tu perds ce bonus' : 'Accepté, bonus doublé'}</p>` : `<button class="btn petit" data-a="nego" data-o="${org}"><span><span>Demander plus<small>${nomClause(p, org, c, 2)[1]}, ${pourcent(chancesNego(p, org))} de chances</small></span></span></button>`}
        <button class="btn petit jaune" data-a="signer" data-o="${org}"><span>Signer ${ico('fleche', 16)}</span></button></div></div></section>`;
    }).join('');
  }
  peindre();
  arrivee(z);
  let fait = false;
  ecouter(z, (a, el) => {
    const org = Number(el.dataset.o);
    if (fait) return;
    if (a === 'clause') { choix.set(org, el.dataset.i as Clause); peindre(); claquer($(`[data-org="${org}"] .clauses .on`, z), 1.1); }
    if (a === 'nego') {
      const ok = negocier(p, org, choix.get(org)!);
      if (ok === null) return;
      sauver();
      peindre();
      claquer($(`[data-org="${org}"] .nego`, z), 1.7);
      jouerSon(ok ? 'progres' : 'echappe');
      if (ok) confettis(50);
    }
    if (a === 'signer') {
      fait = true;
      jouerAir('signature');
      const suite = (): void => signer(org, choix.get(org)!);
      if (!reglages.effets) { suite(); return; }
      // Le tampon claque sur le contrat choisi, les autres s'effacent.
      const c = $(`[data-org="${org}"]`, z);
      z.classList.add('signe');
      c.classList.add('choisi');
      c.insertAdjacentHTML('beforeend', '<span class="tampon" role="status">Signé</span>');
      claquer($('.tampon', c), 3.4);
      anime(c, [0, 0, 5, -3, 1, 0].map((y) => ({ transform: `translateY(${y}px)` })), 360, 'linear');
      vibrer([0, 160, 50]);
      void filCourant().attendre(720).then(suite);
    }
    if (a === 'rester') { fait = true; rester(); }
  });
}

// ---- Ce que la fiche et la fin de carrière partagent ----
export const ceintures = (p: Partie): string => `<div class="ceintures">${[...p.ceintures].sort((a, b) => b - a).map((i) => `<span style="--k:${ORGS[i].couleur}">${ico('ceinture', 34, ORGS[i].couleur)}${ORGS[i].nom}</span>`).join('')}</div>`;
/** La courbe : ton niveau combat après combat, les organisations derrière, chaque adversaire à son niveau. */
export function courbe(p: Partie): string {
  const l = p.carriere, W = 340, H = 190, G = 30, B = 20, n = Math.max(1, l.length - 1), tous = l.flatMap((x) => [x.moi, x.niveau]);
  const pas = ([5, 10, 20, 25, 50, 100] as const).find((x) => (Math.max(...tous) - Math.min(...tous)) / x <= 5) ?? 100, min = Math.floor((Math.min(...tous) - 2) / pas) * pas, max = Math.ceil((Math.max(...tous) + 2) / pas) * pas;
  const X = (i: number): number => G + 6 + (i / n) * (W - G - 14), Y = (v: number): number => H - B - ((v - min) / (max - min)) * (H - B - 8), f = (x: number): string => x.toFixed(1);
  const bandes: { org: number; de: number; a: number }[] = [];
  l.forEach((x, i) => { const d = bandes[bandes.length - 1]; if (d?.org === x.org) d.a = i; else bandes.push({ org: x.org, de: i, a: i }); });
  const demi = (W - G - 14) / n / 2, ligne = l.map((x, i) => `${f(X(i))},${f(Y(x.moi))}`).join(' ');
  const ans = l.map((x, i) => ({ x, i })).filter(({ x, i }) => (i === 0 || l[i - 1].age !== x.age) && (x.age - l[0].age) % Math.max(1, Math.ceil((l[l.length - 1].age - l[0].age + 1) / 6)) === 0);
  return `<svg class="courbe" viewBox="0 0 ${W} ${H}" role="img" aria-label="Ton niveau, de ${l[0].moi} au premier combat à ${l[l.length - 1].moi} au dernier">
    ${bandes.map((b) => { const x0 = Math.max(G, X(b.de) - demi), x1 = Math.min(W, X(b.a) + demi); return `<rect x="${f(x0)}" y="4" width="${f(Math.max(1, x1 - x0))}" height="${H - B - 4}" fill="${ORGS[b.org].couleur}" opacity=".2"/><rect x="${f(x0)}" y="${H - B}" width="${f(Math.max(1, x1 - x0 - 1))}" height="4" fill="${ORGS[b.org].couleur}"/>`; }).join('')}
    ${Array.from({ length: Math.round((max - min) / pas) + 1 }, (_, i) => min + i * pas).map((v) => `<path d="M${G} ${f(Y(v))}H${W}" class="grille-l"/><text x="${G - 5}" y="${f(Y(v) + 4)}" text-anchor="end">${v}</text>`).join('')}
    ${ans.map(({ x, i }) => `<text x="${f(Math.min(W - 14, Math.max(G + 8, X(i))))}" y="${H - 3}" text-anchor="middle">${x.age} ans</text>`).join('')}
    <polyline class="ombre" points="${ligne}"/><polyline points="${ligne}"/>
    ${l.map((x, i) => `<circle cx="${f(X(i))}" cy="${f(Y(x.niveau))}" r="${l.length > 40 ? 2.6 : 3.4}" class="${x.issue === 'V' ? 'v' : 'd'}"/>${x.titre && x.issue === 'V' && !(l[i - 1]?.titre && l[i - 1].issue === 'V' && l[i - 1].org === x.org) ? `<path d="M${f(X(i))} ${f(Y(x.niveau) - 9)}l7 9-7 9-7-9z" class="t"/>` : ''}`).join('')}</svg>
    <p class="cle"><span><i class="m"></i>Toi</span><span><i class="ok"></i>Battu</span><span><i class="l"></i>Il t’a battu</span><span><i class="t"></i>Ceinture</span></p>`;
}
const paire = (l: [string, string | number][]): string => `<ul class="paires">${l.map(([a, b]) => `<li><small>${a}</small><b>${b}</b></li>`).join('')}</ul>`;
export function chiffresCarriere(p: Partie): string {
  const v = p.carriere.filter((l) => l.issue === 'V'), par = (m: string): number => v.filter((l) => l.methode.includes(m)).length, t = p.totaux, am = p.carriere.slice(0, p.carriere.length - pro(p).length);
  return paire([
    ['Victoires par KO', par('KO')], ['Par soumission', par('Soumission')], ['Aux points', par('Décision')], ['Meilleure série', t.serie],
    ['Coups touchés', `${nb(t.touches)}`], ['Précision', t.lances ? `${Math.round((100 * t.touches) / t.lances)} %` : '—'], ['Knockdowns', t.knockdowns], ['Amenées au sol', t.amenees],
    ['Défenses de ceinture', t.defenses], ['Gains', argent(t.gains)], ...(pro(p).length ? [['En amateur', `${am.filter((l) => l.issue === 'V').length}-${am.filter((l) => l.issue === 'D').length}`] as [string, string]] : []),
  ]);
}
/** Chaque combat, du plus récent au plus ancien : qui c'était, son palmarès, son niveau face au tien. */
export const histoire = (p: Partie): string => `<ul class="histo">${[...p.carriere].reverse().map((x: Ligne) => `<li><i class="octr ${x.issue === 'V' ? 'v' : 'd'}">${x.issue}</i><span><b>${esc(x.identite.nom)} <em>${x.v}-${x.d}</em></b><small>${esc(x.identite.surnom)}</small><small>${x.methode}${x.methode.startsWith('D') ? '' : `, round ${x.round}`}</small><small style="color:${ORGS[x.org].couleur}">${orgLigne(p, x).nom}</small></span>${x.titre ? ico('ceinture', 24) : ''}<span class="nvx"><b class="m">${x.moi}</b><b class="l">${x.niveau}</b></span></li>`).join('')}</ul>`;
export const listeSucces = (gagnes: readonly string[]): string => `<ul class="succes">${SUCCES.map((s) => { const c = carteDe(s.id); return `<li class="${gagnes.includes(s.id) ? 'on' : ''}">${ico('ko', 20)}<span><b>${s.nom}</b><small>${s.texte}</small>${c ? `<small class="ouvre-c" style="--k:${RARETES[c.rar].couleur}">${c.nom}</small>` : ''}</span></li>`; }).join('')}</ul>`;
/** La gloire d'une carrière : son titre, et ce qu'il manque pour le suivant. */
export function jaugeGloire(n: number): string {
  const suivant = GLOIRES.find(([x]) => x > n), bas = [...GLOIRES].reverse().find(([x]) => x <= n)![0];
  return `<div class="jauge arrive"><small>Gloire : ${titreGloire(n)}</small><span><i style="width:${suivant ? (100 * (n - bas)) / (suivant[0] - bas) : 100}%"></i></span><b>${nb(n)}${suivant ? `/${nb(suivant[0])}` : ''}</b>${suivant ? `<em>Ensuite : ${suivant[1]}</em>` : ''}</div>`;
}

export const resume = (p: Partie): string => `${bilan(p)}, ${titreGloire(p.gloire).toLowerCase()}, ${nb(p.gloire)} de gloire`;

export function ecranFin(p: Partie, record: boolean, neufs: readonly Succes[], nouvelle: () => void): void {
  const z = app(), gagnes = p.carriere.filter((l) => l.issue === 'V').sort((a, b) => b.niveau - a.niveau), belle = gagnes[0], haute = Math.max(...p.carriere.map((l) => l.org), 0), [v, d] = palmares(p);
  const total = reglages.succes.length, ouverts = DEPARTS.filter((x) => x.succes <= total && x.succes > total - neufs.length && x.succes > 0), prochain = DEPARTS.find((x) => x.succes > total);
  const cellule = (t: string, x: string | number): string => `<span><small>${t}</small><b>${x}</b></span>`;
  // Comment l'histoire finit : le dernier combat, gagné ou perdu, ou la série de trop.
  const der = p.carriere[p.carriere.length - 1], sortie = !der || !pro(p).length ? '' : defaitesDeSuite(p) >= DEFAITES_FIN ? `${DEFAITES_FIN} défaites de suite : plus personne ne t’appelle` : der.issue === 'V' ? `Tu pars sur une victoire contre ${esc(der.identite.nom)}` : `Battu par ${esc(der.identite.nom)} pour ton dernier combat`;
  const titre = p.ceintures.length ? `Champion ${ORGS[Math.max(...p.ceintures)].nom}` : haute ? `Jusqu’au ${ORGS[haute].nom}` : 'Resté amateur';
  z.className = 'fin';
  z.innerHTML = `${entete('Fin de carrière', null)}<div class="corps">
    <div class="verdict"><div class="verdict-i"><span class="v-titre">${titreGloire(p.gloire)}</span><strong class="v-nom" style="${taille(p.identite.nom, 74, largeur() - 60)}">${esc(p.identite.nom)}</strong><em class="v-sur">« ${esc(p.identite.surnom)} »</em><span class="v-com"><b>${v}-${d}</b>${titre}</span>${frise(p)}</div></div>
    ${sortie ? `<div class="suite ${der.issue === 'V' ? 'v' : ''}" style="${taille(sortie, 26, largeur() * 1.7)}">${sortie}</div>` : ''}
    ${record ? `<div class="suite or">${ico('ko', 26)}Ta meilleure carrière</div>` : ''}
    <div class="bilans arrive">${cellule('Âge', `${age(p)} ans`)}${cellule('Combats', victoires(p) + defaites(p))}${cellule('Niveau max', p.niveauMax)}${cellule('Ceintures', p.ceintures.length)}</div>
    ${jaugeGloire(p.gloire)}
    ${neufs.length ? bloc(`<ul class="succes">${neufs.map((s) => `<li class="on neuf">${ico('ko', 22)}<span><b>${s.nom}</b><small>${s.texte}</small></span>${carteDe(s.id) ? mini({ id: carteDe(s.id)!.id, niv: 1 }) : ''}</li>`).join('')}</ul>${ouverts.map((x) => `<p class="gain">${ico('de', 30, '#F0B220')}<span><small>Nouveau départ</small><b>${x.nom}</b>${x.texte}</span></p>`).join('')}`, { titre: 'Succès gagnés', ment: `${total} sur ${SUCCES.length}`, cls: 'dore' }) : ''}
    ${prochain ? `<div class="jauge arrive"><small>Prochain départ : ${prochain.nom}</small><span><i style="width:${(100 * total) / prochain.succes}%"></i></span><b>${total}/${prochain.succes} succès</b></div>` : ''}
    ${p.carriere.length ? bloc(courbe(p), { titre: 'Ta courbe' }) : ''}
    ${p.ceintures.length ? bloc(ceintures(p), { titre: 'Ceintures', ment: `${p.ceintures.length} sur ${ORGS.length}` }) : ''}
    ${belle ? bloc(`<div class="belle">${badge(belle.niveau, 'lui', 50)}<span><strong>${esc(belle.identite.nom)}</strong><small>« ${esc(belle.identite.surnom)} », ${belle.v}-${belle.d}</small><small>${belle.methode}, ${orgLigne(p, belle).nom}. Tu étais niveau ${belle.moi}.</small></span></div>`, { titre: 'Ta plus belle victoire' }) : ''}
    ${p.carriere.length ? bloc(chiffresCarriere(p), { titre: 'Stats' }) + bloc(histoire(p), { titre: 'Palmarès' }) : ''}
    </div><div class="action">${bouton(`Nouvelle carrière ${ico('fleche', 20)}`, 'data-a="nouvelle"', 'jaune')}</div>`;
  arrivee(z);
  claquer($('.verdict', z), 1.3);
  $$('.neuf', z).forEach((e, k) => { anime(e, [{ transform: 'scale(1.5)', opacity: 0 }, { transform: 'none', opacity: 1 }], 340, 'ease-in', 500 + Math.min(k, 8) * 110); if (k < 6) jouerSon('progres', 0.6 + k * 0.11, 0.7); });
  if (neufs.length || record) setTimeout(() => confettis(110), 700);
  ecouter(z, (a) => { if (a === 'nouvelle') nouvelle(); });
}
