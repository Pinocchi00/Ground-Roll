import type { Stats } from '../core/donnees.ts';
import { compterVictoires, rounds, type Adversaire, type Partie } from '../core/partie.ts';
import { chaqueImage } from './temps.ts';

/**
 * Tes chances se calculent en simulant des centaines de combats. Fait d'un coup, ce calcul gèle l'écran d'un téléphone :
 * ici il avance de quelques millisecondes par image, et chaque résultat est gardé.
 */
const BUDGET = 3;
const memo = new Map<string, number>(), enCours = new Map<string, Promise<number>>();
const cle = (p: Partie, a: Adversaire, s: Stats, forme: number): string => `${p.org}/${p.carriere.length}/${a.identite.prenom} ${a.identite.nom}/${a.genre}/${rounds(p, a)}/${a.stats.join()}/${s.join()}/${forme}/${p.main.map((c) => c.id + c.niv).join()}`;

/** Les chances si elles sont déjà connues. */
export const coteConnue = (p: Partie, a: Adversaire, s: Stats = p.stats, forme = 0): number | undefined => memo.get(cle(p, a, s, forme));
export function calculerCote(p: Partie, a: Adversaire, s: Stats = p.stats, forme = 0): Promise<number> {
  const k = cle(p, a, s, forme), su = memo.get(k), deja = enCours.get(k);
  if (su !== undefined) return Promise.resolve(su);
  if (deja) return deja;
  const calcul = compterVictoires(p, a, s, forme);
  const promesse = new Promise<number>((fin) => {
    const arreter = chaqueImage(() => {
      // Un seul calcul avance par image : le premier demandé.
      if (enCours.keys().next().value !== k) return;
      const t = performance.now();
      do {
        const r = calcul.next();
        if (!r.done) continue;
        arreter();
        enCours.delete(k);
        if (memo.size > 200) memo.clear();
        memo.set(k, r.value);
        fin(r.value);
        return;
      } while (performance.now() - t < BUDGET);
    });
  });
  enCours.set(k, promesse);
  return promesse;
}
