import { type Hasard, choisir, tirerPoids } from './rng.ts';

/**
 * Tout ce que les cartes peuvent changer : une carte, un de ces effets, une règle qui se voit.
 * `tout` n'appartient à aucune carte : c'est le bonus général du moment, forme du camp comprise.
 */
const CLES = [
  'tout',
  // Au camp
  'relances', 'des', 'formePaire', 'formeTrois', 'formeVarie', 'carre', 'faille', 'toutFaille', 'pipe', 'joker', 'camp', 'coach',
  // En ouvrant le combat
  'parFrappe', 'parSol', 'parPhysique', 'serie', 'limite', 'ceintures', 'titre', 'fort',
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
  id: string; nom: string; rar: Rarete; fam: Famille; cle: Cle;
  /** Valeur au niveau 1, puis ce que chaque niveau ajoute. */
  v: number; pas: number; max: number; texte: (n: number) => string;
  /** Le succès qui la fait entrer dans les packs. Sans lui, elle y est dès la première carrière. */
  succes?: string;
}
export interface Carte { id: string; niv: number }
export const NIV_MAX = 5;

const fr = (n: number): string => (Math.round(n * 10) / 10).toLocaleString('fr-FR');
const pc = (n: number): string => `${fr(n * 100)} %`;
/** Une chance ou une force multipliée : « 2,5 fois » se comprend, « 150 % de plus » se calcule. */
const fois = (n: number): string => `${fr(1 + n)} fois`;
const s = (n: number): string => (n > 1 ? 's' : '');
const c = (id: string, nom: string, rar: Rarete, fam: Famille, cle: Cle, v: number, pas: number, texte: (n: number) => string, o: { max?: number; succes?: string } = {}): Modele => ({ id, nom, rar, fam, cle, v, pas, texte, max: o.max ?? NIV_MAX, succes: o.succes });

/** Les plafonds de ce qui grandit avec la carrière, et des coups encaissés par « Le roc ». */
export const SERIE_MAX = 8, LIMITE_MAX = 12, ROC_MAX = 5, COMBO = 3, VIES_IMMORTEL = 2;

