import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { sansEffet } from '../src/core/cartes.ts';
import { combattre, type Combattant, type Fait } from '../src/core/combat.ts';
import { FONDS, sonDuFait } from '../src/ui/sons.ts';

const fichiers = readdirSync('src/assets/sons').filter((f) => f.endsWith('.aac')).map((f) => f.slice(0, -4));

describe('les sons', () => {
  it('donnent à chaque fait d’un combat un son qui existe', () => {
    const c = (miracle: number): Combattant => ({ stats: new Array(8).fill(50), effets: { ...sansEffet(), miracle } });
    const vus = new Set<Fait['t']>();
    for (let s = 1; s <= 400; s++) {
      for (const f of combattre({ s }, c(0.5), c(0), 3).faits) {
        vus.add(f.t);
        const son = sonDuFait(f);
        expect(fichiers, f.t).toContain(son);
      }
    }
    expect(vus.size).toBe(13);
  });
  it('ont une musique assez longue pour boucler sans couture', () => {
    // L'AAC compte 1024 échantillons par trame : on relit la durée dans le fichier lui-même.
    for (const [nom, { tour }] of Object.entries(FONDS)) {
      const o = readFileSync(`src/assets/sons/${nom}.aac`);
      let i = 0, trames = 0;
      while (i + 7 < o.length) { expect(o[i]).toBe(0xff); i += ((o[i + 3] & 3) << 11) | (o[i + 4] << 3) | (o[i + 5] >> 5); trames++; }
      expect((trames * 1024) / 44100, nom).toBeGreaterThan(tour + 0.35);
    }
  });
  it('n’embarquent aucun fichier pour rien', () => {
    const code = readdirSync('src/ui').filter((f) => f.endsWith('.ts')).map((f) => readFileSync(`src/ui/${f}`, 'utf8')).join('\n').replace(/export type Son =[\s\S]*?;/, '');
    const muets = fichiers.filter((f) => {
      const famille = /^(face|pareils|coup|fort)\d$/.exec(f)?.[1];
      return !code.includes(famille ? `\`${famille}\${` : `'${f}'`);
    });
    expect(muets).toEqual([]);
  });
});
