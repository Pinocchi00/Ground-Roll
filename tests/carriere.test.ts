import { describe, expect, it } from 'vitest';
import { modele, MODELES } from '../src/core/cartes.ts';
import { AGE_DECLIN, AGE_DEPART, AGE_FIN, COMBATS_PAR_AN, COUT_DEFAITE, DEFAITES_FIN, DES_MAX, NIVEAU_DEPART, NON_CLASSE, ORGS, PLACES, STATS, STYLES } from '../src/core/donnees.ts';
import {
  adversaire, age, ajouterCarte, bourseDe, cartesDuCamp, dernierCombat, DUREE, failles, formeCamp, moi, NB_COACHS, nbChoix, noterSucces, renvoyerCoach, resteAFaire, chancesContre, choisirAdversaire, classement, continuer, declin, defaitesDeSuite, derniers, equiper, finDuCombat, gainsCamp, menaceRenvoi, monNiveau, monterDansLaCage, nbDes, negocier,
  niveauDe, nouvellePartie, orgDe, ouvrirPack, PACKS, pack, palmares, payerCoach, prendreCarte, primeSignature, pro as combatsPros, prixCoach, prixPack, prixVente, proposer, raccrocher, RAYON, ranger, rangTitre, relancer, rester, rounds, signer,
  statsApresCamp, tirerIdentite, titreOuvert, vendre, vendreReserve, type Ligne, type Partie,
} from '../src/core/partie.ts';
import { jouerUnTour, type Robot } from '../src/core/robots.ts';
import { DEPARTS, nouveauxSucces, SUCCES } from '../src/core/succes.ts';
import { AFFICHES } from '../src/ui/affiches.ts';

const neuves = new Map<number, Partie>();
/** Une carrière toute neuve ; la même graine rend toujours la même. */
function neuve(s: number): Partie {
  if (!neuves.has(s)) neuves.set(s, nouvellePartie(s * 7919, tirerIdentite({ s: s * 31 + 5 })));
  return structuredClone(neuves.get(s)!);
}
/** Joue un combat entier en imposant les forces, pour tester ce qui suit une victoire ou une défaite. */
function combat(p: Partie, gagner: boolean, i = 0): void {
  const avant = p.stats;
  choisirAdversaire(p, i);
  p.offres[i].stats = STATS.map(() => (gagner ? 5 : 400));
  p.stats = STATS.map(() => (gagner ? 400 : 5));
  monterDansLaCage(p);
  expect(p.bilan!.victoire).toBe(gagner);
  p.stats = avant;
  finDuCombat(p);
  continuer(p, null);
}
/** Un pro tout neuf chez Split. */
function pro(s: number): Partie {
  const p = neuve(s);
  for (let i = 0; i < 3; i++) combat(p, true);
  signer(p, 1, 'bourse');
  return p;
}

