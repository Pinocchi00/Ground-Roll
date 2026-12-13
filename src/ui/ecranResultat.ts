import { modele, niveauSuivant } from '../core/cartes.ts';
import { niveau } from '../core/donnees.ts';
import { defaites, derniers, victoires, type Partie, type Suite } from '../core/partie.ts';
import { $, $$, anime, app, argent, arrivee, badge, bloc, bouton, carte, claquer, compter, confettis, ecouter, entete, esc, largeur, marques, taille, texteRang } from './commun.ts';
import { ico } from './icones.ts';
import { jouerSon } from './sons.ts';
import { filCourant } from './temps.ts';

const SUITES: Partial<Record<Suite, [string, string]>> = {
  signature: ['v', 'Deux organisations veulent te signer'],
  ceinture: ['or', 'Nouveau champion'],
  renvoi: ['d', 'Trois défaites de suite : contrat rompu'],
  perdue: ['d', 'Tu perds ta ceinture'],
  fin: ['d', 'Quatre défaites de suite : c’est fini'],
};

export function ecranResultat(p: Partie, suite: (carte: string | null) => void): void {
  const b = p.bilan!, a = b.adversaire, r = b.resultat, zone = app(), fil = filCourant(), gagne = b.victoire;
  const aux = r.methode.startsWith('D'), l = largeur(), quoi = SUITES[b.suite], [r0, r1] = b.rang;
  const chiffres: [string, number, number][] = [['Frappes', r.chiffres[0].frappes, r.chiffres[1].frappes], ['Knockdowns', r.chiffres[0].knockdowns, r.chiffres[1].knockdowns], ['Amenées au sol', r.chiffres[0].amenees, r.chiffres[1].amenees], ['Soumissions tentées', r.chiffres[0].soumissions, r.chiffres[1].soumissions]];
  zone.className = `resultat ${gagne ? 'gagne' : 'perdu'}`;
  zone.innerHTML = `${entete('Résultat', p.argent - b.bourse - b.prime)}
    <div class="corps">
    <div class="verdict"><div class="verdict-i"><strong class="v-mot">${gagne ? 'Victoire' : 'Défaite'}</strong>
      <span class="v-com"><b>${r.methode}</b>${aux ? r.detail : `${r.detail}, round ${r.round} à ${Math.floor(r.sec / 60)}:${String(r.sec % 60).padStart(2, '0')}`}</span>
      <span class="v-qui"><strong style="${taille(p.identite.nom, 26, l / 2 - 62)}">${esc(p.identite.nom)}</strong><em>${gagne ? 'bat' : 'perd contre'}</em><strong style="${taille(a.identite.nom, 26, l / 2 - 62)}">${esc(a.identite.nom)}</strong>${badge(niveau(a.stats), 'lui', 36)}</span></div></div>
    ${quoi ? `<div class="suite  ${quoi[0]}">${b.suite === 'ceinture' ? ico('ceinture', 40, 'var(--s)') : ''}${quoi[1]}</div>` : ''}
    ${b.choix.length ? `<div class="tt"><h2>Choisis une carte</h2></div><div class="choix">${b.choix.map((id, k) => {
      const deja = [...p.main, ...p.reserve].find((c) => c.id === id);
      return carte({ id, niv: deja ? niveauSuivant(deja) : 1 }, { attr: `data-a="prendre" data-i="${k}"`, tag: deja ? `Niveau ${deja.niv} → ${niveauSuivant(deja)}` : '' });
    }).join('')}</div>` : ''}
    <div class="bilans arrive">
      <span><small>Palmarès</small><b>${victoires(p)}-${defaites(p)}</b>${marques(derniers(p))}</span>
      ${p.etage ? `<span><small>Rang</small><b class="${r1 < r0 ? 'v' : r1 > r0 ? 'd' : ''}" data-rang>${texteRang(r1)}</b><em>${r1 === r0 ? 'Inchangé' : `${r1 < r0 ? '▲' : '▼'} avant : ${texteRang(r0).toLowerCase()}`}</em></span>` : ''}
      <span><small>Bourse</small><b class="v" data-gain>+${argent(b.bourse + b.prime)}</b><em>${b.prime ? `dont finition ${argent(b.prime)}` : gagne ? 'Aux points' : 'Moitié, car perdu'}</em></span></div>
    ${bloc(`<ul class="chif">${chiffres.map(([n, x, y]) => { const m = Math.max(1, x + y); return `<li><b>${x}</b><span class="g"><i style="width:${(100 * x) / m}%"></i></span><small>${n}</small><span><i style="width:${(100 * y) / m}%"></i></span><b>${y}</b></li>`; }).join('')}</ul>`, { titre: 'En chiffres', ment: 'Toi en jaune' })}
    </div>
    <div class="action">${b.choix.length ? '<button class="lien" data-a="rien">Ne rien prendre</button>' : bouton(`Continuer ${ico('fleche', 20)}`, 'data-a="rien"', 'jaune')}</div>`;
  arrivee(zone);
  claquer($('.verdict', zone), 1.5);
  claquer($('.v-mot', zone), 2.4);
  anime($('.suite', zone), [{ transform: 'translateX(-110%)' }, { transform: 'none' }], 320, 'cubic-bezier(.2,1.3,.4,1)', 260);
  if (b.suite === 'ceinture' || b.suite === 'signature') setTimeout(() => confettis(130), 260);
  $$('.choix .carte', zone).forEach((c, k) => { jouerSon('carte', 0.42 + k * 0.12, 0.7); anime(c, [{ transform: 'translateY(60px) rotateY(180deg) scale(.7)', opacity: 0 }, { transform: 'none', opacity: 1 }], c.classList.contains('r2') ? 700 : 420, 'cubic-bezier(.2,1.3,.4,1)', 420 + k * 120); });
  jouerSon('argent', 0.8);
  void compter($('[data-argent]', zone), p.argent - b.bourse - b.prime, p.argent, 900, argent);
  void compter($('[data-gain]', zone), 0, b.bourse + b.prime, 900, (n) => `+${argent(n)}`).then(() => claquer($('[data-gain]', zone), 1.35));
  if (r1 !== r0) void fil.attendre(520).then(() => claquer($('[data-rang]', zone), 1.9));
  let fait = false;
  ecouter(zone, (act, el) => {
    if (fait || (act !== 'rien' && act !== 'prendre')) return;
    fait = true;
    if (act === 'rien') { suite(null); return; }
    const id = b.choix[Number(el.dataset.i)];
    $$('.choix .carte', zone).forEach((c) => { if (c !== el) c.classList.add('laisse'); });
    el.classList.add('prise');
    if (el.classList.contains('r2')) jouerSon('legendaire');
    el.setAttribute('aria-label', `${modele(id).nom} choisie`);
    void fil.attendre(420).then(() => suite(id));
  });
}
