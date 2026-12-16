import { AGE_FIN, ETAPE_SECRETE, ORGS, orgParIndice, SOMMET } from '../core/donnees.ts';
import { RARETES } from '../core/cartes.ts';
import { modelePassif, textePassif } from '../core/passifs.ts';
import { derniers, niveauDe, orgDe, palmares, pro, type Partie, type Suite } from '../core/partie.ts';
import { centre, $, $$, anime, app, argent, arrivee, badge, bilan, bloc, bouton, claquer, compter, confettis, ecouter, entete, esc, largeur, marques, taille, texteRang, vibrer } from './commun.ts';
import { ceintureOr } from './ceinture.ts';
import { boutonChoix, brancherChoix, htmlChoix, retourner } from './choix.ts';
import { ico } from './icones.ts';
import { Rayons } from './rayons.ts';
import { reglages } from './reglages.ts';
import { jouerAir, jouerSon } from './sons.ts';
import { filCourant } from './temps.ts';

const SUITES: Partial<Record<Suite, [string, string]>> = {
  signature: ['v', 'On te propose un contrat pro'],
  contrats: ['v', 'D’autres organisations te veulent'],
  gardien: ['v', 'Gardien battu ! Tu passes au palier suivant'],
  ultime: ['or', 'Miracle absolu : tu as conquis Black Crown'],
  renvoi: ['d', 'Trois défaites de suite : contrat rompu'],
  descente: ['', 'Une organisation à ton niveau t’appelle'],
  perdue: ['d', 'Tu perds ta ceinture'],
  fin: ['d', 'Quatre défaites de suite : c’est fini'],
};