describe('la carrière', () => {
  it('démarre pareil pour tous : même niveau, chez les amateurs, sans rien', () => {
    for (const st of STYLES) {
      const p = nouvellePartie(1, { ...tirerIdentite({ s: 1 }), style: st.id });
      expect(monNiveau(p)).toBe(NIVEAU_DEPART);
      expect(p).toMatchObject({ org: 0, argent: 0, phase: 'carriere' });
      expect(p.offres).toHaveLength(3);
    }
  });
  it('trois victoires amateurs ouvrent les contrats pros, et le palmarès pro repart de zéro', () => {
    const p = neuve(1);
    for (let i = 0; i < 3; i++) combat(p, true);
    expect(p.phase).toBe('offres');
    expect(p.contrats[0].org).toBe(1);
    expect(palmares(p)).toEqual([3, 0]);
    const argent = p.argent;
    signer(p, p.contrats[0].org, 'prime');
    expect(p).toMatchObject({ org: 1, rang: NON_CLASSE, phase: 'carriere', argent: argent + primeSignature(1, 1) });
    expect(palmares(p)).toEqual([0, 0]);
  });
  it('trois défaites de suite font perdre le contrat, quatre arrêtent tout', () => {
    const p = pro(2);
    for (let i = 0; i < 2; i++) combat(p, false);
    expect(menaceRenvoi(p)).toBe(true);
    combat(p, false);
    expect(p.org).toBe(0);
    combat(p, false);
    expect(defaitesDeSuite(p)).toBe(DEFAITES_FIN);
    expect(p.phase).toBe('fin');
  });
  it('une victoire remet la série de défaites à zéro', () => {
    const p = neuve(3);
    for (const g of [false, false, false, true, false, false, false]) combat(p, g);
    expect(p.phase).toBe('carriere');
  });
  it('une première victoire chez les pros ne suffit pas pour le top 5', () => {
    for (let s = 1; s < 30; s++) { const p = pro(s); combat(p, true, 2); expect(p.rang).toBeGreaterThan(5); expect(p.rang).toBeLessThan(NON_CLASSE); }
  });
  it('le champion ne s’affronte que haut classé et après une victoire ; sa ceinture amène des contrats', () => {
    const p = pro(4);
    while (!titreOuvert(p)) { expect(p.offres.some((a) => a.genre === 'titre')).toBe(false); combat(p, true, 2); if (p.phase === 'offres') rester(p); }
    expect(p.rang).toBeLessThanOrEqual(rangTitre(p));
    combat(p, true, p.offres.findIndex((a) => a.genre === 'titre'));
    expect(p).toMatchObject({ champion: true, ceintures: [1], phase: 'offres' });
    rester(p);
    expect(p.org).toBe(1);
    expect(p.offres.every((a) => a.genre === 'defense')).toBe(true);
  });
  it('une même ceinture perdue puis reprise ne compte qu’une fois', () => {
    const p = neuve(5);
    Object.assign(p, { org: 8, rang: 1, carriere: [] });
    for (let n = 0; n < 2; n++) {
      combat(p, true);
      p.rang = 1; proposer(p);
      combat(p, true, p.offres.findIndex((a) => a.genre === 'titre'));
      expect(p.champion).toBe(true);
      combat(p, false);
      expect(p).toMatchObject({ champion: false, rang: 1 });
    }
    expect(p.ceintures).toEqual([8]);
  });
  it('trop fort pour son organisation, on vient te chercher même mal classé', () => {
    const p = pro(6);
    p.stats = STATS.map(() => ORGS[1].haut + 15);
    combat(p, true);
    combat(p, true);
    expect(p.rang).toBeGreaterThan(5);
    expect(p.phase).toBe('offres');
  });
  it('garde les mêmes rivaux d’un combat à l’autre, sans deux fois le même nom ni le même rang', () => {
    const p = pro(7), noms = (): string[] => p.liste.map((x) => x.identite.nom).sort();
    const avant = noms();
    for (let n = 0; n < 12 && p.org === 1; n++) {
      expect(noms()).toEqual(avant);
      expect(new Set(avant).size).toBe(NON_CLASSE);
      expect(classement(p)).toHaveLength(NON_CLASSE + 1);
      expect(classement(p)[p.rang]).toBeNull();
      expect(new Set(p.offres.map((a) => a.rang)).size).toBe(3);
      combat(p, n % 3 !== 2, n % 3);
      if (p.phase === 'offres') rester(p);
    }
  });
  it('annonce des chances honnêtes : à niveau égal, une chance sur deux, cartes comprises', () => {
    let n = 0, somme = 0;
    for (let s = 1; s <= 60; s++) {
      const p = pro(s);
      for (const m of MODELES.filter((x) => x.fam !== 'Affaires' && x.fam !== 'Camp').slice((s * 5) % 30, ((s * 5) % 30) + 6)) ajouterCarte(p, m.id);
      const a = p.offres[0], k = monNiveau(p) / niveauDe(a);
      a.stats = a.stats.map((x) => Math.round(x * k));
      somme += chancesContre(p, a, p.stats, 300);
      n++;
    }
    expect(somme / n).toBeGreaterThan(0.42);
    expect(somme / n).toBeLessThan(0.58);
  });
  it('l’âge ne pèse qu’à partir de la bonne année, et de plus en plus', () => {
    const p = neuve(8), ligne = { issue: 'V' } as Ligne, a = (ans: number): number => { p.carriere = Array.from({ length: (ans - AGE_DEPART) * COMBATS_PAR_AN }, () => ligne); return declin(p); };
    expect(a(AGE_DECLIN - 1)).toBe(0);
    expect(a(AGE_DECLIN)).toBeGreaterThan(0);
    expect(a(AGE_DECLIN + 4)).toBeGreaterThan(a(AGE_DECLIN));
  });
  it('un combat principal dure cinq rounds et paie mieux ; jamais le plus facile, jamais en amateur', () => {
    let vus = 0;
    for (let s = 1; s < 60; s++) {
      expect(neuve(s).offres.some((a) => a.genre === 'principal')).toBe(false);
      const p = pro(s), i = p.offres.findIndex((a) => a.genre === 'principal');
      if (i < 0) continue;
      vus++;
      expect(i).toBeGreaterThan(0);
      expect(rounds(p, p.offres[i])).toBe(5);
      expect(rounds(p, p.offres[0])).toBe(3);
      expect(p.offres[i].bourse).toBeGreaterThan(p.offres[0].bourse * 1.3);
    }
    expect(vus).toBeGreaterThan(5);
  });
  it('un pro viré ne redevient pas amateur : son palmarès continue, et une victoire lui rend un contrat', () => {
    const p = pro(12);
    for (let i = 0; i < 3; i++) combat(p, false);
    expect(p.org).toBe(0);
    expect(orgDe(p).nom).toBe('Sans contrat');
    combat(p, true);
    expect(palmares(p)).toEqual([1, 3]);
    expect(combatsPros(p)).toHaveLength(4);
    expect(p.phase).toBe('offres');
  });
  it('refuser un contrat laisse deux victoires de calme', () => {
    const p = pro(13);
    p.stats = STATS.map(() => ORGS[1].haut + 15);
    for (let tour = 0; tour < 2; tour++) {
      while (p.phase !== 'offres') combat(p, true);
      rester(p);
      combat(p, true);
      expect(p.phase).toBe('carriere');
    }
  });
  it('sans jamais perdre, la carrière va au bout de son temps, même champion', () => {
    const p = pro(14);
    while (p.phase !== 'fin') { combat(p, true); if (p.phase === 'offres') rester(p); }
    expect(p.carriere).toHaveLength(DUREE);
    expect(p.totaux.adieu).toBe(true);
  });
  it('une défaite coûte du temps, sans jamais voler le dernier combat', () => {
    const p = pro(14);
    const avant = resteAFaire(p), ans = age(p);
    combat(p, false);
    expect(resteAFaire(p)).toBe(avant - 1 - COUT_DEFAITE);
    expect(age(p)).toBeGreaterThan(ans);
    // Une victoire sur trois jusqu'au bout : quel que soit l'ordre, le dernier combat est toujours annoncé.
    for (const motif of [[true, false], [false, true], [true, true, false], [false, false, true]]) {
      const q = pro(15);
      for (let n = 0, vu = false; (q.phase as string) !== 'fin'; n++) {
        if (q.phase === 'offres') { rester(q); continue; }
        if (dernierCombat(q)) vu = true;
        combat(q, motif[n % motif.length]);
        if ((q.phase as string) === 'fin') expect(vu).toBe(true);
      }
      expect(age(q)).toBeLessThan(AGE_FIN);
    }
  });
  it('raccrocher annonce un dernier combat, qui compte double ; un amateur s’arrête là', () => {
    const a = neuve(6);
    raccrocher(a);
    expect(a.phase).toBe('fin');
    const p = pro(6), q = structuredClone(p);
    raccrocher(p);
    expect([p.phase, dernierCombat(p), rounds(p, p.offres[0]), dernierCombat(q)]).toEqual(['carriere', true, 5, false]);
    combat(p, true);
    expect([p.phase, p.totaux.adieu]).toEqual(['fin', true]);
    expect(p.gloire).toBeGreaterThan(q.gloire);
  });
  it('la troisième victoire amateur se joue pour une ceinture', () => {
    const p = neuve(2);
    combat(p, true);
    expect(p.offres.some((a) => a.genre === 'titre')).toBe(false);
    combat(p, true);
    combat(p, true, p.offres.findIndex((a) => a.genre === 'titre'));
    expect(p).toMatchObject({ ceintures: [0], champion: true, phase: 'offres' });
    signer(p, 1, 'prime');
    expect(p).toMatchObject({ champion: false, org: 1 });
  });
});

