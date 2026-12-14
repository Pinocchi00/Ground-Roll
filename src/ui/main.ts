import './style.css';
import { FAILLE } from '../core/camp.ts';
import { AGE_DECLIN, AGE_FIN, COUT_DEFAITE, DEFAITES_FIN, DEFAITES_RENVOI, ORGS, RANG_TITRE } from '../core/donnees.ts';
import { continuer, DUREE, finDuCombat, NB_COACHS, nouvellePartie, noterSucces, orgDe, PRIME, rester, signer, type Partie } from '../core/partie.ts';
import { nouveauxSucces, SUCCES } from '../core/succes.ts';
import { $, app, bouton, centrerFond, fenetre, iris } from './commun.ts';
import { teindreTunnel, TUNNEL } from './arene.ts';
import { calculerCote } from './cotes.ts';
import { ecranCamp } from './ecranCamp.ts';
import { ecranCombat } from './ecranCombat.ts';
import { ecranHub } from './ecranHub.ts';
import { ecranResultat } from './ecranResultat.ts';
import { ecranAccueil, ecranCreation, ecranFin, ecranOffres, resume } from './ecransCarriere.ts';
import { garderPartie, garderReglages, lirePartie, reglages } from './reglages.ts';
import { ambiance, demarrerSons, jouerAir, reglerSons, taireAir } from './sons.ts';
import { nouveauFil } from './temps.ts';

// Les règles ont changé en profondeur : une carrière d'avant ne peut pas continuer. Les succès et le record restent.
const gardee = lirePartie<{ version: number }>();
let partie = gardee?.version === 4 ? gardee as Partie : null;
const sauver = (): void => garderPartie(partie);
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
  ecran(() => ecranAccueil(partie && partie.phase !== 'fin' ? partie : null, () => iris(creation), () => iris(jouer)));
}
function creation(): void {
  taireAir();
  ecran(() => ecranCreation({ s: graine() }, (i, d) => {
    partie = nouvellePartie(graine(), i, d, reglages.succes);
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
/** Affiche l'écran de la phase en cours. La carrière est sauvée à chaque décision, jamais pendant une animation. */
function jouer(): void {
  const p = partie!;
  teindre(orgDe(p).couleur);
  // Les succès se gagnent en route ; la fin de carrière les annonce tous ensemble.
  const neufs = nouveauxSucces(p, reglages.succes);
  if (neufs.length) { const ids = neufs.map((s) => s.id); reglages.succes = [...reglages.succes, ...ids]; noterSucces(p, ids, reglages.succes); garderReglages(); sauver(); }
  ambiance(p.phase === 'combat' ? 'combat' : 'camp');
  ecran(() => {
    if (p.phase === 'carriere') ecranHub(p, sauver, () => iris(jouer));
    else if (p.phase === 'camp') ecranCamp(p, sauver, () => iris(jouer));
    else if (p.phase === 'combat') void ecranCombat(p).then(() => { finDuCombat(p); avancer(); });
    else if (p.phase === 'resultat') ecranResultat(p, (c) => { taireAir(); continuer(p, c); avancer(); });
    else if (p.phase === 'offres') ecranOffres(p, (org, c) => { signer(p, org, c); avancer(); }, () => { rester(p); avancer(); }, sauver);
    else {
      const r = reglages.record, mieux = p.gloire > (r?.gloire ?? 0);
      if (mieux) { reglages.record = { gloire: p.gloire, texte: `${p.identite.nom}, ${resume(p)}` }; garderReglages(); }
      jouerAir('adieu');
      // Une toute première carrière sans ceinture n'a rien à battre : on ne la fête pas.
      ecranFin(p, mieux && (r !== null || p.ceintures.length > 0), SUCCES.filter((s) => p.succes.includes(s.id)), () => { partie = null; sauver(); iris(creation); });
    }
  });
}

const reglage = (cle: 'sons' | 'musique' | 'effets', nom: string): string => bouton(`${nom} <em>${reglages[cle] ? 'Oui' : 'Non'}</em>`, `data-a="${cle}" aria-pressed="${reglages[cle]}"`);
function menu(): void {
  const f = fenetre(`<h2>Menu</h2>
    ${reglage('sons', 'Sons')}${reglage('musique', 'Musique')}${reglage('effets', 'Mouvement et vibrations')}
    <details><summary>Les règles</summary><ul class="aide">
      <li>À niveau égal, une chance sur deux.</li>
      <li>Des dés pareils donnent de la forme pour ce soir, et des points pour toujours.</li>
      <li>Sur un point faible de l’adversaire, la forme compte ×${FAILLE}.</li>
      <li>${NB_COACHS} entraîneurs au plus.</li>
      <li>Top ${RANG_TITRE} et une victoire : la ceinture s’ouvre.</li>
      <li>Champion, ou trop fort pour ton organisation : deux victoires de suite, et les autres t’appellent.</li>
      <li>Gagner avant la limite : bourse +${PRIME * 100} %.</li>
      <li>${DEFAITES_RENVOI} défaites de suite : ton organisation te lâche. ${DEFAITES_FIN} de suite : fin de carrière.</li>
      <li>${DUREE} combats au plus. Chaque défaite t’en coûte ${COUT_DEFAITE}.</li>
      <li>Dès ${AGE_DECLIN} ans, le physique recule. À ${AGE_FIN} ans, c’est fini.</li></ul></details>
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
teindre(partie ? orgDe(partie).couleur : ORGS[0].couleur);
demarrerSons();
// Le site garde le jeu sur le téléphone ; la page seule n'a pas de manifeste et s'en passe.
if (import.meta.env.PROD && 'serviceWorker' in navigator && $('link[rel=manifest]')) {
  navigator.serviceWorker.register('./sw.js').catch((err: unknown) => console.warn('Pas de mode hors connexion', err));
  void navigator.storage?.persist?.();
}
accueil();
