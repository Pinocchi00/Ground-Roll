import { type Hasard, choisir, tirerPoids } from './rng.ts';
import { CARDIO, CLINCH, ESQUIVE, JAMBES, LUTTE, MENTON, POINGS, SOL } from './donnees.ts';

/** Tout ce que les cartes peuvent changer. Une carte = une phrase = un seul de ces champs. */
export interface Effets {
  stat: number[];
  relances: number; des: number; paire: number; brelan: number; carre: number; varie: number;
  debut: number; fin: number; blesse: number;
  knockdown: number; soumission: number; jambes: number; contre: number; colle: number; recup: number; miracle: number; eclair: number; mur: number;
  bourse: number; finition: number; prix: number;
}
export const sansEffet = (): Effets => ({
  stat: [0, 0, 0, 0, 0, 0, 0, 0],
  relances: 0, des: 0, paire: 0, brelan: 0, carre: 0, varie: 0,
  debut: 0, fin: 0, blesse: 0,
  knockdown: 0, soumission: 0, jambes: 0, contre: 0, colle: 0, recup: 0, miracle: 0, eclair: 0, mur: 0,
  bourse: 0, finition: 0, prix: 0,
});

export type Rarete = 0 | 1 | 2;
export const RARETES = [{ nom: 'Commune', vente: 200 }, { nom: 'Rare', vente: 600 }, { nom: 'Légendaire', vente: 1800 }] as const;
export type Famille = 'Camp' | 'Combat' | 'Carrière';
export interface Modele { id: string; nom: string; rar: Rarete; fam: Famille; cle: keyof Omit<Effets, 'stat'> | number; v: readonly [number, number, number]; texte: (n: number) => string }
export interface Carte { id: string; niv: number }
export const NIV_MAX = 3;

const pc = (n: number): string => `${Math.round(n * 100)} %`;
const s = (n: number): string => (n > 1 ? 's' : '');
const plus = (nom: string) => (n: number): string => `${nom} +${n} en combat`;
const FORCE_STAT = [7, 11, 15] as const;

