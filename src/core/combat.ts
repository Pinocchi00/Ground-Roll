import { CARDIO, CLINCH, ESQUIVE, JAMBES, LUTTE, MENTON, POINGS, SOL, type Regle, type Stats } from './donnees.ts';
import type { Effets } from './cartes.ts';
import { choisir, entre, tirer, tirerPoids, type Hasard } from './rng.ts';

/** Un côté du combat : 0 toi, 1 l'adversaire. */
export type Cote = 0 | 1;
export interface Combattant { stats: Stats; effets: Effets }
export type Position = 'debout' | 'cage' | 'sol';
export type Methode = 'KO' | 'TKO' | 'Soumission' | 'Décision unanime' | 'Décision partagée';

interface Base { sec: number; vie: [number, number] }
/** Le déroulé : chaque fait que l'écran doit montrer, dans l'ordre. Rien ne se décide ailleurs. */
export type Fait = Base & (
  | { t: 'round'; n: number }
  | { t: 'coup'; q: Cote; nom: string; pos: Position; touche: boolean; fort: boolean }
  | { t: 'knockdown'; q: Cote; nom: string }
  | { t: 'ralenti'; q: Cote }
  | { t: 'cage'; q: Cote; ok: boolean }
  | { t: 'sortie'; q: Cote }
  | { t: 'amenee'; q: Cote; ok: boolean; eclair?: boolean }
  | { t: 'releve'; q: Cote }
  | { t: 'soumission'; q: Cote; nom: string; serre: number; ok: boolean }
  | { t: 'miracle'; q: Cote }
  | { t: 'cloche'; n: number; cartes: [number, number] }
  | { t: 'fin'; q: Cote; methode: Methode; detail: string; n: number }
);
export interface Chiffres { frappes: number; amenees: number; knockdowns: number; soumissions: number }
export interface Resultat { vainqueur: Cote; methode: Methode; detail: string; round: number; sec: number; chiffres: [Chiffres, Chiffres]; faits: Fait[] }

const COUPS = {
  poings: ['Jab', 'Direct', 'Crochet', 'Uppercut'],
  jambes: ['Low kick', 'Low kick', 'Coup au corps', 'High kick'],
  cage: ['Genou', 'Coude', 'Genou au corps'],
  sol: ['Frappe au sol', 'Coude au sol'],
} as const;
const PRISES = ['Étranglement arrière', 'Guillotine', 'Clé de bras', 'Triangle', 'Kimura', 'Clé de cheville'] as const;

export const TEMPS_PAR_ROUND = 7;
const ROUND_SEC = 300;
const chance = (d: number, k = 18): number => 1 / (1 + Math.exp(-d / k));
const autre = (q: Cote): Cote => (q ? 0 : 1);

