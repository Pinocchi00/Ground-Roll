import { describe, expect, it } from 'vitest';
import { lireDes, plusGros, points, proposerGarde } from '../src/core/camp.ts';
import { complement, effets, modele, MODELES, NIV_MAX, poidsRarete, RARETES, sansEffet, texteCarte, tirerCartes, valeur, VIES_IMMORTEL, type Cle } from '../src/core/cartes.ts';
import { chances, combattre, suivre, type Combattant, type Cote, type Position } from '../src/core/combat.ts';
import { COULEURS, ORGS, STATS, STYLES } from '../src/core/donnees.ts';

const egal = (v: number, plus: Partial<Record<number, number>> = {}): Combattant => ({ stats: STATS.map((_, i) => v + (plus[i] ?? 0)), effets: sansEffet() });
const zero = [0, 0, 0, 0, 0, 0, 0, 0];

describe('les dés', () => {
  it('rapportent 1, 3, 6, 10, 15, 21, 28 et 36 points', () => expect([1, 2, 3, 4, 5, 6, 7, 8].map(points)).toEqual([1, 3, 6, 10, 15, 21, 28, 36]));
  it('se comptent par groupe, le plus gros d’abord', () => {
    expect(lireDes([2, 0, 2, 2, 5], zero, sansEffet())).toEqual([{ stat: 2, n: 3, points: 6 }, { stat: 0, n: 1, points: 1 }, { stat: 5, n: 1, points: 1 }]);
  });
  it('paient l’entraîneur à chaque dé pareil au-delà du premier, jamais pour un dé seul', () => {
    const coachs = [0, 2, 0, 0, 3, 0, 0, 0];
    expect(lireDes([1, 1, 4], coachs, sansEffet()).map((x) => [x.stat, x.points])).toEqual([[1, 5], [4, 1]]);
    expect(lireDes([1, 1, 1, 4], coachs, sansEffet()).map((x) => [x.stat, x.points])).toEqual([[1, 10], [4, 1]]);
    expect(plusGros([2, 2, 5, 5, 5], [false, false, false, false, false])).toBe(5);
  });
  it('proposent de garder les pareils', () => expect(proposerGarde([1, 4, 1, 0, 4], [])).toEqual([true, true, true, false, true]));
  it('ne défont jamais ce que le joueur garde', () => expect(proposerGarde([1, 4, 2, 0, 5, 3], [false, true, false, false, false, true])).toEqual([false, true, false, false, false, true]));
});

describe('les cartes qui se répondent', () => {
  const deck = (ids: string[], niv = 1) => ids.map((id) => ({ id, niv }));
  it('de deck comptent ce qu’il faut compter, elles comprises', () => {
    const e = effets([...deck(['programme', 'paires']), { id: 'atelier', niv: 3 }, ...deck(['vitrine', 'joker', 'lourde'])]);
    expect(e.parCamp).toBeCloseTo(4 * valeur({ id: 'programme', niv: 1 }));
    expect(e.parHaut).toBeCloseTo(4 * valeur({ id: 'vitrine', niv: 1 }));
    expect(e.parNiv).toBeCloseTo(8 * valeur({ id: 'atelier', niv: 3 }));
    expect(effets(deck(['clan', 'lourde', 'tibias'])).clan).toBeCloseTo(3 * valeur({ id: 'clan', niv: 1 }));
  });
  it('se montrent à l’écran : chaque déclenchement est un fait, et la machine les répète', () => {
    const lui = { stats: STATS.map(() => 50), effets: effets([]) };
    const fait = (ids: string[], echo = 0): number[] => {
      const e = { ...effets(deck(ids)), echo };
      const x: number[] = [];
      for (let s = 1; s <= 120; s++) for (const f of combattre({ s: s * 17 }, { stats: STATS.map(() => 50), effets: e }, lui, 3).faits) if (f.t === 'carte') x.push(f.x);
      return x;
    };
    expect(fait([])).toEqual([]);
    const seul = fait(['lourde', 'appuis', 'glace']), machine = fait(['lourde', 'appuis', 'glace'], 0.9);
    expect(seul.length).toBeGreaterThan(50);
    expect(Math.max(...seul)).toBe(1);
    expect(Math.max(...machine)).toBe(4);
  });
  it('la réaction en chaîne grandit avec chaque déclenchement, et la machine l’alimente', () => {
    const lourd = ['lourde', 'tibias', 'genoux', 'double', 'appuis', 'glace'];
    const v = (ids: string[], echo = 0): number => chances({ stats: STATS.map(() => 50), effets: { ...effets(deck(ids)), echo } }, egal(50), 3, 3000);
    expect(v([...lourd, 'chaine'])).toBeGreaterThan(v(lourd) + 0.01);
    expect(v([...lourd, 'chaine'], 0.9)).toBeGreaterThan(v([...lourd, 'chaine']));
  });
  it('au camp, le miroir paie le deuxième groupe et le touche-à-tout les dés seuls', () => {
    const base = lireDes([0, 0, 1, 1, 2], zero, sansEffet());
    expect(lireDes([0, 0, 1, 1, 2], zero, effets([{ id: 'miroir', niv: 1 }])).find((g) => g.stat === 1)!.points).toBeGreaterThan(base.find((g) => g.stat === 1)!.points);
    expect(lireDes([0, 0, 1, 1, 2], zero, effets([{ id: 'varie', niv: 1 }])).find((g) => g.stat === 2)!.points).toBe(2);
    expect(lireDes([0, 0, 1, 1, 2], zero, effets([{ id: 'varie', niv: 1 }])).find((g) => g.stat === 0)!.points).toBe(3);
  });
  it('le Panthéon est le plus rare : aucune carte ne le dépasse, et le pack qui l’annonce le donne', () => {
    expect(Math.max(...MODELES.map((m) => m.rar))).toBe(RARETES.length - 1);
    expect(poidsRarete(3)[6]).toBeLessThan(poidsRarete(3)[5]);
    expect(poidsRarete(3)[5]).toBeLessThan(poidsRarete(3)[4]);
  });
});