describe('les contrats', () => {
  it('se négocient une seule fois par organisation ; un refus fait perdre le bonus', () => {
    const vus = new Set<boolean>();
    for (let s = 1; s < 40; s++) {
      const p = neuve(s);
      for (let i = 0; i < 3; i++) combat(p, true);
      const org = p.contrats[0].org, ok = negocier(p, org, 'prime')!, argent = p.argent;
      vus.add(ok);
      expect(negocier(p, org, 'bourse')).toBeNull();
      signer(p, org, 'bourse');
      expect(p.contrat).toEqual({ clause: 'prime', force: ok ? 2 : 0 });
      expect(p.argent - argent).toBe(primeSignature(org, ok ? 2 : 0));
    }
    expect(vus.size).toBe(2);
  });
  it('un amateur doit signer, un pro peut rester', () => {
    const p = neuve(1);
    for (let i = 0; i < 3; i++) combat(p, true);
    rester(p);
    expect(p.phase).toBe('offres');
  });
});

describe('les adversaires proposés', () => {
  it('vont du plus abordable au plus dangereux : le plus gros gain n’est pas le combat le plus facile', () => {
    const somme = [0, 0, 0];
    let n = 0, inverses = 0;
    for (let s = 1; s <= 12; s++) {
      const p = neuve(s);
      for (let vu = -1; p.phase !== 'fin'; jouerUnTour(p, 'malin')) {
        if (p.phase !== 'carriere' || p.carriere.length === vu) continue;
        vu = p.carriere.length;
        const c = p.offres.map((a) => chancesContre(p, a, p.stats, 160));
        c.forEach((x, i) => (somme[i] += x));
        n++;
        if (c[2] > c[0] + 0.05) inverses++;
      }
    }
    expect(somme[0] / n).toBeGreaterThan(somme[1] / n + 0.03);
    expect(somme[1] / n).toBeGreaterThan(somme[2] / n + 0.03);
    expect(inverses / n).toBeLessThan(0.08);
  }, 120_000);
  it('un vétéran passé sous le niveau de son organisation peut redescendre, sans y être obligé', () => {
    const vieux = (): Partie => {
      const p = pro(4);
      Object.assign(p, { org: 7, rang: 6, stats: STATS.map(() => 70) });
      proposer(p);
      choisirAdversaire(p, 0);
      p.offres[0].stats = STATS.map(() => 400);
      p.camp!.des = [];
      monterDansLaCage(p);
      expect(p.bilan!.suite).toBe('descente');
      finDuCombat(p);
      continuer(p, null);
      return p;
    };
    const p = vieux(), q = vieux();
    expect(p.phase).toBe('offres');
    const bas = p.contrats[0].org;
    expect(p.contrats).toHaveLength(1);
    expect(bas).toBeLessThan(7);
    expect(ORGS[bas].bas).toBeLessThanOrEqual(70);
    expect(ORGS[bas + 1].bas).toBeGreaterThan(70);
    signer(p, bas, 'prime');
    expect([p.org, p.rang, p.phase]).toEqual([bas, 8, 'carriere']);
    rester(q);
    expect([q.org, q.phase]).toEqual([7, 'carriere']);
  });
  it('viré, il tombe dans une organisation à son niveau, pas juste une marche plus bas', () => {
    const p = pro(4);
    Object.assign(p, { org: 8, rang: 12, stats: STATS.map(() => 70) });
    proposer(p);
    p.carriere.push(...[0, 1].map(() => ({ ...p.carriere[0], issue: 'D' as const, org: 8 })));
    choisirAdversaire(p, 0);
    p.offres[0].stats = STATS.map(() => 400);
    p.camp!.des = [];
    monterDansLaCage(p);
    expect(p.bilan!.suite).toBe('renvoi');
    finDuCombat(p);
    continuer(p, null);
    expect([p.rang, p.phase]).toEqual([8, 'carriere']);
    expect(ORGS[p.org].bas).toBeLessThanOrEqual(70);
    expect(ORGS[p.org + 1].bas).toBeGreaterThan(70);
  });
  it('personne n’appelle du dessous quand ton niveau suffit', () => {
    const p = pro(4);
    Object.assign(p, { org: 5, rang: 6, stats: STATS.map(() => ORGS[5].bas) });
    proposer(p);
    choisirAdversaire(p, 0);
    p.offres[0].stats = STATS.map(() => 400);
    monterDansLaCage(p);
    expect(p.bilan!.suite).toBe('aucune');
  });
  it('les derniers résultats affichés sont ceux du palmarès affiché : l’amateur ne s’y mélange pas', () => {
    const p = pro(3);
    expect(derniers(p)).toEqual([]);
    combat(p, false, 0);
    expect(derniers(p)).toEqual(['D']);
  });
});

