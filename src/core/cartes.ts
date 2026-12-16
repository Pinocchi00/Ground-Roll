import { type Hasard, choisir, tirerPoids } from './rng.ts';

/**
 * Tout ce que les cartes peuvent changer : une carte, un de ces effets, une règle unique.
 * `tout` n'appartient à aucune carte : c'est le bonus général du moment.
 * `evol` : ce qu'une carte montée au-delà de ce que sa règle peut donner ajoute à toutes les stats.
 */
const CLES = [
  'tout', 'evol',
  // Au camp
  'relances', 'des', 'paire', 'brelan', 'carre', 'varie', 'gros', 'pipe', 'joker', 'huit', 'points', 'coach', 'second',
  // En ouvrant le combat
  'parFrappe', 'parSol', 'parPhysique', 'parCamp', 'parAffaires', 'parHaut', 'parNiv', 'clan', 'eternel', 'chaine', 'serie', 'limite', 'ceintures', 'titre', 'fort',
  // Pendant le combat
  'debut', 'fin', 'blesse', 'lourde', 'unedeux', 'foudre', 'knockdown', 'contre', 'pivot', 'tibias', 'jambes', 'faucheur', 'genou', 'corps', 'coudes',
  'slam', 'eclair', 'bulldozer', 'defense', 'releve', 'colle', 'toile', 'marteau', 'etau', 'serrure', 'apnee', 'boa',
  'esquive', 'cou', 'garde', 'mur', 'roc', 'souffle', 'altitude', 'glace', 'soin', 'miracle', 'vies', 'echo',
  // L'argent
  'bourse', 'finition', 'prix', 'interets', 'jackpot',
] as const;
export type Cle = (typeof CLES)[number];
export type Effets = Record<Cle, number>;
export const sansEffet = (): Effets => Object.fromEntries(CLES.map((c) => [c, 0])) as Effets;

export type Rarete = 0 | 1 | 2 | 3 | 4 | 5 | 6;
/** Une rareté, une couleur, partout la même : le tour de la carte, son dessin et son nom. `evolution` : ce que coûte d'y monter, en bourses. */
export const RARETES = [
  { nom: 'Commune', couleur: '#B9B3AB', vente: 0.15, evolution: 0 },
  { nom: 'Peu commune', couleur: '#3DBE6A', vente: 0.25, evolution: 0.8 },
  { nom: 'Rare', couleur: '#4A8FF0', vente: 0.45, evolution: 1.6 },
  { nom: 'Épique', couleur: '#A069F5', vente: 0.8, evolution: 3 },
  { nom: 'Légendaire', couleur: '#F0B220', vente: 1.5, evolution: 6 },
  { nom: 'Mythique', couleur: '#FF5C7A', vente: 3, evolution: 12 },
  { nom: 'Panthéon', couleur: '#2FE3E0', vente: 5, evolution: 24 },
] as const;
export const RAR_MAX = (RARETES.length - 1) as Rarete;

/**
 * La puissance d'une carte, en part de niveau, ne dépend que de sa rareté et de son niveau : les raretés s'emboîtent sans se chevaucher.
 * Une carte au niveau 3 reste juste sous le niveau 1 de la rareté du dessus : une rare au niveau 3 ne vaut pas une épique,
 * une épique au niveau 3 est la meilleure des épiques et à peine moins qu'une légendaire.
 */
export const PUISSANCE: readonly number[] = [0.03, 0.044, 0.064, 0.093, 0.135, 0.195, 0.28];
export const NIVEAUX: readonly number[] = [1, 1.18, 1.38];
export const NIV_MAX = NIVEAUX.length;
export const puissance = (r: number, niv: number): number => PUISSANCE[r] * NIVEAUX[niv - 1];

