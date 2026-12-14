import { type Hasard, choisir, tirerPoids } from './rng.ts';
import { CARDIO, CLINCH, ESQUIVE, JAMBES, LUTTE, MENTON, POINGS, SOL } from './donnees.ts';

/** Tout ce que les cartes peuvent changer. Une carte = une phrase : un de ces champs, une à trois statistiques, ou les deux. */
export interface Effets {
  stat: number[]; tout: number;
  relances: number; des: number; paire: number; brelan: number; carre: number; varie: number; gros: number; joker: number; points: number; coach: number;
  debut: number; fin: number; blesse: number; fort: number; serie: number; titre: number;
  knockdown: number; soumission: number; jambes: number; contre: number; colle: number; releve: number; defense: number; frappesol: number; coudes: number;
  recup: number; souffle: number; miracle: number; vies: number; eclair: number; mur: number;
  bourse: number; finition: number; prix: number; interets: number;
}
export type Cle = keyof Omit<Effets, 'stat'>;
export const sansEffet = (): Effets => ({
  stat: [0, 0, 0, 0, 0, 0, 0, 0], tout: 0,
  relances: 0, des: 0, paire: 0, brelan: 0, carre: 0, varie: 0, gros: 0, joker: 0, points: 0, coach: 0,
  debut: 0, fin: 0, blesse: 0, fort: 0, serie: 0, titre: 0,
  knockdown: 0, soumission: 0, jambes: 0, contre: 0, colle: 0, releve: 0, defense: 0, frappesol: 0, coudes: 0,
  recup: 0, souffle: 0, miracle: 0, vies: 0, eclair: 0, mur: 0,
  bourse: 0, finition: 0, prix: 0, interets: 0,
});

export type Rarete = 0 | 1 | 2 | 3 | 4 | 5;
/** Une rareté, une couleur, partout la même : le tour de la carte, son dessin et son nom. */
export const RARETES = [
  { nom: 'Commune', couleur: '#B9B3AB', vente: 0.15 },
  { nom: 'Peu commune', couleur: '#3DBE6A', vente: 0.25 },
  { nom: 'Rare', couleur: '#4A8FF0', vente: 0.45 },
  { nom: 'Épique', couleur: '#A069F5', vente: 0.8 },
  { nom: 'Légendaire', couleur: '#F0B220', vente: 1.5 },
  { nom: 'Mythique', couleur: '#FF5C7A', vente: 3 },
] as const;
export type Famille = 'Frappe' | 'Sol' | 'Physique' | 'Camp' | 'Affaires';
export interface Modele {
  id: string; nom: string; rar: Rarete; fam: Famille; cle: Cle | readonly number[];
  /** Valeur au niveau 1, puis ce que chaque niveau ajoute. */
  v: number; pas: number; max: number; texte: (n: number) => string;
  /** Les statistiques qu'une carte à effet monte en plus : c'est ce qui la met au niveau de sa rareté. */
  aussi?: { stats: readonly number[]; v: number; pas: number };
}
export interface Carte { id: string; niv: number }
export const NIV_MAX = 5;

const pc = (n: number): string => `${Math.round(n * 100)} %`;
const s = (n: number): string => (n > 1 ? 's' : '');
const NOMS = ['Poings', 'Jambes', 'Clinch', 'Lutte', 'Sol', 'Esquive', 'Menton', 'Cardio'];
const liste = (l: string[]): string => (l.length > 1 ? `${l.slice(0, -1).join(', ')} et ${l[l.length - 1]}` : l[0]);

const c = (id: string, nom: string, rar: Rarete, fam: Famille, cle: Cle, v: number, pas: number, texte: (n: number) => string, max = NIV_MAX): Modele => ({ id, nom, rar, fam, cle, v, pas, max, texte });
/** Une carte à effet qui monte aussi une statistique ou deux. */
const ca = (stats: readonly number[], vs: number, ps: number, ...m: Parameters<typeof c>): Modele => ({ ...c(...m), aussi: { stats, v: vs, pas: ps } });
/** Une carte qui renforce une ou plusieurs statistiques. */
const st = (id: string, nom: string, rar: Rarete, fam: Famille, cle: readonly number[], v: number, pas: number): Modele => ({ id, nom, rar, fam, cle, v, pas, max: NIV_MAX, texte: (n) => `${liste(cle.map((i) => NOMS[i]))} +${pc(n)}` });

