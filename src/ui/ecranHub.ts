import { POINTS_COACH } from '../core/camp.ts';
import { MODELES, pleine, RARETES, rarete as rareteCarte, type Carte, type Rarete } from '../core/cartes.ts';
import { ETAPES_COURSE, etapeCourse, gardienImpose, championImpose, labelBoss, prochainGardien } from '../core/course.ts';
import { AGE_FIN, DEFAITES_COURSE, DEFAITES_FIN, DEFAITES_RENVOI, ETAPE_SECRETE, NB_DES, niveau, ORGS, orgParIndice, PLACES, STATS, style, VICTOIRES_AMATEUR } from '../core/donnees.ts';
import {
  age, bourseDe, butinMin, choisirAdversaire, classement, COACH_MAX, declin, defaitesDeSuite, dernierCombat, derniers, equiper, menaceRenvoi, monNiveau, NB_COACHS, nbDes, nbRelances, niveauDe, orgDe, ouvrirPack, pack, PACKS,
  COACH_GESTES, evoluer, gesteCoach, packTenable, payerCoach, poidsPack, prendreCarte, prixCoach, prixEvolution, prixPack, prixReserve, prixVente, pro, raccrocher, ranger, rangApres, rangTitre, renvoyerCoach, rounds, statsVues, titreOuvert, vendre, vendreReserve, type Adversaire, type Pack, type Partie, type Rival,
} from '../core/partie.ts';
import {
  $, $$, anime, app, argent, arrivee, badge, bilan, bloc, bouton, carte, claquer, ecouter, effet, entete, esc, fenetre, largeur, marques, nb, passif, pourcent, rarete, rebond, taille, tailleTitre, texteRang, vibrer,
} from './commun.ts';
import { Barres } from './barres.ts';
import { calculerCote, coteConnue } from './cotes.ts';
import { ceintures, chiffresCarriere, courbe, histoire, listeSucces } from './ecransCarriere.ts';
import { ico, icoStat, tuile, type Icone } from './icones.ts';
import { reglages } from './reglages.ts';
import { Roue } from './roue.ts';
import { ouvrirSachet } from './ouverture.ts';

type Onglet = 'combat' | 'salle' | 'cartes' | 'fiche';
const ONGLETS: readonly [Onglet, string][] = [['combat', 'Combat'], ['salle', 'Salle'], ['cartes', 'Cartes'], ['fiche', 'Fiche']];

/** Combien de chances, en un mot que l'on comprend sans calculer. */
export const cote = (c: number): [string, string] => (c >= 0.62 ? ['Favori', 'v'] : c >= 0.42 ? ['Serré', ''] : ['Outsider', 'd']);
/** Ce qu'on voit sur chaque pack : une enseigne pour les familles, une icône pour les autres. */
const SCEAUX: Record<string, number | Icone> = { club: 'salle', pro: 'combat', champion: 'ceinture', frappe: 0, sol: 4, physique: 6, camp: 'de', affaires: 'piece', mystere: 'mystere', mythe: 'flamme', pantheon: 'ceinture' };
export const ENJEUX = { normal: '', gardien: 'Gardien', titre: 'Ceinture', defense: 'Défense', principal: 'Combat principal', revanche: 'Revanche' } as const;