export function ecranResultat(p: Partie, suite: (carte: string | null) => void): void {
  const b = p.bilan!, a = b.adversaire, r = b.resultat, zone = app(), gagne = b.victoire, sacre = b.suite === 'ceinture' || b.suite === 'ultime';
  jouerAir(gagne ? (sacre ? 'ceinture' : 'victoire') : 'defaite');
  // Un titre se fête d'abord, seul à l'écran. Le résultat vient après.
  if (sacre) couronner(p, () => montrer()); else montrer();

  function montrer(): void {
    const course = p.mode === 'course';
    const fil = filCourant(), aux = r.methode.startsWith('D'), l = largeur();
    const quoi = b.dernier && b.suite !== 'fin'
      ? ['d', `${AGE_FIN} ans : c’était ton dernier combat`]
      : course && b.suite === 'fin'
        ? ['d', 'Trois défaites de suite : fin de course']
        : course && b.suite === 'ceinture' && p.org === SOMMET
          ? ['or', 'Une dernière organisation secrète s’ouvre : Black Crown']
          : course && b.suite === 'ceinture' && p.org < SOMMET
            ? ['v', `Direction ${orgParIndice(p.org + 1).nom} !`]
            : SUITES[b.suite];
    const [r0, r1] = b.rang, gain = b.bourse + b.prime + b.interets;
    const [x, y] = r.chiffres, min = (s: number): string => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`, pc = (t: number, n: number): string => (n ? `${Math.round((100 * t) / n)} %` : '—');
    const lignes: [string, number, number, string, string][] = [
      ['Coups touchés', x.touches, y.touches, String(x.touches), String(y.touches)], ['Coups lancés', x.lances, y.lances, String(x.lances), String(y.lances)],
      ['Précision', x.touches / Math.max(1, x.lances), y.touches / Math.max(1, y.lances), pc(x.touches, x.lances), pc(y.touches, y.lances)],
      ['Knockdowns', x.knockdowns, y.knockdowns, String(x.knockdowns), String(y.knockdowns)], ['Amenées au sol', x.amenees, y.amenees, `${x.amenees}/${x.tentees}`, `${y.amenees}/${y.tentees}`],
      ['Soumissions tentées', x.soumissions, y.soumissions, String(x.soumissions), String(y.soumissions)], ['Contrôle', x.controle, y.controle, min(x.controle), min(y.controle)],
    ];
    const fin = r.faits[r.faits.length - 1], vie = fin.vie.map((v) => Math.round(v * 100));
    lignes.push(['Vie restante', vie[0], vie[1], String(vie[0]), String(vie[1])]);
    const notes = r.juges.length ? `<table class="juges-t"><tr><th></th>${r.juges.map((_, i) => `<th>R${i + 1}</th>`).join('')}${aux ? '<th>Total</th>' : ''}</tr>${[0, 1, 2].map((j) => `<tr><th>Juge ${j + 1}</th>${r.juges.map((t) => `<td class="${t[j][0] > t[j][1] ? 'a' : 'b'}">${t[j].join('-')}</td>`).join('')}${aux ? `<td class="t ${r.juges.reduce((s, t) => s + t[j][0] - t[j][1], 0) >= 0 ? 'a' : 'b'}">${[0, 1].map((q) => r.juges.reduce((s, t) => s + t[j][q], 0)).join('-')}</td>` : ''}</tr>`).join('')}</table>` : '';
    const entreDeux = (nom: string, niv: number, qui: 'moi' | 'lui'): string => `<span class="v-c ${qui}">${badge(niv, qui, 38)}<strong style="${taille(nom, 24, l / 2 - 78)}">${esc(nom)}</strong></span>`;
    zone.className = `resultat ${gagne ? 'gagne' : 'perdu'}`;
    zone.innerHTML = `${entete('Résultat', p.argent - gain)}
    <div class="corps">
    <div class="verdict"><div class="verdict-i"><strong class="v-mot">${gagne ? 'Victoire' : 'Défaite'}</strong>
      <span class="v-com"><b>${r.methode}</b>${aux ? r.detail : `${r.detail}, round ${r.round} à ${min(r.sec)}`}</span></div>
      <div class="v-qui">${entreDeux(p.identite.nom, b.moi, 'moi')}${entreDeux(a.identite.nom, niveauDe(a), 'lui')}</div></div>
    ${quoi ? `<div class="suite ${quoi[0]}">${quoi[1]}</div>` : ''}
    ${b.passif ? `<div class="suite passif-g" style="--k:${RARETES[b.passif.rar].couleur}">Passif gagné : <b>${modelePassif(b.passif.id).nom}</b>, ${RARETES[b.passif.rar].nom.toLowerCase()}. ${textePassif(b.passif)}, pour toute ta ${course ? 'course' : 'carrière'}.</div>` : ''}
    ${b.choix.length ? `<div class="tt"><h2>Choisis une carte</h2></div>${htmlChoix(b.choix, [...p.main, ...p.reserve])}` : ''}
    <div class="bilans arrive">
      <span><small>${course ? 'Palmarès' : pro(p).length ? 'Palmarès pro' : 'Amateur'}</small><b>${bilan(p)}</b>${marques(derniers(p).slice(0, 5))}</span>
      ${p.org || course ? `<span><small>Rang</small><b class="${r1 < r0 ? 'v' : r1 > r0 ? 'd' : ''}" data-rang>${texteRang(r1, course)}</b><em>${r1 === r0 ? 'Inchangé' : `${r1 < r0 ? '▲' : '▼'} avant : ${texteRang(r0, course).toLowerCase()}`}</em></span>` : ''}
      <span><small>Gagné</small><b class="v" data-gain>+${argent(gain)}</b><em>${[b.jackpot > 1 ? `jackpot ×${b.jackpot}` : '', b.prime ? `dont finition ${argent(b.prime)}` : '', b.interets ? `placement ${argent(b.interets)}` : '', gagne ? '' : 'demi-bourse'].filter(Boolean).join(', ')}</em></span></div>
    ${notes ? bloc(notes, { titre: 'Les juges' }) : ''}
    ${bloc(`<div class="chif-t"><b>${esc(p.identite.nom)}</b><b>${esc(a.identite.nom)}</b></div><ul class="chif">${lignes.map(([n, u, v, tu, tv]) => { const m = Math.max(0.001, u + v); return `<li><b class="${u > v ? 'on' : ''}">${tu}</b><span class="g"><i style="width:${(100 * u) / m}%"></i></span><small>${n}</small><span><i style="width:${(100 * v) / m}%"></i></span><b class="${v > u ? 'on' : ''}">${tv}</b></li>`; }).join('')}</ul>`, { titre: 'Stats' })}
    </div>
    <div class="action">${b.choix.length ? boutonChoix() : bouton(`Continuer ${ico('fleche', 20)}`, 'data-a="suite"', 'jaune')}</div>`;
    arrivee(zone);
    claquer($('.verdict', zone), 1.3);
    claquer($('.v-mot', zone), 2.1);
    anime($('.suite', zone), [{ transform: 'translateX(-110%)' }, { transform: 'none' }], 420, 'cubic-bezier(.2,1.3,.4,1)', 260);
    if (b.suite === 'signature' || b.suite === 'contrats' || b.suite === 'gardien') setTimeout(() => confettis(b.suite === 'gardien' ? 75 : 110), 260);
    if (b.choix.length) {
      $$('.choix .cel', zone).forEach((c, k) => anime(c, [{ transform: 'translateY(70px) scale(.7)', opacity: 0 }, { transform: 'none', opacity: 1 }], 380, 'cubic-bezier(.2,1.3,.4,1)', 380 + k * 80));
      const devant = brancherChoix(zone, b.choix, suite);
      void fil.attendre(reglages.effets ? 680 + b.choix.length * 80 : 0).then(() => retourner(zone, b.choix)).then(devant);
    }
    jouerSon('argent', 0.95);
    void compter($('[data-argent]', zone), p.argent - gain, p.argent, 1100, argent);
    void compter($('[data-gain]', zone), 0, gain, 1100, (n) => `+${argent(n)}`).then(() => claquer($('[data-gain]', zone), 1.35));
    if (r1 !== r0) void fil.attendre(620).then(() => claquer($('[data-rang]', zone), 1.9));
    let fait = false;
    ecouter(zone, (act) => {
      if (fait || act !== 'suite') return;
      fait = true;
      suite(null);
    });
  }
}

/** La ceinture : l'octogone s'ouvre, la plaque tombe, ton nom avec. Un seul toucher pour continuer. */
function couronner(p: Partie, apres: () => void): void {
  const zone = app(), org = orgDe(p), [v, d] = palmares(p), n = p.ceintures.length, course = p.mode === 'course';
  const ultime = course && p.org === ETAPE_SECRETE;
  const sur = ultime ? ORGS.length : ORGS.length - 1;
  const enteteSacre = ultime ? 'Champion ultime' : course && p.org === 0 ? 'Champion amateur' : 'Nouveau champion';
  const suiteSacre = course && p.org === SOMMET
    ? '<p class="sa-s">Une dernière épreuve secrète t’attend… <b>Black Crown</b></p>'
    : course && !ultime
      ? `<p class="sa-s">Prochaine étape : <b>${orgParIndice(p.org + 1).nom}</b></p>`
      : '';
  zone.className = `sacre ${ultime ? 'ultime' : ''}`;
  zone.style.setProperty('--k', org.couleur);
  zone.innerHTML = `<canvas class="rayons" aria-hidden="true"></canvas><div class="sa-c">${ceintureOr(org.nom, org.couleur)}<span class="lueur octr" aria-hidden="true"><i></i></span></div>
    <div class="sa-n"><span>${enteteSacre}</span><strong style="${taille(p.identite.nom, 96, largeur() - 60)}">${esc(p.identite.nom)}</strong><em>« ${esc(p.identite.surnom)} »</em></div>
    ${suiteSacre}
    <div class="bilans"><span><small>${course ? 'Palmarès' : 'Palmarès pro'}</small><b>${v}-${d}</b></span><span><small>${course && p.org === 0 ? 'Suite' : 'Ceintures'}</small><b>${course && p.org === 0 ? 'Pro' : `${n} sur ${sur}`}</b></span><span><small>Niveau</small><b>${p.bilan!.moi}</b></span></div>
    <div class="action">${bouton(`Continuer ${ico('fleche', 20)}`, 'data-a="sacre"', 'jaune')}</div>`;
  // L'octogone s'ouvre autour de la ceinture, où qu'elle tombe sur cet écran.
  new Rayons($<HTMLCanvasElement>('.rayons', zone), org.couleur, () => centre($('.sa-c', zone))[1]);
  anime($('.sa-c', zone), [{ transform: 'scale(3.4)', opacity: 0 }, { transform: 'scale(.94)', opacity: 1, offset: 0.75 }, { transform: 'none', opacity: 1 }], 620, 'cubic-bezier(.5,0,.4,1)', 250);
  anime($('.sa-n', zone), [{ transform: 'scaleX(.2)', opacity: 0 }, { transform: 'none', opacity: 1 }], 480, 'cubic-bezier(.16,1,.3,1)', 900);
  anime($('.sa-s', zone), [{ transform: 'scale(1.35)', opacity: 0 }, { transform: 'none', opacity: 1 }], 440, 'cubic-bezier(.16,1,.3,1)', 1120);
  anime($('.sacre .bilans'), [{ transform: 'translateY(40px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 420, undefined, 1280);
  anime($('.sacre .action'), [{ opacity: 0 }, { opacity: 1 }], 300, undefined, 1560);
  setTimeout(() => { if (zone.classList.contains('sacre')) { confettis(170); vibrer([60, 60, 60, 60, 200]); } }, reglages.effets ? 820 : 0);
  let fait = false;
  ecouter(zone, (act) => {
    if (act !== 'sacre' || fait) return;
    fait = true;
    apres();
  });
}