export const MODELES: readonly Modele[] = [
  // ---- Communes
  st('lourde', 'Frappe lourde', 0, 'Frappe', [POINGS], 0.12, 0.04),
  st('tibias', 'Tibias durs', 0, 'Frappe', [JAMBES], 0.12, 0.04),
  st('genoux', 'Genoux d’acier', 0, 'Frappe', [CLINCH], 0.12, 0.04),
  st('double', 'Double jambe', 0, 'Sol', [LUTTE], 0.12, 0.04),
  st('etau', 'L’étau', 0, 'Sol', [SOL], 0.12, 0.04),
  st('appuis', 'Bons appuis', 0, 'Physique', [ESQUIVE], 0.12, 0.04),
  st('cou', 'Cou de taureau', 0, 'Physique', [MENTON], 0.12, 0.04),
  st('poumons', 'Gros poumons', 0, 'Physique', [CARDIO], 0.12, 0.04),
  c('paires', 'Séries doubles', 0, 'Camp', 'paire', 1, 1, (n) => `Chaque paire de dés : +${n} point${s(n)}`),
  c('debut', 'Départ canon', 0, 'Frappe', 'debut', 0.05, 0.02, (n) => `1er round : toutes tes stats +${pc(n)}`),
  c('glace', 'Poche de glace', 0, 'Physique', 'recup', 0.04, 0.01, (n) => `Entre les rounds : +${pc(n)} de vie et de souffle`),
  c('agent', 'Bon agent', 0, 'Affaires', 'bourse', 0.08, 0.03, (n) => `Bourses +${pc(n)}`),
  c('rabais', 'Copain de la salle', 0, 'Affaires', 'prix', 0.08, 0.03, (n) => `Salle et packs −${pc(n)}`),

  // ---- Peu communes
  st('unedeux', 'Une-deux', 1, 'Frappe', [POINGS, ESQUIVE], 0.1, 0.03),
  st('faucheur', 'Le faucheur', 1, 'Frappe', [JAMBES, CARDIO], 0.1, 0.03),
  st('corps', 'Corps à corps', 1, 'Frappe', [CLINCH, MENTON], 0.1, 0.03),
  st('rouleau', 'Le bulldozer', 1, 'Sol', [LUTTE, CARDIO], 0.1, 0.03),
  st('toile', 'La toile', 1, 'Sol', [SOL, LUTTE], 0.1, 0.03),
  st('pivot', 'Le pivot', 1, 'Physique', [ESQUIVE, JAMBES], 0.1, 0.03),
  st('roc', 'Le roc', 1, 'Physique', [MENTON, POINGS], 0.1, 0.03),
  st('apnee', 'Apnée', 1, 'Sol', [SOL, CARDIO], 0.1, 0.03),
  c('brelans', 'Séries triples', 1, 'Camp', 'brelan', 2, 1, (n) => `Trois dés pareils : +${n} points`),
  c('fin', 'Second souffle', 1, 'Physique', 'fin', 0.09, 0.03, (n) => `Dernier round : toutes tes stats +${pc(n)}`),
  c('finition', 'Finisseur', 1, 'Affaires', 'finition', 0.2, 0.06, (n) => `Victoire avant la limite : bourse +${pc(n)}`),
  ca([JAMBES], 0.07, 0.025, 'jambes', 'Bûcheron', 1, 'Frappe', 'jambes', 0.8, 0.2, (n) => `Tes coups de pied l’usent ${pc(n)} plus vite`),
  ca([LUTTE], 0.05, 0.02, 'releve', 'Le ressort', 1, 'Sol', 'releve', 0.6, 0.12, (n) => `Au sol, tu te relèves ${pc(n)} plus souvent`),
  ca([ESQUIVE], 0.05, 0.02, 'defense', 'Le barrage', 1, 'Sol', 'defense', 0.22, 0.06, (n) => `Ses amenées échouent ${pc(n)} plus souvent`),

  // ---- Rares
  c('relance', 'Séance de plus', 2, 'Camp', 'relances', 1, 1, (n) => `${n} relance${s(n)} de plus au camp`, 2),
  c('carres', 'Obsession', 2, 'Camp', 'carre', 4, 2, (n) => `Quatre dés pareils ou plus : +${n} points`),
  c('varie', 'Touche-à-tout', 2, 'Camp', 'varie', 1, 1, (n) => `Que des dés différents : +${n} point${s(n)} par dé`),
  c('blesse', 'Bête blessée', 2, 'Physique', 'blesse', 0.24, 0.06, (n) => `Sous la moitié de ta vie : toutes tes stats +${pc(n)}`),
  ca([POINGS], 0.12, 0.03, 'chasseur', 'Chasseur de KO', 2, 'Frappe', 'knockdown', 0.5, 0.12, (n) => `Tes knockdowns : ${pc(n)} plus souvent`),
  ca([SOL], 0.12, 0.03, 'serrure', 'Le serrurier', 2, 'Sol', 'soumission', 0.5, 0.12, (n) => `Tes soumissions passent ${pc(n)} plus souvent`),
  ca([ESQUIVE], 0.14, 0.03, 'contre', 'Contreur', 2, 'Frappe', 'contre', 0.5, 0.1, (n) => `Quand tu esquives tout : ${pc(n)} de chances de contrer`),
  ca([LUTTE], 0.16, 0.04, 'colle', 'La ventouse', 2, 'Sol', 'colle', 0.4, 0.07, (n) => `Au sol, il se relève ${pc(n)} moins souvent`),
  ca([MENTON], 0.1, 0.03, 'recup', 'Bon soigneur', 2, 'Physique', 'recup', 0.1, 0.02, (n) => `Entre les rounds : +${pc(n)} de vie et de souffle`),
  ca([SOL], 0.13, 0.03, 'marteau', 'Le marteau', 2, 'Sol', 'frappesol', 0.6, 0.15, (n) => `Tes frappes au sol font ${pc(n)} de dégâts en plus`),
  ca([CLINCH], 0.18, 0.04, 'coudes', 'Les coudes', 2, 'Frappe', 'coudes', 0.6, 0.15, (n) => `Contre la cage, tes coups font ${pc(n)} de dégâts en plus`),
  c('fort', 'Tueur de géants', 2, 'Physique', 'fort', 0.07, 0.02, (n) => `Contre un niveau plus haut que toi : toutes tes stats +${pc(n)}`),
  c('interets', 'Le placement', 2, 'Affaires', 'interets', 0.05, 0.01, (n) => `Après chaque combat : +${pc(n)} de ton argent, deux bourses au plus`),

  // ---- Épiques
  c('sixieme', 'Sixième dé', 3, 'Camp', 'des', 1, 0, () => 'Un dé de plus au camp', 1),
  c('garde', 'Garde haute', 3, 'Physique', 'mur', 0.2, 0.04, (n) => `Tu encaisses ${pc(n)} de dégâts en moins`),
  st('frappeur', 'Le frappeur', 3, 'Frappe', [POINGS, JAMBES, CLINCH], 0.12, 0.035),
  st('grappleur', 'Le grappleur', 3, 'Sol', [LUTTE, SOL, CARDIO], 0.12, 0.035),
  st('forteresse', 'La forteresse', 3, 'Physique', [ESQUIVE, MENTON, CARDIO], 0.12, 0.035),
  c('gros', 'Le spécialiste', 3, 'Camp', 'gros', 0.3, 0.1, (n) => `Ton plus gros groupe de dés rapporte +${pc(n)}`),
  c('serie', 'La série', 3, 'Physique', 'serie', 0.01, 0.0025, (n) => `Toutes tes stats +${(n * 100).toLocaleString('fr-FR')} % par victoire d’affilée, 8 au plus`),
  c('titre', 'Soir de gala', 3, 'Physique', 'titre', 0.12, 0.025, (n) => `Combat de ceinture : toutes tes stats +${pc(n)}`),
  c('coach', 'Coach principal', 3, 'Camp', 'coach', 1, 1, (n) => `Tes entraîneurs comptent ${n} niveau${n > 1 ? 'x' : ''} de plus`, 3),
  ca([LUTTE], 0.22, 0.05, 'eclair', 'Amenée éclair', 3, 'Sol', 'eclair', 0.4, 0.1, (n) => `Ta première amenée du combat : +${pc(n)} de réussite`),
  c('souffle', 'Altitude', 3, 'Physique', 'souffle', 0.2, 0.06, (n) => `Tu te fatigues ${pc(n)} moins vite`),

  // ---- Légendaires
  c('septieme', 'Septième dé', 4, 'Camp', 'des', 1, 0, () => 'Un dé de plus au camp', 1),
  c('joker', 'Le joker', 4, 'Camp', 'joker', 1, 1, (n) => `Ton plus gros groupe compte ${n} dé${s(n)} de plus`, 2),
  ca([MENTON], 0.15, 0.04, 'mur', 'Le mur', 4, 'Physique', 'mur', 0.22, 0.045, (n) => `Tu encaisses ${pc(n)} de dégâts en moins`),
  c('machine', 'La machine', 4, 'Physique', 'tout', 0.07, 0.0175, (n) => `Toutes tes stats +${pc(n)}`),
  ca([POINGS], 0.2, 0.05, 'foudre', 'La foudre', 4, 'Frappe', 'knockdown', 1, 0.25, (n) => `Tes knockdowns : ${pc(n)} plus souvent`),
  ca([SOL, LUTTE], 0.15, 0.05, 'boa', 'Le boa', 4, 'Sol', 'soumission', 1, 0.25, (n) => `Tes soumissions passent ${pc(n)} plus souvent`),
  ca([MENTON, CARDIO], 0.1, 0.05, 'miracle', 'Miraculé', 4, 'Physique', 'miracle', 0.1, 0.04, (n) => `Une fois par combat, au lieu de perdre, tu repars avec ${pc(n)} de vie`),
  c('jackpot', 'Le jackpot', 4, 'Affaires', 'bourse', 0.3, 0.08, (n) => `Bourses +${pc(n)}`),

  // ---- Mythiques
  c('huitieme', 'Huit faces', 5, 'Camp', 'des', 1, 0, () => 'Un dé de plus au camp', 1),
  c('roi', 'Roi du camp', 5, 'Camp', 'points', 0.25, 0.08, (n) => `Tous les points du camp +${pc(n)}`),
  c('limite', 'Hors limites', 5, 'Physique', 'tout', 0.12, 0.03, (n) => `Toutes tes stats +${pc(n)}`),
  c('legende', 'Légende vivante', 5, 'Physique', 'serie', 0.02, 0.005, (n) => `Toutes tes stats +${(n * 100).toLocaleString('fr-FR')} % par victoire d’affilée, 8 au plus`),
  ca([MENTON, CARDIO, ESQUIVE], 0.22, 0.12, 'immortel', 'Immortel', 5, 'Physique', 'vies', 2, 1, (n) => `${n} fois par combat, tu te relèves au lieu de perdre`, 3),
];
const PAR_ID = new Map(MODELES.map((m) => [m.id, m]));
export const modele = (id: string): Modele => PAR_ID.get(id)!;
export const valeur = (k: Carte): number => { const m = modele(k.id); return Math.round((m.v + m.pas * (k.niv - 1)) * 1e4) / 1e4; };
/** La phrase d'une carte. Un signe ne se retrouve jamais seul au début d'une ligne. */
export function texteCarte(k: Carte): string {
  const m = modele(k.id), t = m.texte(valeur(k)), a = m.aussi;
  return (a ? `${liste(a.stats.map((i) => NOMS[i]))} +${pc(a.v + a.pas * (k.niv - 1))}. ${t}` : t).replace(/ ([:%])/g, '\u00a0$1');
}
export const pleine = (k: Carte): boolean => k.niv >= modele(k.id).max;

