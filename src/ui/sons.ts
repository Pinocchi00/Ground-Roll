import type { Fait } from '../core/combat.ts';
import { reglages } from './reglages.ts';

/**
 * Les sons du jeu. Tout est en ré mineur : la musique, les dés, les cuivres et la foule s'accordent toujours.
 * Les pistes sont lues dès l'ouverture ; le navigateur n'autorise le son qu'au premier toucher.
 */
export type Son =
  | `face${number}` | `pareils${2 | 3 | 4 | 5}` | `coup${0 | 1 | 2}` | `fort${0 | 1}`
  | 'roule' | 'jeton' | 'touche' | 'onglet' | 'carte' | 'caisse' | 'legendaire' | 'progres' | 'argent'
  | 'round' | 'cloche' | 'esquive' | 'cage' | 'sol' | 'releve' | 'knockdown' | 'soumission' | 'echappe' | 'miracle'
  | 'victoire' | 'ceinture' | 'defaite' | 'signature' | 'adieu';
/** Ce qui tourne en continu : la musique de la carrière, celle du combat, et la foule. */
type Fond = 'musique-camp' | 'musique-combat' | 'salle';

const PISTES = import.meta.glob<string>('../assets/sons/*.aac', { eager: true, query: '?inline', import: 'default' });
/** Durée exacte d'un tour, en secondes, et niveau. La piste déborde des deux côtés : on boucle dedans, sans couture. */
export const FONDS: Record<Fond, { tour: number; volume: number }> = {
  'musique-camp': { tour: 32, volume: 0.5 },
  'musique-combat': { tour: 19.2, volume: 0.5 },
  salle: { tour: 6, volume: 0.3 },
};

interface Piste { son: AudioBuffer; debut: number }
interface Voix { source: AudioBufferSourceNode; gain: GainNode }
const pistes = new Map<string, Piste>(), fonds = new Map<Fond, Voix>(), voulus = new Set<Fond>();
let ctx: AudioContext | null = null, sortie: GainNode | null = null, bus: GainNode | null = null;
let air: Voix | null = null;
/** L'heure du dernier toucher qui a demandé à ouvrir le son. */
let reveil = 0;
/** Le premier toucher peut arriver avant la fin de la lecture : le son attend un peu, jamais longtemps. */
let attente: { nom: Son; estAir: boolean; heure: number } | null = null;

async function preparer(): Promise<void> {
  const lecteur = new OfflineAudioContext(1, 1, 44100);
  await Promise.all(Object.entries(PISTES).map(async ([chemin, url]) => {
    const octets = Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (c) => c.charCodeAt(0));
    const son = await lecteur.decodeAudioData(octets.buffer), x = son.getChannelData(0);
    // L'AAC ajoute un court silence au début, différent selon le navigateur : on part du premier vrai échantillon.
    let i = 0;
    while (i < x.length && Math.abs(x[i]) < 0.004) i++;
    pistes.set(/([^/]+)\.aac$/.exec(chemin)![1], { son, debut: i === x.length ? 0 : Math.max(0, i / son.sampleRate - 0.002) });
  }));
  const a = attente;
  attente = null;
  if (a && performance.now() - a.heure < 1200) lancer(a.nom, a.estAir);
  accorderFonds();
}
/** À appeler pendant un toucher : c'est là que le navigateur accepte d'ouvrir ou de rouvrir le son. */
function ouvrir(): void {
  if (!reglages.sons || typeof AudioContext !== 'function') return;
  if (!ctx) {
    ctx = new AudioContext({ latencyHint: 'interactive' });
    // Fort, mais jamais saturé : un frein tient l'ensemble, puis une courbe arrondit ce qui dépasserait encore.
    const frein = ctx.createDynamicsCompressor(), arrondi = ctx.createWaveShaper(), n = 2049;
    frein.threshold.value = -12; frein.knee.value = 8; frein.ratio.value = 5; frein.attack.value = 0.003; frein.release.value = 0.14;
    arrondi.curve = Float32Array.from({ length: n }, (_, i) => { const x = (i / (n - 1)) * 2 - 1; return Math.abs(x) < 0.7 ? x : Math.sign(x) * (0.7 + 0.27 * Math.tanh((Math.abs(x) - 0.7) / 0.27)); });
    sortie = ctx.createGain();
    bus = ctx.createGain();
    bus.connect(sortie).connect(frein).connect(arrondi).connect(ctx.destination);
  }
  if (ctx.state === 'running') return;
  reveil = performance.now();
  void ctx.resume().then(accorderFonds).catch(() => { /* le prochain toucher réessaiera */ });
}
function emettre(p: Piste, volume: number, vers: AudioNode, retard = 0): Voix {
  const source = ctx!.createBufferSource(), gain = ctx!.createGain();
  source.buffer = p.son;
  gain.gain.value = volume;
  source.connect(gain).connect(vers);
  source.start(ctx!.currentTime + retard, p.debut);
  return { source, gain };
}
function glisser(g: AudioParam, a: number, duree: number): void {
  const t = ctx!.currentTime, vu = g.value;
  g.cancelScheduledValues(t);
  g.setValueAtTime(vu, t);
  g.linearRampToValueAtTime(a, t + duree);
}
function eteindre(v: Voix | null | undefined, duree: number): void {
  if (!v || !ctx) return;
  glisser(v.gain.gain, 0, duree);
  v.source.stop(ctx.currentTime + duree + 0.02);
}
function lancer(nom: Son, estAir: boolean, retard = 0, volume = 1): void {
  if (!reglages.sons || !ctx || document.hidden) return;
  // Son coupé par un appel : on saute ce qui passe, sinon tout éclaterait d'un coup au retour. Juste après un toucher, il est en train de s'ouvrir.
  if (ctx.state !== 'running' && performance.now() - reveil > 1000) return;
  const p = pistes.get(nom);
  if (!p) { if (!pistes.size) attente = { nom, estAir, heure: performance.now() }; return; }
  if (!estAir) { emettre(p, volume, bus!, retard); return; }
  eteindre(air, 0.15);
  const v = air = emettre(p, volume, bus!, retard);
  // La musique s'efface sous un air, puis revient.
  accorderFonds();
  v.source.onended = () => { if (air === v) { air = null; accorderFonds(); } };
}
/** Un bruitage. `retard` en secondes. */
export const jouerSon = (nom: Son, retard = 0, volume = 1): void => lancer(nom, false, retard, volume);
/** Un air : un seul à la fois, et il s'efface quand l'écran change. */
export const jouerAir = (nom: Son): void => lancer(nom, true);
export function taireAir(): void { if (!air) return; eteindre(air, 0.5); air = null; accorderFonds(); }

