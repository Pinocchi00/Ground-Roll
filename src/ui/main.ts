import './style.css';
import type { Mode } from '../core/course.ts';
import { AGE_DECLIN, AGE_FIN, COUT_DEFAITE, DEFAITES_COURSE, DEFAITES_FIN, DEFAITES_RENVOI, ETAPE_SECRETE, ORGS, RANG_TITRE } from '../core/donnees.ts';
import { continuer, defaites, DUREE, finDuCombat, migrer, NB_COACHS, nouvellePartie, orgDe, PRIME, rester, signer, victoires, type Partie } from '../core/partie.ts';
import { nouveauxSucces, SUCCES } from '../core/succes.ts';
import { $, app, bouton, centrerFond, fenetre, iris } from './commun.ts';
import { teindreTunnel, TUNNEL } from './arene.ts';
import { calculerCote } from './cotes.ts';
import { ecranCamp } from './ecranCamp.ts';
import { ecranCombat } from './ecranCombat.ts';
import { ecranHub } from './ecranHub.ts';
import { ecranResultat } from './ecranResultat.ts';
import { ecranAccueil, ecranCreation, ecranFin, ecranOffres, resume } from './ecransCarriere.ts';
import { garderCourse, garderPartie, garderReglages, lireCourse, lirePartie, reglages } from './reglages.ts';
import { ambiance, demarrerSons, jouerAir, reglerSons, taireAir } from './sons.ts';
import { nouveauFil } from './temps.ts';

// Une sauvegarde indépendante par mode : les vieilles carrières v4/v5 sont migrées vers v6.
let carriereSauvee: Partie | null = migrer(lirePartie<{ version: number }>());
let courseSauvee: Partie | null = migrer(lireCourse<{ version: number }>());
let partie: Partie | null = null;
const sauver = (): void => {
  if (!partie) return;
  if (partie.mode === 'course') { courseSauvee = partie; garderCourse(partie); }
  else { carriereSauvee = partie; garderPartie(partie); }
};
const effacerMode = (m: Mode): void => {
  if (m === 'course') { courseSauvee = null; garderCourse(null); }
  else { carriereSauvee = null; garderPartie(null); }
  if (partie?.mode === m) partie = null;
};
const graine = (): number => Math.floor(Math.random() * 2 ** 31);

/** Change d'écran : coupe le fil du précédent et remplace la zone entière, donc tous ses écouteurs. */
function ecran(f: () => void): void {
  nouveauFil();
  const neuf = document.createElement('main');
  neuf.id = 'app';
  app().replaceWith(neuf);
  centrerFond(null);
  f();
}
/** La couleur de l'organisation, partout : les blocs et le tunnel du fond. */
let teinte = '';
function teindre(couleur: string): void {
  if (couleur === teinte) return;
  teinte = couleur;
  document.documentElement.style.setProperty('--org', couleur);
  const peindre = (): void => teindreTunnel($<HTMLCanvasElement>('.fond canvas'), teinte);
  if (TUNNEL.complete) peindre(); else TUNNEL.addEventListener('load', peindre, { once: true });
}
function accueil(): void {
  taireAir();
  ambiance('camp');
  document.documentElement.classList.remove('secrete');
  ecran(() => ecranAccueil(
    carriereSauvee && carriereSauvee.phase !== 'fin' ? carriereSauvee : null,
    courseSauvee && courseSauvee.phase !== 'fin' ? courseSauvee : null,
    (m) => iris(() => creation(m)),
    (m) => { partie = m === 'course' ? courseSauvee : carriereSauvee; iris(jouer); },
  ));
}
function creation(mode: Mode): void {
  taireAir();
  document.documentElement.classList.remove('secrete');
  ecran(() => ecranCreation({ s: graine() }, mode, (i, d) => {
    partie = nouvellePartie(graine(), i, d, mode);
    avancer();
  }));
}
/** Sauve, et passe à la suite. Les chances se calculent pendant que les blocs traversent l'écran. */
function avancer(): void {
  const p = partie!;
  sauver();
  if (p.phase === 'carriere') for (const a of p.offres) void calculerCote(p, a);
  iris(jouer);
}
/** Affiche l'écran de la phase en cours. La partie est sauvée à chaque décision, jamais pendant une animation. */
function jouer(): void {
  const p = partie!;
  teindre(orgDe(p).couleur);
  document.documentElement.classList.toggle('secrete', p.mode === 'course' && p.org === ETAPE_SECRETE);
  // Les succès se gagnent en route ; la fin de partie les annonce tous ensemble.
  const neufs = nouveauxSucces(p, reglages.succes);
  if (neufs.length) { const ids = neufs.map((s) => s.id); reglages.succes = [...reglages.succes, ...ids]; p.succes.push(...ids); garderReglages(); sauver(); }
  ambiance(p.phase === 'combat' ? 'combat' : 'camp');
  ecran(() => {
    if (p.phase === 'carriere') ecranHub(p, sauver, () => iris(jouer));
    else if (p.phase === 'camp') ecranCamp(p, sauver, () => iris(jouer));
    else if (p.phase === 'combat') void ecranCombat(p).then(() => { finDuCombat(p); avancer(); });
    else if (p.phase === 'resultat') ecranResultat(p, (c) => { taireAir(); continuer(p, c); avancer(); });
    else if (p.phase === 'offres') ecranOffres(p, (org, c) => { signer(p, org, c); avancer(); }, () => { rester(p); avancer(); }, sauver);
    else if (p.mode === 'course') {
      const r = reglages.recordCourse, v = victoires(p), d = defaites(p), c = p.ceintures.length, u = p.course!.victoireUltime;
      const mieux = v > 0 && (!r
        || (+u > +r.ultime)
        || (u === r.ultime && p.org > r.etape)
        || (u === r.ultime && p.org === r.etape && p.rang < r.rang)
        || (u === r.ultime && p.org === r.etape && p.rang === r.rang && v > r.victoires));
      if (mieux) { reglages.recordCourse = { etape: p.org, rang: p.rang, victoires: v, defaites: d, ceintures: c, ultime: u, texte: `${p.identite.nom}, ${resume(p)}` }; garderReglages(); }
      jouerAir(u ? 'ceinture' : 'adieu');
      ecranFin(p, mieux && (r !== null || c > 0 || u), SUCCES.filter((s) => p.succes.includes(s.id)), () => { effacerMode('course'); iris(() => creation('course')); });
    } else {
      const r = reglages.record, v = victoires(p), c = p.ceintures.length;
      const mieux = v > 0 && (!r || c > r.ceintures || (c === r.ceintures && v > r.victoires));
      if (mieux) { reglages.record = { ceintures: c, victoires: v, texte: `${p.identite.nom}, ${resume(p)}` }; garderReglages(); }
      jouerAir('adieu');
      // Une toute première carrière sans ceinture n'a rien à battre : on ne la fête pas.
      ecranFin(p, mieux && (r !== null || c > 0), SUCCES.filter((s) => p.succes.includes(s.id)), () => { effacerMode('carriere'); iris(() => creation('carriere')); });
    }
  });
}

