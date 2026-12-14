import { modele } from '../core/cartes.ts';
import { AGE_FIN, ORGS } from '../core/donnees.ts';
import { age, derniers, niveauDe, orgDe, palmares, pro, type Partie, type Suite } from '../core/partie.ts';
import { centre, $, $$, anime, app, argent, arrivee, badge, bilan, bloc, bouton, carte, claquer, compter, confettis, ecouter, entete, esc, largeur, marques, taille, texteRang, vibrer } from './commun.ts';
import { ceintureOr } from './ceinture.ts';
import { ico } from './icones.ts';
import { reglages } from './reglages.ts';
import { jouerAir, jouerSon } from './sons.ts';
import { filCourant } from './temps.ts';

const SUITES: Partial<Record<Suite, [string, string]>> = {
  signature: ['v', 'On te propose un contrat pro'],
  contrats: ['v', 'D’autres organisations te veulent'],
  renvoi: ['d', 'Trois défaites de suite : contrat rompu'],
  descente: ['', 'Une organisation à ton niveau t’appelle'],
  perdue: ['d', 'Tu perds ta ceinture'],
  fin: ['d', 'Quatre défaites de suite : c’est fini'],
};

export function ecranResultat(p: Partie, suite: (carte: string | null) => void): void {
  const b = p.bilan!, a = b.adversaire, r = b.resultat, zone = app(), gagne = b.victoire, sacre = b.suite === 'ceinture';
  jouerAir(gagne ? (sacre ? 'ceinture' : 'victoire') : 'defaite');
  // Un titre se fête d'abord, seul à l'écran. Le résultat vient après.
  if (sacre) couronner(p, () => montrer()); else montrer();

  function montrer(): void {
    const fil = filCourant(), aux = r.methode.startsWith('D'), l = largeur(), quoi = age(p) >= AGE_FIN && b.suite !== 'fin' ? ['d', `${AGE_FIN} ans : c’était ton dernier combat`] : SUITES[b.suite], [r0, r1] = b.rang, gain = b.bourse + b.prime + b.interets;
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
    ${b.choix.length ? `<div class="tt"><h2>Choisis une carte</h2></div><div class="choix n${b.choix.length}">${b.choix.map((id, k) => {
      const deja = [...p.main, ...p.reserve].find((c) => c.id === id);
      return carte({ id, niv: deja ? deja.niv + 1 : 1 }, { attr: `data-a="prendre" data-i="${k}"`, tag: deja ? `Niveau ${deja.niv} → ${deja.niv + 1}` : '' });
    }).join('')}</div>` : ''}
    <div class="bilans arrive">
      <span><small>${pro(p).length ? 'Palmarès pro' : 'Amateur'}</small><b>${bilan(p)}</b>${marques(derniers(p).slice(0, 5))}</span>
      ${p.org ? `<span><small>Rang</small><b class="${r1 < r0 ? 'v' : r1 > r0 ? 'd' : ''}" data-rang>${texteRang(r1)}</b><em>${r1 === r0 ? 'Inchangé' : `${r1 < r0 ? '▲' : '▼'} avant : ${texteRang(r0).toLowerCase()}`}</em></span>` : ''}
      <span><small>Gagné</small><b class="v" data-gain>+${argent(gain)}</b><em>${[b.prime ? `dont finition ${argent(b.prime)}` : '', b.interets ? `placement ${argent(b.interets)}` : '', gagne ? '' : 'demi-bourse'].filter(Boolean).join(', ')}</em></span></div>
    ${notes ? bloc(notes, { titre: 'Les juges' }) : ''}
    ${bloc(`<div class="chif-t"><b>${esc(p.identite.nom)}</b><b>${esc(a.identite.nom)}</b></div><ul class="chif">${lignes.map(([n, u, v, tu, tv]) => { const m = Math.max(0.001, u + v); return `<li><b class="${u > v ? 'on' : ''}">${tu}</b><span class="g"><i style="width:${(100 * u) / m}%"></i></span><small>${n}</small><span><i style="width:${(100 * v) / m}%"></i></span><b class="${v > u ? 'on' : ''}">${tv}</b></li>`; }).join('')}</ul>`, { titre: 'Stats' })}
    </div>
    ${b.choix.length ? '' : `<div class="action">${bouton(`Continuer ${ico('fleche', 20)}`, 'data-a="suite"', 'jaune')}</div>`}`;
    arrivee(zone);
    claquer($('.verdict', zone), 1.3);
    claquer($('.v-mot', zone), 2.1);
    anime($('.suite', zone), [{ transform: 'translateX(-110%)' }, { transform: 'none' }], 420, 'cubic-bezier(.2,1.3,.4,1)', 260);
    if (b.suite === 'signature' || b.suite === 'contrats') setTimeout(() => confettis(110), 260);
    $$('.choix .carte', zone).forEach((c, k) => {
      const rar = modele(b.choix[k]).rar;
      jouerSon('carte', 0.5 + k * 0.16, 0.7);
      anime(c, [{ transform: 'translateY(60px) rotateY(180deg) scale(.7)', opacity: 0 }, { transform: 'none', opacity: 1 }], 480 + rar * 70, 'cubic-bezier(.2,1.3,.4,1)', 480 + k * 160);
      if (rar >= 4) setTimeout(() => { if (c.isConnected) { jouerSon('legendaire'); rebond2(c); } }, 900 + k * 160);
    });
    jouerSon('argent', 0.95);
    void compter($('[data-argent]', zone), p.argent - gain, p.argent, 1100, argent);
    void compter($('[data-gain]', zone), 0, gain, 1100, (n) => `+${argent(n)}`).then(() => claquer($('[data-gain]', zone), 1.35));
    if (r1 !== r0) void fil.attendre(620).then(() => claquer($('[data-rang]', zone), 1.9));
    let fait = false;
    ecouter(zone, (act, el) => {
      if (fait || (act !== 'suite' && act !== 'prendre')) return;
      fait = true;
      if (act === 'suite') { suite(null); return; }
      const id = b.choix[Number(el.dataset.i)];
      $$('.choix .carte', zone).forEach((c) => { if (c !== el) c.classList.add('laisse'); });
      el.classList.add('prise');
      el.setAttribute('aria-label', `${modele(id).nom} choisie`);
      void fil.attendre(460).then(() => suite(id));
    });
  }
}
const rebond2 = (el: Element): void => claquer(el, 1.12);

/** La ceinture : l'octogone s'ouvre, la plaque tombe, ton nom avec. Un seul toucher pour continuer. */
function couronner(p: Partie, apres: () => void): void {
  const zone = app(), org = orgDe(p), [v, d] = palmares(p), n = p.ceintures.length;
  zone.className = 'sacre';
  zone.style.setProperty('--k', org.couleur);
  zone.innerHTML = `<div class="sa-f" aria-hidden="true">${Array.from({ length: 6 }, (_, i) => `<i class="octr" style="--i:${i}"></i>`).join('')}</div>
    <div class="sa-r" aria-hidden="true"></div><div class="sa-c">${ceintureOr(org.nom, org.couleur)}</div>
    <div class="sa-n"><span>Nouveau champion</span><strong style="${taille(p.identite.nom, 96, largeur() - 60)}">${esc(p.identite.nom)}</strong><em>« ${esc(p.identite.surnom)} »</em></div>
    <div class="bilans"><span><small>Palmarès pro</small><b>${v}-${d}</b></span><span><small>Ceintures</small><b>${n} sur ${ORGS.length - 1}</b></span><span><small>Niveau</small><b>${p.bilan!.moi}</b></span></div>
    <div class="action">${bouton(`Continuer ${ico('fleche', 20)}`, 'data-a="sacre"', 'jaune')}</div>`;
  // L'octogone s'ouvre autour de la ceinture, où qu'elle tombe sur cet écran.
  zone.style.setProperty('--y', `${centre($('.sa-c', zone))[1]}px`);
  anime($('.sa-c', zone), [{ transform: 'scale(3.4)', opacity: 0 }, { transform: 'scale(.94)', opacity: 1, offset: 0.75 }, { transform: 'none', opacity: 1 }], 620, 'cubic-bezier(.5,0,.4,1)', 250);
  anime($('.sa-n', zone), [{ transform: 'scaleX(.2)', opacity: 0 }, { transform: 'none', opacity: 1 }], 480, 'cubic-bezier(.16,1,.3,1)', 900);
  anime($('.sacre .bilans'), [{ transform: 'translateY(40px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 420, undefined, 1200);
  anime($('.sacre .action'), [{ opacity: 0 }, { opacity: 1 }], 300, undefined, 1500);
  setTimeout(() => { if (zone.classList.contains('sacre')) { confettis(170); vibrer([60, 60, 60, 60, 200]); } }, reglages.effets ? 820 : 0);
  let fait = false;
  ecouter(zone, (act) => {
    if (act !== 'sacre' || fait) return;
    fait = true;
    apres();
  });
}