describe('les cartes', () => {
  it('ont un effet et une phrase à chaque niveau, et chaque niveau apporte quelque chose', () => {
    for (const m of MODELES) {
      for (let niv = 1; niv <= m.max; niv++) {
        expect(JSON.stringify(effets([{ id: m.id, niv }])), m.id).not.toBe(JSON.stringify(sansEffet()));
        expect(texteCarte({ id: m.id, niv })).not.toMatch(/undefined|NaN/);
        if (niv > 1) {
          // Chaque niveau apporte quelque chose : la règle grandit, ou ce qu'elle ne peut plus donner passe à toutes les stats.
          const force = (n: number): number => m.u * valeur({ id: m.id, niv: n }) + complement({ id: m.id, niv: n });
          expect(force(niv), m.id).toBeGreaterThan(force(niv - 1));
          expect(texteCarte({ id: m.id, niv }), m.id).not.toBe(texteCarte({ id: m.id, niv: niv - 1 }));
        }
      }
      expect(m.max).toBeLessThanOrEqual(NIV_MAX);
    }
  });
  it('servent toutes à quelqu’un, et d’autant plus qu’elles sont rares', () => {
    const ailleurs: Cle[] = ['parFrappe', 'parSol', 'parPhysique', 'parCamp', 'parAffaires', 'parHaut', 'parNiv', 'clan', 'eternel', 'chaine', 'serie', 'limite', 'ceintures', 'titre', 'fort', 'echo'];
    const styles = STYLES.map((s) => STATS.map((_, i) => 45 * (1 + ((s.fort as readonly number[]).includes(i) ? 0.27 : (s.faible as readonly number[]).includes(i) ? -0.27 : 0))));
    const avec = (stats: number[], l: { id: string; niv: number }[]): number => chances({ stats, effets: effets(l) }, egal(45), 3, 2000);
    const nus = styles.map((s) => avec(s, []));
    const rangs: number[][] = [[], [], []];
    for (const m of MODELES.filter((x) => x.fam !== 'Camp' && x.fam !== 'Affaires' && !ailleurs.includes(x.cle))) {
      const mieux = Math.max(...styles.map((s, i) => avec(s, [{ id: m.id, niv: 1 }]) - nus[i]));
      expect(mieux, m.nom).toBeGreaterThan(0.03);
      rangs[Math.min(2, m.rar)].push(mieux);
    }
    const moyennes = rangs.map((l) => l.reduce((a, b) => a + b) / l.length);
    for (let r = 1; r < 3; r++) expect(moyennes[r], `palier ${r}`).toBeGreaterThan(moyennes[r - 1]);
  }, 120_000);
  it('de famille comptent leurs sœurs du deck, et elles seules', () => {
    const e = effets([{ id: 'frappeur', niv: 1 }, { id: 'lourde', niv: 1 }, { id: 'unedeux', niv: 3 }, { id: 'glace', niv: 1 }]);
    expect(e.parFrappe).toBeCloseTo(3 * valeur({ id: 'frappeur', niv: 1 }));
    expect([e.parSol, e.parPhysique]).toEqual([0, 0]);
  });
  it('existent dans les sept raretés', () => { for (let r = 0; r < RARETES.length; r++) expect(MODELES.filter((m) => m.rar === r).length, RARETES[r].nom).toBeGreaterThan(2); });
  it('ne sortent jamais en double, ni au-dessus de leur niveau maximum', () => {
    const pleines = MODELES.slice(0, 20).map((m) => ({ id: m.id, niv: m.max })), poids = poidsRarete(1);
    for (let s = 1; s < 400; s++) {
      const l = tirerCartes({ s }, 4, poids, pleines);
      expect(new Set(l).size).toBe(4);
      expect(l.some((id) => pleines.some((c) => c.id === id))).toBe(false);
    }
    // Trois cartes proposées, trois familles : rien que des communes, il y a quand même un choix à faire.
    for (let s = 1; s < 200; s++) expect(new Set(tirerCartes({ s }, 3, [1, 0, 0, 0, 0, 0], []).map((id) => modele(id).fam)).size).toBe(3);
    expect(tirerCartes({ s: 1 }, 3, poids, MODELES.map((m) => ({ id: m.id, niv: m.max })))).toEqual([]);
  });
});

