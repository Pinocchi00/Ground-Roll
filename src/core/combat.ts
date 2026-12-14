import { CARDIO, CLINCH, ESQUIVE, JAMBES, LUTTE, MENTON, moyenne, POINGS, SOL, type Stats } from './donnees.ts';
import { COMBO, VIES_IMMORTEL, ROC_MAX, type Cle, type Effets } from './cartes.ts';
import { choisir, entier, entre, tirer, tirerPoids, type Hasard } from './rng.ts';

/** Un côté du combat : 0 toi, 1 l'adversaire. */
export type Cote = 0 | 1;
/** `ouverture` : les cartes qui jouent dès l'entrée dans la cage, et ce que chacune donne. L'écran les montre, le calcul les a déjà. */
export interface Combattant { stats: Stats; effets: Effets; ouverture?: readonly Declic[] }
/** Une carte qui vient d'agir, et ce qu'elle a fait, en deux mots. */
export interface Declic { cle: Cle; mot: string }
export type Position = 'debout' | 'cage' | 'sol';
export type Methode = 'KO' | 'TKO' | 'Soumission' | 'Décision unanime' | 'Décision partagée';

/** `declics` : les cartes qui ont joué dans ce fait, celles du joueur seulement ; l'adversaire n'en a pas. */
interface Base { sec: number; vie: [number, number]; souffle: [number, number]; declics?: Declic[] }
/** Le déroulé : chaque fait que l'écran doit montrer, dans l'ordre. Rien ne se décide ailleurs. */
export type Fait = Base & (
  | { t: 'round'; n: number }
  /** Un enchaînement : `lances` coups partent, `touches` arrivent. */
  | { t: 'coup'; q: Cote; nom: string; pos: Position; lances: number; touches: number; fort: boolean }
  | { t: 'knockdown'; q: Cote; nom: string }
  | { t: 'ralenti'; q: Cote }
  /** Les jambes ne portent plus : il tombe, q est au-dessus. */
  | { t: 'fauche'; q: Cote }
  | { t: 'cage'; q: Cote; ok: boolean }
  | { t: 'sortie'; q: Cote }
  | { t: 'amenee'; q: Cote; ok: boolean }
  | { t: 'renverse'; q: Cote }
  | { t: 'releve'; q: Cote }
  | { t: 'soumission'; q: Cote; nom: string; serre: number; ok: boolean }
  | { t: 'miracle'; q: Cote }
  /** `points` : la note du round, celle de la majorité des juges. */
  | { t: 'cloche'; n: number; points: [number, number] }
  | { t: 'fin'; q: Cote; methode: Methode; detail: string; n: number }
);
export interface Chiffres { lances: number; touches: number; knockdowns: number; tentees: number; amenees: number; soumissions: number; controle: number }
export interface Resultat {
  vainqueur: Cote; methode: Methode; detail: string; round: number; sec: number;
  chiffres: [Chiffres, Chiffres]; faits: Fait[];
  /** Les notes de chaque round terminé, pour chacun des trois juges. */
  juges: [number, number][][];
}

const COUPS = {
  poings: ['Jab', 'Direct', 'Crochet', 'Uppercut'],
  jambes: ['Low kick', 'Middle kick', 'High kick'],
  cage: ['Genou', 'Coude', 'Crochet court'],
  sol: ['Frappes au sol', 'Coudes au sol', 'Marteau'],
} as const;
const PRISES = ['Étranglement arrière', 'Guillotine', 'Clé de bras', 'Triangle', 'Kimura', 'Clé de cheville', 'Anaconda', 'Clé de genou'] as const;

