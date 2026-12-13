import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { sansEffet } from '../src/core/cartes.ts';
import { combattre, type Combattant, type Fait } from '../src/core/combat.ts';
import { sonDuFait } from '../src/ui/sons.ts';

const fichiers = readdirSync('src/assets/sons').filter((f) => f.endsWith('.aac')).map((f) => f.slice(0, -4));

describe('les sons', () => {
  it('donnent à chaque fait d’un combat un son qui existe', () => {
    const c = (miracle: number): Combattant => ({ stats: new Array(8).fill(50), effets: { ...sansEffet(), miracle } });
    const vus = new Set<Fait['t']>();
    for (let s = 1; s <= 400; s++) {
      for (const f of combattre({ s }, c(0.5), c(0), 'soumission', 3).faits) {
        vus.add(f.t);
        const son = sonDuFait(f);
        if (son) expect(fichiers).toContain(son);
        else expect(f.t).toBe('fin');
      }
    }
    expect(vus.size).toBe(12);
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
