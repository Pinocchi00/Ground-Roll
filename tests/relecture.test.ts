import { describe, expect, it } from 'vitest';
import { MODELES, modele, sansEffet, type Carte } from '../src/core/cartes.ts';
import { combattre, suivre, type Combattant, type Cote, type Position } from '../src/core/combat.ts';
import { ajouterCarte, bourseDe, menaceRenvoi, monterDansLaCage, choisirAdversaire, nouvellePartie, proposer, type Issue, type Ligne, type Partie } from '../src/core/partie.ts';

const neuve = (graine = 7): Partie => nouvellePartie(graine, { prenom: 'A', nom: 'Test', surnom: 'T', pays: 'France', style: 'boxe' });
const ligne = (issue: Issue): Ligne => ({ issue, nom: 'X', niveau: 40, methode: 'KO', round: 1, org: 'Split', titre: false, age: 25, moi: 40 });

describe('le déroulé à l’écran', () => {
  it('montre toujours la position où le moteur frappe, même après un miracle', () => {
    const c = (miracle: number, stat: number): Combattant => ({ stats: new Array(8).fill(stat), effets: { ...sansEffet(), miracle } });
    let miracles = 0;
    for (let s = 1; s <= 1500; s++) {
      let pos: Position = 'debout', dessus: Cote = 0;
      for (const f of combattre({ s }, c(0.5, 50), c(0.5, 55), 'soumission', 3).faits) {
        [pos, dessus] = suivre(f, pos, dessus);
        if (f.t === 'miracle') miracles++;
        if (f.t === 'coup') expect([s, pos]).toEqual([s, f.pos]);
      }
    }
    expect(miracles).toBeGreaterThan(200);
  });
});

describe('les cartes', () => {
  it('rapportent quelque chose à chaque montée de niveau', () => {
    for (const m of MODELES) {
      const p = neuve();
      ajouterCarte(p, m.id);
      const c = (): Carte => p.main[0];
      while (c().niv < 3) { const avant = m.v[c().niv - 1]; ajouterCarte(p, m.id); expect([m.id, modele(m.id).v[c().niv - 1] > avant]).toEqual([m.id, true]); }
    }
  });
  it('« Bon agent » posé après coup change bien la bourse du combat', () => {
    const p = neuve(), avant = bourseDe(p, p.offres[0]);
    ajouterCarte(p, 'agent');
    const apres = bourseDe(p, p.offres[0]);
    expect(apres).toBeGreaterThan(avant);
    choisirAdversaire(p, 0);
    monterDansLaCage(p);
    expect(p.bilan!.bourse).toBe(p.bilan!.victoire ? apres : Math.round(apres / 2 / 50) * 50);
  });
});

describe('la carrière', () => {
  it('n’annonce un renvoi que s’il peut arriver', () => {
    const p = neuve();
    p.etage = 2;
    p.carriere = [ligne('V'), ligne('D'), ligne('D')];
    expect(menaceRenvoi(p)).toBe(true);
    p.carriere = [...Array.from({ length: 40 }, () => ligne('V')), ligne('D'), ligne('D')];
    expect(menaceRenvoi(p)).toBe(false);
  });
  it('ne propose jamais deux adversaires du même rang', () => {
    for (let g = 1; g < 200; g++) for (let rang = 1; rang <= 11; rang++) for (const issue of ['V', 'D'] as const) {
      const p = neuve(g);
      p.etage = 1; p.rang = rang; p.carriere = [ligne(issue)];
      proposer(p);
      expect([rang, issue, new Set(p.offres.map((a) => a.rang)).size]).toEqual([rang, issue, 3]);
    }
  });
});