export const MODELES: readonly Modele[] = [
  // ---- Communes
  c('lourde', 'Frappe lourde', 0, 'Frappe', 'lourde', 10, 3, (n) => `Tous les ${COMBO} coups de poing touchés : ${n} dégâts de plus`),
  c('tibias', 'Tibias durs', 0, 'Frappe', 'tibias', 7, 2, (n) => `Même esquivé, ton coup de pied fait ${n} dégâts`),
  c('genoux', 'Genoux d’acier', 0, 'Frappe', 'genou', 13, 3, (n) => `Quand tu le bloques contre la cage : ${n} dégâts`),
  c('double', 'Double jambe', 0, 'Sol', 'slam', 10, 3, (n) => `Chaque amenée au sol réussie : ${n} dégâts`),
  c('etau', 'L’étau', 0, 'Sol', 'etau', 30, 8, (n) => `Chaque soumission ratée : ${n} dégâts quand même`),
  c('appuis', 'Bons appuis', 0, 'Physique', 'esquive', 5, 1, (n) => `Quand tu esquives tout : +${n} de vie et de souffle`),
  c('cou', 'Cou de taureau', 0, 'Physique', 'cou', 0.4, 0.08, (n) => `Ses coups forts te font ${pc(n)} de dégâts en moins`),
  c('poumons', 'Gros poumons', 0, 'Physique', 'souffle', 0.1, 0.04, (n) => `Tu t’essouffles ${pc(n)} moins vite`),
  c('paires', 'Séries doubles', 0, 'Camp', 'formePaire', 0.02, 0.005, (n) => `Chaque paire de dés : forme +${pc(n)}`),
  c('debut', 'Départ canon', 0, 'Frappe', 'debut', 0.07, 0.03, (n) => `1er round : toutes tes stats +${pc(n)}`),
  c('glace', 'Poche de glace', 0, 'Physique', 'glace', 5, 2, (n) => `Entre les rounds : +${n} de vie et de souffle`),
  c('agent', 'Bon agent', 0, 'Affaires', 'bourse', 0.12, 0.04, (n) => `Bourses +${pc(n)}`),
  c('rabais', 'Copain de la salle', 0, 'Affaires', 'prix', 0.1, 0.03, (n) => `Salle et packs −${pc(n)}`),

  // ---- Peu communes
  c('unedeux', 'Une-deux', 1, 'Frappe', 'unedeux', 0.6, 0.08, (n) => `Deux coups de poing touchés : ${pc(n)} de chances de repartir aussitôt`),
  c('faucheur', 'Le faucheur', 1, 'Frappe', 'faucheur', 30, 8, (n) => `Chaque fois que ses jambes lâchent, il tombe : ${n} dégâts`, { succes: 'frappes' }),
  c('corps', 'Corps à corps', 1, 'Frappe', 'corps', 0.12, 0.03, (n) => `Contre la cage, tes coups lui prennent ${pc(n)} de souffle`),
  c('rouleau', 'Le bulldozer', 1, 'Sol', 'bulldozer', 0.65, 0.07, (n) => `Amenée ratée : ${pc(n)} de chances de la retenter aussitôt`),
  c('toile', 'La toile', 1, 'Sol', 'toile', 1.5, 0.4, (n) => `Au sol, sous toi, il s’essouffle ${fois(n)} plus vite`),
  c('pivot', 'Le pivot', 1, 'Physique', 'pivot', 1, 0.25, (n) => `Après une esquive, ton prochain coup fait ${fois(n)} plus de dégâts`),
  c('roc', 'Le roc', 1, 'Physique', 'roc', 0.07, 0.02, (n) => `Chaque coup fort encaissé : toutes tes stats +${pc(n)}, ${ROC_MAX} fois au plus`, { succes: 'geant' }),
  c('apnee', 'Apnée', 1, 'Sol', 'apnee', 1.2, 0.3, (n) => `Quand il manque de souffle, tes soumissions passent ${fois(n)} plus souvent`, { succes: 'soumission' }),
  c('brelans', 'Séries triples', 1, 'Camp', 'formeTrois', 0.04, 0.01, (n) => `Trois dés pareils ou plus : forme +${pc(n)}`),
  c('fin', 'Second souffle', 1, 'Physique', 'fin', 0.15, 0.04, (n) => `Dernier round : toutes tes stats +${pc(n)}`),
  c('finition', 'Finisseur', 1, 'Affaires', 'finition', 0.3, 0.1, (n) => `Victoire avant la limite : bourse +${pc(n)}`),
  c('jambes', 'Bûcheron', 1, 'Frappe', 'jambes', 1.5, 0.4, (n) => `Tes coups de pied usent ses jambes ${fr(n + 1)} fois plus vite`),
  c('releve', 'Le ressort', 1, 'Sol', 'releve', 1.5, 0.4, (n) => `Au sol, tu te relèves ${fois(n)} plus souvent`),
  c('defense', 'Le barrage', 1, 'Sol', 'defense', 0.4, 0.1, (n) => `Ses amenées échouent ${pc(n)} plus souvent`, { succes: 'revanche' }),

  // ---- Rares
  c('relance', 'Séance de plus', 2, 'Camp', 'relances', 1, 1, (n) => `${n} relance${s(n)} de plus au camp`, { max: 2 }),
  c('carres', 'Obsession', 2, 'Camp', 'carre', 6, 2, (n) => `Quatre dés pareils ou plus : +${n} points`),
  c('varie', 'Touche-à-tout', 2, 'Camp', 'formeVarie', 0.14, 0.03, (n) => `Que des dés différents : forme +${pc(n)}`, { succes: 'deck' }),
  c('blesse', 'Bête blessée', 2, 'Physique', 'blesse', 0.25, 0.06, (n) => `Sous la moitié de ta vie : toutes tes stats +${pc(n)}`),
  c('chasseur', 'Chasseur de KO', 2, 'Frappe', 'knockdown', 1.4, 0.35, (n) => `Tu l’envoies au sol ${fois(n)} plus souvent`),
  c('serrure', 'Le serrurier', 2, 'Sol', 'serrure', 0.6, 0.2, (n) => `Soumission ratée : tu gardes la prise, et la suivante passe ${fois(n)} plus souvent`),
  c('contre', 'Contreur', 2, 'Frappe', 'contre', 0.6, 0.1, (n) => `Quand tu esquives tout : ${pc(n)} de chances de contrer`, { succes: 'serie5' }),
  c('colle', 'La ventouse', 2, 'Sol', 'colle', 0.8, 0.04, (n) => `Au sol, il se relève ${pc(n)} moins souvent`),
  c('recup', 'Bon soigneur', 2, 'Physique', 'soin', 22, 6, (n) => `Chaque round gagné : +${n} de vie et de souffle`, { succes: 'niv50' }),
  c('marteau', 'Le marteau', 2, 'Sol', 'marteau', 1.8, 0.4, (n) => `Tes frappes au sol font ${fois(n)} plus de dégâts`, { succes: 'defense' }),
  c('coudes', 'Les coudes', 2, 'Frappe', 'coudes', 1.8, 0.4, (n) => `Contre la cage, tes coups font ${fois(n)} plus de dégâts`, { succes: 'eclair' }),
  c('fort', 'Tueur de géants', 2, 'Physique', 'fort', 0.1, 0.025, (n) => `Contre plus fort que toi : toutes tes stats +${pc(n)}`, { succes: 'trente' }),
  c('interets', 'Le placement', 2, 'Affaires', 'interets', 0.06, 0.015, (n) => `Après chaque combat : +${pc(n)} de ton argent, deux bourses au plus`, { succes: 'gains' }),

  // ---- Épiques
  c('sixieme', 'Dé en plus', 3, 'Camp', 'des', 1, 1, (n) => `${n} dé${s(n)} de plus au camp`, { max: 3 }),
  c('garde', 'Garde haute', 3, 'Physique', 'garde', 1, 1, (n) => (n > 1 ? `À chaque round, ses ${n} premiers coups forts ne te font rien` : 'À chaque round, son premier coup fort ne te fait rien'), { max: 3 }),
  c('frappeur', 'Le frappeur', 3, 'Frappe', 'parFrappe', 0.035, 0.01, (n) => `Toutes tes stats +${pc(n)} par carte Frappe de ton deck`),
  c('grappleur', 'Le grappleur', 3, 'Sol', 'parSol', 0.035, 0.01, (n) => `Toutes tes stats +${pc(n)} par carte Sol de ton deck`, { succes: 'pro' }),
  c('forteresse', 'La forteresse', 3, 'Physique', 'parPhysique', 0.035, 0.01, (n) => `Toutes tes stats +${pc(n)} par carte Physique de ton deck`, { succes: 'niv75' }),
  c('gros', 'Le spécialiste', 3, 'Camp', 'faille', 0.5, 0.25, (n) => `Sur un point faible, ta forme compte ${fr(n + 2)} fois au lieu de 2`, { succes: 'forme' }),
  c('serie', 'La série', 3, 'Physique', 'serie', 0.02, 0.005, (n) => `Toutes tes stats +${pc(n)} par victoire d’affilée, ${SERIE_MAX} au plus`),
  c('titre', 'Soir de gala', 3, 'Physique', 'titre', 0.18, 0.04, (n) => `Combat de ceinture : toutes tes stats +${pc(n)}`, { succes: 'amateur' }),
  c('coach', 'Coach principal', 3, 'Camp', 'coach', 1, 1, (n) => `Tes entraîneurs comptent ${n} niveau${n > 1 ? 'x' : ''} de plus`, { max: 3, succes: 'coach' }),
  c('eclair', 'Amenée éclair', 3, 'Sol', 'eclair', 9, 3, (n) => `Ta première amenée passe toujours et fait ${n} dégâts`, { succes: 'epique' }),
  c('souffle', 'Altitude', 3, 'Physique', 'altitude', 0.45, 0.15, (n) => `Dès le 2e round, il s’essouffle ${fr(n + 1)} fois plus vite`, { succes: 'invaincu' }),

  // ---- Légendaires
  c('septieme', 'Dé pipé', 4, 'Camp', 'pipe', 1, 1, (n) => `À chaque relance, ${n > 1 ? `${n} dés rejoignent` : 'un dé rejoint'} ton plus gros groupe`, { max: 2, succes: 'legendaire' }),
  c('joker', 'Le joker', 4, 'Camp', 'joker', 1, 1, (n) => `Ton plus gros groupe compte ${n} dé${s(n)} de plus`, { max: 2, succes: 'maximum' }),
  c('mur', 'Le mur', 4, 'Physique', 'mur', 0.3, 0.05, (n) => `Tu encaisses ${pc(n)} de dégâts en moins`),
  c('machine', 'La machine', 4, 'Physique', 'echo', 0.6, 0.1, (n) => `Tes cartes qui font mal ou qui soignent : ${pc(n)} de chances d’agir deux fois`, { succes: 'serie10' }),
  c('foudre', 'La foudre', 4, 'Frappe', 'foudre', 32, 7, (n) => `Ton premier coup de poing fort l’envoie au sol : ${n} dégâts de plus`, { succes: 'ko' }),
  c('boa', 'Le boa', 4, 'Sol', 'boa', 0.9, 0.025, (n) => `Soumission ratée : ${pc(n)} de chances d’en tenter une autre aussitôt`),
  c('miracle', 'Miraculé', 4, 'Physique', 'miracle', 40, 10, (n) => `Une fois par combat, au lieu de perdre, tu repars avec ${n} de vie et de souffle`, { succes: 'ceinture' }),
  c('jackpot', 'Le jackpot', 4, 'Affaires', 'jackpot', 2, 1, (n) => `Cinq dés pareils ou plus au camp : bourse ×${n + 1}`, { succes: 'adieu' }),

  // ---- Mythiques
  c('huitieme', 'Huit faces', 5, 'Camp', 'toutFaille', 1, 0, () => 'Toutes les faces comptent comme ses points faibles', { max: 1, succes: 'mythique' }),
  c('roi', 'Roi du camp', 5, 'Camp', 'camp', 0.3, 0.1, (n) => `Points du camp et forme +${pc(n)}`, { succes: 'des8' }),
  c('limite', 'Hors limites', 5, 'Frappe', 'limite', 0.02, 0.005, (n) => `Toutes tes stats +${pc(n)} par victoire avant la limite, ${LIMITE_MAX} au plus`),
  c('legende', 'Légende vivante', 5, 'Physique', 'ceintures', 0.08, 0.02, (n) => `Toutes tes stats +${pc(n)} par ceinture gagnée`, { succes: 'trois' }),
  c('immortel', 'Immortel', 5, 'Physique', 'vies', 0.25, 0.1, (n) => `${VIES_IMMORTEL} fois par combat, au lieu de perdre, tu te relèves : toutes tes stats +${pc(n)}`, { succes: 'sommet' }),
];
const PAR_ID = new Map(MODELES.map((m) => [m.id, m]));
export const modele = (id: string): Modele => PAR_ID.get(id)!;
export const valeur = (k: Carte): number => { const m = modele(k.id); return Math.round((m.v + m.pas * (k.niv - 1)) * 1e4) / 1e4; };
/** La phrase d'une carte. Un signe ne se retrouve jamais seul au début d'une ligne. */
export const texteCarte = (k: Carte): string => modele(k.id).texte(valeur(k)).replace(/ ([:%])/g, ' $1');
export const pleine = (k: Carte): boolean => k.niv >= modele(k.id).max;
/** Les cartes encore fermées pour qui a gagné ces succès. */
export const verrous = (succes: readonly string[]): string[] => MODELES.filter((m) => m.succes && !succes.includes(m.succes)).map((m) => m.id);