export const MODELES: readonly Modele[] = [
  { id: 'lourde', nom: 'Frappe lourde', rar: 0, fam: 'Combat', cle: POINGS, v: FORCE_STAT, texte: plus('Poings') },
  { id: 'tibias', nom: 'Tibias durs', rar: 0, fam: 'Combat', cle: JAMBES, v: FORCE_STAT, texte: plus('Jambes') },
  { id: 'genoux', nom: 'Genoux d’acier', rar: 0, fam: 'Combat', cle: CLINCH, v: FORCE_STAT, texte: plus('Clinch') },
  { id: 'double', nom: 'Double jambe', rar: 0, fam: 'Combat', cle: LUTTE, v: FORCE_STAT, texte: plus('Lutte') },
  { id: 'etau', nom: 'L’étau', rar: 0, fam: 'Combat', cle: SOL, v: FORCE_STAT, texte: plus('Sol') },
  { id: 'appuis', nom: 'Bons appuis', rar: 0, fam: 'Combat', cle: ESQUIVE, v: FORCE_STAT, texte: plus('Esquive') },
  { id: 'cou', nom: 'Cou de taureau', rar: 0, fam: 'Combat', cle: MENTON, v: FORCE_STAT, texte: plus('Menton') },
  { id: 'poumons', nom: 'Gros poumons', rar: 0, fam: 'Combat', cle: CARDIO, v: FORCE_STAT, texte: plus('Cardio') },
  { id: 'paires', nom: 'Séries doubles', rar: 0, fam: 'Camp', cle: 'paire', v: [2, 3, 4], texte: (n) => `Chaque paire de dés : +${n} points` },
  { id: 'brelans', nom: 'Séries triples', rar: 0, fam: 'Camp', cle: 'brelan', v: [3, 5, 7], texte: (n) => `Trois dés pareils : +${n} points` },
  { id: 'agent', nom: 'Bon agent', rar: 0, fam: 'Carrière', cle: 'bourse', v: [0.25, 0.4, 0.6], texte: (n) => `Bourses +${pc(n)}` },
  { id: 'rabais', nom: 'Copain de la salle', rar: 0, fam: 'Carrière', cle: 'prix', v: [0.2, 0.3, 0.4], texte: (n) => `Salle et caisses −${pc(n)}` },

  { id: 'relance', nom: 'Séance de plus', rar: 1, fam: 'Camp', cle: 'relances', v: [1, 2, 3], texte: (n) => `${n} relance${s(n)} de plus au camp` },
  { id: 'carres', nom: 'Obsession', rar: 1, fam: 'Camp', cle: 'carre', v: [6, 9, 12], texte: (n) => `Quatre dés pareils ou plus : +${n} points` },
  { id: 'varie', nom: 'Touche-à-tout', rar: 1, fam: 'Camp', cle: 'varie', v: [2, 3, 4], texte: (n) => `Que des dés différents : +${n} points par dé` },
  { id: 'debut', nom: 'Départ canon', rar: 1, fam: 'Combat', cle: 'debut', v: [6, 9, 12], texte: (n) => `1er round : toutes tes stats +${n}` },
  { id: 'fin', nom: 'Second souffle', rar: 1, fam: 'Combat', cle: 'fin', v: [8, 12, 16], texte: (n) => `Dernier round : toutes tes stats +${n}` },
  { id: 'blesse', nom: 'Bête blessée', rar: 1, fam: 'Combat', cle: 'blesse', v: [9, 13, 17], texte: (n) => `Sous la moitié de ta vie : toutes tes stats +${n}` },
  { id: 'chasseur', nom: 'Chasseur de KO', rar: 1, fam: 'Combat', cle: 'knockdown', v: [0.5, 0.8, 1.1], texte: (n) => `Tes knockdowns +${pc(n)}` },
  { id: 'serrure', nom: 'Le serrurier', rar: 1, fam: 'Combat', cle: 'soumission', v: [0.4, 0.65, 0.9], texte: (n) => `Tes soumissions réussies +${pc(n)}` },
  { id: 'jambes', nom: 'Bûcheron', rar: 1, fam: 'Combat', cle: 'jambes', v: [0.6, 1, 1.4], texte: (n) => `Tes coups de jambe ralentissent +${pc(n)}` },
  { id: 'contre', nom: 'Contreur', rar: 1, fam: 'Combat', cle: 'contre', v: [0.3, 0.42, 0.55], texte: (n) => `Après une esquive : ${pc(n)} de chances de contrer` },
  { id: 'colle', nom: 'Tapis collant', rar: 1, fam: 'Combat', cle: 'colle', v: [0.35, 0.5, 0.65], texte: (n) => `Au sol, il se relève ${pc(n)} moins souvent` },
  { id: 'recup', nom: 'Bon coin', rar: 1, fam: 'Combat', cle: 'recup', v: [0.1, 0.15, 0.2], texte: (n) => `Entre les rounds : +${pc(n)} de vie` },
  { id: 'finition', nom: 'Finisseur', rar: 1, fam: 'Carrière', cle: 'finition', v: [0.6, 0.9, 1.2], texte: (n) => `Victoire avant la limite : bourse +${pc(n)}` },

  { id: 'sixieme', nom: 'Sixième dé', rar: 2, fam: 'Camp', cle: 'des', v: [1, 1, 2], texte: (n) => `${n} dé${s(n)} de plus au camp` },
  { id: 'miracle', nom: 'Miraculé', rar: 2, fam: 'Combat', cle: 'miracle', v: [0.2, 0.35, 0.5], texte: (n) => `Une fois par combat, tu survis à la fin avec ${pc(n)} de ta vie` },
  { id: 'eclair', nom: 'Amenée éclair', rar: 2, fam: 'Combat', cle: 'eclair', v: [0.5, 0.75, 1], texte: (n) => `${n === 1 ? 'Chaque round commence' : `${pc(n)} des rounds commencent`} au sol, toi au-dessus` },
  { id: 'mur', nom: 'Le mur', rar: 2, fam: 'Combat', cle: 'mur', v: [0.16, 0.22, 0.28], texte: (n) => `Tu encaisses ${pc(n)} de dégâts en moins` },
];
const PAR_ID = new Map(MODELES.map((m) => [m.id, m]));
export const modele = (id: string): Modele => PAR_ID.get(id)!;
/** La phrase d'une carte. Un signe ne se retrouve jamais seul au début d'une ligne. */
export const texteCarte = (c: Carte): string => { const m = modele(c.id); return m.texte(m.v[c.niv - 1]).replace(/ ([:%])/g, '\u00a0$1'); };

/** Le niveau que donne un double. Un palier qui ne rapporterait rien est sauté. */
export function niveauSuivant(c: Carte): number {
  const { v } = modele(c.id);
  let n = c.niv;
  do n++; while (n < NIV_MAX && v[n - 1] === v[c.niv - 1]);
  return Math.min(NIV_MAX, n);
}

export function effets(cartes: readonly Carte[]): Effets {
  const e = sansEffet();
  for (const c of cartes) {
    const m = modele(c.id), v = m.v[c.niv - 1];
    if (typeof m.cle === 'number') e.stat[m.cle] += v;
    else e[m.cle] += v;
  }
  return e;
}

/** Tire `n` cartes différentes. Une carte déjà au niveau 3 ne sort plus : chaque tirage sert. */
export function tirerCartes(h: Hasard, n: number, poids: readonly number[], possedees: readonly Carte[]): string[] {
  const pleines = new Set(possedees.filter((c) => c.niv >= NIV_MAX).map((c) => c.id));
  const pris: string[] = [];
  while (pris.length < n) {
    const libres = MODELES.filter((m) => !pleines.has(m.id) && !pris.includes(m.id));
    if (!libres.length) break;
    const r = tirerPoids(h, poids);
    const choix = libres.filter((m) => m.rar === r);
    pris.push(choisir(h, choix.length ? choix : libres).id);
  }
  return pris;
}
