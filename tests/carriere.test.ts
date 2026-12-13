import { describe, expect, it } from 'vitest';
import { MODELES, NIV_MAX } from '../src/core/cartes.ts';
import { DEFAITES_FIN, niveau, NON_CLASSE, PLACES, RANG_TITRE, STATS, STYLES } from '../src/core/donnees.ts';
import {
  ajouterCarte, choisirAdversaire, continuer, defaitesDeSuite, equiper, finDuCombat, gainsCamp, monterDansLaCage, nouvellePartie, ouvrirCaisse, payerCoach, prixCaisse, prixCoach,
  raccrocher, ranger, relancer, signer, statsApresCamp, tirerIdentite, titreOuvert, vendre, type Partie,
} from '../src/core/partie.ts';
import { jouerUnTour, type Robot } from '../src/core/robots.ts';
import { AFFICHES } from '../src/ui/affiches.ts';

const neuve = (s: number): Partie => nouvellePartie(s * 7919, tirerIdentite({ s: s * 31 + 5 }));
/** Joue un combat entier en imposant les forces, pour tester ce qui suit une victoire ou une défaite. */
function combat(p: Partie, gagner: boolean, i = 0): void {
  choisirAdversaire(p, i);
  p.offres[i].stats = STATS.map(() => (gagner ? 5 : 99));
  p.stats = STATS.map(() => (gagner ? 95 : 5));
  monterDansLaCage(p);
  expect(p.bilan!.victoire).toBe(gagner);
  finDuCombat(p);
  continuer(p, null);
}

describe('la carrière', () => {
  it('démarre pareil pour tous : niveau 27, chez les amateurs, sans rien', () => {
    for (const st of STYLES) {
      const p = nouvellePartie(1, { ...tirerIdentite({ s: 1 }), style: st.id });
      expect(niveau(p.stats)).toBe(27);
      expect(p).toMatchObject({ etage: 0, argent: 0, phase: 'carriere' });
      expect(p.offres).toHaveLength(3);
    }
  });
  it('trois victoires amateurs ouvrent deux contrats', () => {
    const p = neuve(1);
    for (let i = 0; i < 3; i++) combat(p, true);
    expect(p.phase).toBe('offres');
    signer(p, 1);
    expect(p).toMatchObject({ etage: 1, org: 1, rang: NON_CLASSE, phase: 'carriere' });
  });
  it('trois défaites de suite font perdre le contrat, quatre arrêtent tout', () => {
    const p = neuve(2);
    for (let i = 0; i < 3; i++) combat(p, true);
    signer(p, 0);
    for (let i = 0; i < 3; i++) combat(p, false);
    expect(p.etage).toBe(0);
    combat(p, false);
    expect(defaitesDeSuite(p)).toBe(DEFAITES_FIN);
    expect(p.phase).toBe('fin');
  });
  it('une victoire remet la série de défaites à zéro', () => {
    const p = neuve(3);
    for (const g of [false, false, false, true, false, false, false]) combat(p, g);
    expect(p.phase).toBe('carriere');
  });
  it('le champion ne s’affronte que dans le top 3 et après une victoire ; sa ceinture ouvre l’étage suivant', () => {
    const p = neuve(4);
    for (let i = 0; i < 3; i++) combat(p, true);
    signer(p, 0);
    for (let n = 0; n < 12 && !titreOuvert(p); n++) { expect(p.offres.some((a) => a.genre === 'titre')).toBe(false); combat(p, true, 2); }
    expect(p.rang).toBeLessThanOrEqual(RANG_TITRE);
    const i = p.offres.findIndex((a) => a.genre === 'titre');
    combat(p, true, i);
    expect(p.ceintures).toHaveLength(1);
    expect(p.phase).toBe('offres');
  });
  it('une même ceinture ne compte qu’une fois', () => {
    const p = neuve(5);
    Object.assign(p, { etage: 4, org: 0, rang: 1, champion: false, carriere: [] });
    for (let n = 0; n < 2; n++) {
      combat(p, true, 0); // une victoire pour avoir droit au titre
      combat(p, true, p.offres.findIndex((a) => a.genre === 'titre'));
      expect(p.champion).toBe(true);
      combat(p, false);
      expect(p.champion).toBe(false);
    }
    expect(p.ceintures).toHaveLength(1);
  });
  it('on peut raccrocher entre deux combats', () => { const p = neuve(6); raccrocher(p); expect(p.phase).toBe('fin'); });
});