export function effets(cartes: readonly Carte[]): Effets {
  const e = sansEffet();
  for (const k of cartes) e[modele(k.id).cle] += valeur(k);
  // Une carte de famille compte toutes ses sœurs, elle comprise : le bonus est réglé une fois pour toutes ici.
  const n = (f: Famille): number => cartes.filter((k) => modele(k.id).fam === f).length;
  e.parFrappe *= n('Frappe');
  e.parSol *= n('Sol');
  e.parPhysique *= n('Physique');
  return e;
}

/** Les chances de chaque rareté. `qualite` : la rareté visée, qui monte avec l'organisation et la difficulté du combat. `min` : jamais en dessous. */
export function poidsRarete(qualite: number, min: Rarete = 0): number[] {
  return RARETES.map((_, i) => (i < min ? 0 : Math.exp(i > qualite ? -(i - qualite) * 1.3 : -(qualite - i) * 0.7)));
}
/** Tire `n` cartes différentes, de familles différentes tant qu'il en reste : un choix, pas trois fois la même idée. Une carte fermée ou au niveau maximum ne sort pas. */
export function tirerCartes(h: Hasard, n: number, poids: readonly number[], possedees: readonly Carte[], fam?: Famille, fermees: readonly string[] = []): string[] {
  const non = new Set([...possedees.filter(pleine).map((k) => k.id), ...fermees]), pris: string[] = [];
  while (pris.length < n) {
    const libres = MODELES.filter((m) => !non.has(m.id) && !pris.includes(m.id));
    if (!libres.length) break;
    const voulues = libres.filter((m) => (!fam || m.fam === fam) && poids[m.rar] > 0), ici = voulues.length ? voulues : libres;
    // Une rareté épuisée laisse sa part aux autres.
    const p = poids.map((x, r) => (ici.some((m) => m.rar === r) ? x : 0)), r = p.some((x) => x > 0) ? tirerPoids(h, p) : -1;
    const rang = r < 0 ? ici : ici.filter((m) => m.rar === r), neuves = rang.filter((m) => !pris.some((id) => modele(id).fam === m.fam));
    pris.push(choisir(h, neuves.length ? neuves : rang).id);
  }
  return pris;
}