export function ecranHub(p: Partie, sauver: () => void, jouer: () => void): void {
  let onglet = 'combat' as Onglet, choix = 0, vu: Onglet = onglet;
  const zone = app();
  zone.className = 'hub';
  zone.innerHTML = `${entete('', p.argent, true)}<div class="corps"></div><div class="action">${bouton(`Préparer le combat ${ico('fleche', 20)}`, 'data-a="partir"', 'jaune')}</div><nav class="barre">${ONGLETS.map(([id, nom]) => `<button data-a="onglet" data-o="${id}">${ico(id as Icone, 26, 'var(--tb)')}<span>${nom}</span><i></i></button>`).join('')}</nav>`;
  const corps = $('.corps', zone), face = new Barres();

  /** Ce que ton argent peut payer tout de suite. */
  const achats = (): number => STATS.filter((_, i) => { const x = prixCoach(p, i); return x !== null && x <= p.argent; }).length + [...PACKS.map((x) => x.id), ...p.rayon].filter((x) => prixPack(p, x) <= p.argent).length;
  function peindre(anim = false): void {
    const h1 = $('h1', zone), nom = onglet === 'combat' ? orgDe(p).nom : ONGLETS.find((o) => o[0] === onglet)![1], n = achats();
    h1.textContent = nom;
    h1.style.cssText = tailleTitre(nom, p.argent);
    $('[data-argent]', zone).textContent = argent(p.argent);
    $$('.barre button', zone).forEach((b) => {
      const id = b.dataset.o as Onglet, i = $('i', b);
      b.classList.toggle('on', id === onglet);
      if (id === onglet) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
      const appel = id === 'salle' ? n : id === 'cartes' && p.main.length < PLACES ? p.reserve.length : 0;
      b.classList.toggle('appel', appel > 0);
      i.textContent = appel ? String(appel) : '';
    });
    const actionBtn = $('.action', zone);
    actionBtn.hidden = onglet !== 'combat';
    if (onglet === 'combat') {
      const seul = p.mode === 'course' && p.offres.length === 1 ? p.offres[0] : null;
      const lib = seul ? (seul.genre === 'titre' ? 'Défier le champion' : 'Défier le gardien') : 'Préparer le combat';
      actionBtn.innerHTML = bouton(`${lib} ${ico('fleche', 20)}`, 'data-a="partir"', 'jaune');
    }
    const defile = corps.scrollTop;
    corps.innerHTML = { combat: vueCombat, salle: vueSalle, cartes: vueCartes, fiche: vueFiche }[onglet]();
    corps.scrollTop = onglet === vu ? defile : 0;
    vu = onglet;
    if (onglet === 'fiche') $('.trou', corps).append(new Roue(statsVues(p), null, monNiveau(p)).el);
    if (onglet === 'combat') { $('.face', corps).append(face.el); comparer(); coter(); if (anim && $('.boss-carte', corps)) claquer($('.boss-carte', corps), 1.07); }
    if (anim) arrivee(zone);
  }
  const moiBandeau = (): string => {
    if (p.mode === 'course') {
      const c = p.course!, tailleOrg = etapeCourse(c.etape).taille, def = defaitesDeSuite(p);
      const vies = `<span class="vies ${def === DEFAITES_COURSE - 1 ? 'danger' : ''}" aria-label="${def} défaite${def > 1 ? 's' : ''} de suite sur ${DEFAITES_COURSE}">${Array.from({ length: DEFAITES_COURSE }, (_, i) => `<i class="octr ${i < def ? 'd' : ''}"></i>`).join('')}</span>`;
      return `<div class="moi-b arrive">${badge(monNiveau(p), 'moi', 46)}<div><strong style="${taille(p.identite.nom, 34, largeur() - 200)}">${esc(p.identite.nom)}</strong><span><b>${bilan(p)}</b>${marques(derniers(p))}</span></div><span class="moi-r"><b>${texteRang(p.rang, true)}<small>/${tailleOrg}</small></b>${vies}</span></div>`;
    }
    return `<div class="moi-b arrive">${badge(monNiveau(p), 'moi', 46)}<div><strong style="${taille(p.identite.nom, 34, largeur() - 200)}">${esc(p.identite.nom)}</strong><span><b>${bilan(p)}</b>${marques(derniers(p))}</span></div><span class="moi-r"><b>${p.champion ? 'Champion' : p.org ? texteRang(p.rang) : pro(p).length ? 'Pro' : 'Amateur'}</b>${age(p)} ans</span></div>`;
  };

  /** Le fil des paliers en mode course : gardiens passés, zone actuelle et champion à venir. */
  function paliersCourse(): string {
    const c = p.course!, e = etapeCourse(c.etape), gActuel = prochainGardien(c), gBoss = gardienImpose(c), chBoss = championImpose(c);
    const etapes: { lib: string; etat: 'fait' | 'ici' | 'boss' | '' }[] = [];
    for (const g of e.paliers) {
      const fait = c.gardiens.includes(g);
      etapes.push({ lib: `G${g}`, etat: fait ? 'fait' : gBoss === g ? 'boss' : gActuel === g ? 'ici' : '' });
    }
    etapes.push({ lib: 'Top 5', etat: c.pretTitre ? 'fait' : gActuel === null ? 'ici' : '' });
    etapes.push({ lib: 'Titre', etat: chBoss ? 'boss' : '' });
    return `<div class="paliers arrive" aria-label="Paliers de l’organisation">${etapes.map((x) => `<span class="pal ${x.etat}">${x.lib}</span>`).join('')}</div>`;
  }

  // ---- Combat ----
  /** Deux portes : le classement, et ce que ton argent peut payer. */
  function portes(): string {
    const n = achats();
    const but = p.mode === 'course'
      ? (() => {
          const c = p.course!, g = gardienImpose(c);
          const sous = championImpose(c) ? 'Champion imposé !' : g !== null ? `Gardien top ${g} imposé !` : prochainGardien(c) !== null ? `Prochain mur : top ${prochainGardien(c)}` : '1 victoire → le titre';
          return `<b>Top ${etapeCourse(c.etape).taille}</b><small>${sous}</small>`;
        })()
      : p.org === 0 && pro(p).length ? '<b>Organisations</b><small>Gagne, et tu resignes</small>'
      : p.org === 0 ? `<span class="pas">${Array.from({ length: VICTOIRES_AMATEUR }, (_, i) => `<i class="octr ${i < p.victoiresOrg ? 'v' : ''}"></i>`).join('')}</span><small>${VICTOIRES_AMATEUR} victoires pour passer pro</small>`
      : p.champion ? `<b>Classement</b><small>${p.defenses ? `${p.defenses} défense${p.defenses > 1 ? 's' : ''}` : 'Ta ceinture'}</small>`
      : `<b>Classement</b><small>${titreOuvert(p) ? 'La ceinture est ouverte' : p.rang <= rangTitre(p) ? 'Gagne, et la ceinture s’ouvre' : `Ceinture : top ${rangTitre(p)}`}</small>`;
    return `<div class="portes arrive"><button data-a="classement">${ico('ceinture', 28)}<span>${but}</span></button><button data-a="onglet" data-o="salle" class="${n ? 'plein' : ''}">${ico('salle', 28, n ? '#F0B220' : '#0D0B0B')}<span><b>Salle</b><small>${n ? `${n} achat${n > 1 ? 's' : ''} possible${n > 1 ? 's' : ''}` : 'Entraîneurs et packs'}</small></span></button></div>`;
  }
  function alerte(): string {
    const d = defaitesDeSuite(p), l: string[] = [];
    if (p.mode === 'course') {
      if (d === DEFAITES_COURSE - 1) l.push(`<div class="alerte">${d} défaites de suite. Encore une et la course s’arrête.</div>`);
      return l.join('');
    }
    const vieux = declin(p);
    if (d === DEFAITES_FIN - 1) l.push(`<div class="alerte">${d} défaites de suite. Encore une et c’est fini.</div>`);
    else if (menaceRenvoi(p)) l.push(`<div class="alerte">${d} défaites de suite. À ${DEFAITES_RENVOI}, ${esc(orgDe(p).nom)} te lâche.</div>`);
    if (dernierCombat(p)) l.push(`<div class="alerte age">${AGE_FIN} ans bientôt. C’est ton dernier combat.</div>`);
    else if (vieux) l.push(`<div class="alerte age"><span>${age(p)} ans : −${vieux} points par combat</span><button data-a="raccrocher">Raccrocher</button></div>`);
    return l.join('');
  }
  /** Présentation dédiée d'un gardien ou d'un champion imposé en mode course. */
  function afficheBoss(a: Adversaire): string {
    const id = a.identite, titre = a.genre === 'titre', etiquette = labelBoss(a.rang, p.org);
    const fins = [a.ko ? `${a.ko} KO` : '', a.sou ? `${a.sou} soum.` : ''].filter(Boolean).join(' · ');
    return `<div class="boss-carte ${titre ? 'or' : 'gardien'} arrive"><div class="boss-i">
      <div class="boss-h"><em>${etiquette}</em><span>${rounds(p, a)} rounds · Passage obligatoire</span></div>
      <div class="boss-m">${badge(niveauDe(a), 'lui', 58)}<div><strong style="${taille(`${id.prenom} ${id.nom}`, 34, largeur() - 130)}">${esc(id.prenom)} ${esc(id.nom)}</strong><span class="boss-s">« ${esc(id.surnom)} » · ${esc(id.pays)}</span><span class="boss-p"><b>${a.v}-${a.d}</b>${fins ? `<small>${fins}</small>` : ''}${marques(a.derniers.slice(0, 5))}</span></div></div>
      <div class="boss-f"><span class="adv-c"><b>…</b><small></small></span>${rarete(butinMin(p, a.butin), '+')}<span class="boss-e">${argent(bourseDe(p, a))}</span></div>
    </div></div>`;
  }
  const vueCombat = (): string => `${moiBandeau()}${alerte()}${p.mode === 'course' ? paliersCourse() : ''}${portes()}
      ${p.mode === 'course' && p.offres.length === 1 ? afficheBoss(p.offres[0]) : `<div class="trio">${p.offres.map((a, i) => offre(a, i)).join('')}</div>`}
      <div class="face"><p class="face-t"></p></div>${orgDe(p).texte ? `<p class="regle"><b>${orgDe(p).nom}</b>${orgDe(p).texte}</p>` : ''}`;
  /** Un adversaire : qui il est, tes chances, et les trois choses qu'une victoire rapporte. */
  function offre(a: Adversaire, i: number): string {
    const course = p.mode === 'course', or = a.genre === 'titre' || a.genre === 'defense', id = a.identite, r = rangApres(p, a), place = largeur() / 3 - 24;
    const gain = course
      ? (a.genre === 'titre' ? 'Champion' : a.genre === 'gardien' ? `→ N°\u00a0${r}` : prochainGardien(p.course!) === null ? '→ Titre' : `N°\u00a0${p.rang} → ${r}`)
      : p.org === 0 && pro(p).length ? 'Un contrat' : p.org === 0 ? `Victoire ${p.victoiresOrg + 1}/${VICTOIRES_AMATEUR}` : a.genre === 'titre' ? 'Champion' : p.champion ? `Défense ${p.defenses + 1}` : r === p.rang ? texteRang(r) : p.rang > 15 ? `→ N°\u00a0${r}` : `N°\u00a0${p.rang} → ${r}`;
    return `<button class="adv ${or ? 'or' : ''} ${a.genre} ${i === choix ? 'on' : ''}" data-a="choisir" data-i="${i}" aria-pressed="${i === choix}" aria-label="${esc(id.prenom)} ${esc(id.nom)}, niveau ${niveauDe(a)}, ${a.v} victoires et ${a.d} défaites, bourse ${argent(bourseDe(p, a))}"><span class="adv-i">
      <span class="adv-h"><em>${ENJEUX[a.genre] || (p.org || course ? texteRang(a.rang, course) : style(id.style).nom)}</em>${badge(niveauDe(a), 'lui', 46)}</span>
      <strong style="${taille(id.nom, 26, place)}">${esc(id.nom)}</strong><span class="adv-s">${esc(id.surnom)}</span>
      <span class="adv-p"><b>${a.v}-${a.d}</b>${marques(a.derniers.slice(0, 3))}</span>
      <span class="adv-c"><b>…</b><small></small></span>
      <span class="adv-r">${gain}</span>${rarete(butinMin(p, a.butin), '+')}
      <span class="adv-e">${argent(bourseDe(p, a))}</span></span></button>`;
  }
  /** Tes chances contre chacun : écrites tout de suite si on les connaît, dès que le calcul finit sinon. */
  function coter(): void {
    $$('.adv-c', corps).forEach((el, i) => {
      const a = p.offres[i], su = coteConnue(p, a);
      const ecrire = (c: number): void => {
        const [mot, ton] = cote(c);
        el.className = `adv-c ${ton}`;
        el.innerHTML = `<b>${pourcent(c)}</b><small>${mot}</small>`;
      };
      if (su !== undefined) ecrire(su);
      else void calculerCote(p, a).then((c) => { if (el.isConnected) { ecrire(c); claquer($('b', el), 1.5); } });
    });
  }
  /** Toi contre lui, statistique par statistique. */
  function comparer(): void {
    const a = p.offres[choix] ?? p.offres[0], id = a.identite, fins = [a.ko ? `${a.ko} KO` : '', a.sou ? `${a.sou} soumission${a.sou > 1 ? 's' : ''}` : ''].filter(Boolean).join(', ');
    const enjeu = { normal: '', gardien: `${labelBoss(a.rang, p.org)}, 5 rounds`, titre: 'Sa ceinture est en jeu, 5 rounds', defense: 'Ta ceinture est en jeu, 5 rounds', principal: 'Combat principal, bourse +50 %', revanche: 'Il t’a battu. Bourse +50\u00a0%' }[a.genre];
    $('.face-t', corps).innerHTML = `<b>${esc(id.prenom)} ${esc(id.nom)}</b>${style(id.style).nom}, ${rounds(p, a)} rounds${fins ? `, ${fins}` : ''}${enjeu ? `<em>${enjeu}</em>` : ''}`;
    face.montrer(statsVues(p), a.stats);
  }

  // ---- Le classement ----
  function voirClassement(quoi: 'rangs' | 'orgs' = 'rangs'): void {
    const f = fenetre('', { cls: 'haute' }), course = p.mode === 'course';
    const paliers = course ? etapeCourse(p.org).paliers : [];
    const ligne = (x: Rival | null, i: number): string => {
      const moi = !x, r = i === 0 ? ico('ceinture', 24) : !course && i > 15 ? '—' : String(i), n = moi ? monNiveau(p) : niveau(x.stats);
      const estGardien = course && paliers.includes(i);
      const passe = estGardien && p.course!.gardiens.includes(i);
      const tag = estGardien ? ` · ${passe ? 'Gardien battu' : 'Gardien'}` : '';
      return `<li class="${moi ? 'moi' : estGardien ? 'rk-boss' : ''}"><b class="rk-n">${r}</b><span><b>${esc(moi ? p.identite.nom : x.identite.nom)}</b><small>${esc(moi ? p.identite.surnom : x.identite.surnom)}${tag}</small></span><em>${moi ? bilan(p) : `${x.v}-${x.d}`}</em>${badge(n, moi ? 'moi' : 'lui', 34)}</li>`;
    };
    const rangs = (): string => {
      const l = classement(p), seuil = rangTitre(p);
      return `<ol class="rk">${l.map((x, i) => ligne(x, i) + (!course && i === seuil && !p.champion ? '<li class="rk-s">Au-dessus : la ceinture est ouverte</li>' : '')).join('')}</ol>`;
    };
    const maxOrg = course && p.org === ETAPE_SECRETE ? ETAPE_SECRETE : ORGS.length - 1;
    const orgs = (): string => `<ol class="rk orgs">${Array.from({ length: maxOrg + 1 }, (_, i) => ({ o: i === p.org ? orgDe(p) : orgParIndice(i), i })).reverse().map(({ o, i }) => {
      const e = course ? ETAPES_COURSE[i] : null;
      const plage = e ? `Niv ${e.bas}-${e.champion}` : `Niv ${o.bas}-${o.haut}`;
      const desc = o.texte || (course ? `Top ${e!.taille}, paliers 25, 15, 5 et champion` : pro(p).length ? 'Gagne, et tu resignes' : 'Trois victoires et tu passes pro');
      return `<li class="${i === p.org ? 'moi' : ''}" style="--k:${o.couleur}"><b class="rk-n">${i === ETAPE_SECRETE ? '★' : i ? ORGS.length - i : '—'}</b><span><b>${o.nom}</b><small>${desc}</small></span><em>${plage}</em>${p.ceintures.includes(i) ? ico('ceinture', 24, '#F0B220') : ''}</li>`;
    }).join('')}</ol>`;
    const aRangs = course || p.org > 0;
    const peindreFen = (): void => {
      $('.bloc-i', f.el).innerHTML = `${aRangs ? `<div class="ong" role="tablist"><button role="tab" aria-selected="${quoi === 'rangs'}" data-v="rangs">${orgDe(p).nom}</button><button role="tab" aria-selected="${quoi === 'orgs'}" data-v="orgs">Les organisations</button></div>` : '<h2>Les organisations</h2>'}<div class="fen-d">${quoi === 'rangs' && aRangs ? rangs() : orgs()}</div>${bouton('Fermer', 'data-v="fermer"', 'jaune')}`;
      $('.moi', f.el)?.scrollIntoView({ block: 'center' });
    };
    if (!aRangs) quoi = 'orgs';
    peindreFen();
    f.el.addEventListener('click', (e) => {
      const v = (e.target as HTMLElement).closest<HTMLElement>('[data-v]')?.dataset.v;
      if (v === 'fermer') f.fermer(); else if (v === 'orgs' || (v === 'rangs' && aRangs)) { quoi = v; peindreFen(); }
    });
  }

  // ---- Fiche ----
  function vueFiche(): string {
    const l = [...p.carriere].reverse(), [a, b] = [nbDes(p), nbRelances(p)], sur = p.mode === 'course' && p.org === ETAPE_SECRETE ? 9 : 8;
    return `${moiBandeau()}
      <div class="trou seul arrive"></div>
      <div class="bilans arrive"><span><small>Dés au camp</small><b>${a}${a > NB_DES ? ' ▲' : ''}</b></span><span><small>Relances</small><b>${b}</b></span><span><small>Niveau max</small><b>${Math.max(p.niveauMax, monNiveau(p))}</b></span></div>
      ${bloc(p.passifs.length ? `<ul class="passifs">${p.passifs.map(passif).join('')}</ul>` : `<p class="vide">${p.mode === 'course' ? 'Ils tombent parfois sur les gardiens et les champions.' : 'Ils tombent parfois sur les gros combats : ceinture, défense, combat principal, revanche.'}</p>`, { titre: 'Passifs', ment: String(p.passifs.length) })}
      ${bloc(`<ul class="roles">${STATS.map((s, i) => `<li>${tuile(i, 34)}<span><b>${s.nom}</b><small>${s.role}</small></span></li>`).join('')}</ul>`, { titre: 'Les stats' })}
      ${bloc(p.ceintures.length ? ceintures(p) : '<p class="vide">Bats un champion.</p>', { titre: 'Ceintures', ment: `${p.ceintures.length} sur ${sur}` })}
      ${l.length > 1 ? bloc(courbe(p), { titre: 'Ta courbe' }) : ''}
      ${l.length ? bloc(chiffresCarriere(p), { titre: 'Stats' }) : ''}
      ${bloc(l.length ? histoire(p) : '<p class="vide">Ton premier combat t’attend.</p>', { titre: 'Palmarès', ment: l.length ? `${l.length} combat${l.length > 1 ? 's' : ''}` : '' })}
      ${bloc(listeSucces(reglages.succes), { titre: 'Succès', ment: `${reglages.succes.length} gagnés` })}`;
  }

  // ---- Cartes ----
  function vueCartes(): string {
    const vides = Array.from({ length: PLACES - p.main.length }, () => '<div class="carte libre"><span class="carte-i">Place libre</span></div>').join(''), r = p.reserve.length;
    return `<div class="tt"><h2>Ton deck</h2><span>${p.main.length} sur ${PLACES}</span></div><div class="grille arrive">${p.main.map((c, i) => carte(c, { attr: `data-a="carte" data-z="main" data-i="${i}"` })).join('')}${vides}</div>
      <div class="tt"><h2>Réserve</h2>${r ? `<button data-a="tout">Tout vendre ${argent(prixReserve(p))}</button>` : ''}</div>
      ${r ? `<div class="grille arrive">${p.reserve.map((c, i) => carte(c, { attr: `data-a="carte" data-z="reserve" data-i="${i}"` })).join('')}</div>` : `<p class="sous">${p.main.length ? 'Vide' : 'Gagne un combat pour choisir ta première carte'}</p>`}`;
  }
  function voirCarte(z: 'main' | 'reserve', i: number): void {
    const c: Carte = p[z][i], suivante = pleine(c) ? null : { id: c.id, niv: c.niv + 1 };
    const pleinDeck = p.main.length >= PLACES, prixEvo = prixEvolution(p, c), r = rareteCarte(c);
    const evoluee: Carte | null = prixEvo === null ? null : { id: c.id, niv: 1, rar: (r + 1) as Rarete };
    // Au niveau maximum, la carte peut passer à la rareté du dessus : on montre ce qu'elle deviendrait, et ce que ça coûte.
    const apres = suivante
      ? `<b>Niveau ${suivante.niv}</b>${effet(suivante)}<small class="vc-n">Un double de cette carte la fait monter.</small>`
      : evoluee
        ? `<b style="color:${RARETES[r + 1].couleur}">${RARETES[r + 1].nom}, niveau 1</b>${effet(evoluee)}`
        : '<b>Au sommet</b>Niveau maximum, rareté maximale.';
    const evo = evoluee ? bouton(`<span>Faire évoluer<small>${argent(prixEvo!)}</small></span>`, `data-v="evoluer" ${p.argent < prixEvo! ? 'disabled' : ''}`, 'jaune') : '';
    const f = fenetre(`<div class="vc">${carte(c)}<p>${apres}</p>${evo}
      <div class="vc-a">${bouton(`<span>Vendre<small>${argent(prixVente(p, c))}</small></span>`, 'data-v="vendre"')}${z === 'main' ? bouton('<span>Retirer<small>Va dans ta réserve</small></span>', 'data-v="ranger"') : bouton(`<span>Poser<small>Dans ton deck</small></span>`, `data-v="${pleinDeck ? 'choisir' : 'mettre'}"`, 'jaune')}</div><button class="lien" data-v="fermer">Fermer</button></div>`);
    f.el.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-v]');
      if (!b) return;
      const v = b.dataset.v;
      if (v === 'choisir') {
        $('.bloc-i', f.el).innerHTML = `<h2>À la place de</h2><div class="grille">${p.main.map((m, k) => carte(m, { attr: `data-v="echanger" data-k="${k}"` })).join('')}</div>${bouton('Annuler', 'data-v="fermer"')}`;
        $$('.carte', f.el).forEach((x, k) => anime(x, [{ transform: 'translateY(30px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 280, undefined, k * 40));
        return;
      }
      if (v === 'ranger') ranger(p, i);
      if (v === 'mettre') equiper(p, i, PLACES);
      if (v === 'echanger') equiper(p, i, Number(b.dataset.k));
      if (v === 'vendre') vendre(p, z, i);
      if (v === 'evoluer' && !evoluer(p, z, i)) return;
      f.fermer();
      if (v !== 'fermer') { sauver(); peindre(); }
      if (v === 'mettre' || v === 'echanger') claquer($$('.grille', corps)[0].children[v === 'mettre' ? p.main.length - 1 : Number(b.dataset.k)], 1.25);
    });
  }
  function toutVendre(): void {
    const f = fenetre(`<h2>Tout vendre</h2><p>Les ${p.reserve.length} cartes de ta réserve, pour ${argent(prixReserve(p))}.</p>${bouton('Vendre', 'data-v="vendre"', 'jaune')}${bouton('Garder', 'data-v="non"')}`);
    f.el.addEventListener('click', (e) => {
      const v = (e.target as HTMLElement).closest<HTMLElement>('[data-v]')?.dataset.v;
      if (!v) return;
      f.fermer();
      if (v === 'vendre') { vendreReserve(p); sauver(); peindre(); rebond($('.bourse', zone), 1.25); }
    });
  }

  // ---- Salle ----
  /** Le haut d'un pack : son nom et son sceau. Le même dessin sert à la salle et à l'ouverture. */
  const sachet = (x: Pack, t = 58): string => `<b${t === 58 ? ` style="${taille(x.nom, 27, largeur() / 3 - 24)}"` : ''}>${x.nom}</b><span class="sceau octr" style="--t:${t}px">${SCEAUX[x.id] === undefined ? ico('cartes', t * 0.6) : typeof SCEAUX[x.id] === 'number' ? icoStat(SCEAUX[x.id] as number, t * 0.62, '#0D0B0B') : ico(SCEAUX[x.id] as Icone, t * 0.6)}</span>`;
  /** Le geste qu'un entraîneur apprend : la phrase de la carte qui a la même règle. */
  const geste = (stat: number, n: number): string => { const m = MODELES.find((x) => x.cle === COACH_GESTES[stat])!; return m.texte(gesteCoach(stat, n)).replace(/ ([:%])/g, '\u00a0$1'); };
  function vueSalle(): string {
    const unPack = (id: string): string => {
      const x = pack(id), prix = prixPack(p, id), manque = p.argent < prix || !packTenable(p, x);
      return `<button class="pack ${manque ? 'cher' : ''}" style="--k:${x.couleur}" data-a="pack" data-i="${id}" ${manque ? 'disabled' : ''} aria-label="Pack ${x.nom}, ${argent(prix)}">${sachet(x)}<small>${x.choix > 1 ? `1 carte parmi ${x.choix}` : '1 carte'}</small>${x.sure !== undefined ? rarete(x.sure, ' garantie') : rarete(x.min, '+')}<em>${argent(prix)}</em></button>`;
    };
    return `<div class="tt"><h2>Packs</h2><button data-a="taux">Les taux</button></div>
      <div class="packs arrive">${PACKS.map((x) => unPack(x.id)).join('')}</div>
      ${p.rayon.length ? `<p class="sous">Jusqu’au prochain combat</p><div class="packs arrive">${p.rayon.map(unPack).join('')}</div>` : ''}
      ${bloc(`<ul class="lignes">${STATS.map((s, i) => {
        const x = prixCoach(p, i), n = p.coachs[i];
        return `<li class="${x === null && !n ? 'ferme' : ''}">${tuile(i, 42)}<span><b>${s.nom}</b><em class="nv">Niv ${n}/${COACH_MAX}</em><small>${n ? `+${n * POINTS_COACH} par dé pareil en plus. ${geste(i, n)}` : x === null ? 'Salle pleine' : `+${POINTS_COACH} par dé pareil en plus. ${geste(i, 1)}`}</small>${n ? `<button class="renvoi" data-a="renvoyer" data-i="${i}">Renvoyer</button>` : ''}</span>${x === null ? (n ? '<em class="max">Maximum</em>' : '') : `<button class="btn petit ${p.argent >= x ? 'jaune' : ''}" data-a="coach" data-i="${i}" ${p.argent < x ? 'disabled' : ''} aria-label="Entraîneur ${s.nom}, ${argent(x)}"><span>${argent(x)}</span></button>`}</li>`;
      }).join('')}</ul>`, { titre: 'Entraîneurs', ment: `${p.coachs.filter(Boolean).length} sur ${NB_COACHS}` })}`;
  }
  function montrerTirage(neuf: boolean): void {
    const t = p.tirage!, x = pack(t.pack);
    ouvrirSachet({ nom: x.nom, couleur: x.couleur, sachet: sachet(x, 104), choix: t.choix, deck: [...p.main, ...p.reserve], neuf, prendre: (id) => {
      const ajout = prendreCarte(p, id);
      sauver();
      if (ajout === 'reserve') onglet = 'cartes';
      peindre();
    } });
  }
  function voirTaux(): void {
    const l = [...PACKS.map((x) => x.id), ...p.rayon].map(pack);
    const f = fenetre(`<h2>Les taux</h2><div class="fen-d"><table class="taux"><tr><th></th>${RARETES.map((r) => `<th style="color:${r.couleur}">${r.nom}</th>`).join('')}</tr>${l.map((x) => { const w = poidsPack(p, x), t = w.reduce((a, b) => a + b); return `<tr><th>${x.nom}</th>${w.map((y) => `<td>${y ? nb(Math.max(1, (100 * y) / t)) : '—'}</td>`).join('')}</tr>`; }).join('')}</table>
      <p>En %, pour chaque carte montrée, chez ${orgDe(p).nom}. ${MODELES.length} cartes en tout. Ces taux valent pour les places ordinaires. Pro garde toujours une place à une rare, Champion à une épique, Mythique à une mythique, Panthéon à une Panthéon, exactement. Une carte au niveau maximum ne sort plus : fais-la évoluer.</p></div>${bouton('Fermer', 'data-v', 'jaune')}`, { cls: 'haute' });
    f.el.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('[data-v]')) f.fermer(); });
  }
  function demanderRetraite(): void {
    const f = fenetre(`<h2>Raccrocher</h2><p>Ta carrière s’arrête ici, après ${nb(p.carriere.length)} combats.</p>${bouton('Continuer à combattre', 'data-v="non"', 'jaune')}${bouton('Raccrocher les gants', 'data-v="oui"')}`);
    f.el.addEventListener('click', (e) => {
      const v = (e.target as HTMLElement).closest<HTMLElement>('[data-v]')?.dataset.v;
      if (!v) return;
      f.fermer();
      if (v === 'oui') { raccrocher(p); sauver(); jouer(); }
    });
  }
  function demanderRenvoi(i: number): void {
    const f = fenetre(`<h2>Renvoyer</h2><p>Ton entraîneur ${STATS[i].nom}, niveau ${p.coachs[i]}, s’en va. Sa place se libère, l’argent est perdu.</p>${bouton('Le garder', 'data-v="non"', 'jaune')}${bouton('Le renvoyer', 'data-v="oui"')}`);
    f.el.addEventListener('click', (e) => {
      const v = (e.target as HTMLElement).closest<HTMLElement>('[data-v]')?.dataset.v;
      if (!v) return;
      f.fermer();
      if (v === 'oui') { renvoyerCoach(p, i); sauver(); peindre(); }
    });
  }
  function aller(o: Onglet, depuis: HTMLElement | null): void {
    if (onglet === o) return;
    const rang = (x: Onglet): number => ONGLETS.findIndex((y) => y[0] === x), sens = rang(o) > rang(onglet) ? 46 : -46;
    onglet = o;
    peindre();
    if (depuis) rebond($('.ico', depuis), 1.4);
    $$('.corps > *', zone).slice(0, 9).forEach((x, k) => anime(x, [{ transform: `translateX(${sens}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], 380, 'cubic-bezier(.16,1,.3,1)', k * 35));
    if (o === 'cartes') $$('.grille .carte', corps).slice(0, 9).forEach((x, k) => anime(x, [{ transform: 'translateY(34px) rotateY(50deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], 420, 'cubic-bezier(.2,1.2,.4,1)', 60 + k * 45));
    if (o === 'salle') $$('.pack', corps).forEach((x, k) => anime(x, [{ transform: 'translateY(30px) scale(.85)', opacity: 0 }, { transform: 'none', opacity: 1 }], 420, 'cubic-bezier(.2,1.3,.4,1)', 60 + k * 45));
  }

  ecouter(zone, (a, el) => {
    const i = Number(el.dataset.i);
    if (a === 'onglet') aller(el.dataset.o as Onglet, el);
    else if (a === 'choisir') {
      if (i === choix) return;
      choix = i;
      $$('.adv', corps).forEach((x, k) => { x.classList.toggle('on', k === i); x.setAttribute('aria-pressed', String(k === i)); });
      rebond(el, 1.06);
      claquer($('.adv-c b', el), 1.45);
      vibrer(12);
      comparer();
    } else if (a === 'partir') { choisirAdversaire(p, choix); sauver(); jouer(); }
    else if (a === 'classement') voirClassement();
    else if (a === 'carte') voirCarte(el.dataset.z as 'main' | 'reserve', i);
    else if (a === 'tout') toutVendre();
    else if (a === 'coach' && payerCoach(p, i)) { sauver(); peindre(); const li = $$('.lignes li', corps)[i]; rebond($('.tuile', li), 1.6); claquer($('.nv', li), 1.8); rebond($('.bourse', zone), 1.15); vibrer(20); }
    else if (a === 'pack' && ouvrirPack(p, el.dataset.i!)) { sauver(); peindre(); montrerTirage(true); }
    else if (a === 'taux') voirTaux();
    else if (a === 'raccrocher') demanderRetraite();
    else if (a === 'renvoyer') demanderRenvoi(i);
  });
  peindre(true);
  // Un pack ouvert puis le jeu fermé : le choix attend toujours.
  if (p.tirage) montrerTirage(false);
}