describe('le camp', () => {
  it('relance seulement les dés libres, et refuse sans argent une fois les relances finies', () => {
    const p = neuve(7);
    p.argent = 0;
    choisirAdversaire(p, 0);
    const c = p.camp!;
    c.garde = [true, true, false, false, false];
    const avant = [...c.des];
    while (c.relances) expect(relancer(p)).toBe(true);
    expect(c.des.slice(0, 2)).toEqual(avant.slice(0, 2));
    c.garde = [true, true, false, false, false];
    expect(relancer(p)).toBe(false);
    p.argent = 10_000;
    expect(relancer(p)).toBe(true);
    expect(p.argent).toBeLessThan(10_000);
  });
  it('un dé gardé à la main le reste à toutes les relances, avec cinq dés comme avec huit', () => {
    for (let s = 1; s <= 60; s++) {
      const p = neuve(s);
      choisirAdversaire(p, 0);
      const c = p.camp!, n = s % 2 ? 5 : 8;
      c.des = Array.from({ length: n }, (_, i) => i % 8);
      c.garde = c.des.map((_, i) => i === 2);
      c.relances = 3;
      for (let k = 0; k < 3; k++) { if (!relancer(p)) break; expect(c.des[2]).toBe(2); expect(c.garde[2]).toBe(true); }
    }
  });
  it('tout garder ne consomme rien', () => {
    const p = neuve(9);
    choisirAdversaire(p, 0);
    const c = p.camp!;
    c.garde = c.des.map(() => true);
    const avant = structuredClone(c);
    expect(relancer(p)).toBe(false);
    expect(c).toEqual(avant);
  });
  it('la forme se compte une fois, dans la cage, et les cartes du lancer s’allument', () => {
    const p = neuve(7);
    choisirAdversaire(p, 0);
    const a = adversaire(p), [f] = failles(a), autre = STATS.findIndex((_, i) => !failles(a).includes(i));
    expect(a.stats[f]).toBe(Math.min(...a.stats));
    p.camp!.des = [f, f, f, f, f];
    const fort = formeCamp(p);
    p.camp!.des = [autre, autre, autre, autre, autre];
    expect(fort).toBeCloseTo(2 * formeCamp(p));
    expect(moi(p, a, p.stats, fort).effets.tout).toBeCloseTo(fort);
    expect(chancesContre(p, a, p.stats, 800, fort)).toBeGreaterThan(chancesContre(p, a, p.stats, 800) + 0.1);
    p.main = [{ id: 'brelans', niv: 1 }, { id: 'paires', niv: 1 }];
    expect(cartesDuCamp(p).map((d) => d.cle)).toEqual(['formeTrois']);
  });
  it('huit dés au plus', () => {
    const p = neuve(1);
    for (const m of MODELES.filter((x) => x.cle === 'des')) for (let k = 0; k < m.max; k++) ajouterCarte(p, m.id);
    for (const c of [...p.reserve]) if (p.main.length < PLACES) p.main.push(c);
    expect(nbDes(p)).toBeLessThanOrEqual(DES_MAX);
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
    expect(ouvrirPack(p, 'club')).toBe(false);
    p.argent = prixCoach(p, 0)!;
    expect(payerCoach(p, 0)).toBe(true);
    expect(p.argent).toBe(0);
  });
  it('trois entraîneurs au plus : pour un autre, il faut en renvoyer un', () => {
    const p = neuve(9);
    p.argent = 1e6;
    for (let i = 0; i < NB_COACHS; i++) expect(payerCoach(p, i)).toBe(true);
    expect(payerCoach(p, 7)).toBe(false);
    expect(payerCoach(p, 0)).toBe(true);
    renvoyerCoach(p, 0);
    expect(p.coachs[0]).toBe(0);
    expect(payerCoach(p, 7)).toBe(true);
  });
  it('un combat sûr montre moins de cartes qu’un combat dur', () => { const p = pro(3); expect(nbChoix(p, 0)).toBeLessThan(nbChoix(p, 1)); });
  it('un pack montre plusieurs cartes et n’en donne qu’une', () => {
    for (const x of [...PACKS, ...RAYON]) for (let s = 1; s < 25; s++) {
      const p = neuve(s);
      p.rayon = [x.id];
      p.argent = prixPack(p, x.id);
      expect(ouvrirPack(p, x.id)).toBe(true);
      const { choix } = p.tirage!;
      expect(choix).toHaveLength(x.choix);
      expect(Math.min(...choix.map((c) => modele(c).rar)), x.id).toBeGreaterThanOrEqual(x.min);
      if (x.sure) expect(Math.max(...choix.map((c) => modele(c).rar)), x.id).toBeGreaterThanOrEqual(x.sure);
      if (x.fam) expect(choix.every((c) => modele(c).fam === x.fam)).toBe(true);
      expect(prendreCarte(p, 'rien')).toBeNull();
      expect(prendreCarte(p, choix[0])).toBe('main');
      expect(prendreCarte(p, choix[choix.length - 1])).toBeNull();
      expect([p.main.length, p.argent]).toEqual([1, 0]);
    }
  });
  it('on ne s’enrichit pas en revendant les cartes d’un pack', () => {
    const rabais = MODELES.filter((m) => m.cle === 'prix').map((m) => ({ id: m.id, niv: m.max }));
    expect(rabais.length).toBeGreaterThan(0);
    for (const main of [[], rabais]) for (const x of [...PACKS, ...RAYON]) {
      let gagne = 0, paye = 0;
      for (let s = 1; s <= 200; s++) {
        const p = neuve(s);
        Object.assign(p, { org: 1 + (s % 8), rayon: [x.id], argent: 1e7, main });
        const prix = prixPack(p, x.id);
        ouvrirPack(p, x.id);
        paye += prix;
        gagne += Math.max(...p.tirage!.choix.map((id) => prixVente(p, { id, niv: 1 })));
      }
      expect(gagne / paye, x.id).toBeLessThan(0.95);
    }
    expect(pack('club').nom).toBe('Club');
  });
  it('six places, puis la réserve ; un double monte de niveau jusqu’au maximum', () => {
    const p = neuve(10), cinq = MODELES.filter((m) => m.max === 5);
    for (const m of cinq.slice(0, 7)) ajouterCarte(p, m.id);
    expect([p.main.length, p.reserve.length]).toEqual([PLACES, 1]);
    for (let i = 0; i < 9; i++) ajouterCarte(p, cinq[0].id);
    expect(p.main[0].niv).toBe(5);
    const a = p.reserve[0].id;
    equiper(p, 0, 2);
    expect(p.main[2].id).toBe(a);
    ranger(p, 0);
    vendre(p, 'main', 0);
    expect(p.main.length + p.reserve.length).toBe(6);
    const argent = p.argent;
    vendreReserve(p);
    expect(p.reserve).toEqual([]);
    expect(p.argent).toBeGreaterThan(argent);
  });
  it('« Bon agent » posé après coup change bien la bourse du combat', () => {
    const p = neuve(7), avant = bourseDe(p, p.offres[0]), agent = MODELES.find((m) => m.cle === 'bourse')!;
    ajouterCarte(p, agent.id);
    const apres = bourseDe(p, p.offres[0]);
    expect(apres).toBeGreaterThan(avant);
    choisirAdversaire(p, 0);
    monterDansLaCage(p);
    expect(p.bilan!.bourse).toBe(p.bilan!.victoire ? apres : Math.round(apres / 2 / 50) * 50);
  });
  it('chaque carte a son affiche, et aucune affiche ne sert à rien', () => expect(Object.keys(AFFICHES).sort()).toEqual(MODELES.map((m) => m.id).sort()));
});