export type Famille = 'Frappe' | 'Sol' | 'Physique' | 'Camp' | 'Affaires';
export interface Modele {
  id: string; nom: string; rar: Rarete; fam: Famille; cle: Cle;
  /**
   * `u` : ce que vaut une unité de sa règle, en part de niveau (mesuré par tools/equilibre.ts, tools/camp.ts et tools/decks.ts).
   * La valeur se déduit de la puissance visée : on ne règle plus chaque carte à la main.
   */
  u: number; texte: (n: number) => string;
  /** La règle ne va pas au-delà (une chance, une part de dégâts) : le reste passe à toutes les stats. */
  cap: number;
  /** Une règle qui se compte en unités (dés, relances, dégâts) ; `d` : les valeurs fixées par niveau, à sa rareté de départ. */
  ent: boolean; d?: readonly number[];
  /** Le niveau maximum, à chaque rareté. */
  max: number;
}
/** `rar` : la rareté atteinte en la faisant évoluer ; absente, celle de départ. */
export interface Carte { id: string; niv: number; rar?: Rarete }

const fr = (n: number): string => (Math.round(n * 10) / 10).toLocaleString('fr-FR');
const pc = (n: number): string => `${fr(n * 100)} %`;
/** Une chance ou une force multipliée : « 2,5 fois » se comprend, « 150 % de plus » se calcule. */
const fois = (n: number): string => `${fr(1 + n)} fois`;
const s = (n: number): string => (n > 1 ? 's' : '');
interface Options { cap?: number; ent?: boolean; d?: readonly number[] }
const c = (id: string, nom: string, rar: Rarete, fam: Famille, cle: Cle, u: number, texte: (n: number) => string, o: Options = {}): Modele =>
  ({ id, nom, rar, fam, cle, u, texte, cap: o.cap ?? Infinity, ent: !!(o.ent || o.d), d: o.d, max: NIV_MAX });

/** Les plafonds de ce qui grandit avec la carrière, et des coups encaissés par « Le roc ». */
export const SERIE_MAX = 8, LIMITE_MAX = 12, ROC_MAX = 5, COMBO = 3, VIES_IMMORTEL = 2, VIES_FORCE = 0.25, CHAINE_MAX = 24, ECHO_MAX = 4;

/**
 * Ce que pèse chaque effet de combat, en part de niveau et par unité : mesuré par tools/equilibre.ts et tools/echelle.ts. Le niveau affiché s'en sert.
 * Les règles qui plafonnent en combat (le faucheur, le serrurier…) ont un `cap` : au-delà, le reste passe à toutes les stats.
 */
export const POIDS: Partial<Record<Cle, number>> = {
  lourde: 0.0032, tibias: 0.0030, genou: 0.0025, slam: 0.0022, etau: 0.00068, esquive: 0.0035, cou: 0.037, souffle: 0.31, debut: 0.43, glace: 0.0063,
  unedeux: 0.047, colle: 0.027, faucheur: 0.00032, apnee: 0.034, releve: 0.011, contre: 0.035, serrure: 0.011, corps: 0.25, bulldozer: 0.061,
  toile: 0.026, pivot: 0.023, roc: 0.36, fin: 0.23, jambes: 0.016, defense: 0.077, garde: 0.052, soin: 0.0024, marteau: 0.0142, coudes: 0.013,
  boa: 0.047, foudre: 0.00092, blesse: 0.16, knockdown: 0.024, eclair: 0.0048, altitude: 0.13, mur: 0.16, miracle: 0.00128, vies: 0.26,
};
const P = (cle: Cle): number => POIDS[cle]!;

