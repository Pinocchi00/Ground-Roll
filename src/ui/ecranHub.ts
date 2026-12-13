import { MODELES, NIV_MAX, modele, type Carte } from '../core/cartes.ts';
import { DEFAITES_FIN, DEFAITES_RENVOI, niveau, PLACES, RANG_TITRE, STATS, style, VICTOIRES_AMATEUR } from '../core/donnees.ts';
import {
  age, bourseDe, CAISSES, chancesContre, choisirAdversaire, COACH_MAX, declin, defaitesDeSuite, derniers, equiper, menaceRenvoi, orgDe, ouvrirCaisse, payerCoach, prixCaisse, prixCoach, prixVente,
  raccrocher, ranger, rounds, vendre, type Adversaire, type Partie,
} from '../core/partie.ts';
import {
  $, $$, anime, app, argent, arrivee, badge, bilan, bloc, bouton, carte, claquer, confettis, ecouter, entete, esc, extremes, fenetre, largeur, marques, nb, pips, pourcent, rebond, taille, tailleTitre, texteRang, vibrer,
} from './commun.ts';
import { ceintures } from './ecransCarriere.ts';
import { ico, tuile, type Icone } from './icones.ts';
import { jouerSon } from './sons.ts';
import { Barres } from './barres.ts';
import { Roue } from './roue.ts';

type Onglet = 'combat' | 'fiche' | 'cartes' | 'salle';
const ONGLETS: readonly [Onglet, string][] = [['combat', 'Combat'], ['fiche', 'Fiche'], ['cartes', 'Cartes'], ['salle', 'Salle']];

/** Combien de chances, en un mot que l'on comprend sans calculer. */
export const cote = (c: number): [string, string] => (c >= 0.66 ? ['Favori', 'v'] : c >= 0.45 ? ['Serré', ''] : ['Outsider', 'd']);
const ENJEUX = { normal: '', titre: 'Ceinture', defense: 'Défense', preavis: 'Bourse ×2', revanche: 'Revanche' } as const;
const REGLES = { normal: '', titre: 'Ceinture en jeu', defense: 'Ta ceinture est en jeu', preavis: 'Au pied levé : bourse double, une relance de moins', revanche: 'Revanche : bourse +50\u00a0%' } as const;