describe('le camp', () => {
  it('relance seulement les dés libres, et refuse sans argent une fois les relances finies', () => {
    const p = neuve(7);
    choisirAdversaire(p, 0);
    const c = p.camp!;
    c.garde = [true, true, false, false, false];
    const avant = [...c.des];
    while (c.relances) expect(relancer(p)).toBe(true);
    expect(c.des.slice(0, 2)).toEqual(avant.slice(0, 2));
    expect(relancer(p)).toBe(false);
    p.argent = 10_000;
    expect(relancer(p)).toBe(true);
    expect(p.argent).toBeLessThan(10_000);
  });
  it('ajoute exactement les points annoncés', () => {
    const p = neuve(8);
    choisirAdversaire(p, 0);
    const avant = p.stats.reduce((a, b) => a + b), pts = gainsCamp(p).reduce((a, g) => a + g.points, 0), prevu = statsApresCamp(p);
    monterDansLaCage(p);
    expect(p.stats).toEqual(prevu);
    expect(p.stats.reduce((a, b) => a + b)).toBe(avant + pts);
  });
});

describe('l’argent et les cartes', () => {
  it('ne paie jamais à crédit', () => {
    const p = neuve(9);
    expect(payerCoach(p, 0)).toBe(false);
    expect(ouvrirCaisse(p, 0)).toBeNull();
    p.argent = prixCoach(p, 0)!;
    expect(payerCoach(p, 0)).toBe(true);
    expect(p.argent).toBe(0);
  });
  it('la caisse du champion contient une légendaire', () => {
    for (let s = 1; s < 80; s++) {
      const p = neuve(s);
      p.argent = prixCaisse(p, 2);
      const l = ouvrirCaisse(p, 2)!;
      expect(l).toHaveLength(3);
      expect(l.some((x) => MODELES.find((m) => m.id === x.id)!.rar === 2)).toBe(true);
    }
  });
  it('cinq places, puis de côté ; un double monte de niveau jusqu’à trois', () => {
    const p = neuve(10);
    for (const m of MODELES.slice(0, 6)) ajouterCarte(p, m.id);
    expect([p.main.length, p.reserve.length]).toEqual([PLACES, 1]);
    for (let i = 0; i < 5; i++) ajouterCarte(p, MODELES[0].id);
    expect(p.main[0].niv).toBe(NIV_MAX);
    const a = p.reserve[0].id;
    equiper(p, 0, 2);
    expect(p.main[2].id).toBe(a);
    ranger(p, 0);
    vendre(p, 0);
    expect(p.main.length + p.reserve.length).toBe(5);
    expect(p.argent).toBeGreaterThan(0);
  });
  it('chaque carte a son affiche', () => { for (const m of MODELES) expect(AFFICHES[m.id], m.id).toBeTruthy(); expect(Object.keys(AFFICHES)).toHaveLength(MODELES.length); });
});

it('des carrières entières, sauvées et rechargées à chaque étape, donnent la même chose sans jamais se casser', () => {
  for (const r of ['hasard', 'prudent', 'malin'] as Robot[]) for (let s = 1; s <= 6; s++) {
    let a = neuve(s);
    const b = neuve(s);
    for (let n = 0; n < 700 && b.phase !== 'fin'; n++) {
      a = JSON.parse(JSON.stringify(a)) as Partie;
      jouerUnTour(a, r);
      jouerUnTour(b, r);
      expect(b.argent).toBeGreaterThanOrEqual(0);
      expect(b.stats.every((x) => Number.isInteger(x) && x >= 5 && x <= 99)).toBe(true);
      expect(b.main.length).toBeLessThanOrEqual(PLACES);
      if (b.phase === 'carriere') expect(b.offres).toHaveLength(3);
    }
    expect(a).toEqual(b);
  }
}, 120_000);