const reglage = (cle: 'sons' | 'musique' | 'effets', nom: string): string => bouton(`${nom} <em>${reglages[cle] ? 'Oui' : 'Non'}</em>`, `data-a="${cle}" aria-pressed="${reglages[cle]}"`);
function menu(): void {
  const course = partie?.mode === 'course';
  const regles = course
    ? `<li>À niveau égal, une chance sur deux.</li>
      <li>Les dés pareils rapportent beaucoup plus.</li>
      <li>${NB_COACHS} entraîneurs au plus.</li>
      <li>Niveaux fixes : passe les gardiens (top 25, 15, 5 en amateur ; top 15 et 5 chez les pros), gagne 1 combat dans le top 5, puis défie le champion.</li>
      <li>Une fois un gardien battu, une défaite ne te fait jamais redescendre sous lui.</li>
      <li>Gagner avant la limite : bourse +${PRIME * 100} %.</li>
      <li>Pas d’âge, pas de limite de combats. ${DEFAITES_COURSE} défaites d’affilée : fin de course.</li>`
    : `<li>À niveau égal, une chance sur deux.</li>
      <li>Les dés pareils rapportent beaucoup plus.</li>
      <li>${NB_COACHS} entraîneurs au plus.</li>
      <li>Top ${RANG_TITRE} et une victoire : la ceinture s’ouvre.</li>
      <li>Champion, ou trop fort pour ton organisation : deux victoires de suite, et les autres t’appellent.</li>
      <li>Gagner avant la limite : bourse +${PRIME * 100} %.</li>
      <li>${DEFAITES_RENVOI} défaites de suite : ton organisation te lâche. ${DEFAITES_FIN} de suite : fin de carrière.</li>
      <li>${DUREE} combats au plus. Chaque défaite t’en coûte ${COUT_DEFAITE}. Dès ${AGE_DECLIN} ans, le physique recule. À ${AGE_FIN} ans, c’est fini.</li>`;
  const f = fenetre(`<h2>Menu</h2>
    ${reglage('sons', 'Sons')}${reglage('musique', 'Musique')}${reglage('effets', 'Mouvement et vibrations')}
    <details><summary>Les règles</summary><ul class="aide">${regles}</ul></details>
    ${bouton('Écran titre', 'data-v="accueil"')}${bouton('Reprendre', 'data-v="fermer"', 'jaune')}`);
  f.el.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-v]');
    if (!b) return;
    f.fermer();
    if (b.dataset.v === 'accueil') accueil();
  });
}
document.addEventListener('click', (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>('[data-a]'), a = el?.dataset.a;
  if (a === 'menu' && !$('.voile')) menu();
  else if (a === 'effets' || a === 'sons' || a === 'musique') {
    reglages[a] = !reglages[a];
    garderReglages();
    if (a !== 'effets') reglerSons(); else document.documentElement.classList.toggle('calme', !reglages.effets);
    el!.setAttribute('aria-pressed', String(reglages[a]));
    $('em', el!).textContent = reglages[a] ? 'Oui' : 'Non';
  }
});
document.documentElement.classList.toggle('calme', !reglages.effets);
const activeInit = carriereSauvee ?? courseSauvee;
teindre(activeInit ? orgDe(activeInit).couleur : ORGS[0].couleur);
demarrerSons();
// Le site garde le jeu sur le téléphone ; la page seule n'a pas de manifeste et s'en passe.
if (import.meta.env.PROD && 'serviceWorker' in navigator && $('link[rel=manifest]')) {
  navigator.serviceWorker.register('./sw.js').catch((err: unknown) => console.warn('Pas de mode hors connexion', err));
  void navigator.storage?.persist?.();
}
accueil();