/** 1 : chaque statistique compte telle quelle. 0 : seul le niveau compte. */
const RELIEF = 0.6;
/** Échanges par round, et leur durée à l'horloge. */
export const TEMPS_PAR_ROUND = 9;
/** Ce que fait un coup qui touche, selon l'endroit ; au-delà de FORT, c'est un coup fort. */
const DEGATS = { poings: 7.4, jambes: 9.2, cage: 6.8, sol: 7.6 } as const;
const FORT = 19;
/** Tous les combien d'usure ses jambes lâchent. */
const LACHE = 0.12;
const ROUND_SEC = 300;
/** Ce que chaque carte a fait de tout le combat : combien de fois, et le total quand il s'additionne. */
export function bilanDeclics(faits: readonly Fait[]): { cle: Cle; fois: number; mot: string }[] {
  const l = new Map<Cle, { fois: number; mot: string; n: number }>();
  for (const { cle, mot } of faits.flatMap((f) => f.declics ?? [])) {
    const x = l.get(cle) ?? { fois: 0, mot, n: 0 }, m = /^([−+])(\d+)( vie)?$/.exec(mot);
    x.fois++;
    if (m) { x.n += Number(m[2]); x.mot = `${m[1]}${x.n}${m[3] ?? ''}`; } else x.mot = mot;
    l.set(cle, x);
  }
  return [...l].map(([cle, { fois, mot }]) => ({ cle, fois, mot }));
}
/** Un multiplicateur, en deux signes. */
const par = (x: number): string => `×${(Math.round(10 * (1 + x)) / 10).toLocaleString('fr-FR')}`;
/** Les cartes qui poussent vers une façon de combattre : poings, jambes, cage, sol, soumission. Un deck se voit dans la cage. */
const VOIES: readonly (readonly Cle[])[] = [['lourde', 'unedeux', 'foudre', 'knockdown'], ['tibias', 'jambes', 'faucheur'], ['genou', 'corps', 'coudes'], ['slam', 'eclair', 'bulldozer', 'toile', 'marteau', 'colle', 'etau', 'serrure', 'apnee', 'boa'], ['etau', 'serrure', 'apnee', 'boa']];
const GOUT = 0.45;
/** En dessous, il manque de souffle : « Apnée » s'en sert. */
const ESSOUFFLE = 0.8;
const autre = (q: Cote): Cote => (q ? 0 : 1);
const borne = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x));
/** L'écart entre deux valeurs, en proportion : dix pour cent comptent autant au niveau 30 qu'au niveau 130. */
const ecart = (x: number, y: number): number => (x - y) / (x + y);