/** Triées par rareté, de la commune au Panthéon : l'ordre sert aux listes et à l'équilibrage. */
export const MODELES: readonly Modele[] = ([
  c('lourde', 'Frappe lourde', 0, 'Frappe', 'lourde', P('lourde'), (n) => `Tous les ${COMBO} coups de poing touchés : ${n} dégâts de plus`, { ent: true }),
  c('tibias', 'Tibias durs', 0, 'Frappe', 'tibias', P('tibias'), (n) => `Même esquivé, ton coup de pied fait ${n} dégâts`, { ent: true }),
  c('genoux', 'Genoux d’acier', 0, 'Frappe', 'genou', P('genou'), (n) => `Quand tu le bloques contre la cage : ${n} dégâts`, { ent: true }),
  c('double', 'Double jambe', 0, 'Sol', 'slam', P('slam'), (n) => `Chaque amenée au sol réussie : ${n} dégâts`, { ent: true }),
  c('etau', 'L’étau', 0, 'Sol', 'etau', P('etau'), (n) => `Chaque soumission ratée : ${n} dégâts quand même`, { ent: true }),
  c('appuis', 'Bons appuis', 0, 'Physique', 'esquive', P('esquive'), (n) => `Quand tu esquives tout : +${n} de vie et de souffle`, { ent: true, cap: 10 }),
  c('cou', 'Cou de taureau', 0, 'Physique', 'cou', P('cou'), (n) => `Ses coups forts te font ${pc(n)} de dégâts en moins`, { cap: 0.9 }),
  c('poumons', 'Gros poumons', 0, 'Physique', 'souffle', P('souffle'), (n) => `Tu t’essouffles ${pc(n)} moins vite`, { cap: 0.7 }),
  c('paires', 'Séries doubles', 0, 'Camp', 'paire', 0.032, (n) => `Chaque paire de dés : +${n} point${s(n)}`, { ent: true }),
  c('debut', 'Départ canon', 0, 'Frappe', 'debut', P('debut'), (n) => `1er round : toutes tes stats +${pc(n)}`),
  c('glace', 'Poche de glace', 0, 'Physique', 'glace', P('glace'), (n) => `Entre les rounds : +${n} de vie et de souffle`, { ent: true }),
  c('unedeux', 'Une-deux', 0, 'Frappe', 'unedeux', P('unedeux'), (n) => `Deux coups de poing touchés : ${pc(n)} de chances de repartir aussitôt`, { cap: 1 }),
  c('colle', 'La ventouse', 0, 'Sol', 'colle', P('colle'), (n) => `Au sol, il se relève ${pc(n)} moins souvent`, { cap: 0.8 }),
  c('agent', 'Bon agent', 0, 'Affaires', 'bourse', 0.25, (n) => `Bourses +${pc(n)}`),
  c('rabais', 'Copain de la salle', 0, 'Affaires', 'prix', 0.3, (n) => `Salle et packs −${pc(n)}`, { cap: 0.4 }),
  c('faucheur', 'Le faucheur', 0, 'Frappe', 'faucheur', P('faucheur'), (n) => `Chaque fois que ses jambes lâchent, il tombe : ${n} dégâts`, { ent: true, cap: 60 }),
  c('apnee', 'Apnée', 0, 'Sol', 'apnee', P('apnee'), (n) => `Quand il manque de souffle, tes soumissions passent ${fois(n)} plus souvent`),
  c('releve', 'Le ressort', 0, 'Sol', 'releve', P('releve'), (n) => `Au sol, tu te relèves ${fois(n)} plus souvent`),
  c('contre', 'Contreur', 0, 'Frappe', 'contre', P('contre'), (n) => `Quand tu esquives tout : ${pc(n)} de chances de contrer`, { cap: 1 }),
  c('serrure', 'Le serrurier', 0, 'Sol', 'serrure', P('serrure'), (n) => `Soumission ratée : tu gardes la prise, et la suivante passe ${fois(n)} plus souvent`, { cap: 2 }),

  c('corps', 'Corps à corps', 1, 'Frappe', 'corps', P('corps'), (n) => `Contre la cage, tes coups lui prennent ${pc(n)} de souffle`, { cap: 0.25 }),
  c('rouleau', 'Le bulldozer', 1, 'Sol', 'bulldozer', P('bulldozer'), (n) => `Amenée ratée : ${pc(n)} de chances de la retenter aussitôt`, { cap: 1 }),
  c('toile', 'La toile', 1, 'Sol', 'toile', P('toile'), (n) => `Au sol, sous toi, il s’essouffle ${fois(n)} plus vite`),
  c('pivot', 'Le pivot', 1, 'Physique', 'pivot', P('pivot'), (n) => `Après une esquive, ton prochain coup fait ${fois(n)} plus de dégâts`),
  c('roc', 'Le roc', 1, 'Physique', 'roc', P('roc'), (n) => `Chaque coup fort encaissé : toutes tes stats +${pc(n)}, ${ROC_MAX} fois au plus`),
  c('brelans', 'Séries triples', 1, 'Camp', 'brelan', 0.02, (n) => `Trois dés pareils : +${n} points`, { ent: true }),
  c('fin', 'Second souffle', 1, 'Physique', 'fin', P('fin'), (n) => `Dernier round : toutes tes stats +${pc(n)}`),
  c('finition', 'Finisseur', 1, 'Affaires', 'finition', 0.12, (n) => `Victoire avant la limite : bourse +${pc(n)}`),
  c('jambes', 'Bûcheron', 1, 'Frappe', 'jambes', P('jambes'), (n) => `Tes coups de pied usent ses jambes ${fr(n + 1)} fois plus vite`, { cap: 4 }),
  c('defense', 'Le barrage', 1, 'Sol', 'defense', P('defense'), (n) => `Ses amenées échouent ${pc(n)} plus souvent`, { cap: 0.85 }),
  c('garde', 'Garde haute', 2, 'Physique', 'garde', P('garde'), (n) => (n > 1 ? `À chaque round, ses ${n} premiers coups forts ne te font rien` : 'À chaque round, son premier coup fort ne te fait rien'), { ent: true, cap: 1 }),
  c('recup', 'Bon soigneur', 1, 'Physique', 'soin', P('soin'), (n) => `Chaque round gagné : +${n} de vie et de souffle`, { ent: true, cap: 25 }),
  c('marteau', 'Le marteau', 1, 'Sol', 'marteau', P('marteau'), (n) => `Tes frappes au sol font ${fois(n)} plus de dégâts`, { cap: 4.2 }),
  c('coudes', 'Les coudes', 1, 'Frappe', 'coudes', P('coudes'), (n) => `Contre la cage, tes coups font ${fois(n)} plus de dégâts`, { cap: 4.2 }),
  c('boa', 'Le boa', 1, 'Sol', 'boa', P('boa'), (n) => `Soumission ratée : ${pc(n)} de chances d’en tenter une autre aussitôt`, { cap: 1 }),
  c('foudre', 'La foudre', 1, 'Frappe', 'foudre', P('foudre'), (n) => `Chaque round, ton premier coup de poing fort l’envoie au sol : ${n} dégâts de plus`, { ent: true, cap: 60 }),

  c('relance', 'Séance de plus', 2, 'Camp', 'relances', 0.068, (n) => `${n} relance${s(n)} de plus au camp`, { ent: true }),
  c('carres', 'Obsession', 2, 'Camp', 'carre', 0.008, (n) => `Quatre dés pareils ou plus : +${n} points`, { ent: true }),
  c('blesse', 'Bête blessée', 2, 'Physique', 'blesse', P('blesse'), (n) => `Sous la moitié de ta vie : toutes tes stats +${pc(n)}`),
  c('chasseur', 'Chasseur de KO', 2, 'Frappe', 'knockdown', P('knockdown'), (n) => `Tu l’envoies au sol ${fois(n)} plus souvent`),
  c('fort', 'Tueur de géants', 2, 'Physique', 'fort', 0.5, (n) => `Contre plus fort que toi : toutes tes stats +${pc(n)}`),
  c('eclair', 'Amenée éclair', 2, 'Sol', 'eclair', P('eclair'), (n) => `Ta première amenée passe toujours et fait ${n} dégâts`, { ent: true, cap: 18 }),
  c('souffle', 'Altitude', 2, 'Physique', 'altitude', P('altitude'), (n) => `Dès le 2e round, il s’essouffle ${fr(n + 1)} fois plus vite`),
  c('mur', 'Le mur', 2, 'Physique', 'mur', P('mur'), (n) => `Tu encaisses ${pc(n)} de dégâts en moins`, { cap: 0.75 }),
  c('interets', 'Le placement', 2, 'Affaires', 'interets', 0.8, (n) => `Après chaque combat : +${pc(n)} de ton argent, deux bourses au plus`),
  c('manager', 'Le manager', 2, 'Affaires', 'parAffaires', 3, (n) => `Toutes tes stats +${pc(n)} par carte Affaires de ton deck, elle comprise`),
  c('miracle', 'Miraculé', 2, 'Physique', 'miracle', P('miracle'), (n) => `Une fois par combat, au lieu de perdre, tu repars avec ${n} de vie et de souffle, et ${pc(n / 400)} de force en plus`, { ent: true, cap: 60 }),

  c('frappeur', 'Le frappeur', 3, 'Frappe', 'parFrappe', 3, (n) => `Toutes tes stats +${pc(n)} par carte Frappe de ton deck, elle comprise`),
  c('grappleur', 'Le grappleur', 3, 'Sol', 'parSol', 3, (n) => `Toutes tes stats +${pc(n)} par carte Sol de ton deck, elle comprise`),
  c('forteresse', 'La forteresse', 3, 'Physique', 'parPhysique', 3, (n) => `Toutes tes stats +${pc(n)} par carte Physique de ton deck, elle comprise`),
  c('programme', 'Le programme', 3, 'Camp', 'parCamp', 3, (n) => `Toutes tes stats +${pc(n)} par carte Camp de ton deck, elle comprise`),
  c('gros', 'Le spécialiste', 3, 'Camp', 'gros', 0.475, (n) => `Ton plus gros groupe de dés rapporte +${pc(n)}`),
  c('varie', 'Touche-à-tout', 3, 'Camp', 'varie', 0.098, (n) => `Chaque dé sans pareil : +${n} point${s(n)}`, { ent: true }),
  c('miroir', 'Le miroir', 3, 'Camp', 'second', 0.079, (n) => `Ton deuxième plus gros groupe de dés rapporte aussi +${pc(n)}`),
  c('serie', 'La série', 3, 'Physique', 'serie', 3.5, (n) => `Toutes tes stats +${pc(n)} par victoire d’affilée, ${SERIE_MAX} au plus`),
  c('titre', 'Soir de gala', 3, 'Physique', 'titre', 0.4, (n) => `Combat de ceinture : toutes tes stats +${pc(n)}`),
  c('coach', 'Coach principal', 3, 'Camp', 'coach', 0.054, (n) => `Tes entraîneurs comptent ${n} niveau${n > 1 ? 'x' : ''} de plus`, { ent: true }),

  c('sixieme', 'Dé en plus', 4, 'Camp', 'des', 0.14, (n) => `${n} dé${s(n)} de plus au camp`, { d: [1, 1, 2] }),
  c('vitrine', 'La vitrine', 4, 'Affaires', 'parHaut', 3, (n) => `Toutes tes stats +${pc(n)} par carte Épique ou mieux de ton deck, elle comprise`),
  c('atelier', 'L’atelier', 4, 'Camp', 'parNiv', 12, (n) => `Toutes tes stats +${pc(n)} par niveau de tes cartes, tous niveaux ajoutés`),
  c('chaine', 'Réaction en chaîne', 4, 'Physique', 'chaine', 7, (n) => `Chaque carte qui se déclenche : toutes tes stats +${pc(n)} jusqu’à la fin du combat, ${CHAINE_MAX} fois au plus`),
  c('jackpot', 'Le jackpot', 4, 'Affaires', 'jackpot', 0.045, (n) => `Cinq dés pareils ou plus au camp : bourse ×${n + 1}`, { ent: true }),

  c('roi', 'Roi du camp', 5, 'Camp', 'points', 0.48, (n) => `Tous les points du camp +${pc(n)}`),
  c('limite', 'Hors limites', 5, 'Frappe', 'limite', 7, (n) => `Toutes tes stats +${pc(n)} par victoire avant la limite, ${LIMITE_MAX} au plus`),
  c('legende', 'Légende vivante', 5, 'Physique', 'ceintures', 2, (n) => `Toutes tes stats +${pc(n)} par ceinture gagnée`),
  c('immortel', 'Immortel', 5, 'Physique', 'vies', P('vies'), (n) => `Toutes tes stats +${pc(n * VIES_FORCE)}, et ${VIES_IMMORTEL} fois par combat, au lieu de perdre, tu te relèves : encore +${pc(n)}`),
  c('machine', 'La machine', 5, 'Physique', 'echo', 0.35, (n) => `Quand une de tes cartes fait des dégâts ou te rend de la vie : ${pc(n)} de chances qu’elle recommence, ${ECHO_MAX} fois au plus`, { cap: 0.8 }),

  c('huitieme', 'Huit faces', 6, 'Camp', 'huit', 0.13, (n) => `À chaque camp, toutes tes stats +${n} point${s(n)}`, { ent: true }),
  c('clan', 'Le clan', 6, 'Physique', 'clan', 6, (n) => `Toutes tes stats +${pc(n)} par carte de ton deck, elle comprise`),
  c('eternel', 'L’éternel', 6, 'Physique', 'eternel', 1.05, (n) => `Toutes tes stats +${pc(n)}, et l’âge ne t’en prend plus que la moitié`),
  c('septieme', 'Dé pipé', 6, 'Camp', 'pipe', 0.27, (n) => `À chaque relance, ${n > 1 ? `${n} dés rejoignent` : 'un dé rejoint'} ton plus gros groupe`, { d: [1, 1, 1] }),
  c('joker', 'Le joker', 6, 'Camp', 'joker', 0.27, (n) => `Ton plus gros groupe compte ${n} dé${s(n)} de plus`, { d: [1, 1, 1] }),
  c('huitde', 'Le huitième dé', 6, 'Camp', 'des', 0.13, (n) => `${n} dés de plus au camp`, { d: [2, 2, 2] }),
] as Modele[]).sort((a, b) => a.rar - b.rar);
const PAR_ID = new Map(MODELES.map((m) => [m.id, m]));
export const modele = (id: string): Modele => PAR_ID.get(id)!;
/** La rareté d'une carte, telle qu'elle a évolué. */
export const rarete = (k: Carte): Rarete => k.rar ?? modele(k.id).rar;