export function ecranHub(p: Partie, sauver: () => void, jouer: () => void): void {
  let onglet = 'combat' as Onglet, choix = 0, vu: Onglet = onglet;
  // Les chances se recalculent à chaque changement de carte : on les garde tant que rien ne bouge.
  const memo = new Map<string, number>();
  const chance = (a: Adversaire): number => {
    const cle = `${a.identite.nom}${a.rang}${p.main.map((c) => c.id + c.niv).join()}`;
    if (!memo.has(cle)) memo.set(cle, chancesContre(p, a));
    return memo.get(cle)!;
  };
  const zone = app();
  zone.className = 'hub';
  zone.innerHTML = `${entete('', p.argent)}<div class="corps"></div><div class="action">${bouton(`Préparer le combat ${ico('fleche', 20)}`, 'data-a="partir"', 'jaune')}</div><nav class="barre">${ONGLETS.map(([id, nom]) => `<button data-a="onglet" data-o="${id}">${ico(id as Icone, 26, 'var(--tb)')}<span>${nom}</span><i class="octr"></i></button>`).join('')}</nav>`;
  const corps = $('.corps', zone), face = new Barres();

  function peindre(anim = false): void {
    const h1 = $('h1', zone), nom = onglet === 'combat' ? orgDe(p).nom : ONGLETS.find((o) => o[0] === onglet)![1];
    h1.textContent = nom;
    h1.style.cssText = tailleTitre(nom, p.argent);
    $('[data-argent]', zone).textContent = argent(p.argent);
    $$('.barre button', zone).forEach((b) => {
      const id = b.dataset.o as Onglet;
      b.classList.toggle('on', id === onglet);
      if (id === onglet) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
      b.classList.toggle('appel', id === 'salle' ? STATS.some((_, i) => { const x = prixCoach(p, i); return x !== null && x <= p.argent; }) || p.argent >= prixCaisse(p, 0) : id === 'cartes' && p.main.length < PLACES && p.reserve.length > 0);
    });
    $('.action', zone).hidden = onglet !== 'combat';
    const defile = corps.scrollTop;
    corps.innerHTML = { combat: vueCombat, fiche: vueFiche, cartes: vueCartes, salle: vueSalle }[onglet]();
    corps.scrollTop = onglet === vu ? defile : 0;
    vu = onglet;
    if (onglet === 'fiche') $('.trou', corps).append(new Roue(p.stats, null).el);
    if (onglet === 'combat') { $('.face', corps).append(face.el); comparer(); }
    if (anim) arrivee(zone);
  }
  const moiBandeau = (): string => `<div class="moi-b arrive">${badge(niveau(p.stats), 'moi', 46)}<div><strong style="${taille(p.identite.nom, 36, largeur() - 200)}">${esc(p.identite.nom)}</strong><span><b>${bilan(p)}</b>${marques(derniers(p))}</span></div><span class="moi-r">${p.champion ? `${ico('ceinture', 34, '#F0B220')}Champion` : p.etage ? `<b>${texteRang(p.rang)}</b>${age(p)} ans` : `<b>Amateur</b>${age(p)} ans`}</span></div>`;

  // ---- Combat ----
  /** Le chemin : où tu en es, et ce qu'il y a au bout. */
  function chemin(): string {
    if (p.etage === 0) return `<div class="chemin arrive"><span class="ch-l n4">${Array.from({ length: VICTOIRES_AMATEUR }, (_, i) => `<i class="octr ${i < p.victoiresEtage ? 'fait' : i === p.victoiresEtage ? 'ici' : ''}">${i + 1}</i>`).join('')}<em>Contrat pro</em></span><small>${VICTOIRES_AMATEUR} victoires et deux organisations t’appellent</small></div>`;
    if (p.champion) return `<div class="chemin arrive"><small>${p.defenses ? `${p.defenses} défense${p.defenses > 1 ? 's' : ''} de ceinture` : 'La ceinture est à toi. Garde-la.'}</small></div>`;
    return `<div class="chemin arrive"><span class="ch-l" role="img" aria-label="Ton rang : ${texteRang(p.rang)}">${Array.from({ length: 10 }, (_, i) => 10 - i).map((r) => `<i class="octr ${r === p.rang ? 'ici' : r > p.rang ? 'fait' : ''} ${r <= RANG_TITRE ? 'haut' : ''}">${r}</i>`).join('')}<i class="or">${ico('ceinture', 24, '#F0B220')}</i></span><small>${p.rang <= RANG_TITRE ? (defaitesDeSuite(p) ? 'Gagne un combat et la ceinture s’ouvre' : 'Tu peux combattre pour la ceinture') : `Le top ${RANG_TITRE} ouvre la ceinture`}</small></div>`;
  }
  function alerte(): string {
    const d = defaitesDeSuite(p), vieux = declin(p), l: string[] = [];
    if (d === DEFAITES_FIN - 1) l.push(`<div class="alerte">${d} défaites de suite. Encore une et c’est fini.</div>`);
    else if (menaceRenvoi(p)) l.push(`<div class="alerte">${d} défaites de suite. À ${DEFAITES_RENVOI}, ${esc(orgDe(p).nom)} te lâche.</div>`);
    if (vieux) l.push(`<div class="alerte age"><span>${age(p)} ans : −${vieux} points à chaque camp</span><button data-a="raccrocher">Raccrocher</button></div>`);
    return l.join('');
  }
  function vueCombat(): string {
    const regle = orgDe(p).texteRegle;
    return `${moiBandeau()}${alerte()}${chemin()}
      <div class="trio">${p.offres.map((a, i) => offre(a, i)).join('')}</div>
      <div class="face"><p class="face-t"></p></div>
      ${regle ? `<p class="regle">${esc(orgDe(p).nom)} : ${regle.charAt(0).toLowerCase()}${regle.slice(1)}</p>` : ''}`;
  }
  /** Un adversaire est une carte : son niveau, son bilan, tes chances, ce qu'il rapporte. */
  function offre(a: Adversaire, i: number): string {
    const c = chance(a), [mot, ton] = cote(c), or = a.genre === 'titre' || a.genre === 'defense', [f, d] = extremes(a.stats), id = a.identite;
    return `<button class="adv  ${or ? 'or' : ''} ${i === choix ? 'on' : ''}" data-a="choisir" data-i="${i}" aria-pressed="${i === choix}" aria-label="${esc(id.prenom)} ${esc(id.nom)}, niveau ${niveau(a.stats)}, ${a.v} victoires et ${a.d} défaites, tes chances ${pourcent(c)}, bourse ${argent(bourseDe(p, a))}"><span class="adv-i">
      <span class="adv-h">${ENJEUX[a.genre] ? `<em>${ENJEUX[a.genre]}</em>` : `<em class="rg">${p.etage ? texteRang(a.rang) : style(id.style).nom}</em>`}${badge(niveau(a.stats), 'lui', 50)}</span>
      <strong style="${taille(id.nom, 27, largeur() / 3 - 22)}">${esc(id.nom)}</strong>
      <span class="adv-p"><b>${a.v}-${a.d}</b>${marques(a.derniers.slice(0, 4))}</span>
      <span class="adv-f"><span>${tuile(f, 28)}<small>Fort</small></span><span>${tuile(d, 28)}<small>Faible</small></span></span>
      <span class="adv-c ${ton}"><b>${pourcent(c)}</b><small>${mot}</small></span>
      <span class="adv-e">${argent(bourseDe(p, a))}</span></span></button>`;
  }
  /** Toi contre lui, statistique par statistique. */
  function comparer(): void {
    const a = p.offres[choix], id = a.identite, fins = [a.ko ? `${a.ko} KO` : '', a.sou ? `${a.sou} soumission${a.sou > 1 ? 's' : ''}` : ''].filter(Boolean).join(', ');
    $('.face-t', corps).innerHTML = `<b>${esc(id.prenom)} « ${esc(id.surnom)} »</b> ${REGLES[a.genre] ? `<em>${REGLES[a.genre]}</em>` : `${style(id.style).nom}, ${rounds(p, a)} rounds${fins ? `, ${fins}` : ''}`}${a.cartes.length ? `<br>Sa carte : <b>${modele(a.cartes[0].id).nom}</b>` : ''}`;
    face.montrer(p.stats, a.stats);
  }

  // ---- Fiche ----
  function vueFiche(): string {
    const l = [...p.carriere].reverse();
    return `${moiBandeau()}
      <div class="trou seul arrive"></div>
      ${bloc(`<ul class="roles">${STATS.map((s, i) => `<li>${tuile(i, 34)}<span><b>${s.nom}</b><small>${s.role}</small></span></li>`).join('')}</ul>`, { titre: 'À quoi elles servent' })}
      ${bloc(p.ceintures.length ? ceintures(p) : '<p class="vide">Entre dans les trois premiers, puis bats le champion.</p>', { titre: 'Ceintures', ment: `${p.ceintures.length} sur 8` })}
      ${bloc(l.length ? `<ul class="histo">${l.map((x) => `<li><i class="octr ${x.issue === 'V' ? 'v' : 'd'}">${x.issue}</i><span><b>${esc(x.nom)}</b><small>${x.methode}${x.methode.startsWith('D') ? '' : `, round ${x.round}`} · ${x.org}</small></span>${x.titre ? ico('ceinture', 24) : ''}<em>Niv ${x.niveau}</em></li>`).join('')}</ul>` : '<p class="vide">Ton premier combat t’attend.</p>', { titre: 'Combats', ment: l.length ? String(l.length) : '' })}`;
  }

  // ---- Cartes ----
  function vueCartes(): string {
    const vides = Array.from({ length: PLACES - p.main.length }, () => '<div class="carte  libre"><span class="carte-i">Place libre</span></div>').join('');
    return `<div class="tt"><h2>Dans ton coin</h2><span>${p.main.length} sur ${PLACES}, actives</span></div><div class="grille arrive">${p.main.map((c, i) => carte(c, { attr: `data-a="carte" data-z="main" data-i="${i}"` })).join('')}${vides}</div>
      <div class="tt"><h2>De côté</h2><span>${p.reserve.length ? 'Sans effet' : ''}</span></div>${p.reserve.length ? `<div class="grille arrive">${p.reserve.map((c, i) => carte(c, { attr: `data-a="carte" data-z="reserve" data-i="${i}"` })).join('')}</div>` : `<p class="sous">${p.main.length ? 'Au-delà de cinq, tes cartes attendent ici.' : 'Gagne un combat : tu choisis une carte parmi trois.'}</p>`}`;
  }
  function voirCarte(z: 'main' | 'reserve', i: number): void {
    const c: Carte = p[z][i];
    const f = fenetre(`<div class="vc">${carte(c)}<div class="vc-a"><p>${c.niv < NIV_MAX ? 'La même carte une deuxième fois monte d’un niveau.' : 'Niveau maximum.'}</p>
      ${z === 'main' ? bouton('Mettre de côté', 'data-v="ranger"')
        : `${p.main.length < PLACES ? bouton('Mettre dans ton coin', 'data-v="mettre"', 'jaune') : `<p><b>À la place de</b></p>${p.main.map((m, k) => bouton(modele(m.id).nom, `data-v="echanger" data-k="${k}"`, 'petit')).join('')}`}${bouton(`Vendre ${argent(prixVente(c))}`, 'data-v="vendre"')}`}
      ${bouton('Fermer', 'data-v="fermer"')}</div></div>`);
    f.el.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-v]');
      if (!b) return;
      const v = b.dataset.v;
      if (v === 'ranger') ranger(p, i);
      if (v === 'mettre') equiper(p, i, PLACES);
      if (v === 'echanger') equiper(p, i, Number(b.dataset.k));
      if (v === 'vendre') vendre(p, i);
      f.fermer();
      if (v !== 'fermer') { sauver(); peindre(); }
    });
  }

  // ---- Salle ----
  function vueSalle(): string {
    const prix = (n: number, attr: string, nom: string): string => `<button class="btn petit" ${attr} ${p.argent < n ? 'disabled' : ''} aria-label="${nom}, ${argent(n)}"><span>${argent(n)}</span></button>`;
    return `<div class="tt"><h2>Caisses</h2><button data-a="taux">Les taux</button></div>
      <div class="caisses arrive">${CAISSES.map((c, i) => `<button class="caisse  c${i}" data-a="caisse" data-i="${i}" ${p.argent < prixCaisse(p, i) ? 'disabled' : ''}><span>${ico('cartes', 54, 'var(--k)')}<b>${c.nom.replace('Caisse ', '').replace(/^d\S+ /, '')}</b><small>${c.texte}</small><em>${argent(prixCaisse(p, i))}</em></span></button>`).join('')}</div>
      ${bloc(`<ul class="lignes">${STATS.map((s, i) => { const x = prixCoach(p, i); return `<li>${tuile(i, 42)}<span><b>${s.nom}</b>${pips(p.coachs[i], COACH_MAX)}<small>${p.coachs[i] ? `+${p.coachs[i]} quand un dé ${s.nom} sort` : s.role}</small></span>${x === null ? '<em>Maximum</em>' : prix(x, `data-a="coach" data-i="${i}"`, `Entraîneur ${s.nom}`)}</li>`; }).join('')}</ul>`, { titre: 'Entraîneurs', ment: '+1 point par niveau' })}`;
  }
  function ouvrir(i: number): void {
    const avant = new Map([...p.main, ...p.reserve].map((c) => [c.id, c.niv]));
    const l = ouvrirCaisse(p, i);
    if (!l) return;
    sauver();
    const f = fenetre(`<div class="ouv"><h2>${CAISSES[i].nom}</h2><div class="ouv-c n${l.length}">${l.map(({ id, ajout }) => {
      const c = [...p.main, ...p.reserve].find((x) => x.id === id)!;
      return carte(c, { tag: ajout === 'niveau' ? `Niveau ${avant.get(id)} → ${c.niv}` : ajout === 'main' ? 'Dans ton coin' : 'De côté' });
    }).join('')}</div>${bouton('Continuer', 'data-v', 'jaune')}</div>`, () => peindre());
    f.el.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('[data-v]')) f.fermer(); });
    $$('.carte', f.el).forEach((c, k) => {
      const or = c.classList.contains('r2'), duree = or ? 1000 : 560, retard = 120 + k * 300;
      anime(c, [{ transform: 'translateY(70px) rotateY(540deg) scale(.5)', opacity: 0 }, { transform: 'rotateY(90deg) scale(1.12)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }], duree, 'cubic-bezier(.2,.9,.2,1)', retard);
      jouerSon('carte', (retard + duree * 0.6) / 1000);
      if (or) setTimeout(() => { if (c.isConnected) { jouerSon('legendaire'); confettis(); vibrer([30, 40, 80]); } }, retard + duree * 0.75);
    });
  }
  function voirTaux(): void {
    const f = fenetre(`<h2>Les taux</h2><table class="taux"><tr><th></th><th>Commune</th><th>Rare</th><th>Légendaire</th></tr>${CAISSES.map((c) => `<tr><th>${c.nom}</th>${c.poids.map((x) => `<td>${x} %</td>`).join('')}</tr>`).join('')}</table>
      <p>Par carte tirée, sur ${MODELES.length} cartes. La caisse du champion contient toujours une légendaire, tant qu’il en reste à monter de niveau. Une carte au niveau maximum ne sort plus.</p>${bouton('Fermer', 'data-v', 'jaune')}`);
    f.el.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('[data-v]')) f.fermer(); });
  }
  function demanderRetraite(): void {
    const f = fenetre(`<h2>Raccrocher</h2><p>Ta carrière s’arrête ici, sur ${nb(p.carriere.length)} combats. Tu ne pourras pas revenir.</p>${bouton('Continuer à combattre', 'data-v="non"', 'jaune')}${bouton('Raccrocher les gants', 'data-v="oui"')}`);
    f.el.addEventListener('click', (e) => {
      const v = (e.target as HTMLElement).closest<HTMLElement>('[data-v]')?.dataset.v;
      if (!v) return;
      f.fermer();
      if (v === 'oui') { raccrocher(p); sauver(); jouer(); }
    });
  }

  ecouter(zone, (a, el) => {
    const i = Number(el.dataset.i);
    if (a === 'onglet') {
      if (onglet === el.dataset.o) return;
      const sens = ONGLETS.findIndex((o) => o[0] === el.dataset.o) > ONGLETS.findIndex((o) => o[0] === onglet) ? 70 : -70;
      onglet = el.dataset.o as Onglet;
      peindre();
      rebond($('.ico', el), 1.4);
      anime(corps, [{ transform: `translateX(${sens}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], 260);
    } else if (a === 'choisir') {
      if (i === choix) return;
      choix = i;
      $$('.adv', corps).forEach((x, k) => { x.classList.toggle('on', k === i); x.setAttribute('aria-pressed', String(k === i)); });
      rebond(el, 1.07);
      comparer();
    } else if (a === 'partir') { choisirAdversaire(p, choix); sauver(); jouer(); }
    else if (a === 'carte') voirCarte(el.dataset.z as 'main' | 'reserve', i);
    else if (a === 'coach' && payerCoach(p, i)) { sauver(); peindre(); const li = $$('.lignes li', corps)[i]; rebond($('.tuile', li), 1.6); claquer($('.pips', li), 1.8); vibrer(20); }
    else if (a === 'caisse') ouvrir(i);
    else if (a === 'taux') voirTaux();
    else if (a === 'raccrocher') demanderRetraite();
  });
  peindre(true);
}