/** `noter` : faux pour simuler vite, sans écrire le déroulé. */
export function combattre(h: Hasard, a: Combattant, b: Combattant, rounds: number, noter = true): Resultat {
  const C = [a, b] as const;
  // Une statistique très au-dessus du reste aide de moins en moins : on ne gagne pas tout avec une seule arme, et le niveau dit la vérité.
  const S = C.map(({ stats }) => { const m = moyenne(stats); return stats.map((x) => m * (x / m) ** RELIEF); });
  const vie: [number, number] = [100, 100], souffle: [number, number] = [1, 1], usure = [0, 0], dernier = [-1, -1], lecture = [0, 0], miracles = C.map((c) => c.effets.miracle > 0), immortels = C.map((c) => (c.effets.vies ? VIES_IMMORTEL : 0)), eclair = [true, true];
  // Ce que les cartes retiennent d'un moment à l'autre.
  const poings = [0, 0], charge = [false, false], rage = [0, 0], foudre = [true, true], rates = [0, 0], gardes = [0, 0], dit = new Set<Cle>();
  const gout = C.map(({ effets: e }) => VOIES.map((l) => 1 + GOUT * Math.min(4, l.filter((c) => e[c]).length)));
  let declics: Declic[] = [...(a.ouverture ?? [])];
  const chiffres = [0, 1].map(() => ({ lances: 0, touches: 0, knockdowns: 0, tentees: 0, amenees: 0, soumissions: 0, controle: 0 })) as [Chiffres, Chiffres];
  const faits: Fait[] = [], juges: [number, number][][] = [];
  let pos: Position = 'debout', dessus: Cote = 0, round = 1, sec = 0, prise = false;
  let marque: [number, number] = [0, 0];
  let fini: Resultat | null = null;

  /** Valeur d'une statistique à cet instant : les cartes, l'élan du round, puis la fatigue. */
  const st = (q: Cote, i: number): number => {
    const e = C[q].effets;
    const elan = e.tout + rage[q] + (round === 1 ? e.debut : 0) + (round === rounds ? e.fin : 0) + (vie[q] < 50 ? e.blesse : 0);
    // La racine resserre les écarts : dix pour cent de niveau en plus donnent l'avantage, pas la victoire.
    return Math.sqrt(S[q][i] * (1 + elan)) * (i === MENTON ? 1 : 0.6 + 0.4 * souffle[q]) * (i === ESQUIVE ? 1 - 0.8 * usure[q] : 1) * (i <= SOL ? 1 - 0.03 * lecture[q] : 1);
  };
  type Sans<T> = T extends unknown ? Omit<T, 'sec' | 'vie' | 'souffle'> : never;
  const dire = (f: Sans<Fait>): void => {
    if (noter) faits.push({ ...f, sec: Math.round(sec), vie: [Math.max(0, vie[0]) / 100, Math.max(0, vie[1]) / 100], souffle: [souffle[0], souffle[1]], ...(declics.length ? { declics } : {}) } as Fait);
    declics = [];
  };
  /** Une carte joue : elle s'allumera avec le prochain fait. `parRound` : une règle qui dure ne se montre qu'une fois par round. */
  const clic = (q: Cote, cle: Cle, mot: string, parRound = false): void => {
    if (!noter || q || !C[q].effets[cle] || (parRound && dit.has(cle))) return;
    if (parRound) dit.add(cle);
    declics.push({ cle, mot });
  };
  /** « La machine » : une carte qui fait mal ou qui soigne agit parfois deux fois. */
  const fois = (q: Cote): number => { const x = C[q].effets.echo; if (!x || tirer(h) >= x) return 1; clic(q, 'echo', '×2'); return 2; };
  const soigner = (q: Cote, cle: Cle, n: number): void => { const x = n * fois(q); vie[q] = Math.min(100, vie[q] + x); souffle[q] = Math.min(1, souffle[q] + x / 130); clic(q, cle, `+${Math.round(x)} vie`); };
  const blesser = (q: Cote, cle: Cle, n: number): void => { const x = n * fois(q); vie[autre(q)] -= x; marque[q] += x; clic(q, cle, `−${Math.round(x)}`); };
  const fatiguer = (q: Cote, n: number): void => {
    const c = st(q, CARDIO), d = st(autre(q), CARDIO);
    souffle[q] = borne(souffle[q] - 1.8 * n * (2 * d / (c + d)) ** 1.5 * (1 - Math.min(0.7, C[q].effets.souffle)) * (round > 1 ? 1 + C[autre(q)].effets.altitude : 1), 0, 1);
  };
  const finir = (q: Cote, methode: Methode, detail: string): void => {
    dire({ t: 'fin', q, methode, detail, n: round });
    fini = { vainqueur: q, methode, detail, round, sec: Math.round(sec), chiffres, faits, juges };
  };
  /** Vrai si le combattant q ne s'en relève pas. Un miraculé ou un immortel, lui, est de nouveau debout. */
  const tombe = (q: Cote): boolean => {
    if (miracles[q]) {
      miracles[q] = false;
      const m = C[q].effets.miracle;
      vie[q] = Math.max(vie[q], m);
      souffle[q] = Math.max(souffle[q], m / 100);
      clic(q, 'miracle', 'Debout !');
      pos = 'debout';
      dire({ t: 'miracle', q });
      return false;
    }
    if (immortels[q] > 0) {
      immortels[q]--;
      vie[q] = Math.max(vie[q], 30);
      rage[q] += C[q].effets.vies;
      clic(q, 'vies', 'Debout !');
      pos = 'debout';
      dire({ t: 'miracle', q });
      return false;
    }
    return true;
  };

  type Genre = 'poings' | 'jambes' | 'cage' | 'sol';
  function frapper(q: Cote, genre: Genre, contre = false, suite = 0): void {
    const d = autre(q), e = C[q].effets;
    const force = st(q, { poings: POINGS, jambes: JAMBES, cage: CLINCH, sol: SOL }[genre]);
    // Debout on esquive ; contre la cage et au sol, il n'y a pas la place : on se protège.
    const garde = genre === 'cage' ? 0.5 * st(d, CLINCH) + 0.5 * st(d, ESQUIVE) : genre === 'sol' ? 0.5 * st(d, SOL) + 0.5 * st(d, LUTTE) : st(d, ESQUIVE);
    const nom = genre === 'jambes' ? COUPS.jambes[tirerPoids(h, [5, 3, 1.3])] : choisir(h, COUPS[genre]), haut = nom === 'High kick';
    const lances = haut ? 1 : { poings: 2, jambes: 1, cage: 2, sol: 2 }[genre] + entier(h, { poings: 4, jambes: 3, cage: 3, sol: 4 }[genre]);
    const p = borne({ poings: 0.4, jambes: 0.46, cage: 0.5, sol: 0.5 }[genre] * (haut ? 0.6 : 1) + 1.15 * ecart(force, garde), 0.1, 0.82);
    let touches = 0;
    for (let i = 0; i < lances; i++) if (tirer(h) < p) touches++;
    // Ce qu'une carte offre en plus ne coûte pas de souffle ; au sol, le poids fait la moitié du travail.
    if (!contre) fatiguer(q, (0.008 + 0.0065 * lances) * (genre === 'sol' ? 0.6 : 1));
    chiffres[q].lances += lances;
    chiffres[q].touches += touches;
    if (!touches) {
      if (genre === 'jambes' && e.tibias) blesser(q, 'tibias', e.tibias);
      if (pos === 'debout') { const x = C[d].effets; if (x.esquive) soigner(d, 'esquive', x.esquive); if (x.pivot) charge[d] = true; }
      dire({ t: 'coup', q, nom, pos, lances, touches, fort: false });
      if (vie[d] <= 0) { if (tombe(d)) finir(q, 'TKO', nom); return; }
      if (!contre && pos === 'debout' && tirer(h) < C[d].effets.contre) { clic(d, 'contre', 'Contre !'); frapper(d, 'poings', true); }
      return;
    }
    const menton = st(d, MENTON), rapport = force / menton;
    let degats = 0;
    for (let i = 0; i < touches; i++) degats += entre(h, 0.6, 1.4);
    degats *= DEGATS[genre] * (haut ? 2.6 : 1) * rapport ** 1.3 * (1 - Math.min(0.6, C[d].effets.mur)) * (genre === 'sol' ? 1 + e.marteau : genre === 'cage' ? 1 + e.coudes : 1);
    if (genre === 'sol') clic(q, 'marteau', par(e.marteau));
    if (genre === 'cage') clic(q, 'coudes', par(e.coudes));
    clic(d, 'mur', `−${Math.round(100 * C[d].effets.mur)} %`, true);
    if (charge[q]) { charge[q] = false; degats *= 1 + e.pivot; clic(q, 'pivot', `+${Math.round(100 * e.pivot)} %`); }
    const fort = degats > FORT;
    // Ses coups forts : la garde en efface, le cou en amortit, le roc s'en nourrit.
    if (fort) {
      const x = C[d].effets;
      if (gardes[d] < x.garde) { gardes[d]++; degats = 0; clic(d, 'garde', 'Bloqué'); }
      else if (x.cou) { degats *= 1 - x.cou; clic(d, 'cou', `−${Math.round(100 * x.cou)} %`); }
      if (degats && x.roc && rage[d] < ROC_MAX * x.roc - 1e-9) { rage[d] += x.roc; clic(d, 'roc', `+${Math.round(100 * rage[d])} %`); }
    }
    if (genre === 'cage' && e.corps) { souffle[d] = Math.max(0, souffle[d] - e.corps); clic(q, 'corps', 'Souffle'); }
    const avant = vie[d], avantUsure = usure[d];
    vie[d] -= degats;
    marque[q] += degats;
    if (genre === 'poings' && e.lourde) { const n = Math.floor((poings[q] + touches) / COMBO) - Math.floor(poings[q] / COMBO); if (n) blesser(q, 'lourde', n * e.lourde); }
    if (genre === 'poings') poings[q] += touches;
    const eclat = genre === 'poings' && fort && degats > 0 && e.foudre > 0 && foudre[q];
    if (eclat) { foudre[q] = false; blesser(q, 'foudre', e.foudre); }
    if (genre === 'jambes') clic(q, 'jambes', 'Jambes', true);
    if (genre === 'jambes') usure[d] = Math.min(0.5, usure[d] + touches * 0.03 * Math.min(1.8, rapport) * (1 + e.jambes));
    const pKo = { poings: 0.024, jambes: 0.006, cage: 0.012, sol: 0.004 }[genre] * touches * (haut ? 20 : 1) * rapport ** 2.6 * (1 + e.knockdown) * (1 + 1.3 * (1 - Math.max(0, avant) / 100));
    const ko = eclat || (degats > 0 && tirer(h) < Math.min(0.4, pKo));
    if (ko) clic(q, 'knockdown', par(e.knockdown));
    dire({ t: 'coup', q, nom, pos, lances, touches, fort: ko || degats > FORT });
    if (Math.floor(usure[d] / LACHE) > Math.floor(avantUsure / LACHE) && !ko && vie[d] > 0) {
      if (avantUsure < LACHE) dire({ t: 'ralenti', q: d });
      if (e.faucheur && pos === 'debout') { blesser(q, 'faucheur', e.faucheur); pos = 'sol'; dessus = q; prise = false; dire({ t: 'fauche', q }); }
    }
    if (ko) {
      vie[d] -= 10;
      marque[q] += 8;
      chiffres[q].knockdowns += 1;
      // Le KO net : plus il est touché, moins il se relève. La foudre, elle, laisse toujours une suite au combat.
      if (!eclat && tirer(h) < (0.25 + 0.5 * (1 - Math.max(0, vie[d]) / 100)) * (1 + e.knockdown / 2)) {
        // Un miraculé vient de se remettre debout : il n'y est pas cloué.
        if (tombe(d)) { vie[d] = 0; finir(q, 'KO', nom); }
        return;
      }
      if (vie[d] > 0) {
        dire({ t: 'knockdown', q, nom });
        pos = 'sol'; dessus = q; prise = false;
        return;
      }
    }
    if (vie[d] <= 0) { if (tombe(d)) finir(q, 'TKO', nom); return; }
    if (genre === 'poings' && pos === 'debout' && touches >= 2 && e.unedeux && suite < 2 && tirer(h) < e.unedeux) { clic(q, 'unedeux', 'Encore !'); frapper(q, 'poings', true, suite + 1); }
  }

  function amener(q: Cote, bonus: number, encore = 2): void {
    const d = autre(q), e = C[q].effets;
    const premiere = eclair[q] && e.eclair > 0;
    eclair[q] = false;
    if (encore === 2) fatiguer(q, 0.035);
    chiffres[q].tentees += 1;
    const ok = premiere || tirer(h) < borne((0.46 + bonus + 1.4 * ecart(st(q, LUTTE), 0.85 * st(d, LUTTE) + 0.15 * st(d, ESQUIVE))) * (1 - Math.min(0.85, C[d].effets.defense)), 0.05, 0.9);
    if (ok) { pos = 'sol'; dessus = q; prise = false; marque[q] += 4; chiffres[q].amenees += 1; fatiguer(d, 0.02); }
    if (ok && premiere) blesser(q, 'eclair', e.eclair);
    if (ok && e.slam) blesser(q, 'slam', e.slam);
    if (!ok) clic(d, 'defense', 'Bloqué');
    dire({ t: 'amenee', q, ok });
    if (vie[d] <= 0) { if (tombe(d)) finir(q, 'TKO', 'Projection'); return; }
    if (!ok && encore && e.bulldozer && tirer(h) < e.bulldozer) { clic(q, 'bulldozer', 'Encore !'); amener(q, bonus, encore - 1); }
  }

  /** Une seule tentative par passage au sol ; ratée, elle ouvre souvent la sortie. */
  function soumettre(q: Cote, suite = 0): void {
    const d = autre(q), e = C[q].effets, court = souffle[d] < ESSOUFFLE;
    prise = true;
    if (!suite) fatiguer(q, 0.035);
    if (rates[q]) clic(q, 'serrure', par(e.serrure * rates[q]));
    if (court) clic(q, 'apnee', par(e.apnee));
    const p = Math.min(0.75, 0.25 * Math.exp(3 * ecart(st(q, SOL), 0.75 * st(d, SOL) + 0.25 * st(d, LUTTE))) * (1 + e.serrure * rates[q]) * (court ? 1 + e.apnee : 1) * (1 + 0.9 * (1 - Math.max(0, vie[d]) / 100)) * (1 + 0.5 * (1 - souffle[d])));
    const ok = tirer(h) < p, nom = choisir(h, PRISES);
    marque[q] += 1.5;
    chiffres[q].soumissions += 1;
    // L'étau fait mal dès que la prise cède, sans finir un combat à lui seul.
    if (!ok && e.etau && vie[d] > 1) { blesser(q, 'etau', Math.min(e.etau, vie[d] - 1)); vie[d] = Math.max(1, vie[d]); }
    // « serre » ne sert qu'à l'image : jusqu'où la prise se referme avant de céder ou de faire taper.
    dire({ t: 'soumission', q, nom, serre: ok ? 1 : Math.min(0.93, 0.45 + entre(h, 0, 0.5)), ok });
    if (ok) { if (tombe(d)) finir(q, 'Soumission', nom); return; }
    rates[q]++;
    // Le serrurier ne lâche pas : tant qu'il tient l'autre au sol, il peut recommencer.
    if (e.serrure) prise = false;
    if (suite < 2 && e.boa && tirer(h) < e.boa) { clic(q, 'boa', 'Encore !'); soumettre(q, suite + 1); return; }
    if (!e.serrure && tirer(h) < 0.5) { pos = 'debout'; dire({ t: 'releve', q: d }); }
  }

  function temps(): void {
    if (pos === 'debout') {
      // Le plus frais prend l'initiative.
      const q: Cote = tirer(h) < borne(0.5 + 0.6 * (souffle[0] - souffle[1]) - 0.5 * (usure[0] - usure[1]), 0.2, 0.8) ? 0 : 1, d = autre(q);
      const moi = (st(q, POINGS) + st(q, JAMBES) + st(q, CLINCH) + st(q, LUTTE) + st(q, SOL)) / 5;
      // Chacun va vers ce qu'il fait de mieux, en regardant aussi où l'autre est faible.
      const envie = (x: number, y: number): number => Math.max(0.2, x / moi + ecart(x, y)) ** 3.5;
      const auSol = 0.65 * st(q, LUTTE) + 0.35 * st(q, SOL), sonSol = 0.65 * st(d, LUTTE) + 0.35 * st(d, SOL);
      const k = tirerPoids(h, [envie(st(q, POINGS), st(d, ESQUIVE)) * 1.35 * gout[q][0], envie(st(q, JAMBES), st(d, ESQUIVE)) * gout[q][1], envie(st(q, CLINCH), st(d, CLINCH)) * 0.6 * gout[q][2], envie(auSol, sonSol) * 0.85 * gout[q][3]]);
      // Toujours la même arme : l'autre la lit, et elle porte de moins en moins.
      lecture[q] = k === dernier[q] ? Math.min(6, lecture[q] + 1) : Math.max(0, lecture[q] - 3);
      dernier[q] = k;
      if (k === 0) frapper(q, 'poings');
      else if (k === 1) frapper(q, 'jambes');
      else if (k === 3) amener(q, 0);
      else {
        const ok = tirer(h) < borne(0.55 + 1.2 * ecart(st(q, CLINCH), 0.7 * st(d, CLINCH) + 0.3 * st(d, ESQUIVE)), 0.1, 0.92);
        fatiguer(q, 0.015);
        if (ok) { pos = 'cage'; dessus = q; marque[q] += 1; if (C[q].effets.genou) blesser(q, 'genou', C[q].effets.genou); }
        dire({ t: 'cage', q, ok });
        if (vie[d] <= 0 && tombe(d)) finir(q, 'TKO', 'Genou');
      }
      return;
    }
    const q = dessus, d = autre(q), e = C[q].effets;
    chiffres[q].controle += ROUND_SEC / TEMPS_PAR_ROUND;
    marque[q] += 1;
    fatiguer(d, 0.016 * (pos === 'sol' ? 1 + e.toile : 1));
    if (pos === 'sol') clic(q, 'toile', 'Souffle', true);
    if (pos === 'cage') {
      if (tirer(h) < borne(0.3 + 1.5 * ecart(0.7 * st(d, CLINCH) + 0.3 * st(d, CARDIO), st(q, CLINCH)), 0.08, 0.75)) { pos = 'debout'; dire({ t: 'sortie', q: d }); return; }
      if (tirer(h) < borne(0.22 + 0.8 * ecart(st(q, LUTTE), st(q, CLINCH)), 0.03, 0.5)) amener(q, 0.07);
      else frapper(q, 'cage');
      return;
    }
    const leve = borne(0.22 + 1.4 * ecart(0.75 * st(d, LUTTE) + 0.25 * st(d, CARDIO), 0.6 * st(q, LUTTE) + 0.4 * st(q, SOL)), 0.07, 0.7) * (1 + C[d].effets.releve) * (1 - C[q].effets.colle);
    if (tirer(h) < leve) { pos = 'debout'; clic(d, 'releve', 'Debout !'); dire({ t: 'releve', q: d }); return; }
    clic(q, 'colle', 'Coincé', true);
    // Celui du dessous renverse, ou tente une prise, s'il est bon au sol.
    if (tirer(h) < borne(0.05 + 0.5 * ecart(st(d, SOL), st(q, SOL)), 0.01, 0.2)) { dessus = d; prise = false; marque[d] += 2; dire({ t: 'renverse', q: d }); return; }
    if (!prise && tirer(h) < borne(0.04 + 0.5 * ecart(st(d, SOL), st(q, SOL)), 0, 0.18)) { soumettre(d); return; }
    if (!prise && tirer(h) < borne((0.3 + 0.7 * ecart(st(q, SOL), st(d, SOL))) * gout[q][4] * (souffle[d] < ESSOUFFLE ? 1 + e.apnee : 1), 0.06, 0.8)) soumettre(q);
    else frapper(q, 'sol');
  }

  for (round = 1; round <= rounds && !fini; round++) {
    pos = 'debout';
    sec = 0;
    marque = [0, 0];
    gardes.fill(0);
    dit.clear();
    for (const q of [0, 1] as const) {
      const e = C[q].effets;
      if (round === 1) clic(q, 'debut', `+${Math.round(100 * e.debut)} %`);
      if (round === rounds) clic(q, 'fin', `+${Math.round(100 * e.fin)} %`);
      if (round === 2) { clic(q, 'altitude', 'Souffle'); clic(q, 'souffle', 'Souffle'); }
    }
    dire({ t: 'round', n: round });
    for (let i = 0; i < TEMPS_PAR_ROUND && !fini; i++) {
      sec = ((i + entre(h, 0.2, 0.9)) / TEMPS_PAR_ROUND) * ROUND_SEC;
      if (vie[0] < 50) clic(0, 'blesse', `+${Math.round(100 * C[0].effets.blesse)} %`, true);
      temps();
    }
    if (fini) break;
    sec = ROUND_SEC;
    const avant = [0, 1, 2].map((j) => juges.reduce((s, r) => s + r[j][0] - r[j][1], 0));
    // Chaque juge note le round 10-9 pour celui qui a fait le plus mal, 10-8 s'il a dominé. Seuls les rounds serrés les divisent.
    juges.push([0, 1, 2].map((j): [number, number] => {
      const x = marque[0] + entre(h, -5, 5), y = marque[1] + entre(h, -5, 5), gagne = x >= y;
      let large = Math.max(x, y) > 40 && Math.max(x, y) > 2.6 * Math.max(1, Math.min(x, y));
      // Pas de match nul : au dernier round, un juge dont le total tomberait à égalité tranche en changeant d'un point.
      if (round === rounds && avant[j] + (gagne ? 1 : -1) * (large ? 2 : 1) === 0) large = !large;
      return gagne ? [10, large ? 8 : 9] : [large ? 8 : 9, 10];
    }));
    const notes = juges[juges.length - 1], pour0 = notes.filter((n) => n[0] > n[1]).length >= 2;
    dire({ t: 'cloche', n: round, points: notes.find((n) => n[0] > n[1] === pour0)! });
    if (round === rounds) {
      const voix = [0, 1, 2].map((j): Cote => (juges.reduce((s, r) => s + r[j][0] - r[j][1], 0) > 0 ? 0 : 1)), q: Cote = voix.filter((x) => x === 0).length >= 2 ? 0 : 1;
      finir(q, voix.every((x) => x === q) ? 'Décision unanime' : 'Décision partagée', `${rounds} rounds`);
      break;
    }
    for (const q of [0, 1] as const) {
      const e = C[q].effets;
      souffle[q] = Math.min(1, souffle[q] + 0.16);
      vie[q] = Math.min(100, vie[q] + 4);
      if (e.glace) soigner(q, 'glace', e.glace);
      if (e.soin && pour0 === !q) soigner(q, 'soin', e.soin);
      usure[q] *= 0.85;
    }
  }
  return fini!;
}

