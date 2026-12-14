import { modele, RARETES } from '../core/cartes.ts';
import { bilanDeclics } from '../core/combat.ts';
import { ORGS, titreGloire } from '../core/donnees.ts';
import { carteDe, SUCCES } from '../core/succes.ts';
import { derniers, niveauDe, orgDe, palmares, pro, resteAFaire, type Partie, type Suite } from '../core/partie.ts';
import { centre, $, $$, anime, app, argent, arrivee, badge, bilan, bloc, bouton, claquer, compter, confettis, ecouter, entete, esc, frise, largeur, marques, mini, nb, taille, texteRang, vibrer } from './commun.ts';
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
    const fil = filCourant(), aux = r.methode.startsWith('D'), l = largeur(), quoi = b.dernier && b.suite !== 'fin' ? [gagne ? 'or' : '', gagne ? 'Tu pars sur une victoire' : 'C’était ton dernier combat'] : SUITES[b.suite], [r0, r1] = b.rang, gain = b.bourse + b.prime + b.interets;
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
    // Ce que tes cartes ont fait ce soir, les plus actives d'abord.
    const actes = bilanDeclics(r.faits).map((x) => ({ ...x, c: p.main.find((k) => modele(k.id).cle === x.cle) })).filter((x) => x.c).sort((u, w) => w.fois - u.fois);
    const cartes = actes.length || b.forme ? `<ul class="actes">${b.forme ? `<li><span class="mini forme-i">${ico('flamme', 26)}</span><span><b>Forme du camp</b><small>Toutes tes stats</small></span><em>+${Math.round(b.forme * 100)} %</em></li>` : ''}${actes.map((x) => `<li>${mini(x.c!)}<span><b>${modele(x.c!.id).nom}</b><small>${x.fois > 1 ? `${x.fois} fois` : 'Une fois'}</small></span><em>${x.mot.replace(/^−(\d+)$/, '$1 dégâts')}</em></li>`).join('')}</ul>` : '';
    // Les succès du moment, et la carte que chacun met dans les packs.
    const neufs = SUCCES.filter((s) => p.annonces.includes(s.id)), succes = neufs.map((s) => { const m = carteDe(s.id); return `<div class="neuve arrive" style="--k:${m ? RARETES[m.rar].couleur : 'var(--moi)'}">${m ? mini({ id: m.id, niv: 1 }) : `<span class="mini forme-i">${ico('ko', 28)}</span>`}<span><small>Succès : ${s.nom}</small><b>${m ? m.nom : s.texte}</b>${m ? '<small>Entre dans tes packs, pour toujours</small>' : ''}</span></div>`; }).join('');
    // Une défaite raccourcit la carrière : autant le lire en toutes lettres.
    const reste = resteAFaire(p), perdus = resteAFaire({ ...p, carriere: p.carriere.slice(0, -1) }) - 1 - reste;
    const monte = titreGloire(p.gloire) !== titreGloire(p.gloire - b.gloire);
    const entreDeux = (nom: string, niv: number, qui: 'moi' | 'lui'): string => `<span class="v-c ${qui}">${badge(niv, qui, 38)}<strong style="${taille(nom, 24, l / 2 - 78)}">${esc(nom)}</strong></span>`;
    zone.className = `resultat ${gagne ? 'gagne' : 'perdu'}`;
    zone.innerHTML = `${entete('Résultat', p.argent - gain)}
    <div class="corps">
    <div class="verdict"><div class="verdict-i"><strong class="v-mot">${gagne ? 'Victoire' : 'Défaite'}</strong>
      <span class="v-com"><b>${r.methode}</b>${aux ? r.detail : `${r.detail}, round ${r.round} à ${min(r.sec)}`}</span></div>
      <div class="v-qui">${entreDeux(p.identite.nom, b.moi, 'moi')}${entreDeux(a.identite.nom, niveauDe(a), 'lui')}</div></div>
    ${quoi ? `<div class="suite ${quoi[0]}">${quoi[1]}</div>` : ''}
    ${b.choix.length ? `<div class="tt"><h2>Choisis une carte</h2></div>${htmlChoix(b.choix, [...p.main, ...p.reserve])}` : ''}
    ${succes}
    ${frise(p)}<div class="bilans arrive">
      <span><small>${pro(p).length ? 'Palmarès pro' : 'Amateur'}</small><b>${bilan(p)}</b>${marques(derniers(p).slice(0, 5))}</span>
      ${p.org ? `<span><small>Rang</small><b class="${r1 < r0 ? 'v' : r1 > r0 ? 'd' : ''}" data-rang>${texteRang(r1)}</b><em>${r1 === r0 ? 'Inchangé' : `${r1 < r0 ? '▲' : '▼'} avant : ${texteRang(r0).toLowerCase()}`}</em></span>` : ''}
      <span><small>Gagné</small><b class="v" data-gain>+${argent(gain)}</b><em>${[b.jackpot > 1 ? `jackpot ×${b.jackpot}` : '', b.prime ? `dont finition ${argent(b.prime)}` : '', b.interets ? `placement ${argent(b.interets)}` : '', gagne ? '' : 'demi-bourse'].filter(Boolean).join(', ')}</em></span>
      ${b.gloire ? `<span><small>Gloire</small><b class="${monte ? 'v' : ''}">+${nb(b.gloire)}</b><em>${monte ? `Tu deviens : ${titreGloire(p.gloire).toLowerCase()}` : titreGloire(p.gloire)}</em></span>` : ''}
      ${gagne || b.dernier || b.suite === 'fin' ? '' : `<span><small>Reste</small><b class="d">${reste} combat${reste > 1 ? 's' : ''}</b><em>${perdus > 0 ? `${perdus} perdu${perdus > 1 ? 's' : ''} ce soir` : 'Au plus'}</em></span>`}</div>
    ${cartes ? bloc(cartes, { titre: 'Ce qui a joué' }) : ''}
    ${notes ? bloc(notes, { titre: 'Les juges' }) : ''}
    ${bloc(`<div class="chif-t"><b>${esc(p.identite.nom)}</b><b>${esc(a.identite.nom)}</b></div><ul class="chif">${lignes.map(([n, u, v, tu, tv]) => { const m = Math.max(0.001, u + v); return `<li><b class="${u > v ? 'on' : ''}">${tu}</b><span class="g"><i style="width:${(100 * u) / m}%"></i></span><small>${n}</small><span><i style="width:${(100 * v) / m}%"></i></span><b class="${v > u ? 'on' : ''}">${tv}</b></li>`; }).join('')}</ul>`, { titre: 'Stats' })}
    </div>
    <div class="action">${b.choix.length ? boutonChoix() : bouton(`Continuer ${ico('fleche', 20)}`, 'data-a="suite"', 'jaune')}</div>`;
    arrivee(zone);
    claquer($('.verdict', zone), 1.3);
    claquer($('.v-mot', zone), 2.1);
    anime($('.suite', zone), [{ transform: 'translateX(-110%)' }, { transform: 'none' }], 420, 'cubic-bezier(.2,1.3,.4,1)', 260);
    if (b.suite === 'signature' || b.suite === 'contrats') setTimeout(() => confettis(110), 260);
    $$('.neuve', zone).forEach((e, k) => { anime(e, [{ transform: 'scale(1.5)', opacity: 0 }, { transform: 'none', opacity: 1 }], 300, 'ease-in', 900 + k * 160); });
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
  const zone = app(), org = orgDe(p), [v, d] = palmares(p), n = p.ceintures.length;
  zone.className = 'sacre';
  zone.style.setProperty('--k', org.couleur);
  zone.innerHTML = `<canvas class="rayons" aria-hidden="true"></canvas><div class="sa-c">${ceintureOr(org.nom, org.couleur)}<span class="lueur octr" aria-hidden="true"><i></i></span></div>
    <div class="sa-n"><span>Nouveau champion</span><strong style="${taille(p.identite.nom, 96, largeur() - 60)}">${esc(p.identite.nom)}</strong><em>« ${esc(p.identite.surnom)} »</em></div>
    <div class="bilans"><span><small>${p.org ? 'Palmarès pro' : 'Amateur'}</small><b>${v}-${d}</b></span><span><small>Ceintures</small><b>${n} sur ${ORGS.length}</b></span><span><small>Niveau</small><b>${p.bilan!.moi}</b></span></div>
    <div class="action">${bouton(`Continuer ${ico('fleche', 20)}`, 'data-a="sacre"', 'jaune')}</div>`;
  // L'octogone s'ouvre autour de la ceinture, où qu'elle tombe sur cet écran.
  new Rayons($<HTMLCanvasElement>('.rayons', zone), org.couleur, () => centre($('.sa-c', zone))[1]);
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
