import { suivre, type Cote, type Fait, type Position } from '../core/combat.ts';
import { niveau } from '../core/donnees.ts';
import { defaites, orgDe, rounds, victoires, type Identite, type Partie } from '../core/partie.ts';
import { $, $$, app, bouton, claquer, confettis, esc, largeur, taille, vibrer } from './commun.ts';
import { Arene } from './arene.ts';
import { ico, icoStat, type Icone } from './icones.ts';
import { garderReglages, reglages } from './reglages.ts';
import { jouerAir, jouerSon, salle, sonDuFait } from './sons.ts';
import { chaqueImage, filCourant } from './temps.ts';

const ORDINAL = (n: number): string => (n === 1 ? '1er' : `${n}e`);
const horloge = (sec: number): string => { const r = Math.max(0, 300 - sec); return `${Math.floor(r / 60)}:${String(Math.floor(r % 60)).padStart(2, '0')}`; };
const NOM_POSITION: Record<Position, string> = { debout: 'Debout', cage: 'Contre la cage', sol: 'Au sol' };
const SIGNE: Record<Position, number> = { debout: 0, cage: 2, sol: 4 };

/** `grand` : le mot en travers de l'écran. Il prend la couleur de celui à qui il profite : jaune pour toi, rouge pour lui. */
interface Scene { texte: string; duree: number; grand?: { mot: string; sous: string; pour?: Cote }; frise?: Icone | number }

/** Ce que chaque fait dit à l'écran, et combien de temps il faut pour le lire. */
function raconter(f: Fait, noms: [string, string], total: number): Scene {
  const a = 'q' in f ? noms[f.q] : '', b = 'q' in f ? noms[f.q ? 0 : 1] : '';
  switch (f.t) {
    case 'round': return { texte: f.n === 1 ? 'C’est parti !' : 'Ça repart !', duree: 950, grand: { mot: `Round ${f.n}`, sous: f.n === total ? 'Dernier round' : `sur ${total}` } };
    case 'coup': return f.touche
      ? { texte: f.fort ? `${a} touche fort : ${f.nom.toLowerCase()}` : `${f.nom} de ${a}`, duree: f.fort ? 620 : 430 }
      : { texte: f.pos === 'debout' ? `${b} esquive` : `${b} se protège`, duree: 330 };
    case 'knockdown': return { texte: `${a} envoie ${b} au tapis`, duree: 1500, grand: { mot: 'Knockdown', sous: `${f.nom} de ${a}`, pour: f.q }, frise: 'ko' };
    case 'ralenti': return { texte: `${a} ne sent plus sa jambe`, duree: 950, grand: { mot: 'Jambe coupée', sous: `${a} est ralenti`, pour: f.q ? 0 : 1 }, frise: 1 };
    case 'cage': return f.ok ? { texte: `${a} plaque ${b} contre la cage`, duree: 750 } : { texte: `${b} évite l’accrochage`, duree: 380 };
    case 'sortie': return { texte: `${a} se décolle de la cage`, duree: 600 };
    case 'amenee': return f.ok
      ? { texte: `${a} amène ${b} au sol`, duree: 1250, grand: { mot: 'Au sol', sous: f.eclair ? `Amenée éclair de ${a}` : `${a} est au-dessus`, pour: f.q }, frise: 3 }
      : { texte: `${b} défend l’amenée`, duree: 560 };
    case 'releve': return { texte: `${a} se relève`, duree: 700 };
    case 'soumission': return { texte: f.ok ? `${a} serre, ${b} est pris` : `${b} cherche la sortie`, duree: f.ok ? 1500 : 1900, grand: { mot: 'Soumission', sous: `${f.nom} de ${a}`, pour: f.q }, frise: 4 };
    case 'miracle': return { texte: `${a} tient encore debout`, duree: 1300, grand: { mot: 'Miraculé', sous: `${a} survit`, pour: f.q }, frise: 7 };
    case 'cloche': return { texte: `Fin du ${ORDINAL(f.n)} round`, duree: f.n === total ? 700 : 800 };
    case 'fin': {
      const decision = f.methode.startsWith('D');
      return {
        texte: decision ? `${a} gagne aux points` : f.methode === 'Soumission' ? `${b} abandonne` : `${a} met fin au combat`, duree: 1900,
        grand: { mot: decision ? 'Décision' : f.methode === 'Soumission' ? (f.q ? 'Tu tapes' : 'Il tape') : f.methode, sous: decision ? `${a} · ${f.methode === 'Décision unanime' ? 'unanime' : 'partagée'}` : f.detail, pour: f.q },
        frise: decision ? 'juges' : f.methode === 'Soumission' ? 4 : 'ko',
      };
    }
  }
}