describe('les succès', () => {
  it('ont chacun leur nom, et les départs s’ouvrent dans l’ordre', () => {
    expect(new Set(SUCCES.map((s) => s.id)).size).toBe(SUCCES.length);
    expect(DEPARTS.map((d) => d.succes)).toEqual([...DEPARTS.map((d) => d.succes)].sort((a, b) => a - b));
    expect(DEPARTS[DEPARTS.length - 1].succes).toBeLessThanOrEqual(SUCCES.length);
  });
  it('aucun n’est donné au départ, quel que soit le départ choisi', () => {
    for (const d of DEPARTS) expect(nouveauxSucces(nouvellePartie(3, tirerIdentite({ s: 3 }), d.id), []).map((s) => s.id), d.id).toEqual(d.id === 'epique' ? ['epique'] : []);
  });
  it('ouvrent leur carte dans la carrière en cours', () => {
    const m = MODELES.find((x) => x.succes)!, p = nouvellePartie(3, tirerIdentite({ s: 3 }), 'rien', []);
    expect(p.verrous).toContain(m.id);
    noterSucces(p, [m.succes!], [m.succes!]);
    expect(p.verrous).not.toContain(m.id);
    expect(p.annonces).toEqual([m.succes]);
    for (const x of MODELES) if (x.succes) expect(SUCCES.map((s) => s.id), x.nom).toContain(x.succes);
  });
  it('ne tombent qu’une fois', () => {
    const p = pro(11), l = nouveauxSucces(p, []);
    expect(l.map((s) => s.id)).toContain('pro');
    expect(nouveauxSucces(p, l.map((s) => s.id))).toEqual([]);
  });
});

