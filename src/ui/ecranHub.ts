import { POINTS_COACH } from '../core/camp.ts';
import { MODELES, pleine, RARETES, type Carte } from '../core/cartes.ts';
import { DEFAITES_FIN, DEFAITES_RENVOI, NB_DES, niveau, ORGS, PLACES, STATS, style, VICTOIRES_AMATEUR } from '../core/donnees.ts';
import {
  age, bourseDe, butinMin, choisirAdversaire, classement, COACH_MAX, declin, failles, NB_COACHS, renvoyerCoach, resteAFaire, defaitesDeSuite, dernierCombat, derniers, equiper, menaceRenvoi, monNiveau, nbDes, nbRelances, niveauDe, orgDe, ouvrirPack, pack, PACKS,
  payerCoach, poidsPack, prendreCarte, prixCoach, prixPack, prixReserve, prixVente, pro, raccrocher, ranger, rangApres, rangTitre, rounds, statsVues, titreOuvert, vendre, vendreReserve, type Adversaire, type Pack, type Partie, type Rival,
} from '../core/partie.ts';
import {
  $, $$, anime, app, argent, arrivee, badge, bilan, bloc, bouton, carte, claquer, ecouter, effet, entete, esc, fenetre, frise, largeur, marques, mini, nb, pourcent, rarete, rebond, taille, tailleTitre, texteRang, vibrer,
} from './commun.ts';
import { Barres } from './barres.ts';
import { calculerCote, coteConnue } from './cotes.ts';
import { ceintures, chiffresCarriere, courbe, histoire, jaugeGloire, listeSucces } from './ecransCarriere.ts';
import { ico, icoStat, tuile, type Icone } from './icones.ts';
import { reglages } from './reglages.ts';
import { SUCCES } from '../core/succes.ts';
import { Roue } from './roue.ts';
import { ouvrirSachet } from './ouverture.ts';

type Onglet = 'combat' | 'salle' | 'cartes' | 'fiche';
const ONGLETS: readonly [Onglet, string][] = [['combat', 'Combat'], ['salle', 'Salle'], ['cartes', 'Cartes'], ['fiche', 'Fiche']];