export async function ecranCombat(p: Partie): Promise<void> {
  const b = p.bilan!, a = b.adversaire, org = orgDe(p), fil = filCourant(), nbRounds = rounds(p, a);
  const perdu = !b.victoire;
  const noms: [string, string] = [p.identite.nom, a.identite.nom];
  const initiales: [string, string] = noms[0][0] === noms[1][0] ? [noms[0].slice(0, 2), noms[1].slice(0, 2)] : [noms[0][0], noms[1][0]];
  if (initiales[0] === initiales[1]) initiales[1] = `${noms[1][0]}2`;
  const camp = (i: Identite, v: number, d: number, niv: number, q: Cote): string => `<div class="tab-c ${q ? 'b' : 'a'}"><strong style="${taille(i.nom, 30, largeur() / 2 - 62)}">${esc(i.nom)}</strong>
    <span class="tab-i"><b>${v}-${d}</b><span>Niv ${niv}</span></span><div class="vie" role="meter" aria-label="Vie de ${esc(i.nom)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100"><i class="suivi"></i><i class="reste"></i></div></div>`;
  app().className = 'combat';
  app().innerHTML = `<canvas class="arene" role="img" aria-label="La cage vue du dessus"></canvas><i class="eclair" aria-hidden="true"></i>
    <div class="haut"><div class="tab">
      ${camp(p.identite, victoires(p) - +b.victoire, defaites(p) - +perdu, niveau(p.stats), 0)}
      <div class="tab-h"><span>Round 1</span><b>5:00</b></div>
      ${camp(a.identite, a.v, a.d, niveau(a.stats), 1)}</div>
    <div class="etats" role="status">${(['debout', 'cage', 'sol'] as const).map((x) => `<span data-p="${x}">${icoStat(SIGNE[x], 19, 'var(--f)')}<span><b>${NOM_POSITION[x]}</b><small></small></span></span>`).join('')}</div></div>
    <div class="repere" aria-live="polite"></div>
    <div class="bas"><div class="recit"><span class="recit-q"></span><b class="recit-t"></b></div>
      <div class="frise">${Array.from({ length: nbRounds }, (_, i) => `<span><em>R${i + 1}</em></span>`).join('')}<i class="tete"></i></div>
      <div class="action deux">${bouton('Vitesse ×2', `data-c="vite" aria-pressed="${reglages.vite}"`, 'petit')}${bouton(`Passer ${ico('fleche', 15)}`, 'data-c="passer"', 'petit')}</div></div>`;

  const zone = app(), arene = new Arene($<HTMLCanvasElement>('.arene', zone), {
    initiales, noms: [noms[0].toUpperCase(), noms[1].toUpperCase()], couleur: org.couleur, enseigne: org.soiree, numero: String(p.carriere.length), petiteCage: org.regle === 'cage',
  });
  const cadrer = (): void => arene.mesurer($('.haut', zone).getBoundingClientRect().bottom, zone.getBoundingClientRect().bottom - $('.bas', zone).getBoundingClientRect().top);
  cadrer();
  // Les polices arrivent avec la page ; le cadre se recale si l'écran tourne.
  addEventListener('resize', cadrer);
  const arreter = chaqueImage((ms) => { if (zone.isConnected) arene.image(ms * Math.min(2, fil.vitesse)); else { arreter(); removeEventListener('resize', cadrer); } });

  const vies = $$('.vie', zone), repere = $('.repere', zone), recitQ = $('.recit-q', zone), recitT = $('.recit-t', zone), tete = $('.tete', zone), boite = $('.tab-h', zone), cases = $$('.frise > span', zone);
  const regler = (): void => { fil.vitesse = reglages.vite ? 2 : 1; };
  regler();
  let passe = false;
  zone.addEventListener('click', (e) => {
    const c = (e.target as HTMLElement).closest<HTMLElement>('[data-c]');
    if (c?.dataset.c === 'vite') {
      reglages.vite = !reglages.vite;
      garderReglages();
      c.setAttribute('aria-pressed', String(reglages.vite));
      if (!passe) regler();
    } else if (c) { passe = true; fil.vitesse = 60; }
  });

  let pos: Position = 'debout', dessus: Cote = 0, round = 1, derniere = 0, avant: readonly [number, number] = [1, 1];
  const montrerVie = (v: readonly [number, number]): void => v.forEach((x, i) => {
    vies[i].style.setProperty('--v', String(x));
    vies[i].classList.toggle('faible', x < 0.3);
    vies[i].setAttribute('aria-valuenow', String(Math.round(x * 100)));
  });
  salle(true);
  for (const f of b.resultat.faits) {
    const son = sonDuFait(f);
    if (son && (!passe || f.t === 'fin')) jouerSon(son);
    if (f.t === 'fin') { salle(false); jouerAir(perdu ? 'defaite' : b.suite === 'ceinture' ? 'ceinture' : 'victoire'); }
    if (f.t === 'round') { round = f.n; derniere = 0; }
    [pos, dessus] = suivre(f, pos, dessus);
    const s = raconter(f, noms, nbRounds), total = (round - 1 + f.sec / 300) / nbRounds;
    arene.jouer(f, pos, dessus);
    montrerVie(f.vie);
    if (f.t !== 'round') f.vie.forEach((v, i) => {
      const perduPoints = Math.round((avant[i] - v) * 100);
      arene.degats(i as Cote, perduPoints);
      if (perduPoints >= 8) claquer(vies[i], 1.12);
    });
    avant = f.vie;
    $$('[data-p]', zone).forEach((x) => {
      const on = x.dataset.p === pos, qui = on && pos !== 'debout' ? (dessus ? 'r' : 'j') : on ? 'n' : '';
      if (x.dataset.q === qui) return;
      x.dataset.q = qui;
      x.className = `${on ? 'on' : ''} ${qui}`;
      $('small', x).textContent = !on || pos === 'debout' ? '' : pos === 'sol' ? (dessus ? 'lui au-dessus' : 'toi au-dessus') : dessus ? 'il te bloque' : 'tu le bloques';
      if (on) claquer(x, 1.2);
    });
    recitQ.textContent = `${ORDINAL(round)} round · ${horloge(f.sec)}`;
    recitT.textContent = s.texte;
    recitT.style.cssText = taille(s.texte, 25, largeur() - 60);
    boite.firstElementChild!.textContent = `Round ${round}`;
    if (s.frise) {
      // À sa place dans le round, mais jamais sur la marque d'avant ; un round trop plein garde les premières.
      const boiteR = cases[round - 1], deja = boiteR.querySelectorAll<HTMLElement>('i'), l = boiteR.clientWidth, lui = s.grand?.pour === 1;
      const x = Math.min(l - 15, Math.max(36, (f.sec / 300) * l, deja.length ? parseFloat(deja[deja.length - 1].style.left) + 28 : 0));
      if (f.t === 'fin' || !deja.length || x - parseFloat(deja[deja.length - 1].style.left) >= 27) {
        const i = document.createElement('i'), fond = lui ? '#E23A2B' : '#F0B220';
        if (f.t === 'fin' && deja.length && x - parseFloat(deja[deja.length - 1].style.left) < 27) deja[deja.length - 1].remove();
        i.className = `octr ${lui ? 'r' : ''}`;
        i.style.left = `${x}px`;
        i.innerHTML = typeof s.frise === 'number' ? icoStat(s.frise, 17, fond) : ico(s.frise, 16, fond);
        boiteR.append(i);
        claquer(i);
      }
    }
    repere.innerHTML = s.grand ? `<div class="rep ${s.grand.pour === undefined ? '' : s.grand.pour ? 'r' : 'j'}"><b style="${taille(s.grand.mot, f.t === 'fin' || f.t === 'knockdown' ? 140 : 74, largeur() - 34)}">${s.grand.mot}</b><span>${s.grand.sous}</span>${f.t === 'soumission' ? '<i class="etau"><i></i></i>' : ''}</div>` : '';
    if (s.grand) {
      claquer(repere.firstElementChild, 1.7);
      if (f.t === 'knockdown' || f.t === 'fin') {
        vibrer(f.t === 'fin' ? [60, 50, 120] : 60);
        if (reglages.effets && !passe) $('.eclair', zone).animate([{ opacity: 0.85 }, { opacity: 0 }], { duration: 260, easing: 'ease-out' });
      }
      if (f.t === 'fin' && f.q === 0 && !f.methode.startsWith('D')) confettis(130, zone);
    }
    const de = derniere;
    derniere = f.sec;
    const chrono = $('b', boite), etau = repere.querySelector<HTMLElement>('.etau i');
    await fil.animer(s.duree, (t) => {
      chrono.textContent = horloge(de + (f.sec - de) * Math.min(1, t * 1.5));
      tete.style.left = `${(total - ((f.sec - de) / 300 / nbRounds) * (1 - Math.min(1, t * 1.5))) * 100}%`;
      if (etau && f.t === 'soumission') etau.style.width = `${f.serre * Math.min(1, t * 1.35) * 100}%`;
    });
    // La prise cède : on le dit avant de repartir.
    if (f.t === 'soumission' && !f.ok) {
      repere.innerHTML = `<div class="rep ${f.q ? 'j' : 'r'}"><b style="${taille('Il s’en sort', 60, largeur() - 34)}">${f.q ? 'Tu t’en sors' : 'Il s’en sort'}</b></div>`;
      claquer(repere.firstElementChild, 1.3);
      if (!passe) jouerSon('echappe');
      await fil.attendre(500);
    }
  }
  arreter();
  removeEventListener('resize', cadrer);
}
