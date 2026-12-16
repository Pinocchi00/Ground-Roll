import { poidsRarete, PUISSANCE, RARETES, type Effets, type Rarete } from './cartes.ts';
import { STATS } from './donnees.ts';
import { choisir, tirerPoids, type Hasard } from './rng.ts';

/**
 * Les passifs : des traits du combattant, gagnés sur les gros combats. Pas de place à prendre dans le deck,
 * pas de limite : ils s'ajoutent les uns aux autres, même deux fois le même. Mais il en tombe deux à quatre par carrière.
 * Ils ont les raretés des cartes, et la même échelle de puissance, un peu en dessous : ils ne remplacent pas le deck.
 */
export const FORCE_PASSIF = 0.8;
/** `stat` : le passif monte une statistique ; sinon il donne `cle`. `u` : ce que vaut une unité, en part de niveau. */
export interface ModelePassif { id: string; nom: string; stat?: number; cle?: 'evol' | 'points' | 'bourse'; u: number }
/** Une statistique +50 % pèse à peu près 7 % de niveau en combat : mesuré par tools/equilibre.ts. */
const U_STAT = 0.14;
export const PASSIFS: readonly ModelePassif[] = [
  { id: 'mains', nom: 'Mains lourdes', stat: 0, u: U_STAT },
  { id: 'fouet', nom: 'Jambes de fouet', stat: 1, u: U_STAT },
  { id: 'pieuvre', nom: 'Bras de pieuvre', stat: 2, u: U_STAT },
  { id: 'hanches', nom: 'Hanches de lutteur', stat: 3, u: U_STAT },
  { id: 'noire', nom: 'Ceinture noire', stat: 4, u: U_STAT },
  { id: 'reflexes', nom: 'Réflexes', stat: 5, u: U_STAT },
  { id: 'granit', nom: 'Mâchoire de granit', stat: 6, u: U_STAT },
  { id: 'diesel', nom: 'Moteur diesel', stat: 7, u: U_STAT },
  { id: 'tueur', nom: 'Instinct de tueur', cle: 'evol', u: 1 },
  { id: 'bosseur', nom: 'Gros bosseur', cle: 'points', u: 0.48 },
  { id: 'affiche', nom: 'Tête d’affiche', cle: 'bourse', u: 0.25 },
];
export interface Passif { id: string; rar: Rarete }
const PAR_ID = new Map(PASSIFS.map((m) => [m.id, m]));
export const modelePassif = (id: string): ModelePassif => PAR_ID.get(id)!;
export const valeurPassif = (x: Passif): number => Math.round((FORCE_PASSIF * PUISSANCE[x.rar] / modelePassif(x.id).u) * 1000) / 1000;
const pc = (n: number): string => `${(Math.round(n * 1000) / 10).toLocaleString('fr-FR')} %`;
export function textePassif(x: Passif): string {
  const m = modelePassif(x.id), v = valeurPassif(x);
  if (m.stat !== undefined) return `${STATS[m.stat].nom} +${pc(v)}`;
  return { evol: `Toutes tes stats +${pc(v)}`, points: `Tous les points du camp +${pc(v)}`, bourse: `Bourses +${pc(v)}` }[m.cle!];
}
/** Ce que les passifs ajoutent aux effets du deck. */
export function ajouterPassifs(e: Effets, l: readonly Passif[]): Effets {
  for (const x of l) { const m = modelePassif(x.id); if (m.cle) e[m.cle] += valeurPassif(x); }
  return e;
}
/** Ce que les passifs donnent à chaque statistique, en part. */
export function partsPassifs(l: readonly Passif[]): number[] {
  const t = STATS.map(() => 0);
  for (const x of l) { const m = modelePassif(x.id); if (m.stat !== undefined) t[m.stat] += valeurPassif(x); }
  return t;
}
/** Tire un passif : plus le combat est haut, plus il peut être rare. */
export function tirerPassif(h: Hasard, qualite: number): Passif {
  return { id: choisir(h, PASSIFS).id, rar: tirerPoids(h, poidsRarete(qualite)) as Rarete };
}
export const nomRarete = (x: Passif): string => RARETES[x.rar].nom;
