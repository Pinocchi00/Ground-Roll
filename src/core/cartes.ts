import { type Hasard, choisir, tirerPoids } from './rng.ts';

/**
 * Tout ce que les cartes peuvent changer : une carte, un de ces effets, une règle unique.
 * `tout` n'appartient à aucune carte : c'est le bonus général du moment.
 */
const CLES = [
  'tout',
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
/** Une rareté, une couleur, partout la même : le tour de la carte, son dessin et son nom. */
export const RARETES = [
  { nom: 'Commune', couleur: '#B9B3AB', vente: 0.15 },
  { nom: 'Peu commune', couleur: '#3DBE6A', vente: 0.25 },
  { nom: 'Rare', couleur: '#4A8FF0', vente: 0.45 },
  { nom: 'Épique', couleur: '#A069F5', vente: 0.8 },
  { nom: 'Légendaire', couleur: '#F0B220', vente: 1.5 },
  { nom: 'Mythique', couleur: '#FF5C7A', vente: 3 },
  { nom: 'Panthéon', couleur: '#2FE3E0', vente: 5 },
] as const;
export type Famille = 'Frappe' | 'Sol' | 'Physique' | 'Camp' | 'Affaires';
export interface Modele {
  id: string; nom: string; rar: Rarete; fam: Famille; cle: Cle;
  /** Valeur au niveau 1, puis ce que chaque niveau ajoute. */
  v: number; pas: number; max: number; texte: (n: number) => string;
}
export interface Carte { id: string; niv: number }
export const NIV_MAX = 5;

const fr = (n: number): string => (Math.round(n * 10) / 10).toLocaleString('fr-FR');
const pc = (n: number): string => `${fr(n * 100)} %`;
/** Une chance ou une force multipliée : « 2,5 fois » se comprend, « 150 % de plus » se calcule. */
const fois = (n: number): string => `${fr(1 + n)} fois`;
const s = (n: number): string => (n > 1 ? 's' : '');
const c = (id: string, nom: string, rar: Rarete, fam: Famille, cle: Cle, v: number, pas: number, texte: (n: number) => string, max = NIV_MAX): Modele => ({ id, nom, rar, fam, cle, v, pas, texte, max });

/** Les plafonds de ce qui grandit avec la carrière, et des coups encaissés par « Le roc ». */
export const SERIE_MAX = 8, LIMITE_MAX = 12, ROC_MAX = 5, COMBO = 3, VIES_IMMORTEL = 2, VIES_FORCE = 0.25, CHAINE_MAX = 24, ECHO_MAX = 4;

/** Triées par rareté, de la commune au Panthéon : l'ordre sert aux listes et à l'équilibrage. */
export const MODELES: readonly Modele[] = ([
  c('lourde', 'Frappe lourde', 0, 'Frappe', 'lourde', 7, 2, (n) => `Tous les ${COMBO} coups de poing touchés : ${n} dégâts de plus`),
  c('tibias', 'Tibias durs', 0, 'Frappe', 'tibias', 8, 3, (n) => `Même esquivé, ton coup de pied fait ${n} dégâts`),
  c('genoux', 'Genoux d’acier', 0, 'Frappe', 'genou', 9, 4, (n) => `Quand tu le bloques contre la cage : ${n} dégâts`),
  c('double', 'Double jambe', 0, 'Sol', 'slam', 11, 3, (n) => `Chaque amenée au sol réussie : ${n} dégâts`),
  c('etau', 'L’étau', 0, 'Sol', 'etau', 33, 11, (n) => `Chaque soumission ratée : ${n} dégâts quand même`),
  c('appuis', 'Bons appuis', 0, 'Physique', 'esquive', 6, 3, (n) => `Quand tu esquives tout : +${n} de vie et de souffle`),
  c('cou', 'Cou de taureau', 0, 'Physique', 'cou', 0.6, 0.06, (n) => `Ses coups forts te font ${pc(n)} de dégâts en moins`),
  c('poumons', 'Gros poumons', 0, 'Physique', 'souffle', 0.07, 0.025, (n) => `Tu t’essouffles ${pc(n)} moins vite`),
  c('paires', 'Séries doubles', 0, 'Camp', 'paire', 1, 1, (n) => `Chaque paire de dés : +${n} point${s(n)}`, 2),
  c('debut', 'Départ canon', 0, 'Frappe', 'debut', 0.06, 0.01, (n) => `1er round : toutes tes stats +${pc(n)}`),
  c('glace', 'Poche de glace', 0, 'Physique', 'glace', 3, 1, (n) => `Entre les rounds : +${n} de vie et de souffle`),
  c('unedeux', 'Une-deux', 0, 'Frappe', 'unedeux', 0.64, 0.09, (n) => `Deux coups de poing touchés : ${pc(n)} de chances de repartir aussitôt`),
  c('colle', 'La ventouse', 0, 'Sol', 'colle', 0.5, 0.1, (n) => `Au sol, il se relève ${pc(n)} moins souvent`),
  c('agent', 'Bon agent', 0, 'Affaires', 'bourse', 0.12, 0.04, (n) => `Bourses +${pc(n)}`),
  c('rabais', 'Copain de la salle', 0, 'Affaires', 'prix', 0.1, 0.03, (n) => `Salle et packs −${pc(n)}`),

  c('faucheur', 'Le faucheur', 0, 'Frappe', 'faucheur', 60, 10, (n) => `Chaque fois que ses jambes lâchent, il tombe : ${n} dégâts`),
  c('corps', 'Corps à corps', 1, 'Frappe', 'corps', 0.12, 0.12, (n) => `Contre la cage, tes coups lui prennent ${pc(n)} de souffle`),
  c('rouleau', 'Le bulldozer', 1, 'Sol', 'bulldozer', 0.6, 0.1, (n) => `Amenée ratée : ${pc(n)} de chances de la retenter aussitôt`),
  c('toile', 'La toile', 1, 'Sol', 'toile', 1.3, 0.5, (n) => `Au sol, sous toi, il s’essouffle ${fois(n)} plus vite`),
  c('pivot', 'Le pivot', 1, 'Physique', 'pivot', 1.7, 0.5, (n) => `Après une esquive, ton prochain coup fait ${fois(n)} plus de dégâts`),
  c('roc', 'Le roc', 1, 'Physique', 'roc', 0.1, 0.04, (n) => `Chaque coup fort encaissé : toutes tes stats +${pc(n)}, ${ROC_MAX} fois au plus`),
  c('apnee', 'Apnée', 0, 'Sol', 'apnee', 0.6, 0.2, (n) => `Quand il manque de souffle, tes soumissions passent ${fois(n)} plus souvent`),
  c('brelans', 'Séries triples', 1, 'Camp', 'brelan', 2, 1, (n) => `Trois dés pareils : +${n} points`, 3),
  c('fin', 'Second souffle', 1, 'Physique', 'fin', 0.16, 0.05, (n) => `Dernier round : toutes tes stats +${pc(n)}`),
  c('finition', 'Finisseur', 1, 'Affaires', 'finition', 0.3, 0.1, (n) => `Victoire avant la limite : bourse +${pc(n)}`),
  c('jambes', 'Bûcheron', 1, 'Frappe', 'jambes', 2.5, 1.2, (n) => `Tes coups de pied usent ses jambes ${fr(n + 1)} fois plus vite`),
  c('releve', 'Le ressort', 0, 'Sol', 'releve', 1.6, 1, (n) => `Au sol, tu te relèves ${fois(n)} plus souvent`),
  c('defense', 'Le barrage', 1, 'Sol', 'defense', 0.5, 0.1, (n) => `Ses amenées échouent ${pc(n)} plus souvent`),
  c('contre', 'Contreur', 0, 'Frappe', 'contre', 0.6, 0.1, (n) => `Quand tu esquives tout : ${pc(n)} de chances de contrer`),
  c('garde', 'Garde haute', 1, 'Physique', 'garde', 1, 1, (n) => (n > 1 ? `À chaque round, ses ${n} premiers coups forts ne te font rien` : 'À chaque round, son premier coup fort ne te fait rien'), 3),

  c('relance', 'Séance de plus', 2, 'Camp', 'relances', 1, 1, (n) => `${n} relance${s(n)} de plus au camp`, 2),
  c('carres', 'Obsession', 2, 'Camp', 'carre', 6, 2, (n) => `Quatre dés pareils ou plus : +${n} points`),
  c('blesse', 'Bête blessée', 2, 'Physique', 'blesse', 0.35, 0.15, (n) => `Sous la moitié de ta vie : toutes tes stats +${pc(n)}`),
  c('chasseur', 'Chasseur de KO', 2, 'Frappe', 'knockdown', 2.5, 0.9, (n) => `Tu l’envoies au sol ${fois(n)} plus souvent`),
  c('serrure', 'Le serrurier', 0, 'Sol', 'serrure', 0.9, 1.8, (n) => `Soumission ratée : tu gardes la prise, et la suivante passe ${fois(n)} plus souvent`),
  c('recup', 'Bon soigneur', 1, 'Physique', 'soin', 12, 22, (n) => `Chaque round gagné : +${n} de vie et de souffle`),
  c('marteau', 'Le marteau', 1, 'Sol', 'marteau', 2.4, 0.9, (n) => `Tes frappes au sol font ${fois(n)} plus de dégâts`),
  c('coudes', 'Les coudes', 1, 'Frappe', 'coudes', 2.3, 0.9, (n) => `Contre la cage, tes coups font ${fois(n)} plus de dégâts`),
  c('fort', 'Tueur de géants', 2, 'Physique', 'fort', 0.07, 0.0175, (n) => `Contre plus fort que toi : toutes tes stats +${pc(n)}`),
  c('eclair', 'Amenée éclair', 2, 'Sol', 'eclair', 12, 9, (n) => `Ta première amenée passe toujours et fait ${n} dégâts`),
  c('souffle', 'Altitude', 2, 'Physique', 'altitude', 0.5, 0.15, (n) => `Dès le 2e round, il s’essouffle ${fr(n + 1)} fois plus vite`),
  c('mur', 'Le mur', 2, 'Physique', 'mur', 0.44, 0.075, (n) => `Tu encaisses ${pc(n)} de dégâts en moins`),
  c('boa', 'Le boa', 1, 'Sol', 'boa', 0.55, 0.1, (n) => `Soumission ratée : ${pc(n)} de chances d’en tenter une autre aussitôt`),
  c('interets', 'Le placement', 2, 'Affaires', 'interets', 0.06, 0.015, (n) => `Après chaque combat : +${pc(n)} de ton argent, deux bourses au plus`),
  c('manager', 'Le manager', 2, 'Affaires', 'parAffaires', 0.035, 0.01, (n) => `Toutes tes stats +${pc(n)} par carte Affaires de ton deck`),

  c('frappeur', 'Le frappeur', 3, 'Frappe', 'parFrappe', 0.057, 0.014, (n) => `Toutes tes stats +${pc(n)} par carte Frappe de ton deck`),
  c('grappleur', 'Le grappleur', 3, 'Sol', 'parSol', 0.057, 0.014, (n) => `Toutes tes stats +${pc(n)} par carte Sol de ton deck`),
  c('forteresse', 'La forteresse', 3, 'Physique', 'parPhysique', 0.057, 0.014, (n) => `Toutes tes stats +${pc(n)} par carte Physique de ton deck`),
  c('programme', 'Le programme', 3, 'Camp', 'parCamp', 0.057, 0.014, (n) => `Toutes tes stats +${pc(n)} par carte Camp de ton deck`),
  c('gros', 'Le spécialiste', 3, 'Camp', 'gros', 0.25, 0.06, (n) => `Ton plus gros groupe de dés rapporte +${pc(n)}`),
  c('varie', 'Touche-à-tout', 3, 'Camp', 'varie', 1, 1, (n) => `Chaque dé sans pareil : +${n} point${s(n)}`, 2),
  c('miroir', 'Le miroir', 3, 'Camp', 'second', 1, 0.38, (n) => `Ton deuxième plus gros groupe de dés rapporte aussi +${pc(n)}`),
  c('serie', 'La série', 3, 'Physique', 'serie', 0.025, 0.0065, (n) => `Toutes tes stats +${pc(n)} par victoire d’affilée, ${SERIE_MAX} au plus`),
  c('titre', 'Soir de gala', 3, 'Physique', 'titre', 0.2, 0.045, (n) => `Combat de ceinture : toutes tes stats +${pc(n)}`),
  c('coach', 'Coach principal', 3, 'Camp', 'coach', 1, 1, (n) => `Tes entraîneurs comptent ${n} niveau${n > 1 ? 'x' : ''} de plus`, 3),
  c('foudre', 'La foudre', 1, 'Frappe', 'foudre', 36, 16, (n) => `Chaque round, ton premier coup de poing fort l’envoie au sol : ${n} dégâts de plus`),
  c('miracle', 'Miraculé', 2, 'Physique', 'miracle', 50, 12, (n) => `Une fois par combat, au lieu de perdre, tu repars avec ${n} de vie et de souffle, et ${pc(n / 400)} de force en plus`),

  c('sixieme', 'Dé en plus', 4, 'Camp', 'des', 1, 1, (n) => `${n} dé${s(n)} de plus au camp`, 2),
  c('vitrine', 'La vitrine', 4, 'Affaires', 'parHaut', 0.07, 0.0125, (n) => `Toutes tes stats +${pc(n)} par carte Épique ou mieux de ton deck, elle comprise`),
  c('atelier', 'L’atelier', 4, 'Camp', 'parNiv', 0.01, 0.0025, (n) => `Toutes tes stats +${pc(n)} par niveau de tes cartes, tous niveaux ajoutés`),
  c('chaine', 'Réaction en chaîne', 4, 'Physique', 'chaine', 0.008, 0.002, (n) => `Chaque carte qui se déclenche : toutes tes stats +${pc(n)} jusqu’à la fin du combat, ${CHAINE_MAX} fois au plus`),
  c('jackpot', 'Le jackpot', 4, 'Affaires', 'jackpot', 2, 1, (n) => `Cinq dés pareils ou plus au camp : bourse ×${n + 1}`),

  c('septieme', 'Dé pipé', 5, 'Camp', 'pipe', 1, 1, (n) => `À chaque relance, ${n > 1 ? `${n} dés rejoignent` : 'un dé rejoint'} ton plus gros groupe`, 2),
  c('joker', 'Le joker', 5, 'Camp', 'joker', 1, 1, (n) => `Ton plus gros groupe compte ${n} dé${s(n)} de plus`, 2),
  c('roi', 'Roi du camp', 5, 'Camp', 'points', 0.18, 0.055, (n) => `Tous les points du camp +${pc(n)}`),
  c('limite', 'Hors limites', 5, 'Frappe', 'limite', 0.02, 0.005, (n) => `Toutes tes stats +${pc(n)} par victoire avant la limite, ${LIMITE_MAX} au plus`),
  c('legende', 'Légende vivante', 5, 'Physique', 'ceintures', 0.06, 0.015, (n) => `Toutes tes stats +${pc(n)} par ceinture gagnée`),
  c('immortel', 'Immortel', 5, 'Physique', 'vies', 0.5, 0.15, (n) => `Toutes tes stats +${pc(n * VIES_FORCE)}, et ${VIES_IMMORTEL} fois par combat, au lieu de perdre, tu te relèves : encore +${pc(n)}`),
  c('machine', 'La machine', 5, 'Physique', 'echo', 0.5, 0.1, (n) => `Tes cartes qui font mal ou qui soignent : ${pc(n)} de chances d’agir une fois de plus, et encore, ${ECHO_MAX} fois au plus`),

  c('huitieme', 'Huit faces', 6, 'Camp', 'huit', 2, 1, (n) => `À chaque camp, toutes tes stats +${n} point${s(n)}`, 2),
  c('clan', 'Le clan', 6, 'Physique', 'clan', 0.08, 0.02, (n) => `Toutes tes stats +${pc(n)} par carte de ton deck, elle comprise`),
  c('eternel', 'L’éternel', 6, 'Physique', 'eternel', 0.4, 0.1, (n) => `Toutes tes stats +${pc(n)}, et l’âge ne t’en prend plus que la moitié`),
] as Modele[]).sort((a, b) => a.rar - b.rar);
const PAR_ID = new Map(MODELES.map((m) => [m.id, m]));
export const modele = (id: string): Modele => PAR_ID.get(id)!;
export const valeur = (k: Carte): number => { const m = modele(k.id); return Math.round((m.v + m.pas * (k.niv - 1)) * 1e4) / 1e4; };
/** La phrase d'une carte. Un signe ne se retrouve jamais seul au début d'une ligne. */
export const texteCarte = (k: Carte): string => modele(k.id).texte(valeur(k)).replace(/ ([:%])/g, '\u00a0$1');
export const pleine = (k: Carte): boolean => k.niv >= modele(k.id).max;

export function effets(cartes: readonly Carte[]): Effets {
  const e = sansEffet();
  for (const k of cartes) e[modele(k.id).cle] += valeur(k);
  // Une carte de famille compte toutes ses sœurs, elle comprise : le bonus est réglé une fois pour toutes ici.
  const n = (f: Famille): number => cartes.filter((k) => modele(k.id).fam === f).length;
  e.parFrappe *= n('Frappe');
  e.parSol *= n('Sol');
  e.parPhysique *= n('Physique');
  e.parCamp *= n('Camp');
  e.parAffaires *= n('Affaires');
  e.parHaut *= cartes.filter((k) => modele(k.id).rar >= 3).length;
  e.parNiv *= cartes.reduce((t, k) => t + k.niv, 0);
  e.clan *= cartes.length;
  return e;
}
/** Tout ce que le deck donne à toutes les statistiques, sans rien demander au combat. */
export const bonusDeck = (e: Effets): number => e.parFrappe + e.parSol + e.parPhysique + e.parCamp + e.parAffaires + e.parHaut + e.parNiv + e.clan + e.eternel + VIES_FORCE * e.vies;

/** Poids de chaque rareté autour d'une `qualite` (0 commune à 6 panthéon). `min` coupe les raretés du dessous. */
export function poidsRarete(qualite: number, min: Rarete = 0): number[] {
  return RARETES.map((_, i) => (i < min ? 0 : Math.exp(i > qualite ? -(i - qualite) * 1.3 : -(qualite - i) * 0.7)));
}
/** Tire `n` cartes différentes, de familles différentes tant qu'il en reste : un choix, pas trois fois la même idée. Une carte au niveau maximum ne sort plus. */
export function tirerCartes(h: Hasard, n: number, poids: readonly number[], possedees: readonly Carte[], fam?: Famille): string[] {
  const pleines = new Set(possedees.filter(pleine).map((k) => k.id)), pris: string[] = [];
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
