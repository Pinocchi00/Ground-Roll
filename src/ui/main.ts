import './style.css';
import { AGE_DECLIN, COMBATS_PAR_AN, DEFAITES_FIN, DEFAITES_RENVOI, RANG_TITRE, STATS } from '../core/donnees.ts';
import { continuer, finDuCombat, nouvellePartie, orgDe, signer, victoires, type Partie } from '../core/partie.ts';
import { $, app, bouton, centrerFond, fenetre, iris } from './commun.ts';
import { ecranCamp } from './ecranCamp.ts';
import { ecranCombat } from './ecranCombat.ts';
import { ecranHub } from './ecranHub.ts';
import { ecranResultat } from './ecranResultat.ts';
import { ecranAccueil, ecranCreation, ecranFin, ecranOffres, resume } from './ecransCarriere.ts';
import { tuile } from './icones.ts';
import { garderPartie, garderReglages, lirePartie, reglages } from './reglages.ts';
import { demarrerSons, jouerAir, reglerSons, taireAir } from './sons.ts';
import { demarrerHorloge, nouveauFil } from './temps.ts';

let partie: Partie | null = lirePartie<Partie>();
if (partie?.version !== 2) partie = null;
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
function accueil(): void {
  taireAir();
  ecran(() => ecranAccueil(partie && partie.phase !== 'fin' ? partie : null, () => iris(creation), () => iris(reprendre)));
}
function reprendre(): void { jouer(); jouerAir('depart'); }
function creation(): void {
  taireAir();
  ecran(() => ecranCreation({ s: graine() }, (i) => {
    partie = nouvellePartie(graine(), i);
    sauver();
    iris(reprendre);
  }));
}
/** Affiche l'écran de la phase en cours. La carrière est sauvée à chaque décision, jamais pendant une animation. */
function jouer(): void {
  const p = partie!;
  document.documentElement.style.setProperty('--org', orgDe(p).couleur);
  ecran(() => {
    if (p.phase === 'carriere') ecranHub(p, sauver, jouer);
    else if (p.phase === 'camp') ecranCamp(p, sauver, () => iris(jouer));
    else if (p.phase === 'combat') void ecranCombat(p).then(() => { finDuCombat(p); sauver(); iris(jouer); });
    else if (p.phase === 'resultat') ecranResultat(p, (c) => { taireAir(); continuer(p, c); sauver(); if (p.phase === 'carriere') jouer(); else iris(jouer); });
    else if (p.phase === 'offres') ecranOffres(p, (i) => { signer(p, i); sauver(); jouerAir('signature'); iris(jouer); });
    else {
      const r = reglages.record, v = victoires(p), c = p.ceintures.length;
      const mieux = v > 0 && (!r || c > r.ceintures || (c === r.ceintures && v > r.victoires));
      if (mieux) { reglages.record = { ceintures: c, victoires: v, texte: `${p.identite.nom}, ${resume(p)}` }; garderReglages(); }
      jouerAir('adieu');
      ecranFin(p, mieux, () => { partie = null; sauver(); iris(creation); });
    }
  });
}

const reglage = (cle: 'sons' | 'effets', nom: string): string => bouton(`${nom} <em>${reglages[cle] ? 'Oui' : 'Non'}</em>`, `data-a="${cle}" aria-pressed="${reglages[cle]}"`);
function menu(): void {
  const f = fenetre(`<h2>Menu</h2>
    ${reglage('sons', 'Sons')}${reglage('effets', 'Mouvement et vibrations')}
    <details><summary>Les règles</summary><ul class="aide">
      <li>Choisis un adversaire. Plus il est haut, plus tu montes.</li>
      <li>Au camp, tes dés montent tes statistiques. Les dés pareils rapportent beaucoup plus.</li>
      <li>Dans les ${RANG_TITRE} premiers et après une victoire, tu peux prendre la ceinture. Elle t’ouvre l’étage au-dessus.</li>
      <li>${DEFAITES_RENVOI} défaites de suite : ton organisation te lâche. ${DEFAITES_FIN} de suite : fin de carrière.</li>
      <li>Tu vieillis d’un an tous les ${COMBATS_PAR_AN} combats. Dès ${AGE_DECLIN} ans, le physique recule.</li></ul></details>
    <details><summary>Les huit statistiques</summary><ul class="roles">${STATS.map((s, i) => `<li>${tuile(i, 30)}<span><b>${s.nom}</b><small>${s.role}</small></span></li>`).join('')}</ul></details>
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
  else if (a === 'effets' || a === 'sons') {
    reglages[a] = !reglages[a];
    garderReglages();
    if (a === 'sons') reglerSons(); else document.documentElement.classList.toggle('calme', !reglages.effets);
    el!.setAttribute('aria-pressed', String(reglages[a]));
    $('em', el!).textContent = reglages[a] ? 'Oui' : 'Non';
  }
});
document.documentElement.classList.toggle('calme', !reglages.effets);
demarrerHorloge();
demarrerSons();
// Le site garde le jeu sur le téléphone ; la page seule n'a pas de manifeste et s'en passe.
if (import.meta.env.PROD && 'serviceWorker' in navigator && $('link[rel=manifest]')) {
  navigator.serviceWorker.register('./sw.js').catch((err: unknown) => console.warn('Pas de mode hors connexion', err));
  void navigator.storage?.persist?.();
}
accueil();
