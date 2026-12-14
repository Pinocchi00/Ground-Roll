import { suivre, type Cote, type Declic, type Fait, type Position } from '../core/combat.ts';
import { niveauDe, orgDe, type Identite, type Partie } from '../core/partie.ts';
import { modele, RARETES, type Cle } from '../core/cartes.ts';
import { $, $$, anime, app, badge, Bande, bilan, claquer, confettis, esc, largeur, taille, vibrer } from './commun.ts';
import { Arene } from './arene.ts';
import { ENJEUX } from './ecranHub.ts';
import { ico } from './icones.ts';
import { garderReglages, reglages } from './reglages.ts';
import { jouerSon, salle, sonDuFait } from './sons.ts';
import { chaqueImage, filCourant } from './temps.ts';

const ORDINAL = (n: number): string => (n === 1 ? '1er' : `${n}e`);
const horloge = (sec: number): string => { const r = Math.max(0, 300 - sec); return `${Math.floor(r / 60)}:${String(Math.floor(r % 60)).padStart(2, '0')}`; };

/** Les cartes dont l'effet change un combat d'un coup : elles ont droit à leur nom en grand. */
const GRANDES = new Set<Cle>(['foudre', 'faucheur', 'eclair', 'garde', 'miracle', 'vies', 'contre', 'boa', 'bulldozer', 'lourde', 'genou', 'slam', 'etau', 'titre', 'limite', 'serie', 'ceintures', 'parFrappe', 'parSol', 'parPhysique']);

/** `grand` : le mot en travers de l'écran. Il prend la couleur de celui à qui il profite : jaune pour toi, rouge pour lui. */
interface Scene { texte: string; duree: number; grand?: { mot: string; sous: string; pour?: Cote } }

/** Ce que chaque fait dit à l'écran, et combien de temps il faut pour le lire. Un enchaînement dure le temps de ses coups. */
function raconter(f: Fait, noms: [string, string], total: number): Scene {
  const a = 'q' in f ? noms[f.q] : '', b = 'q' in f ? noms[f.q ? 0 : 1] : '';
  switch (f.t) {
    case 'round': return { texte: f.n === 1 ? 'C’est parti !' : 'Ça repart !', duree: 620, grand: { mot: `Round ${f.n}`, sous: f.n === total ? 'Dernier round' : `sur ${total}` } };
    case 'coup': return f.touches
      ? { texte: f.fort ? `${a} touche fort : ${f.nom.toLowerCase()}` : f.touches > 1 ? `${a} enchaîne : ${f.nom.toLowerCase()}` : `${a} place : ${f.nom.toLowerCase()}`, duree: f.fort ? 340 : 70 }
      : { texte: f.pos === 'debout' ? `${b} esquive tout` : `${b} se protège`, duree: 50 };
    case 'fauche': return { texte: `${b} tombe, ses jambes ne tiennent plus`, duree: 850, grand: { mot: 'Fauché', sous: `${a} est au-dessus`, pour: f.q } };
    case 'knockdown': return { texte: `${b} va au sol !`, duree: 1200, grand: { mot: 'Knockdown', sous: f.nom, pour: f.q } };
    case 'ralenti': return { texte: `${a} ralentit, ses jambes lâchent`, duree: 480 };
    case 'cage': return f.ok ? { texte: `${a} bloque ${b} contre la cage`, duree: 330 } : { texte: `${b} tourne et s’échappe`, duree: 200 };
    case 'sortie': return { texte: `${a} se décolle de la cage`, duree: 240 };
    case 'amenee': return f.ok ? { texte: `${a} amène ${b} au sol`, duree: 620, grand: { mot: 'Au sol', sous: `${a} est au-dessus`, pour: f.q } } : { texte: `${b} défend l’amenée`, duree: 240 };
    case 'renverse': return { texte: `${a} renverse et passe au-dessus`, duree: 560, grand: { mot: 'Renversé', sous: `${a} est au-dessus`, pour: f.q } };
    case 'releve': return { texte: `${a} se relève`, duree: 260 };
    case 'soumission': return { texte: f.ok ? `${a} serre, ${b} est pris` : `${b} cherche la sortie`, duree: f.ok ? 1350 : 950, grand: { mot: f.nom, sous: `${a} cherche l’abandon`, pour: f.q } };
    case 'miracle': return { texte: `${a} tient encore debout`, duree: 1200, grand: { mot: 'Miraculé', sous: `${a} survit`, pour: f.q } };
    case 'cloche': {
      const [x, y] = f.points, q: Cote = x > y ? 0 : 1;
      return { texte: `Fin du ${ORDINAL(f.n)} round`, duree: 820, grand: { mot: `${x}-${y}`, sous: `${ORDINAL(f.n)} round pour ${noms[q]}`, pour: q } };
    }
    case 'fin': {
      const decision = f.methode.startsWith('D'), tape = f.methode === 'Soumission';
      return {
        texte: decision ? `${a} gagne aux points` : tape ? `${b} abandonne` : `${a} met fin au combat`, duree: decision ? 2600 : 2000,
        grand: { mot: decision ? a : tape ? (f.q ? 'Tu tapes' : 'Il tape') : f.methode, sous: decision ? f.methode : f.detail, pour: f.q },
      };
    }
  }
}