export function combattre(h: Hasard, a: Combattant, b: Combattant, regle: Regle, rounds: number): Resultat {
  const C = [a, b] as const;
  const vieMax = C.map((c) => 54 + 1.1 * Math.min(120, c.stats[MENTON] + c.effets.stat[MENTON])) as [number, number];
  const vie: [number, number] = [vieMax[0], vieMax[1]];
  const souffle = [1, 1], usure = [0, 0], miracle = [true, true], juges = [[0, 0], [0, 0], [0, 0]];
  const chiffres = [0, 1].map(() => ({ frappes: 0, amenees: 0, knockdowns: 0, soumissions: 0 })) as [Chiffres, Chiffres];
  const faits: Fait[] = [];
  let pos: Position = 'debout', dessus: Cote = 0, round = 1, sec = 0;
  let marque: [number, number] = [0, 0];
  let fini: Resultat | null = null;

  /** Valeur d'une statistique à cet instant : la carte, l'élan du round, puis la fatigue. */
  const st = (q: Cote, i: number): number => {
    const { stats, effets: e } = C[q];
    const elan = (round === 1 ? e.debut : 0) + (round === rounds ? e.fin : 0) + (vie[q] < vieMax[q] / 2 ? e.blesse : 0);
    return (stats[i] + e.stat[i] + elan) * (i === MENTON ? 1 : 0.62 + 0.38 * souffle[q]) - (i === ESQUIVE ? usure[q] * 0.8 : 0);
  };
  type Sans<T> = T extends unknown ? Omit<T, 'sec' | 'vie'> : never;
  const noter = (f: Sans<Fait>): void => { faits.push({ ...f, sec: Math.round(sec), vie: [Math.max(0, vie[0] / vieMax[0]), Math.max(0, vie[1] / vieMax[1])] } as Fait); };
  const fatiguer = (q: Cote, n: number): void => { souffle[q] = Math.max(0, souffle[q] - n * (1.5 - st(q, CARDIO) / 100)); };
  const finir = (q: Cote, methode: Methode, detail: string): void => {
    noter({ t: 'fin', q, methode, detail, n: round });
    fini = { vainqueur: q, methode, detail, round, sec: Math.round(sec), chiffres, faits };
  };
  /** Vrai si le combattant q ne s'en relève pas. Un miraculé, lui, est de nouveau debout. */
  const tombe = (q: Cote): boolean => {
    if (C[q].effets.miracle && miracle[q]) {
      miracle[q] = false;
      vie[q] = Math.max(vie[q], vieMax[q] * C[q].effets.miracle);
      pos = 'debout';
      noter({ t: 'miracle', q });
      return false;
    }
    return true;
  };

  function frapper(q: Cote, genre: 'poings' | 'jambes' | 'cage' | 'sol', contre = false): void {
    const d = autre(q), nom = genre === 'sol' || genre === 'cage' ? choisir(h, COUPS[genre]) : COUPS[genre][tirerPoids(h, genre === 'poings' ? [4, 3, 3, 1.5] : [4, 3, 3, 1.2])];
    const cle = { poings: POINGS, jambes: JAMBES, cage: CLINCH, sol: SOL }[genre];
    const force = st(q, cle);
    // Debout on esquive ; contre la cage et au sol, il n'y a pas la place : on se protège.
    const garde = genre === 'cage' ? 0.5 * st(d, CLINCH) + 0.5 * st(d, ESQUIVE) : genre === 'sol' ? 0.5 * st(d, SOL) + 0.5 * st(d, LUTTE) : st(d, ESQUIVE);
    const base = { poings: 0, jambes: 8, cage: 16, sol: 12 }[genre];
    fatiguer(q, 0.028);
    const touche = tirer(h) < chance(force - garde + base, 24);
    if (!touche) {
      noter({ t: 'coup', q, nom, pos, touche, fort: false });
      if (!contre && pos === 'debout' && tirer(h) < C[d].effets.contre) frapper(d, 'poings', true);
      return;
    }
    const tete = nom === 'High kick' || genre === 'poings';
    let degats = (7.2 + force * 0.178) * entre(h, 0.7, 1.35) * { poings: 1, jambes: 0.92, cage: 1.1, sol: 0.95 }[genre] * (nom === 'High kick' ? 1.6 : 1);
    degats *= 1 - C[d].effets.mur;
    vie[d] -= degats;
    marque[q] += degats;
    chiffres[q].frappes += 1;
    const avantUsure = usure[d];
    if (nom === 'Low kick') usure[d] += (4 + force * 0.07) * (1 + C[q].effets.jambes);
    const pKo = (tete ? 0.16 : genre === 'cage' ? 0.07 : 0) * Math.exp((force - st(d, MENTON)) / 34) * (1 + C[q].effets.knockdown) * (regle === 'impact' ? 1.7 : 1) * (nom === 'High kick' ? 2 : 1) * (1.5 - 0.5 * (vie[d] / vieMax[d]));
    const ko = tirer(h) < Math.min(0.55, pKo);
    noter({ t: 'coup', q, nom, pos, touche, fort: ko || degats > vieMax[d] * 0.14 });
    if (avantUsure < 14 && usure[d] >= 14 && !ko && vie[d] > 0) noter({ t: 'ralenti', q: d });
    if (ko) {
      vie[d] -= vieMax[d] * 0.14;
      marque[q] += 18;
      chiffres[q].knockdowns += 1;
      // Le KO net : plus il est touché, moins il se relève.
      if (tirer(h) < 0.22 + 0.5 * (1 - Math.max(0, vie[d]) / vieMax[d]) && tombe(d)) { vie[d] = 0; finir(q, 'KO', nom); return; }
      noter({ t: 'knockdown', q, nom });
      if (vie[d] > 0) { pos = 'sol'; dessus = q; return; }
    }
    if (vie[d] <= 0 && tombe(d)) finir(q, 'TKO', genre === 'sol' ? 'Frappes au sol' : nom);
  }

  function amener(q: Cote, bonus: number): void {
    const d = autre(q);
    fatiguer(q, 0.035);
    const ok = tirer(h) < chance(st(q, LUTTE) - st(d, LUTTE) + bonus, 20);
    if (ok) { pos = 'sol'; dessus = q; marque[q] += 7; chiffres[q].amenees += 1; fatiguer(d, 0.03); }
    noter({ t: 'amenee', q, ok });
  }

  function soumettre(q: Cote): void {
    const d = autre(q), ecart = st(q, SOL) - (0.75 * st(d, SOL) + 0.25 * st(d, LUTTE));
    fatiguer(q, 0.035);
    const p = Math.min(0.85, 0.2 * Math.exp(ecart / 32) * (1 + C[q].effets.soumission) * (regle === 'soumission' ? 1.6 : 1) * (1.6 - 0.6 * (vie[d] / vieMax[d])));
    const ok = tirer(h) < p, nom = choisir(h, PRISES);
    marque[q] += 5;
    chiffres[q].soumissions += 1;
    // « serre » ne sert qu'à l'image : jusqu'où la prise se referme avant de céder ou de faire taper.
    noter({ t: 'soumission', q, nom, serre: ok ? 1 : Math.min(0.93, 0.45 + entre(h, 0, 0.5)), ok });
    if (ok && tombe(d)) finir(q, 'Soumission', nom);
  }

  function temps(): void {
    if (pos === 'debout') {
      const q: Cote = tirer(h) < chance((st(0, CARDIO) - st(1, CARDIO)) * 0.6 - (usure[0] - usure[1]) * 0.8, 26) ? 0 : 1;
      const d = autre(q);
      // Chacun va vers ce qu'il fait de mieux, en regardant aussi où l'autre est faible.
      const envie = (i: number, dif: number): number => Math.max(4, st(q, i) + 0.35 * (st(q, i) - dif)) ** 2.6;
      // On amène au sol pour lutter ou pour soumettre : les deux donnent envie.
      const auSol = 0.6 * st(q, LUTTE) + 0.4 * st(q, SOL), sonSol = 0.6 * st(d, LUTTE) + 0.4 * st(d, SOL);
      const k = tirerPoids(h, [
        envie(POINGS, st(d, ESQUIVE)) * 1.15, envie(JAMBES, st(d, ESQUIVE)),
        envie(CLINCH, st(d, CLINCH)) * (regle === 'cage' ? 1.9 : 0.75),
        regle === 'debout' ? 0 : Math.max(4, auSol + 0.35 * (auSol - sonSol)) ** 2.6 * 0.75,
      ]);
      if (k === 0) frapper(q, 'poings');
      else if (k === 1) frapper(q, 'jambes');
      else if (k === 3) amener(q, -7);
      else {
        const ok = tirer(h) < chance(st(q, CLINCH) - 0.6 * st(d, CLINCH) - 0.4 * st(d, ESQUIVE) + 10, 22);
        fatiguer(q, 0.02);
        if (ok) { pos = 'cage'; dessus = q; marque[q] += 3; }
        noter({ t: 'cage', q, ok });
      }
      return;
    }
    const q = dessus, d = autre(q);
    if (pos === 'cage') {
      fatiguer(d, 0.02);
      const sort = chance(0.6 * st(d, CLINCH) + 0.4 * st(d, CARDIO) - st(q, CLINCH) - 18, 22);
      if (tirer(h) < sort) { pos = 'debout'; noter({ t: 'sortie', q: d }); return; }
      const tente = regle === 'debout' ? 0 : 0.3 * Math.min(1.6, (st(q, LUTTE) + 10) / (st(q, CLINCH) + 10));
      if (tirer(h) < tente) amener(q, 2);
      else frapper(q, 'cage');
      return;
    }
    fatiguer(d, 0.022);
    const leve = chance(0.75 * st(d, LUTTE) + 0.25 * st(d, CARDIO) - 0.6 * st(q, LUTTE) - 0.4 * st(q, SOL) - 20, 22) * (1 - C[q].effets.colle);
    if (tirer(h) < leve) { pos = 'debout'; noter({ t: 'releve', q: d }); return; }
    // Le meilleur au sol peut soumettre du dessous.
    if (tirer(h) < 0.16 * chance(st(d, SOL) - st(q, SOL) - 10, 14) * 2) { soumettre(d); return; }
    marque[q] += 2;
    if (tirer(h) < 0.14 + 0.34 * chance(st(q, SOL) - 0.7 * st(d, SOL) - 8, 18)) soumettre(q);
    else frapper(q, 'sol');
  }

  for (round = 1; round <= rounds && !fini; round++) {
    pos = 'debout';
    sec = 0;
    marque = [0, 0];
    noter({ t: 'round', n: round });
    for (const q of [0, 1] as const) if (pos === 'debout' && regle !== 'debout' && tirer(h) < C[q].effets.eclair) {
      pos = 'sol'; dessus = q; chiffres[q].amenees += 1; marque[q] += 7;
      noter({ t: 'amenee', q, ok: true, eclair: true });
    }
    for (let i = 0; i < TEMPS_PAR_ROUND && !fini; i++) {
      sec = ((i + entre(h, 0.2, 0.9)) / TEMPS_PAR_ROUND) * ROUND_SEC;
      temps();
    }
    if (fini) break;
    sec = ROUND_SEC;
    for (const j of juges) j[marque[0] + entre(h, -5, 5) >= marque[1] + entre(h, -5, 5) ? 0 : 1] += 1;
    const total = (q: Cote): number => juges.reduce((x, j) => x + j[q], 0);
    noter({ t: 'cloche', n: round, cartes: [total(0), total(1)] });
    if (round === rounds) {
      const pour = juges.map((j): Cote => (j[0] > j[1] ? 0 : 1)), q: Cote = pour.filter((x) => x === 0).length >= 2 ? 0 : 1;
      finir(q, pour.every((x) => x === q) ? 'Décision unanime' : 'Décision partagée', `${rounds} rounds`);
      break;
    }
    for (const q of [0, 1] as const) {
      souffle[q] = Math.min(1, souffle[q] + 0.18 + st(q, CARDIO) / 500);
      vie[q] = Math.min(vieMax[q], vie[q] + vieMax[q] * (0.05 + C[q].effets.recup));
    }
  }
  return fini!;
}

/** Où en est le combat après un fait : la position, et qui la domine. L'écran suit le déroulé avec cette seule règle. */
export function suivre(f: Fait, pos: Position, dessus: Cote): [Position, Cote] {
  if ((f.t === 'amenee' && f.ok) || f.t === 'knockdown') return ['sol', f.q];
  if (f.t === 'cage' && f.ok) return ['cage', f.q];
  if (f.t === 'round' || f.t === 'releve' || f.t === 'sortie' || f.t === 'cloche' || f.t === 'miracle') return ['debout', dessus];
  return [pos, dessus];
}

/** Part de victoires sur `n` combats simulés, avec un hasard à part : regarder ses chances ne change pas le combat. */
export function chances(a: Combattant, b: Combattant, regle: Regle, rounds: number, n = 300): number {
  const h = { s: 12345 };
  let v = 0;
  for (let i = 0; i < n; i++) if (combattre(h, a, b, regle, rounds).vainqueur === 0) v++;
  return v / n;
}
