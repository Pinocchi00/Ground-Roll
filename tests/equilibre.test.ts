import { describe, expect, it } from 'vitest';
import { complement, effets, MODELES, NIV_MAX, puissance, RAR_MAX, RARETES, rarete, texteCarte, valeur, type Carte, type Rarete } from '../src/core/cartes.ts';
import { ORGS, poidsDes, STATS } from '../src/core/donnees.ts';
import { PASSIFS, partsPassifs, valeurPassif } from '../src/core/passifs.ts';
import {
  ajouterCarte, CHANCE_PASSIF, COACH_GESTES, choisirAdversaire, evoluer, mesEffets, migrer, monNiveau, monterDansLaCage, niveauDuRang, nouvellePartie, ouvrirPack, PACKS, packTenable, pack, prixEvolution, RAYON, tirerIdentite, type Partie,
} from '../src/core/partie.ts';

const neuve = (s: number): Partie => nouvellePartie(s * 7919, tirerIdentite({ s: s * 31 + 5 }));
/** La force d'une carte telle que le jeu la compte : sa règle, plus ce qui passe à toutes les stats. */
const force = (k: Carte): number => modele(k).u * valeur(k) + complement(k);
const modele = (k: Carte) => MODELES.find((m) => m.id === k.id)!;

describe('les raretés s’emboîtent', () => {
  it('une carte au niveau 3 reste sous le niveau 1 de la rareté du dessus, à chaque rareté', () => {
    for (const m of MODELES) {
      // « Dé en plus » est l'exception voulue : deux dés au niveau 3, le chemin vers huit dés.
      if (m.id === 'sixieme') continue;
      for (let r = m.rar; r < RAR_MAX; r++) {
        const haut: Carte = { id: m.id, niv: NIV_MAX, rar: r as Rarete }, suivante: Carte = { id: m.id, niv: 1, rar: (r + 1) as Rarete };
        expect(force(haut), `${m.id} ${RARETES[r].nom} 3`).toBeLessThan(force(suivante) + 1e-9);
        expect(force(haut), `${m.id} ${RARETES[r].nom} 3`).toBeLessThan(puissance(r + 1, 1) + 1e-9);
      }
    }
  });
  it('chaque carte vaut à peu près la puissance de sa rareté et de son niveau', () => {
    for (const m of MODELES.filter((x) => !x.d)) for (let r = m.rar; r <= RAR_MAX; r++) for (let n = 1; n <= NIV_MAX; n++) {
      const k: Carte = { id: m.id, niv: n, rar: r as Rarete };
      expect(force(k) / puissance(r, n), `${m.id} ${r}/${n}`).toBeGreaterThan(0.92);
      expect(force(k) / puissance(r, n), `${m.id} ${r}/${n}`).toBeLessThan(1.25);
    }
  });
  it('une carte évoluée dit ce qu’elle donne de plus, sans phrase cassée', () => {
    for (const m of MODELES) for (let r = m.rar; r <= RAR_MAX; r++) expect(texteCarte({ id: m.id, niv: 1, rar: r as Rarete })).not.toMatch(/undefined|NaN|Infinity/);
    expect(texteCarte({ id: 'cou', niv: 3, rar: 3 })).toMatch(/toutes tes stats \+/);
  });
});