const arrondi = (x: number): number => (Math.abs(x) >= 1 ? Math.round(x * 100) / 100 : Math.round(x * 1000) / 1000);
/** Ce que la règle de la carte vaut, à sa rareté et à son niveau. */
export function valeur(k: Carte): number {
  const m = modele(k.id), r = rarete(k), cible = puissance(r, k.niv);
  if (m.d) return r === m.rar ? m.d[Math.min(k.niv, m.d.length) - 1] : m.d[m.d.length - 1];
  let x = Math.min(m.cap, cible / m.u);
  if (!m.ent) return arrondi(x);
  // En unités : plutôt en dessous (le reste passe à toutes les stats), et jamais jusqu'à la rareté du dessus.
  x = Math.max(1, Math.min(Math.floor(m.cap), Math.floor(x + 0.25 + 1e-9)));
  while (x > 1 && r < RAR_MAX && x * m.u >= PUISSANCE[r + 1]) x--;
  return x;
}
/** Ce que la règle ne peut pas donner, ajouté à toutes les stats : une carte qui monte de rareté gagne toujours. */
export function complement(k: Carte): number {
  const m = modele(k.id), reste = puissance(rarete(k), k.niv) - m.u * valeur(k);
  return reste >= 0.002 ? Math.round(reste * 1000) / 1000 : 0;
}
/** La phrase d'une carte. Un signe ne se retrouve jamais seul au début d'une ligne. */
export const texteCarte = (k: Carte): string => {
  const plus = complement(k);
  return `${modele(k.id).texte(valeur(k))}${plus ? `, et toutes tes stats +${pc(plus)}` : ''}`.replace(/ ([:%])/g, ' $1');
};
/** Au niveau maximum de sa rareté : elle ne sort plus, elle peut évoluer. */
export const pleine = (k: Carte): boolean => k.niv >= modele(k.id).max;
/** Peut passer à la rareté du dessus : au niveau maximum, et pas encore au Panthéon. */
export const evoluable = (k: Carte): boolean => pleine(k) && rarete(k) < RAR_MAX;

