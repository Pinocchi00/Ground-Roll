import { describe, expect, it } from 'vitest';
import {
  BOSS_COURSE, ETAPES_COURSE, bossFixe, championImpose, etapeCourse, gardienImpose, niveauCourse, plancherCourse, prochainGardien,
} from '../src/core/course.ts';
import { DEFAITES_COURSE, ETAPE_SECRETE, ORGS, ORG_SECRETE, PLACES, SOMMET, STATS } from '../src/core/donnees.ts';
import {
  choisirAdversaire, classement, continuer, declin, defaites, defaitesDeSuite, dernierCombat, finDuCombat, migrer, monterDansLaCage, niveauDe, nouvellePartie, orgDe, palmares, proposer, rounds, tirerIdentite, victoires, type Partie,
} from '../src/core/partie.ts';
import { jouerUnTour, type Robot } from '../src/core/robots.ts';

const neuveCourse = (s: number): Partie => nouvellePartie(s * 7919 + 3, tirerIdentite({ s: s * 31 + 5 }), 'rien', 'course');

/** Joue un combat entier en imposant l'issue, sans dérégler les stats du joueur. */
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

describe('le mode course', () => {
  it('démarre en amateur au top 50, sans âge ni limite de combats', () => {
    const p = neuveCourse(1);
    expect(p.version).toBe(6);
    expect(p.mode).toBe('course');
    expect(p.course).toEqual({ etape: 0, rang: 50, gardiens: [], pretTitre: false, victoireUltime: false });
    expect(p.org).toBe(0);
    expect(p.rang).toBe(50);
    expect(classement(p)).toHaveLength(51);
    expect(classement(p)[50]).toBeNull();
    expect(p.offres).toHaveLength(3);
    expect(new Set(p.offres.map((a) => a.rang)).size).toBe(3);
    expect(declin(p)).toBe(0);
    expect(dernierCombat(p)).toBe(false);
  });

  it('s’arrête exactement après 3 défaites d’affilée, dès l’amateur, et une victoire remet le compteur à zéro', () => {
    const p = neuveCourse(2);
    combat(p, false);
    combat(p, false);
    expect(defaitesDeSuite(p)).toBe(2);
    expect(p.phase).toBe('carriere');
    // Une victoire remet la série à zéro.
    combat(p, true);
    expect(defaitesDeSuite(p)).toBe(0);
    // Trois défaites d'affilée terminent la partie.
    for (let i = 0; i < DEFAITES_COURSE; i++) combat(p, false);
    expect(defaitesDeSuite(p)).toBe(DEFAITES_COURSE);
    expect(p.phase).toBe('fin');
    expect(palmares(p)).toEqual([1, 5]);
  });

  it('a des niveaux fixes et strictement croissants à chaque étape et entre organisations', () => {
    expect(ETAPES_COURSE).toHaveLength(ETAPE_SECRETE + 1);
    for (let e = 0; e <= ETAPE_SECRETE; e++) {
      const et = etapeCourse(e);
      for (let r = et.taille; r >= 1; r--) {
        expect(niveauCourse(e, r - 1), `étape ${e} rang ${r - 1} > ${r}`).toBeGreaterThan(niveauCourse(e, r));
      }
      if (e > 0) {
        expect(et.bas).toBeGreaterThan(etapeCourse(e - 1).bas);
        expect(et.champion).toBeGreaterThan(etapeCourse(e - 1).champion);
      }
    }
    // L'organisation secrète démarre au-dessus du champion du Fighting Pacific.
    expect(etapeCourse(ETAPE_SECRETE).bas).toBeGreaterThan(etapeCourse(SOMMET).champion);
    // Deux runs de graines différentes ont exactement les mêmes niveaux pour les boss.
    const a = neuveCourse(10), b = neuveCourse(99);
    for (const palier of [25, 15, 5, 0]) {
      expect(a.liste[palier].identite).toEqual(b.liste[palier].identite);
      expect(a.liste[palier].stats).toEqual(b.liste[palier].stats);
    }
  });

  it('a des personnages fixes uniques pour chaque gardien et champion, avec un palmarès croissant', () => {
    // 4 en amateur + 3 par organisation pro (8) + 3 pour Black Crown = 31 boss fixes.
    expect(BOSS_COURSE).toHaveLength(31);
    const noms = BOSS_COURSE.map((b) => `${b.identite.prenom} ${b.identite.nom}`);
    expect(new Set(noms).size).toBe(BOSS_COURSE.length);
    for (let e = 0; e <= ETAPE_SECRETE; e++) {
      const et = etapeCourse(e);
      for (const pal of [...et.paliers, 0]) {
        const b = bossFixe(e, pal);
        expect(b, `boss manquant étape ${e} palier ${pal}`).toBeDefined();
      }
      if (e > 0) {
        expect(bossFixe(e, 0)!.v).toBeGreaterThan(bossFixe(e - 1, 0)!.v);
      }
    }
  });

  it('impose chaque gardien arrivé à son palier, en 5 rounds, sans choix possible', () => {
    const p = neuveCourse(3);
    // Monte jusqu'à la porte du gardien top 25 en prenant les gros coups.
    let guard = 0;
    while (gardienImpose(p.course!) === null && guard++ < 15) combat(p, true, p.offres.length - 1);
    expect(gardienImpose(p.course!)).toBe(25);
    expect(p.offres).toHaveLength(1);
    expect(p.offres[0].genre).toBe('gardien');
    expect(p.offres[0].rang).toBe(25);
    expect(p.offres[0].identite).toEqual(bossFixe(0, 25)!.identite);
    expect(rounds(p, p.offres[0])).toBe(5);
  });

  it('ne redescend jamais sous un gardien déjà battu, et ne le rejoue jamais', () => {
    const p = neuveCourse(4);
    // Passe le gardien 25.
    while (!p.course!.gardiens.includes(25)) combat(p, true, p.offres.length - 1);
    expect(p.rang).toBe(24);
    expect(plancherCourse(p.course!)).toBe(24);
    // Deux défaites : jamais sous 24, jamais de retour au gardien 25.
    combat(p, false, 0);
    expect(p.rang).toBeLessThanOrEqual(24);
    expect(gardienImpose(p.course!)).not.toBe(25);
    combat(p, false, 0);
    expect(p.rang).toBeLessThanOrEqual(24);
    expect(prochainGardien(p.course!)).toBe(15);
    // Victoire pour casser la série, puis passage du gardien 15 et du gardien 5.
    combat(p, true, p.offres.length - 1);
    while (!p.course!.gardiens.includes(5)) combat(p, true, p.offres.length - 1);
    expect(p.rang).toBe(5);
    expect(plancherCourse(p.course!)).toBe(5);
    // Défaite dans le top 5 : reste rang 5, ne rejoue jamais le gardien 5.
    combat(p, false, 0);
    expect(p.rang).toBe(5);
    expect(prochainGardien(p.course!)).toBeNull();
    expect(p.offres).toHaveLength(3);
  });

  it('enchaîne 1 combat dans le top 5 puis le champion imposé, et fait passer à l’organisation suivante', () => {
    const p = neuveCourse(5);
    while (!p.course!.gardiens.includes(5)) combat(p, true, p.offres.length - 1);
    expect(p.course!.pretTitre).toBe(false);
    expect(championImpose(p.course!)).toBe(false);
    // 1 combat dans le top 5 ouvre immédiatement le champion.
    combat(p, true, 0);
    expect(p.course!.pretTitre).toBe(true);
    expect(championImpose(p.course!)).toBe(true);
    expect(p.offres).toHaveLength(1);
    expect(p.offres[0].genre).toBe('titre');
    expect(p.offres[0].rang).toBe(0);
    expect(rounds(p, p.offres[0])).toBe(5);
    // Une défaite contre le champion ramène au top 5 sans rejouer le gardien 5.
    combat(p, false, 0);
    expect(p.rang).toBe(5);
    expect(p.course!.pretTitre).toBe(false);
    expect(p.offres).toHaveLength(3);
    // Gagne dans le top 5 puis bat le champion amateur → entrée chez Split au top 30.
    combat(p, true, 2);
    combat(p, true, 0);
    expect(p.phase).toBe('carriere');
    expect(p.org).toBe(1);
    expect(p.course).toEqual({ etape: 1, rang: 30, gardiens: [], pretTitre: false, victoireUltime: false });
    expect(p.rang).toBe(30);
    expect(classement(p)).toHaveLength(31);
    expect(orgDe(p).nom).toBe('Split');
  });

  it('garde la 9e organisation secrète hors de ORGS, l’ouvre après Fighting Pacific et sacre la victoire ultime', () => {
    // Jamais dans ORGS.
    expect(ORGS.some((o) => o.nom === ORG_SECRETE.nom)).toBe(false);
    const p = neuveCourse(6);
    // Place le joueur face au champion du Fighting Pacific (étape 8).
    p.org = SOMMET;
    p.course = { etape: SOMMET, rang: 1, gardiens: [15, 5], pretTitre: true, victoireUltime: false };
    p.rang = 1;
    p.liste[0] = { ...p.liste[0], identite: bossFixe(SOMMET, 0)!.identite };
    proposer(p);
    expect(p.offres).toHaveLength(1);
    expect(p.offres[0].genre).toBe('titre');
    combat(p, true, 0);
    // Surprise : entrée dans Black Crown (étape 9) au rang 30 !
    expect(p.ceintures).toContain(SOMMET);
    expect(p.org).toBe(ETAPE_SECRETE);
    expect(orgDe(p).nom).toBe('Black Crown');
    expect(p.course).toEqual({ etape: ETAPE_SECRETE, rang: 30, gardiens: [], pretTitre: false, victoireUltime: false });
    expect(p.phase).toBe('carriere');
    // Si par miracle le joueur arrive au champion de Black Crown et le bat → victoire ultime !
    p.course.gardiens = [15, 5];
    p.course.rang = 1;
    p.rang = 1;
    p.course.pretTitre = true;
    proposer(p);
    expect(p.offres[0].identite).toEqual(bossFixe(ETAPE_SECRETE, 0)!.identite);
    expect(niveauDe(p.offres[0])).toBe(etapeCourse(ETAPE_SECRETE).champion);
    combat(p, true, 0);
    expect(p.course.victoireUltime).toBe(true);
    expect(p.ceintures).toContain(ETAPE_SECRETE);
    expect(p.phase).toBe('fin');
  });

  it('sauve et recharge à chaque étape sans perdre la reproductibilité, et affiche le palmarès total', () => {
    for (const r of ['hasard', 'malin'] as Robot[]) {
      let a = neuveCourse(20);
      const b = neuveCourse(20);
      for (let n = 0; n < 1200 && b.phase !== 'fin'; n++) {
        a = migrer(JSON.parse(JSON.stringify(a)))!;
        jouerUnTour(a, r);
        jouerUnTour(b, r);
        expect(b.argent).toBeGreaterThanOrEqual(0);
        expect(b.main.length).toBeLessThanOrEqual(PLACES);
        expect(b.phase).not.toBe('offres');
      }
      expect(a).toEqual(b);
      expect(b.phase).toBe('fin');
      expect(palmares(b)).toEqual([victoires(b), defaites(b)]);
      expect(victoires(b) + defaites(b)).toBe(b.carriere.length);
    }
  }, 120_000);
});