describe('l’évolution des cartes', () => {
  it('au niveau maximum, contre de l’argent : la carte passe à la rareté du dessus, au niveau 1, plus forte', () => {
    const p = neuve(1);
    for (let i = 0; i < NIV_MAX; i++) ajouterCarte(p, 'lourde');
    const k = p.main[0], avant = force(k), prix = prixEvolution(p, k)!;
    expect(prix).toBeGreaterThan(0);
    p.argent = prix - 1;
    expect(evoluer(p, 'main', 0)).toBe(false);
    p.argent = prix;
    expect(evoluer(p, 'main', 0)).toBe(true);
    expect(p.argent).toBe(0);
    expect([rarete(k), k.niv]).toEqual([1, 1]);
    expect(force(k)).toBeGreaterThan(avant);
  });
  it('pas avant le niveau maximum, et jamais au-delà du Panthéon', () => {
    const p = neuve(2);
    ajouterCarte(p, 'lourde');
    p.argent = 1e9;
    expect(evoluer(p, 'main', 0)).toBe(false);
    p.main[0] = { id: 'lourde', niv: NIV_MAX, rar: RAR_MAX };
    expect(prixEvolution(p, p.main[0])).toBeNull();
    expect(evoluer(p, 'main', 0)).toBe(false);
  });
  it('monter plus haut coûte plus cher', () => {
    const p = neuve(3), prix = (r: number): number => prixEvolution(p, { id: 'lourde', niv: NIV_MAX, rar: r as Rarete })!;
    for (let r = 1; r < RAR_MAX; r++) expect(prix(r)).toBeGreaterThan(prix(r - 1));
  });
});

describe('les packs disent la vérité', () => {
  it('la place garantie est exactement de la rareté annoncée', () => {
    for (const x of [...PACKS, ...RAYON].filter((y) => y.sure !== undefined)) {
      for (let s = 1; s <= 40; s++) {
        const p = neuve(s);
        p.org = 7;
        p.rayon = RAYON.map((y) => y.id);
        p.argent = 1e9;
        expect(ouvrirPack(p, x.id), x.id).toBe(true);
        const r = p.tirage!.choix.map((id) => MODELES.find((m) => m.id === id)!.rar);
        expect(r[r.length - 1], x.id).toBe(x.sure);
        expect(new Set(p.tirage!.choix).size, x.id).toBe(p.tirage!.choix.length);
        expect(Math.min(...r), x.id).toBeGreaterThanOrEqual(x.min);
      }
    }
  });
});

describe('un pack qui ne peut plus tenir sa garantie', () => {
  it('ne se vend pas', () => {
    const p = neuve(9);
    p.org = 7; p.rayon = ['pantheon']; p.argent = 1e9;
    p.main = MODELES.filter((m) => m.rar === 6).map((m) => ({ id: m.id, niv: NIV_MAX }));
    expect(packTenable(p, pack('pantheon'))).toBe(false);
    expect(ouvrirPack(p, 'pantheon')).toBe(false);
    expect(p.argent).toBe(1e9);
    p.main.pop();
    expect(ouvrirPack(p, 'pantheon')).toBe(true);
  });
});

describe('les dés suivent le style', () => {
  it('un karatéka sort plus de jambes et d’esquive, le MMA sort de tout', () => {
    const k = poidsDes('karate'), t = k.reduce((a, b) => a + b);
    expect(k[1] / t).toBeGreaterThan(1 / 8);
    expect(k[5] / t).toBeGreaterThan(1 / 8);
    expect(k[2] / t).toBeLessThan(1 / 8);
    expect(new Set(poidsDes('mma')).size).toBe(1);
    expect(poidsDes('bagarre')).toEqual(poidsDes('mma'));
  });
  it('au camp, sur beaucoup de lancers', () => {
    const p = neuve(4);
    p.identite.style = 'karate';
    const n = STATS.map(() => 0);
    for (let i = 0; i < 400; i++) { p.phase = 'carriere'; p.tirage = null; choisirAdversaire(p, 0); for (const f of p.camp!.des) n[f]++; p.camp = null; }
    expect(n[1] + n[5]).toBeGreaterThan(n[2] + n[4]);
  });
});