export async function ecranCombat(p: Partie): Promise<void> {
  const b = p.bilan!, a = b.adversaire, org = orgDe(p), fil = filCourant(), nbRounds = b.rounds, deck = new Bande(p.main);
  const noms: [string, string] = [p.identite.nom, a.identite.nom];
  const initiales: [string, string] = noms[0][0] === noms[1][0] ? [noms[0].slice(0, 2), noms[1].slice(0, 2)] : [noms[0][0], noms[1][0]];
  if (initiales[0] === initiales[1]) initiales[1] = `${noms[1][0]}2`;
  // Le palmarès d'avant ce combat : celui d'après dirait déjà qui gagne.
  const [v, d] = bilan(p).split('-').map(Number), avantMoi = `${v - +b.victoire}-${d - +!b.victoire}`;
  const camp = (i: Identite, pal: string, niv: number, q: Cote): string => `<div class="tab-c ${q ? 'b' : 'a'}"><span class="tab-n"><strong style="${taille(i.nom, 24, largeur() / 2 - 92)}">${esc(i.nom)}</strong><small>${pal}</small><b>${niv}</b></span>
    <div class="tab-v">${ico('coeur', 12)}<div class="vie" role="meter" aria-label="Vie de ${esc(i.nom)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100"><i class="suivi"></i><i class="reste"></i></div></div><div class="tab-v" aria-hidden="true">${ico('souffle', 12)}<div class="souffle"><i></i></div></div></div>`;
  app().className = 'combat';
  app().innerHTML = `<canvas class="arene" role="img" aria-label="La cage vue du dessus"></canvas><i class="eclair" aria-hidden="true"></i>
    <div class="haut"><div class="tab">${camp(p.identite, avantMoi, b.moi, 0)}<div class="tab-h"><b>5:00</b><span>R1</span></div>${camp(a.identite, `${a.v}-${a.d}`, niveauDe(a), 1)}</div></div>
    <div class="repere" aria-live="polite"></div>
    <div class="clacs"></div><div class="bas"><div class="recit" role="status"></div>
      <div class="pied"><div class="notes">${Array.from({ length: nbRounds }, (_, i) => `<span><small>R${i + 1}</small><b></b></span>`).join('')}</div><button data-c="vite" aria-pressed="${reglages.vite}" aria-label="Vitesse double">×2</button><button data-c="passer" aria-label="Passer le combat">${ico('fleche', 17)}${ico('fleche', 17)}</button></div></div>`;

  const zone = app();
  if (p.main.length) $('.bas', zone).prepend(deck.el);
  const arene = new Arene($<HTMLCanvasElement>('.arene', zone), { initiales, noms: [noms[0].toUpperCase(), noms[1].toUpperCase()], couleur: org.couleur, enseigne: org.soiree, numero: String(p.carriere.length) });
  const clacs = $('.clacs', zone);
  const cadrer = (): void => arene.mesurer($('.haut', zone).getBoundingClientRect().bottom, zone.getBoundingClientRect().bottom - $('.bas', zone).getBoundingClientRect().top);
  cadrer();
  // Les polices arrivent avec la page ; le cadre se recale si l'écran tourne.
  addEventListener('resize', cadrer);
  const arreter = chaqueImage((ms) => { if (zone.isConnected) arene.image(ms * Math.min(2, fil.vitesse)); else { arreter(); removeEventListener('resize', cadrer); } });

  const vies = $$('.vie', zone), souffles = $$('.souffle', zone), repere = $('.repere', zone), recit = $('.recit', zone), chrono = $('.tab-h b', zone), tour = $('.tab-h span', zone), notes = $$('.notes > span', zone);
  const regler = (): void => { fil.vitesse = reglages.vite ? 1.8 : 1; };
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
  const montrerVie = (q: Cote, x: number): void => {
    vies[q].style.setProperty('--v', String(x));
    vies[q].classList.toggle('faible', x < 0.3);
    vies[q].setAttribute('aria-valuenow', String(Math.round(x * 100)));
  };
  /** L'enchaînement, coup après coup : chacun part, touche ou manque, et retire sa part de vie. */
  async function enchainer(f: Fait & { t: 'coup' }): Promise<void> {
    const c: Cote = f.q ? 0 : 1, perte = Math.max(0, avant[c] - f.vie[c]), l = f.lances;
    let reste = f.touches, vu = avant[c];
    for (let i = 0; i < l; i++) {
      // Les coups qui touchent se répartissent dans l'enchaînement ; un coup fort le conclut.
      const touche = f.fort ? l - i <= reste : Math.floor(((i + 1) * f.touches) / l) > Math.floor((i * f.touches) / l), dernier = touche && reste === 1;
      arene.frapper(f.q, touche, f.fort && dernier);
      if (touche) {
        reste--;
        const part = f.fort ? (dernier ? 0.6 + 0.4 / f.touches : 0.4 / f.touches) : 1 / f.touches;
        vu = dernier ? f.vie[c] : vu - perte * part;
        montrerVie(c, vu);
        arene.degats(c, perte * part * 100, f.fort && dernier);
      }
      if (!passe) jouerSon(touche ? (f.fort && dernier ? `fort${i % 2 as 0 | 1}` : `coup${(f.sec + i) % 3 as 0 | 1 | 2}`) : 'esquive', 0, touche ? 1 : 0.5);
      if (f.fort && dernier) { claquer(vies[c], 1.12); vibrer(30); }
      await fil.attendre(l > 1 ? (f.fort ? 115 : 85) : f.fort ? 190 : 120);
    }
  }
  /** Une carte joue : elle se soulève dans ta main. Les grandes s'écrivent en plus en travers de la cage, et le combat leur laisse leur instant. */
  async function cartes(l: readonly Declic[], f: Fait): Promise<void> {
    if (!l.length || passe) return;
    deck.jouer(l);
    const x = l.find((d) => GRANDES.has(d.cle)), c = x && p.main.find((k) => modele(k.id).cle === x.cle);
    if (!x || !c || f.t === 'fin') { vibrer(10); return; }
    const m = modele(c.id), e = document.createElement('div');
    e.className = 'clac';
    e.style.setProperty('--k', RARETES[m.rar].couleur);
    e.innerHTML = `<b>${m.nom}</b><em>${x.mot}</em>`;
    clacs.replaceChildren(e);
    anime(e, [{ transform: 'scale(1.9)', opacity: 0 }, { transform: 'scale(.95)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }], 190, 'ease-in');
    vibrer(35);
    void fil.attendre(1000).then(() => { if (e.isConnected) e.remove(); });
    await fil.attendre(240);
  }
  /** Les deux noms se percutent, puis l'écran s'ouvre sur la cage. Un toucher passe. */
  async function presenter(): Promise<void> {
    const moitie = (i: Identite, pal: string, niv: number, qui: 'moi' | 'lui'): string => `<div class="en ${qui}">${badge(niv, qui, 66)}<strong style="${taille(i.nom, 100, largeur() - 36)}">${esc(i.nom)}</strong><span>« ${esc(i.surnom)} », ${pal}</span></div>`;
    const e = document.createElement('div'), enjeu = ENJEUX[a.genre], gala = `${org.soiree} ${p.carriere.length}`;
    e.className = 'entree';
    e.setAttribute('aria-hidden', 'true');
    e.innerHTML = `${moitie(p.identite, avantMoi, b.moi, 'moi')}${moitie(a.identite, `${a.v}-${a.d}`, niveauDe(a), 'lui')}<div class="en-c"><span style="${taille(gala, 33, largeur() - 24)}">${gala}</span>${enjeu ? `<small>${enjeu}</small>` : ''}</div>`;
    zone.append(e);
    e.addEventListener('pointerdown', () => { fil.vitesse = 8; }, { once: true });
    const [moi, lui, bande] = [...e.children], coup = 'cubic-bezier(.5,0,.9,.6)', x = (n: number): Keyframe => ({ transform: `translateX(${n}%)` });
    anime(moi, [x(-101), x(0)], 260, coup, 240);
    anime(lui, [x(101), x(0)], 260, coup, 240);
    anime(bande, [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1.25)', offset: 0.6 }, { transform: 'none' }], 220, 'ease-out', 480);
    await fil.attendre(500);
    vibrer(50);
    for (const n of $$('strong, .niv', e)) claquer(n, 1.25);
    await fil.attendre(enjeu ? 950 : 600);
    const partir = (el: Element, fin: string, ms: number): Promise<unknown> => el.animate([{ transform: 'none' }, { transform: fin }], { duration: ms / fil.vitesse, easing: 'cubic-bezier(.6,0,.9,.5)', fill: 'forwards' }).finished;
    await Promise.all([partir(bande, 'scaleY(0)', 140), partir(moi, 'translateY(-101%)', 300), partir(lui, 'translateY(101%)', 300)]);
    e.remove();
    regler();
  }
  salle(true);
  if (reglages.effets) await presenter();
  for (const f of b.resultat.faits) {
    const son = f.t === 'coup' ? null : sonDuFait(f);
    if (son && (!passe || f.t === 'fin')) jouerSon(son);
    if (f.t === 'round') { round = f.n; derniere = 0; tour.textContent = `R${round}`; }
    const s = raconter(f, noms, nbRounds);
    recit.textContent = s.texte;
    recit.style.cssText = taille(s.texte, 24, largeur() - 60);
    [pos, dessus] = suivre(f, pos, dessus);
    arene.jouer(f, pos, dessus);
    if (f.t === 'coup') await enchainer(f);
    f.vie.forEach((x, i) => montrerVie(i as Cote, x));
    await cartes(f.declics ?? [], f);
    f.souffle.forEach((x, i) => souffles[i].style.setProperty('--v', String(x)));
    avant = f.vie;
    if (f.t === 'cloche') {
      const n = notes[f.n - 1];
      n.className = f.points[0] > f.points[1] ? 'a' : 'b';
      $('b', n).textContent = f.points.join('-');
      claquer(n, 1.6);
    }
    const juges = f.t === 'fin' && f.methode.startsWith('D') ? `<span class="juges">${[0, 1, 2].map((j) => { const t = b.resultat.juges.reduce((x, r) => [x[0] + r[j][0], x[1] + r[j][1]], [0, 0]); return `<span><small>Juge ${j + 1}</small><b>${t.join('-')}</b></span>`; }).join('')}</span>` : '';
    repere.innerHTML = s.grand ? `<div class="rep ${s.grand.pour === undefined ? '' : s.grand.pour ? 'r' : 'j'}"><b style="${taille(s.grand.mot, f.t === 'fin' || f.t === 'knockdown' ? 120 : 58, largeur() - 34)}">${esc(s.grand.mot)}</b><span>${esc(s.grand.sous)}</span>${juges}${f.t === 'soumission' ? '<i class="etau"><i></i></i>' : ''}</div>` : '';
    if (s.grand) {
      claquer(repere.firstElementChild, 1.6);
      if (f.t === 'knockdown' || f.t === 'fin') {
        vibrer(f.t === 'fin' ? [60, 50, 120] : 60);
        if (reglages.effets && !passe) $('.eclair', zone).animate([{ opacity: 0.75 }, { opacity: 0 }], { duration: 300, easing: 'ease-out' });
      }
      if (f.t === 'fin' && f.q === 0 && !f.methode.startsWith('D')) confettis(110, zone);
    }
    const de = derniere, etau = repere.querySelector<HTMLElement>('.etau i');
    derniere = f.sec;
    let ecrit = '';
    await fil.animer(s.duree, (t) => {
      const h = horloge(de + (f.sec - de) * Math.min(1, t * 1.5));
      if (h !== ecrit) chrono.textContent = ecrit = h;
      if (etau && f.t === 'soumission') etau.style.transform = `scaleX(${f.serre * Math.min(1, t * 1.35)})`;
    });
    // La prise cède : on le dit avant de repartir.
    if (f.t === 'soumission' && !f.ok) {
      const mot = f.q ? 'Tu t’en sors' : 'Il s’en sort';
      repere.innerHTML = `<div class="rep ${f.q ? 'j' : 'r'}"><b style="${taille(mot, 54, largeur() - 34)}">${mot}</b></div>`;
      claquer(repere.firstElementChild, 1.3);
      if (!passe) jouerSon('echappe');
      await fil.attendre(300);
    }
  }
  salle(false);
  arreter();
  removeEventListener('resize', cadrer);
}
