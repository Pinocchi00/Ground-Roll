import { describe, expect, it } from 'vitest';
import { FAILLE, forme, formeTotale, lireDes, plusGros, points, proposerGarde } from '../src/core/camp.ts';
import { effets, modele, MODELES, NIV_MAX, poidsRarete, RARETES, sansEffet, texteCarte, tirerCartes, valeur, VIES_IMMORTEL, verrous, type Cle } from '../src/core/cartes.ts';
import { bilanDeclics, chances, combattre, suivre, type Combattant, type Cote, type Position } from '../src/core/combat.ts';
import { COULEURS, ORGS, STATS, STYLES } from '../src/core/donnees.ts';

const egal = (v: number, plus: Partial<Record<number, number>> = {}): Combattant => ({ stats: STATS.map((_, i) => v + (plus[i] ?? 0)), effets: sansEffet() });
const zero = [0, 0, 0, 0, 0, 0, 0, 0];

describe('les dés', () => {
  it('rapportent 1, 3, 6, 10, 15, 21, 28 et 36 points', () => expect([1, 2, 3, 4, 5, 6, 7, 8].map(points)).toEqual([1, 3, 6, 10, 15, 21, 28, 36]));
  it('se comptent par groupe, le plus gros d’abord', () => {
    expect(lireDes([2, 0, 2, 2, 5], zero, sansEffet()).map((x) => [x.stat, x.n, x.points])).toEqual([[2, 3, 6], [0, 1, 1], [5, 1, 1]]);
  });
  it('paient l’entraîneur à chaque dé pareil au-delà du premier, jamais pour un dé seul', () => {
    const coachs = [0, 2, 0, 0, 3, 0, 0, 0];
    expect(lireDes([1, 1, 4], coachs, sansEffet()).map((x) => [x.stat, x.points])).toEqual([[1, 5], [4, 1]]);
    expect(lireDes([1, 1, 1, 4], coachs, sansEffet()).map((x) => [x.stat, x.points])).toEqual([[1, 10], [4, 1]]);
  });
  it('comptent ce soir : plus de dés pareils, plus de forme, le double sur un point faible', () => {
    for (let n = 2; n <= 8; n++) expect(forme(n)).toBeGreaterThan(forme(n - 1));
    const des = [3, 3, 3, 0, 1], f = (failles: number[]): number => formeTotale(lireDes(des, zero, sansEffet(), failles));
    expect(f([])).toBeCloseTo(forme(3));
    expect(f([3])).toBeCloseTo(forme(3) * FAILLE);
    expect(f([0])).toBeCloseTo(forme(3));
    // Un dé tout seul sur un point faible ne change rien : c'est la série qui paie.
    expect(formeTotale(lireDes([0, 1, 2, 3, 4], zero, sansEffet(), [0, 1]))).toBe(0);
  });
  it('écoutent les cartes de camp', () => {
    const lire = (id: string, des: number[]): number => formeTotale(lireDes(des, zero, effets([{ id, niv: 1 }])));
    expect(lire('paires', [1, 1, 4])).toBeGreaterThan(forme(2));
    expect(lire('brelans', [1, 1, 1])).toBeGreaterThan(forme(3));
    expect(lire('varie', [0, 1, 2, 3, 4])).toBeGreaterThan(0.1);
    expect(lire('varie', [0, 1, 2, 3, 3])).toBeCloseTo(forme(2));
    // Le joker n'ajoute un dé qu'au plus gros groupe, et à lui seul.
    expect(lire('joker', [1, 1, 4, 4, 4])).toBeCloseTo(forme(4) + forme(2));
    expect(plusGros([2, 2, 5, 5, 5], [false, false, false, false, false])).toBe(5);
  });
  it('proposent de garder les pareils', () => expect(proposerGarde([1, 4, 1, 0, 4], [])).toEqual([true, true, true, false, true]));
  it('ne défont jamais ce que le joueur garde', () => expect(proposerGarde([1, 4, 2, 0, 5, 3], [false, true, false, false, false, true])).toEqual([false, true, false, false, false, true]));
});