export function effets(cartes: readonly Carte[]): Effets {
  const e = sansEffet();
  for (const k of cartes) { e[modele(k.id).cle] += valeur(k); e.evol += complement(k); }
  // Une carte de famille compte toutes ses sœurs, elle comprise : le bonus est réglé une fois pour toutes ici.
  const n = (f: Famille): number => cartes.filter((k) => modele(k.id).fam === f).length;
  e.parFrappe *= n('Frappe');
  e.parSol *= n('Sol');
  e.parPhysique *= n('Physique');
  e.parCamp *= n('Camp');
  e.parAffaires *= n('Affaires');
  e.parHaut *= cartes.filter((k) => rarete(k) >= 3).length;
  e.parNiv *= cartes.reduce((t, k) => t + k.niv, 0);
  e.clan *= cartes.length;
  return e;
}
/** Tout ce que le deck donne à toutes les statistiques, sans rien demander au combat. */
export const bonusDeck = (e: Effets): number => e.evol + e.parFrappe + e.parSol + e.parPhysique + e.parCamp + e.parAffaires + e.parHaut + e.parNiv + e.clan + e.eternel + VIES_FORCE * e.vies;

/**
 * Poids de chaque rareté autour d'une `qualite` (0 commune à 6 panthéon). `min` coupe les raretés du dessous.
 * Au-dessus de la qualité, chaque rareté est près de quatre fois plus rare que la précédente : une Panthéon par carrière, deux avec beaucoup de chance.
 */