/** Où en est le combat après un fait : la position, et qui la domine. L'écran suit le déroulé avec cette seule règle. */
export function suivre(f: Fait, pos: Position, dessus: Cote): [Position, Cote] {
  if ((f.t === 'amenee' && f.ok) || f.t === 'fauche' || f.t === 'knockdown' || f.t === 'renverse') return ['sol', f.q];
  if (f.t === 'cage' && f.ok) return ['cage', f.q];
  if (f.t === 'round' || f.t === 'releve' || f.t === 'sortie' || f.t === 'cloche' || f.t === 'miracle') return ['debout', dessus];
  return [pos, dessus];
}

/** Part de victoires sur `n` combats simulés, avec un hasard à part : regarder ses chances ne change pas le combat. */
export function chances(a: Combattant, b: Combattant, rounds: number, n = 300): number {
  const suite = chancesParMorceaux(a, b, rounds, n);
  let r = suite.next();
  while (!r.done) r = suite.next();
  return r.value;
}
/** Le même calcul, qui rend la main tous les quatre combats : l'écran ne gèle jamais. */
export function* chancesParMorceaux(a: Combattant, b: Combattant, rounds: number, n = 300): Generator<undefined, number> {
  const h = { s: 12345 };
  let v = 0;
  for (let i = 0; i < n; i++) {
    if (i && i % 4 === 0) yield;
    if (combattre(h, a, b, rounds, false).vainqueur === 0) v++;
  }
  return v / n;
}
