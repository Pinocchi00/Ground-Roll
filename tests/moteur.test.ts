import { describe, expect, it } from 'vitest';
import { garderPareils, lireDes, points } from '../src/core/camp.ts';
import { effets, MODELES, NIV_MAX, sansEffet, texteCarte, tirerCartes } from '../src/core/cartes.ts';
import { chances, combattre, type Combattant } from '../src/core/combat.ts';
import { COULEURS, ETAGES, STATS, STYLES, type Regle } from '../src/core/donnees.ts';

const egal = (v: number, plus: Partial<Record<number, number>> = {}): Combattant => ({ stats: STATS.map((_, i) => v + (plus[i] ?? 0)), effets: sansEffet() });

describe('les dés', () => {
  it('rapportent 1, 3, 6, 10 et 15 points', () => expect([1, 2, 3, 4, 5].map(points)).toEqual([1, 3, 6, 10, 15]));
  it('se comptent par groupe, le plus gros d’abord', () => {
    expect(lireDes([2, 0, 2, 2, 5], [0, 0, 0, 0, 0, 0, 0, 0], sansEffet())).toEqual([{ stat: 2, n: 3, points: 6 }, { stat: 0, n: 1, points: 1 }, { stat: 5, n: 1, points: 1 }]);
  });
  it('ajoutent l’entraîneur à sa seule statistique', () => {
    const g = lireDes([1, 1, 4], [0, 2, 0, 0, 0, 0, 0, 0], sansEffet());
    expect(g.map((x) => [x.stat, x.points])).toEqual([[1, 5], [4, 1]]);
  });
  it('appliquent les cartes de camp quand leur condition est remplie, et seulement là', () => {
    const z = [0, 0, 0, 0, 0, 0, 0, 0], e = effets([{ id: 'paires', niv: 1 }, { id: 'varie', niv: 1 }]);
    expect(lireDes([3, 3, 1], z, e).map((x) => x.points)).toEqual([5, 1]);
    expect(lireDes([0, 1, 2, 3, 4], z, e).every((x) => x.points === 3)).toBe(true);
  });
  it('gardent les pareils d’office', () => expect(garderPareils([1, 4, 1, 0, 4])).toEqual([true, true, true, false, true]));
});

describe('les cartes', () => {
  it('ont toutes un effet et une phrase à chaque niveau', () => {
    for (const m of MODELES) for (let niv = 1; niv <= NIV_MAX; niv++) {
      expect(JSON.stringify(effets([{ id: m.id, niv }])), m.id).not.toBe(JSON.stringify(sansEffet()));
      expect(texteCarte({ id: m.id, niv })).not.toMatch(/undefined|NaN/);
    }
  });
  it('ne sortent jamais en double, ni au-dessus du niveau maximum', () => {
    const pleines = MODELES.slice(0, 12).map((m) => ({ id: m.id, niv: NIV_MAX }));
    for (let s = 1; s < 300; s++) {
      const l = tirerCartes({ s }, 3, [66, 29, 5], pleines);
      expect(new Set(l).size).toBe(3);
      expect(l.some((id) => pleines.some((c) => c.id === id))).toBe(false);
    }
    expect(tirerCartes({ s: 1 }, 3, [66, 29, 5], MODELES.map((m) => ({ id: m.id, niv: NIV_MAX })))).toEqual([]);
  });
});

describe('le combat', () => {
  const regles: Regle[] = ['aucune', ...ETAGES.flat().map((o) => o.regle)];
  it('se rejoue à l’identique avec la même graine', () => expect(combattre({ s: 42 }, egal(40), egal(42), 'aucune', 3)).toEqual(combattre({ s: 42 }, egal(40), egal(42), 'aucune', 3)));
  it('raconte un déroulé cohérent, quelle que soit la règle', () => {
    for (let s = 1; s <= 900; s++) {
      const regle = regles[s % regles.length], r = combattre({ s }, egal(35 + (s % 20)), egal(45), regle, s % 3 ? 3 : 5);
      let pos = 'debout', sec = 0, round = 0;
      for (const f of r.faits) {
        if (f.t === 'round') { expect(f.n).toBe(++round); sec = 0; pos = 'debout'; }
        expect(f.sec).toBeGreaterThanOrEqual(sec);
        sec = f.sec;
        expect(f.vie.every((v) => v >= 0 && v <= 1)).toBe(true);
        if (f.t === 'coup') expect(f.pos).toBe(pos);
        // On ne soumet qu'au sol, on ne se relève que du sol, on ne se décolle que de la cage.
        if (f.t === 'soumission' || f.t === 'releve') expect(pos).toBe('sol');
        if (f.t === 'sortie') expect(pos).toBe('cage');
        if (f.t === 'amenee') { expect(pos).not.toBe('sol'); expect(regle).not.toBe('debout'); if (f.ok) pos = 'sol'; }
        if (f.t === 'knockdown') pos = 'sol';
        if (f.t === 'cage' && f.ok) pos = 'cage';
        if (f.t === 'releve' || f.t === 'sortie' || f.t === 'cloche') pos = 'debout';
        if (f.t === 'soumission' && f.ok) { const suite = r.faits[r.faits.indexOf(f) + 1]; expect(['fin', 'miracle']).toContain(suite.t); }
      }
      const fins = r.faits.filter((f) => f.t === 'fin');
      expect(fins).toHaveLength(1);
      expect(r.faits[r.faits.length - 1]).toMatchObject({ t: 'fin', q: r.vainqueur, methode: r.methode });
    }
  });
  it('est équitable entre deux combattants identiques', () => {
    const c = chances(egal(50), egal(50), 'aucune', 3, 4000);
    expect(c).toBeGreaterThan(0.47);
    expect(c).toBeLessThan(0.53);
  });
  it('donne une vraie valeur à chacune des huit statistiques', () => {
    for (let i = 0; i < 8; i++) expect(chances(egal(50, { [i]: 25 }), egal(50), 'aucune', 3, 3000), STATS[i].nom).toBeGreaterThan(0.53);
  });
  it('fait peser le niveau', () => {
    expect(chances(egal(60), egal(45), 'aucune', 3, 2000)).toBeGreaterThan(0.7);
    expect(chances(egal(30), egal(60), 'aucune', 3, 2000)).toBeLessThan(0.15);
  });
});

it('huit statistiques, huit couleurs différentes, des styles qui tiennent debout', () => {
  expect(new Set(COULEURS).size).toBe(8);
  for (const s of STYLES) expect(new Set([...s.fort, ...s.faible]).size).toBe(4);
});