/** Met en route ce qui doit tourner, coupe le reste, et baisse la musique tant qu'un air joue. */
function accorderFonds(): void {
  if (!ctx || ctx.state !== 'running' || !reglages.sons) return;
  for (const [nom, v] of fonds) if (!voulus.has(nom) || (nom !== 'salle' && !reglages.musique)) { eteindre(v, 0.9); fonds.delete(nom); }
  for (const nom of voulus) {
    const p = pistes.get(nom), musique = nom !== 'salle';
    if (!p || (musique && !reglages.musique)) continue;
    let v = fonds.get(nom);
    if (!v) {
      v = emettre(p, 0, sortie!);
      v.source.loop = true;
      v.source.loopStart = p.debut + 0.2;
      v.source.loopEnd = p.debut + 0.2 + FONDS[nom].tour;
      fonds.set(nom, v);
    }
    glisser(v.gain.gain, FONDS[nom].volume * (musique && air ? 0.25 : 1), air ? 0.2 : 1.2);
  }
}
/** La musique du moment. */
export function ambiance(quoi: 'camp' | 'combat'): void {
  voulus.delete('musique-camp');
  voulus.delete('musique-combat');
  voulus.add(`musique-${quoi}`);
  accorderFonds();
}
/** La foule, pendant un combat. */
export function salle(oui: boolean): void {
  if (oui) voulus.add('salle'); else voulus.delete('salle');
  accorderFonds();
}

/** Ce qu'un fait du combat fait entendre. Les coups ont leur propre rythme ; la fin joue son air sur l'écran du résultat. */
export function sonDuFait(f: Fait): Son | null {
  switch (f.t) {
    case 'round': return 'round';
    case 'coup': return !f.touches ? 'esquive' : f.fort ? `fort${f.sec % 2 as 0 | 1}` : `coup${f.sec % 3 as 0 | 1 | 2}`;
    case 'knockdown': return 'knockdown';
    case 'ralenti': return 'fort1';
    case 'cage': return f.ok ? 'cage' : 'esquive';
    case 'amenee': return f.ok ? 'sol' : 'esquive';
    case 'renverse': case 'fauche': return 'sol';
    case 'sortie': case 'releve': return 'releve';
    case 'soumission': return 'soumission';
    case 'miracle': return 'miracle';
    case 'carte': return 'jeton';
    case 'cloche': return 'cloche';
    case 'fin': return f.methode === 'KO' || f.methode === 'TKO' ? 'knockdown' : 'cloche';
  }
}

/** Le bruit de chaque bouton ; les autres font « touche ». Rien quand l'écran joue déjà le sien. */
const GESTES: Record<string, Son | null> = {
  onglet: 'onglet', choisir: 'onglet', clause: 'onglet', de: 'jeton', carte: 'carte', elire: 'onglet', valider: null, dechirer: null, coach: 'progres',
  mettre: 'carte', echanger: 'carte', ranger: 'carte', vendre: 'argent', relancer: null, signer: null, nego: null, sons: null, musique: null,
};
function geste(e: Event): void {
  ouvrir();
  const el = (e.target as Element).closest<HTMLElement>('button:enabled, summary');
  if (!el) return;
  const son = GESTES[el.dataset.a ?? el.dataset.v ?? ''];
  if (son !== null) jouerSon(son ?? 'touche');
}
export function demarrerSons(): void {
  // Sur iPhone, le jeu laisse ta musique tourner et respecte le bouton silencieux.
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
  if (session) session.type = 'ambient';
  addEventListener('click', geste, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) void ctx?.suspend(); else if (reglages.sons) void ctx?.resume().then(accorderFonds).catch(() => { /* le prochain toucher réessaiera */ }); });
  void preparer().catch((err: unknown) => console.warn('Sons indisponibles', err));
}
/** Après un changement des réglages. */
export function reglerSons(): void {
  if (reglages.sons) { ouvrir(); accorderFonds(); jouerSon('progres'); return; }
  air = attente = null;
  fonds.clear();
  void ctx?.close();
  ctx = null;
}