export function effets(cartes: readonly Carte[]): Effets {
  const e = sansEffet();
  for (const k of cartes) {
    const { cle, aussi: a } = modele(k.id), v = valeur(k);
    if (a) for (const i of a.stats) e.stat[i] += Math.round((a.v + a.pas * (k.niv - 1)) * 1e4) / 1e4;
    if (typeof cle === 'string') e[cle] += v;
    else for (const i of cle) e.stat[i] += v;
  }
  return e;
}

/** Les chances de chaque rareté. `qualite` : la rareté visée, qui monte avec l'organisation et la difficulté du combat. `min` : jamais en dessous. */
export function poidsRarete(qualite: number, min: Rarete = 0): number[] {
  return RARETES.map((_, i) => (i < min ? 0 : Math.exp(i > qualite ? -(i - qualite) * 1.3 : -(qualite - i) * 0.7)));
}
/** Tire `n` cartes différentes, de familles différentes tant qu'il en reste : un choix, pas trois fois la même idée. Une carte au niveau maximum ne sort plus. */
export function tirerCartes(h: Hasard, n: number, poids: readonly number[], possedees: readonly Carte[], fam?: Famille): string[] {
  const pleines = new Set(possedees.filter(pleine).map((k) => k.id)), pris: string[] = [];
  while (pris.length < n) {
    const libres = MODELES.filter((m) => !pleines.has(m.id) && !pris.includes(m.id));
    if (!libres.length) break;
    const voulues = fam ? libres.filter((m) => m.fam === fam && poids[m.rar] > 0) : libres;
    const ici = voulues.length ? voulues : libres;
    // Une rareté épuisée laisse sa part aux autres.
    const p = poids.map((x, r) => (ici.some((m) => m.rar === r) ? x : 0));
    const r = p.some((x) => x > 0) ? tirerPoids(h, p) : -1;
    const rang = r < 0 ? ici : ici.filter((m) => m.rar === r), neuves = rang.filter((m) => !pris.some((id) => modele(id).fam === m.fam));
    pris.push(choisir(h, neuves.length ? neuves : rang).id);
  }
  return pris;
}