describe('les passifs', () => {
  it('ne tombent que sur les gros combats, et s’ajoutent sans limite', () => {
    expect(CHANCE_PASSIF.normal).toBe(0);
    expect(CHANCE_PASSIF.titre).toBeGreaterThan(CHANCE_PASSIF.defense);
    const p = neuve(5), avant = monNiveau(p);
    p.passifs = [{ id: 'mains', rar: 2 }, { id: 'mains', rar: 2 }, { id: 'tueur', rar: 0 }];
    expect(partsPassifs(p.passifs)[0]).toBeCloseTo(2 * valeurPassif({ id: 'mains', rar: 2 }));
    expect(mesEffets(p).evol).toBeCloseTo(valeurPassif({ id: 'tueur', rar: 0 }));
    expect(monNiveau(p)).toBeGreaterThan(avant);
  });
  it('un combat ordinaire n’en donne jamais', () => {
    for (let s = 1; s <= 30; s++) {
      const p = neuve(s);
      choisirAdversaire(p, 0);
      p.offres[0].stats = STATS.map(() => 5);
      monterDansLaCage(p);
      expect(p.bilan!.passif).toBeNull();
    }
  });
  it('ont tous un nom, et une valeur qui grandit avec la rareté', () => {
    for (const m of PASSIFS) for (let r = 1; r <= RAR_MAX; r++) expect(valeurPassif({ id: m.id, rar: r as Rarete })).toBeGreaterThan(valeurPassif({ id: m.id, rar: (r - 1) as Rarete }));
  });
});

describe('les entraîneurs', () => {
  it('apprennent chacun un geste, qui porte plus à chaque niveau', () => {
    const p = neuve(6);
    for (let i = 0; i < 8; i++) {
      p.coachs = STATS.map(() => 0);
      p.coachs[i] = 1;
      const un = mesEffets(p)[COACH_GESTES[i]];
      p.coachs[i] = 4;
      expect(mesEffets(p)[COACH_GESTES[i]], STATS[i].nom).toBeGreaterThan(un);
      expect(un, STATS[i].nom).toBeGreaterThan(0);
    }
    expect(new Set(COACH_GESTES).size).toBe(8);
  });
  it('ne poussent jamais une règle au-delà du plafond de sa carte : le surplus passe à toutes les stats', () => {
    const p = neuve(8), esquive = COACH_GESTES.indexOf('esquive'), m = MODELES.find((x) => x.cle === 'esquive')!;
    p.main = [{ id: m.id, niv: NIV_MAX, rar: RAR_MAX }];
    p.coachs = STATS.map(() => 0);
    const seul = mesEffets(p);
    p.coachs[esquive] = 6;
    const e = mesEffets(p);
    expect(e.esquive).toBe(m.cap);
    expect(e.evol).toBeGreaterThan(seul.evol);
  });
});

describe('l’échelle des organisations', () => {
  it('monte vite en haut de chaque classement, et chaque organisation part plus haut que la précédente', () => {
    for (let o = 1; o < ORGS.length; o++) {
      const pas = (a: number, b: number): number => niveauDuRang(o, b) - niveauDuRang(o, a);
      expect(pas(5, 0), ORGS[o].nom).toBeGreaterThan(pas(16, 11));
      expect(ORGS[o].bas).toBeGreaterThan(ORGS[o - 1].bas);
    }
  });
});

describe('une carrière de la version d’avant', () => {
  it('continue : cartes ramenées au niveau 3, sans passif, la Bagarre devenue MMA', () => {
    const p = neuve(7) as unknown as Record<string, unknown> & Partie;
    const vieille = { ...structuredClone(p), version: 4, main: [{ id: 'lourde', niv: 5 }], passifs: undefined, identite: { ...p.identite, style: 'bagarre' } };
    const q = migrer(vieille)!;
    expect(q.version).toBe(6);
    expect(q.mode).toBe('carriere');
    expect(q.course).toBeNull();
    expect(q.main[0].niv).toBe(NIV_MAX);
    expect(q.passifs).toEqual([]);
    expect(() => monNiveau(q)).not.toThrow();
    expect(migrer({ version: 3 })).toBeNull();
    expect(effets(q.main).lourde).toBeGreaterThan(0);
  });
  it('v5 → v6 : une sauvegarde v5 devient une carrière avec course à null', () => {
    const p = neuve(11);
    const v5 = { ...structuredClone(p), version: 5 } as Record<string, unknown>;
    delete v5.mode;
    delete v5.course;
    const q = migrer(v5)!;
    expect(q.version).toBe(6);
    expect(q.mode).toBe('carriere');
    expect(q.course).toBeNull();
    expect(() => monNiveau(q)).not.toThrow();
  });
});