it('des carrières entières, sauvées et rechargées à chaque étape, donnent la même chose sans jamais se casser', () => {
  for (const r of ['hasard', 'prudent', 'malin', 'expert'] as Robot[]) for (let s = 1; s <= 5; s++) {
    let a = neuve(s);
    const b = neuve(s);
    for (let n = 0; n < 700 && b.phase !== 'fin'; n++) {
      a = JSON.parse(JSON.stringify(a)) as Partie;
      jouerUnTour(a, r);
      jouerUnTour(b, r);
      expect(b.argent).toBeGreaterThanOrEqual(0);
      expect(b.stats.every((x) => Number.isInteger(x) && x >= 5)).toBe(true);
      expect(b.main.length).toBeLessThanOrEqual(PLACES);
      expect(b.rang).toBeLessThanOrEqual(NON_CLASSE);
      if (b.phase === 'carriere') { expect(b.offres).toHaveLength(3); expect(b.rayon.length).toBeGreaterThan(0); }
      if (b.phase === 'resultat' && orgDe(b).regle === 'epiques' && b.bilan!.victoire) expect(b.bilan!.choix.every((c) => modele(c).rar >= 3)).toBe(true);
    }
    expect(a).toEqual(b);
    expect(b.phase).toBe('fin');
  }
}, 180_000);

it('une carrière jouée au hasard est courte, une carrière bien jouée est plus longue sans être infinie', () => {
  const duree = (r: Robot): number => {
    const l = Array.from({ length: 30 }, (_, i) => { const p = neuve(i + 1); while (p.phase !== 'fin' && p.carriere.length < 150) jouerUnTour(p, r); return p.carriere.length; }).sort((a, b) => a - b);
    expect(l[l.length - 1]).toBeLessThanOrEqual(DUREE);
    return l[15];
  };
  // Une vingtaine de combats pour qui joue n'importe comment, une trentaine pour qui joue bien. Quarante, il faut ne presque jamais perdre.
  const nul = duree('hasard'), bon = duree('malin');
  expect(nul).toBeGreaterThan(16);
  expect(nul).toBeLessThan(27);
  expect(bon).toBeGreaterThan(nul + 3);
  expect(bon).toBeLessThan(36);
}, 180_000);