describe('le combat', () => {
  it('se rejoue à l’identique avec la même graine', () => expect(combattre({ s: 42 }, egal(40), egal(42), 3)).toEqual(combattre({ s: 42 }, egal(40), egal(42), 3)));
  it('raconte un déroulé cohérent', () => {
    for (let s = 1; s <= 900; s++) {
      const r = combattre({ s }, egal(35 + (s % 20)), egal(45), s % 3 ? 3 : 5);
      let pos: Position = 'debout', dessus: Cote = 0, sec = 0, round = 0;
      const touches = [0, 0], lances = [0, 0];
      for (const [i, f] of r.faits.entries()) {
        if (f.t === 'round') { expect(f.n).toBe(++round); sec = 0; }
        expect(f.sec).toBeGreaterThanOrEqual(sec);
        sec = f.sec;
        expect([...f.vie, ...f.souffle].every((v) => v >= 0 && v <= 1)).toBe(true);
        // On ne soumet, renverse et relève qu'au sol ; on ne se décolle que de la cage ; on n'amène pas quelqu'un déjà au sol.
        if (f.t === 'soumission' || f.t === 'releve' || f.t === 'renverse') expect(pos).toBe('sol');
        if (f.t === 'sortie') expect(pos).toBe('cage');
        if (f.t === 'amenee') expect(pos).not.toBe('sol');
        if (f.t === 'soumission' && f.ok) expect(['fin', 'miracle']).toContain(r.faits[i + 1].t);
        [pos, dessus] = suivre(f, pos, dessus);
        if (f.t === 'coup') { expect(f.pos).toBe(pos); expect(f.touches).toBeLessThanOrEqual(f.lances); touches[f.q] += f.touches; lances[f.q] += f.lances; }
      }
      expect(r.chiffres.map((c) => [c.touches, c.lances])).toEqual([[touches[0], lances[0]], [touches[1], lances[1]]]);
      expect(r.faits.filter((f) => f.t === 'fin')).toHaveLength(1);
      expect(r.faits[r.faits.length - 1]).toMatchObject({ t: 'fin', q: r.vainqueur, methode: r.methode });
    }
  });
  it('donne la décision à celui que les cartes des juges désignent, sans jamais d’égalité', () => {
    let decisions = 0, partagees = 0;
    for (let s = 1; s <= 3000; s++) {
      const r = combattre({ s }, egal(45), egal(45), s % 3 ? 3 : 5);
      if (!r.methode.startsWith('D')) continue;
      decisions++;
      const ecarts = [0, 1, 2].map((j) => r.juges.reduce((n, t) => n + t[j][0] - t[j][1], 0));
      expect(ecarts, `graine ${s}`).not.toContain(0);
      const pour = ecarts.filter((e) => (e > 0 ? 0 : 1) === r.vainqueur).length;
      expect(pour).toBeGreaterThanOrEqual(2);
      expect(r.methode).toBe(pour === 3 ? 'Décision unanime' : 'Décision partagée');
      if (pour === 2) partagees++;
    }
    expect(decisions).toBeGreaterThan(800);
    expect(partagees).toBeGreaterThan(20);
  });
  it('compte des coups de vrai combat et varie les fins', () => {
    const l = Array.from({ length: 1500 }, (_, i) => combattre({ s: i + 1 }, egal(45), egal(45), 3)), part = (m: string): number => l.filter((r) => r.methode.includes(m)).length / l.length;
    const complets = l.filter((r) => r.methode.startsWith('D')), moy = complets.reduce((n, r) => n + r.chiffres[0].touches + r.chiffres[1].touches, 0) / complets.length;
    expect(moy).toBeGreaterThan(15);
    expect(part('Soumission')).toBeGreaterThan(0.1);
    expect(part('Soumission')).toBeLessThan(0.35);
    expect(part('KO')).toBeGreaterThan(0.12);
    expect(l.filter((r) => r.round === 1).length / l.length).toBeLessThan(0.2);
  });
  it('est équitable entre deux combattants identiques', () => {
    const c = chances(egal(50), egal(50), 3, 4000);
    expect(c).toBeGreaterThan(0.47);
    expect(c).toBeLessThan(0.53);
  });
  it('un miraculé repart debout : il n’est pas compté au sol dans la foulée', () => {
    let vus = 0;
    for (let s = 1; s <= 600; s++) {
      const a = { stats: new Array(8).fill(50), effets: { ...effets([]), miracle: 0.4 } }, b = { stats: new Array(8).fill(80), effets: effets([]) };
      const { faits } = combattre({ s: s * 7919 }, a, b, 3);
      faits.forEach((f, k) => { if (f.t !== 'miracle') return; vus++; expect(faits[k + 1].t).not.toBe('knockdown'); });
    }
    expect(vus).toBeGreaterThan(100);
  });
  it('sauve autant de fois que la carte le dit, pas une de plus', () => {
    const plus = (ids: string[]): number => { let n = 0; for (let s = 1; s <= 400; s++) n = Math.max(n, combattre({ s: s * 13 }, { stats: STATS.map(() => 50), effets: effets(ids.map((id) => ({ id, niv: 1 }))) }, egal(95), 5).faits.filter((f) => f.t === 'miracle').length); return n; };
    expect(plus(['miracle'])).toBe(1);
    expect(plus(['immortel'])).toBe(VIES_IMMORTEL);
    expect(plus(['miracle', 'immortel'])).toBe(1 + VIES_IMMORTEL);
  });
  it('donne une vraie valeur à chacune des huit statistiques', () => {
    for (let i = 0; i < 8; i++) expect(chances(egal(50, { [i]: 25 }), egal(50), 3, 3000), STATS[i].nom).toBeGreaterThan(0.53);
  });
  it('fait peser le niveau autant en bas qu’en haut', () => {
    for (const n of [30, 60, 120]) {
      expect(chances(egal(Math.round(n * 1.22)), egal(n), 3, 2000), `niveau ${n}`).toBeGreaterThan(0.72);
      expect(chances(egal(Math.round(n * 0.78)), egal(n), 3, 2000), `niveau ${n}`).toBeLessThan(0.28);
    }
  });
});

it('huit statistiques, huit couleurs différentes, des styles et des organisations qui tiennent debout', () => {
  expect(new Set(COULEURS).size).toBe(8);
  for (const s of STYLES) expect(new Set([...s.fort, ...s.faible]).size, s.nom).toBe(s.id === 'mma' ? 0 : 4);
  for (let i = 1; i < ORGS.length; i++) { expect(ORGS[i].bas).toBeGreaterThan(ORGS[i - 1].bas); expect(ORGS[i].bas).toBeLessThanOrEqual(ORGS[i - 1].haut); expect(ORGS[i].bourse).toBeGreaterThan(ORGS[i - 1].bourse); }
});