export const CHUTE_HAUT = 1.35, CHUTE_BAS = 0.8;
export function poidsRarete(qualite: number, min: Rarete = 0): number[] {
  return RARETES.map((_, i) => (i < min ? 0 : Math.exp(i > qualite ? -(i - qualite) * CHUTE_HAUT : -(qualite - i) * CHUTE_BAS)));
}
/** Tire `n` cartes différentes, de familles différentes tant qu'il en reste : un choix, pas trois fois la même idée. Une carte au niveau maximum ne sort plus. */
export function tirerCartes(h: Hasard, n: number, poids: readonly number[], possedees: readonly Carte[], fam?: Famille, exclues: readonly string[] = []): string[] {
  const pleines = new Set([...possedees.filter(pleine).map((k) => k.id), ...exclues]), pris: string[] = [];
  while (pris.length < n) {
    const libres = MODELES.filter((m) => !pleines.has(m.id) && !pris.includes(m.id));
    if (!libres.length) break;
    const voulues = libres.filter((m) => (!fam || m.fam === fam) && poids[m.rar] > 0), ici = voulues.length ? voulues : libres;
    // Une rareté épuisée laisse sa part aux autres.
    const p = poids.map((x, r) => (ici.some((m) => m.rar === r) ? x : 0)), r = p.some((x) => x > 0) ? tirerPoids(h, p) : -1;
    const rang = r < 0 ? ici : ici.filter((m) => m.rar === r), neuves = rang.filter((m) => !pris.some((id) => modele(id).fam === m.fam));
    pris.push(choisir(h, neuves.length ? neuves : rang).id);
  }
  return pris;
}