/** Combien de chances, en un mot que l'on comprend sans calculer. */
export const cote = (c: number): [string, string] => (c >= 0.62 ? ['Favori', 'v'] : c >= 0.42 ? ['Serré', ''] : ['Outsider', 'd']);
/** Ce qu'on voit sur chaque pack : une enseigne pour les familles, une icône pour les autres. */
const SCEAUX: Record<string, number | Icone> = { club: 'salle', pro: 'combat', champion: 'ceinture', frappe: 0, sol: 4, physique: 6, camp: 'de', affaires: 'piece', mystere: 'mystere', mythe: 'flamme' };
export const ENJEUX = { normal: '', titre: 'Ceinture', defense: 'Défense', principal: 'Combat principal', revanche: 'Revanche' } as const;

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
    $('.action', zone).hidden = onglet !== 'combat';
    const defile = corps.scrollTop;
    corps.innerHTML = { combat: vueCombat, salle: vueSalle, cartes: vueCartes, fiche: vueFiche }[onglet]();
    corps.scrollTop = onglet === vu ? defile : 0;
    vu = onglet;
    if (onglet === 'fiche') $('.trou', corps).append(new Roue(statsVues(p), null, monNiveau(p)).el);
    if (onglet === 'combat') { $('.face', corps).append(face.el); comparer(); coter(); }
    if (anim) arrivee(zone);
  }
  const moiBandeau = (): string => `<div class="moi-b arrive">${badge(monNiveau(p), 'moi', 46)}<div><strong style="${taille(p.identite.nom, 34, largeur() - 200)}">${esc(p.identite.nom)}</strong><span><b>${bilan(p)}</b>${marques(derniers(p))}</span></div><span class="moi-r"><b>${p.champion ? 'Champion' : p.org ? texteRang(p.rang) : pro(p).length ? 'Pro' : 'Amateur'}</b>${age(p)} ans, ${dernierCombat(p) ? 'le dernier' : `reste ${resteAFaire(p)}`}</span></div>${frise(p)}`;

  // ---- Combat ----
  /** Deux portes : le classement, et ce que ton argent peut payer. */
  function portes(): string {
    const n = achats(), but = p.org === 0 && pro(p).length ? '<b>Organisations</b><small>Gagne, et tu resignes</small>' : p.org === 0 ? `<span class="pas">${Array.from({ length: VICTOIRES_AMATEUR }, (_, i) => `<i class="octr ${i < p.victoiresOrg ? 'v' : ''}"></i>`).join('')}</span><small>${VICTOIRES_AMATEUR} victoires pour passer pro</small>`
      : p.champion ? `<b>Classement</b><small>${p.defenses ? `${p.defenses} défense${p.defenses > 1 ? 's' : ''}` : 'Ta ceinture'}</small>`
      : `<b>Classement</b><small>${dernierCombat(p) && !titreOuvert(p) ? 'Ta dernière place' : titreOuvert(p) ? 'La ceinture est ouverte' : p.rang <= rangTitre(p) ? 'Gagne, et la ceinture s’ouvre' : `Ceinture : top ${rangTitre(p)}`}</small>`;
    return `<div class="portes arrive"><button data-a="classement">${ico('ceinture', 28)}<span>${but}</span></button><button data-a="onglet" data-o="salle" class="${n ? 'plein' : ''}">${ico('salle', 28, n ? '#F0B220' : '#0D0B0B')}<span><b>Salle</b><small>${n ? `${n} achat${n > 1 ? 's' : ''} possible${n > 1 ? 's' : ''}` : 'Entraîneurs et packs'}</small></span></button></div>`;
  }
  function alerte(): string {
    const d = defaitesDeSuite(p), vieux = declin(p), l: string[] = [];
    if (d === DEFAITES_FIN - 1) l.push(`<div class="alerte">${d} défaites de suite. Encore une et c’est fini.</div>`);
    else if (menaceRenvoi(p)) l.push(`<div class="alerte">${d} défaites de suite. À ${DEFAITES_RENVOI}, ${esc(orgDe(p).nom)} te lâche.</div>`);
    if (dernierCombat(p)) l.push(`<div class="alerte adieu"><b>Ton dernier combat</b><span>${rounds(p, p.offres[0]) === 5 ? 'Cinq rounds, gloire doublée' : 'Gloire doublée'}</span></div>`);
    else if (vieux) l.push(`<div class="alerte age">${age(p)} ans : −${vieux} points par combat. Encore ${resteAFaire(p)} au plus.</div>`);
    return l.join('');
  }
  const vueCombat = (): string => `${moiBandeau()}${alerte()}${portes()}
      <div class="trio">${p.offres.map((a, i) => offre(a, i)).join('')}</div>
      <div class="face"><p class="face-t"></p></div>${orgDe(p).texte ? `<p class="regle"><b>${orgDe(p).nom}</b>${orgDe(p).texte}</p>` : ''}`;
  /** Un adversaire : qui il est, tes chances, et les trois choses qu'une victoire rapporte. */
  function offre(a: Adversaire, i: number): string {
    const or = a.genre === 'titre' || a.genre === 'defense', id = a.identite, r = rangApres(p, a), place = largeur() / 3 - 24;
    const gain = p.org === 0 && pro(p).length ? 'Un contrat' : a.genre === 'titre' ? 'La ceinture' : p.org === 0 ? `Victoire ${p.victoiresOrg + 1}/${VICTOIRES_AMATEUR}` : p.champion ? `Défense ${p.defenses + 1}` : r === p.rang ? texteRang(r) : p.rang > 15 ? `→ N° ${r}` : `N° ${p.rang} → ${r}`;
    return `<button class="adv ${or ? 'or' : ''} ${a.genre} ${i === choix ? 'on' : ''}" data-a="choisir" data-i="${i}" aria-pressed="${i === choix}" aria-label="${esc(id.prenom)} ${esc(id.nom)}, niveau ${niveauDe(a)}, ${a.v} victoires et ${a.d} défaites, faible en ${failles(a).map((x) => STATS[x].nom.toLowerCase()).join(' et ')}, bourse ${argent(bourseDe(p, a))}"><span class="adv-i">
      <span class="adv-h"><em>${ENJEUX[a.genre] || (p.org ? texteRang(a.rang) : style(id.style).nom)}</em>${badge(niveauDe(a), 'lui', 46)}</span>
      <strong style="${taille(id.nom, 26, place)}">${esc(id.nom)}</strong><span class="adv-s">${esc(id.surnom)}</span>
      <span class="adv-p"><b>${a.v}-${a.d}</b>${marques(a.derniers.slice(0, 3))}</span>
      <span class="adv-f"><small>Faible</small>${failles(a).map((x) => tuile(x, 22)).join('')}</span>
      <span class="adv-c"><b>…</b><small></small></span>
      <span class="adv-r">${gain}</span>${dernierCombat(p) ? '<span class="rar" style="--k:#F0B220">Gloire ×2</span>' : rarete(butinMin(p, a.butin), '+')}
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
    const a = p.offres[choix], id = a.identite, fins = [a.ko ? `${a.ko} KO` : '', a.sou ? `${a.sou} soumission${a.sou > 1 ? 's' : ''}` : ''].filter(Boolean).join(', ');
    const enjeu = { normal: '', titre: 'Sa ceinture est en jeu', defense: 'Ta ceinture est en jeu', principal: 'Combat principal, bourse +50 %', revanche: 'Il t’a battu. Bourse +50 %' }[a.genre];
    $('.face-t', corps).innerHTML = `<b>${esc(id.prenom)} ${esc(id.nom)}</b>${style(id.style).nom}, ${rounds(p, a)} rounds${fins ? `, ${fins}` : ''}${enjeu ? `<em>${enjeu}</em>` : ''}`;
    face.montrer(statsVues(p), a.stats);
  }

  // ---- Le classement ----
  function voirClassement(quoi: 'rangs' | 'orgs' = 'rangs'): void {
    const f = fenetre('', { cls: 'haute' });
    const ligne = (x: Rival | null, i: number): string => {
      const moi = !x, r = i === 0 ? ico('ceinture', 24) : i > 15 ? '—' : String(i), n = moi ? monNiveau(p) : niveau(x.stats);
      return `<li class="${moi ? 'moi' : ''}"><b class="rk-n">${r}</b><span><b>${esc(moi ? p.identite.nom : x.identite.nom)}</b><small>${esc(moi ? p.identite.surnom : x.identite.surnom)}</small></span><em>${moi ? bilan(p) : `${x.v}-${x.d}`}</em>${badge(n, moi ? 'moi' : 'lui', 34)}</li>`;
    };
    const rangs = (): string => {
      const l = classement(p), seuil = rangTitre(p);
      return `<ol class="rk">${l.map((x, i) => ligne(x, i) + (i === seuil && !p.champion ? '<li class="rk-s">Au-dessus : la ceinture est ouverte</li>' : '')).join('')}</ol>`;
    };
    const orgs = (): string => `<ol class="rk orgs">${ORGS.map((o, i) => ({ o: i === p.org ? orgDe(p) : o, i })).reverse().map(({ o, i }) => `<li class="${i === p.org ? 'moi' : ''}" style="--k:${o.couleur}"><b class="rk-n">${ORGS.length - i}</b><span><b>${o.nom}</b><small>${o.texte || (pro(p).length ? 'Gagne, et tu resignes' : 'Trois victoires et tu passes pro')}</small></span><em>Niv ${o.bas}-${o.haut}</em>${p.ceintures.includes(i) ? ico('ceinture', 24, '#F0B220') : ''}</li>`).join('')}</ol>`;
    const peindreFen = (): void => {
      $('.bloc-i', f.el).innerHTML = `${p.org ? `<div class="ong" role="tablist"><button role="tab" aria-selected="${quoi === 'rangs'}" data-v="rangs">${orgDe(p).nom}</button><button role="tab" aria-selected="${quoi === 'orgs'}" data-v="orgs">Les organisations</button></div>` : '<h2>Les organisations</h2>'}<div class="fen-d">${quoi === 'rangs' && p.org ? rangs() : orgs()}</div>${bouton('Fermer', 'data-v="fermer"', 'jaune')}`;
      $('.moi', f.el)?.scrollIntoView({ block: 'center' });
    };
    if (p.org === 0) quoi = 'orgs';
    peindreFen();
    f.el.addEventListener('click', (e) => {
      const v = (e.target as HTMLElement).closest<HTMLElement>('[data-v]')?.dataset.v;
      if (v === 'fermer') f.fermer(); else if (v === 'orgs' || (v === 'rangs' && p.org)) { quoi = v; peindreFen(); }
    });
  }

  // ---- Fiche ----
  function vueFiche(): string {
    const l = [...p.carriere].reverse(), [a, b] = [nbDes(p), nbRelances(p)];
    return `${moiBandeau()}
      <div class="trou seul arrive"></div>
      <div class="bilans arrive"><span><small>Dés au camp</small><b>${a}${a > NB_DES ? ' ▲' : ''}</b></span><span><small>Relances</small><b>${b}</b></span><span><small>Niveau max</small><b>${Math.max(p.niveauMax, monNiveau(p))}</b></span></div>
      ${jaugeGloire(p.gloire)}
      ${bloc(`<ul class="roles">${STATS.map((s, i) => `<li>${tuile(i, 34)}<span><b>${s.nom}</b><small>${s.role}</small></span></li>`).join('')}</ul>`, { titre: 'Les stats' })}
      ${bloc(p.ceintures.length ? ceintures(p) : '<p class="vide">Bats un champion.</p>', { titre: 'Ceintures', ment: `${p.ceintures.length} sur ${ORGS.length}` })}
      ${l.length > 1 ? bloc(courbe(p), { titre: 'Ta courbe' }) : ''}
      ${l.length ? bloc(chiffresCarriere(p), { titre: 'Stats' }) : ''}
      ${bloc(l.length ? histoire(p) : '<p class="vide">Ton premier combat t’attend.</p>', { titre: 'Palmarès', ment: l.length ? `${l.length} combat${l.length > 1 ? 's' : ''}` : '' })}
      ${bloc(listeSucces(reglages.succes), { titre: 'Succès', ment: `${reglages.succes.length} sur ${SUCCES.length}` })}
      ${pro(p).length && !dernierCombat(p) ? bouton('Annoncer mon dernier combat', 'data-a="raccrocher"') : ''}`;
  }

  // ---- Cartes ----
  function vueCartes(): string {
    const vides = Array.from({ length: PLACES - p.main.length }, () => '<div class="carte libre"><span class="carte-i">Place libre</span></div>').join(''), r = p.reserve.length;
    return `<div class="tt"><h2>Ton deck</h2><button data-a="collection">Collection ${MODELES.length - p.verrous.length}/${MODELES.length}</button></div><div class="grille arrive">${p.main.map((c, i) => carte(c, { attr: `data-a="carte" data-z="main" data-i="${i}"` })).join('')}${vides}</div>
      <div class="tt"><h2>Réserve</h2>${r ? `<button data-a="tout">Tout vendre ${argent(prixReserve(p))}</button>` : ''}</div>
      ${r ? `<div class="grille arrive">${p.reserve.map((c, i) => carte(c, { attr: `data-a="carte" data-z="reserve" data-i="${i}"` })).join('')}</div>` : `<p class="sous">${p.main.length ? 'Vide' : 'Gagne un combat pour choisir ta première carte'}</p>`}`;
  }
  function voirCarte(z: 'main' | 'reserve', i: number): void {
    const c: Carte = p[z][i], suivante = pleine(c) ? null : { id: c.id, niv: c.niv + 1 };
    const pleinDeck = p.main.length >= PLACES;
    const f = fenetre(`<div class="vc">${carte(c)}<p>${suivante ? `<b>Niveau ${suivante.niv}</b>${effet(suivante)}` : '<b>Niveau maximum</b>'}</p>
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
      f.fermer();
      if (v !== 'fermer') { sauver(); peindre(); }
      if (v === 'mettre' || v === 'echanger') claquer($$('.grille', corps)[0].children[v === 'mettre' ? p.main.length - 1 : Number(b.dataset.k)], 1.25);
    });
  }
  /** Toutes les cartes du jeu : celles qui sortent des packs, et celles qu'un succès doit encore ouvrir. */
  function voirCollection(): void {
    const tout = [...p.main, ...p.reserve], l = [...MODELES].sort((a, b) => Number(p.verrous.includes(a.id)) - Number(p.verrous.includes(b.id)) || b.rar - a.rar), ferme = p.verrous.length;
    const ligne = (m: (typeof MODELES)[number]): string => {
      const clos = p.verrous.includes(m.id), c = { id: m.id, niv: tout.find((x) => x.id === m.id)?.niv ?? 1 }, s = SUCCES.find((x) => x.id === m.succes);
      return `<li class="${clos ? 'clos' : ''}" style="--k:${RARETES[m.rar].couleur}">${mini(c)}<span><b>${m.nom}</b><small>${effet(c)}</small>${clos && s ? `<em>${ico('ko', 15)}${s.texte}</em>` : ''}</span></li>`;
    };
    const bande = (titre: string, x: typeof l): string => (x.length ? `<p class="col-t">${titre}</p><ul class="col">${x.map(ligne).join('')}</ul>` : '');
    const f = fenetre(`<h2>Collection</h2><div class="fen-d">${bande(`À gagner, ${ferme}`, l.filter((m) => p.verrous.includes(m.id)))}${bande(`Dans les packs, ${MODELES.length - ferme}`, l.filter((m) => !p.verrous.includes(m.id)))}</div>${bouton('Fermer', 'data-v', 'jaune')}`, { cls: 'haute' });
    f.el.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('[data-v]')) f.fermer(); });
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
  function vueSalle(): string {
    const unPack = (id: string): string => {
      const x = pack(id), prix = prixPack(p, id), manque = p.argent < prix;
      return `<button class="pack ${manque ? 'cher' : ''}" style="--k:${x.couleur}" data-a="pack" data-i="${id}" ${manque ? 'disabled' : ''} aria-label="Pack ${x.nom}, ${argent(prix)}">${sachet(x)}<small>${x.choix > 1 ? `1 carte parmi ${x.choix}` : '1 carte'}</small>${rarete(x.min, '+')}<em>${argent(prix)}</em></button>`;
    };
    return `<div class="tt"><h2>Packs</h2><button data-a="taux">Les taux</button></div>
      <div class="packs arrive">${PACKS.map((x) => unPack(x.id)).join('')}</div>
      ${p.rayon.length ? `<p class="sous">Jusqu’au prochain combat</p><div class="packs arrive">${p.rayon.map(unPack).join('')}</div>` : ''}
      ${bloc(`<ul class="lignes">${STATS.map((s, i) => {
        const x = prixCoach(p, i), n = p.coachs[i];
        return `<li class="${x === null && !n ? 'ferme' : ''}">${tuile(i, 42)}<span><b>${s.nom}</b><em class="nv">Niv ${n}/${COACH_MAX}</em><small>${n ? `+${n * POINTS_COACH} par dé pareil en plus` : x === null ? 'Salle pleine' : `+${POINTS_COACH} par dé pareil en plus`}</small>${n ? `<button class="renvoi" data-a="renvoyer" data-i="${i}">Renvoyer</button>` : ''}</span>${x === null ? (n ? '<em class="max">Maximum</em>' : '') : `<button class="btn petit ${p.argent >= x ? 'jaune' : ''}" data-a="coach" data-i="${i}" ${p.argent < x ? 'disabled' : ''} aria-label="Entraîneur ${s.nom}, ${argent(x)}"><span>${argent(x)}</span></button>`}</li>`;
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
      <p>En %, pour chaque carte montrée, chez ${orgDe(p).nom}. ${MODELES.length - p.verrous.length} cartes ouvertes sur ${MODELES.length}. Champion contient toujours une légendaire, Mythique une mythique. Une carte au maximum ne sort plus.</p></div>${bouton('Fermer', 'data-v', 'jaune')}`, { cls: 'haute' });
    f.el.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('[data-v]')) f.fermer(); });
  }
  function demanderRetraite(): void {
    const f = fenetre(`<h2>Dernier combat</h2><p>Tu annonces la fin. Il te reste un combat : cinq rounds, gloire doublée. Après ${nb(p.carriere.length)} combats, pas de retour.</p>${bouton('Pas encore', 'data-v="non"', 'jaune')}${bouton('L’annoncer', 'data-v="oui"')}`);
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
      rebond(el, 1.05);
      comparer();
    } else if (a === 'partir') { choisirAdversaire(p, choix); sauver(); jouer(); }
    else if (a === 'classement') voirClassement();
    else if (a === 'carte') voirCarte(el.dataset.z as 'main' | 'reserve', i);
    else if (a === 'tout') toutVendre();
    else if (a === 'coach' && payerCoach(p, i)) { sauver(); peindre(); const li = $$('.lignes li', corps)[i]; rebond($('.tuile', li), 1.6); claquer($('.nv', li), 1.8); rebond($('.bourse', zone), 1.15); vibrer(20); }
    else if (a === 'pack' && ouvrirPack(p, el.dataset.i!)) { sauver(); peindre(); montrerTirage(true); }
    else if (a === 'taux') voirTaux();
    else if (a === 'raccrocher') demanderRetraite();
    else if (a === 'collection') voirCollection();
    else if (a === 'renvoyer') demanderRenvoi(i);
  });
  peindre(true);
  // Un pack ouvert puis le jeu fermé : le choix attend toujours.
  if (p.tirage) montrerTirage(false);
}