describe('les cartes', () => {
  it('ont un effet et une phrase à chaque niveau, et chaque niveau apporte quelque chose', () => {
    for (const m of MODELES) {
      for (let niv = 1; niv <= m.max; niv++) {
        expect(JSON.stringify(effets([{ id: m.id, niv }])), m.id).not.toBe(JSON.stringify(sansEffet()));
        expect(texteCarte({ id: m.id, niv })).not.toMatch(/undefined|NaN/);
        if (niv > 1) {
          expect(Math.abs(valeur({ id: m.id, niv })), m.id).toBeGreaterThan(Math.abs(valeur({ id: m.id, niv: niv - 1 })));
          expect(texteCarte({ id: m.id, niv }), m.id).not.toBe(texteCarte({ id: m.id, niv: niv - 1 }));
        }
      }
      expect(m.max).toBeLessThanOrEqual(NIV_MAX);
    }
  });
  it('servent toutes à quelqu’un, et d’autant plus qu’elles sont rares', () => {
    // Celles qui ne jouent pas toutes seules dans la cage sont vérifiées ailleurs : famille, série, ceintures, écho.
    const ailleurs: Cle[] = ['parFrappe', 'parSol', 'parPhysique', 'serie', 'limite', 'ceintures', 'titre', 'fort', 'echo'];
    const styles = STYLES.map((s) => STATS.map((_, i) => 45 * (1 + ((s.fort as readonly number[]).includes(i) ? 0.27 : (s.faible as readonly number[]).includes(i) ? -0.27 : 0))));
    const avec = (stats: number[], l: { id: string; niv: number }[]): number => chances({ stats, effets: effets(l) }, egal(45), 3, 2000);
    const nus = styles.map((s) => avec(s, []));
    const rangs: number[][] = [[], [], [], []];
    for (const m of MODELES.filter((x) => x.fam !== 'Camp' && x.fam !== 'Affaires' && !ailleurs.includes(x.cle))) {
      const mieux = Math.max(...styles.map((s, i) => avec(s, [{ id: m.id, niv: 1 }]) - nus[i]));
      expect(mieux, m.nom).toBeGreaterThan(0.03);
      rangs[[0, 1, 1, 2, 2, 3][m.rar]].push(mieux);
    }
    const moyennes = rangs.map((l) => l.reduce((a, b) => a + b) / l.length);
    for (let r = 1; r < 4; r++) expect(moyennes[r], `palier ${r}`).toBeGreaterThan(moyennes[r - 1]);
  }, 120_000);
  it('de famille comptent leurs sœurs du deck, et elles seules', () => {
    const e = effets([{ id: 'frappeur', niv: 1 }, { id: 'lourde', niv: 1 }, { id: 'unedeux', niv: 3 }, { id: 'glace', niv: 1 }]);
    expect(e.parFrappe).toBeCloseTo(3 * valeur({ id: 'frappeur', niv: 1 }));
    expect([e.parSol, e.parPhysique]).toEqual([0, 0]);
  });
  it('fermées ne sortent d’aucun pack ; un succès ouvre la sienne, et il reste toujours de quoi choisir', () => {
    const fermees = verrous([]), poids = poidsRarete(2);
    expect(fermees.length).toBeGreaterThan(20);
    expect(verrous(MODELES.flatMap((m) => m.succes ?? []))).toEqual([]);
    for (let s = 1; s < 400; s++) for (const id of tirerCartes({ s }, 3, poids, [], undefined, fermees)) expect(fermees).not.toContain(id);
    const m = MODELES.find((x) => x.succes)!;
    expect(verrous([m.succes!])).not.toContain(m.id);
    for (let r = 0; r < RARETES.length; r++) expect(MODELES.filter((x) => x.rar === r && !x.succes).length, RARETES[r].nom).toBeGreaterThan(0);
  });
  it('existent dans les six raretés', () => { for (let r = 0; r < RARETES.length; r++) expect(MODELES.filter((m) => m.rar === r).length, RARETES[r].nom).toBeGreaterThan(2); });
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
  it('allume les cartes du joueur qui ont joué, jamais celles qu’il n’a pas', () => {
    const jouent = new Set<Cle>();
    for (const m of MODELES.filter((x) => x.fam !== 'Camp' && x.fam !== 'Affaires')) {
      const e = effets([{ id: m.id, niv: 2 }]);
      for (let s = 1; s <= 120; s++) for (const f of combattre({ s: s * 31 }, { stats: STATS.map(() => 50), effets: e }, egal(52), 3).faits) for (const d of f.declics ?? []) {
        expect(d.cle).toBe(m.cle);
        expect(d.mot).not.toMatch(/undefined|NaN|[+−]0$/);
        jouent.add(d.cle);
      }
    }
    // Celles qui valent pour tout le combat s'allument à son ouverture : partie.ts s'en charge. « La machine » double les autres.
    const ouverture: Cle[] = ['parFrappe', 'parSol', 'parPhysique', 'serie', 'limite', 'ceintures', 'titre', 'fort', 'echo'];
    expect(MODELES.filter((m) => m.fam !== 'Camp' && m.fam !== 'Affaires' && !jouent.has(m.cle)).map((m) => m.cle).sort()).toEqual([...ouverture].sort());
  });
  it('n’allume jamais une carte de l’adversaire, et résume ce que les tiennes ont fait', () => {
    const r = combattre({ s: 5 }, egal(50), { stats: STATS.map(() => 50), effets: effets([{ id: 'lourde', niv: 5 }, { id: 'glace', niv: 5 }]) }, 5);
    expect(r.faits.some((f) => f.declics)).toBe(false);
    const f = (mot: string): ReturnType<typeof combattre>['faits'][0] => ({ t: 'cloche', sec: 0, vie: [1, 1], souffle: [1, 1], n: 1, declics: [{ cle: 'lourde', mot }] }) as never;
    expect(bilanDeclics([f('−10'), f('−13')])).toEqual([{ cle: 'lourde', fois: 2, mot: '−23' }]);
  });
  it('sauve autant de fois que la carte le dit, pas une de plus', () => {
    const plus = (ids: string[]): { n: number; cles: Set<Cle> } => {
      let n = 0; const cles = new Set<Cle>();
      for (let s = 1; s <= 400; s++) {
        const faits = combattre({ s: s * 13 }, { stats: STATS.map(() => 50), effets: effets(ids.map((id) => ({ id, niv: 1 }))) }, egal(95), 5).faits.filter((f) => f.t === 'miracle');
        n = Math.max(n, faits.length);
        for (const f of faits) for (const d of f.declics ?? []) cles.add(d.cle);
      }
      return { n, cles };
    };
    expect(plus(['miracle']).n).toBe(1);
    expect(plus(['immortel']).n).toBe(VIES_IMMORTEL);
    const deux = plus(['miracle', 'immortel']);
    expect(deux.n).toBe(1 + VIES_IMMORTEL);
    expect([...deux.cles].sort()).toEqual(['miracle', 'vies']);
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
  for (const s of STYLES) expect(new Set([...s.fort, ...s.faible]).size).toBe(4);
  for (let i = 1; i < ORGS.length; i++) { expect(ORGS[i].bas).toBeGreaterThan(ORGS[i - 1].bas); expect(ORGS[i].bas).toBeLessThanOrEqual(ORGS[i - 1].haut); expect(ORGS[i].bourse).toBeGreaterThan(ORGS[i - 1].bourse); }
});
