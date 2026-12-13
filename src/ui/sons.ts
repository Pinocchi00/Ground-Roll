import type { Fait } from '../core/combat.ts';
import { reglages } from './reglages.ts';

/**
 * Les sons du jeu. Tout est en fa : les dés, les accords, les cuivres et la foule s'accordent toujours.
 * Les pistes sont lues dès l'ouverture ; le navigateur n'autorise le son qu'au premier toucher.
 */
export type Son =
  | `face${number}` | `pareils${2 | 3 | 4 | 5}` | `coup${0 | 1 | 2}` | `fort${0 | 1}`
  | 'roule' | 'jeton' | 'touche' | 'onglet' | 'carte' | 'caisse' | 'legendaire' | 'progres' | 'argent'
  | 'round' | 'cloche' | 'esquive' | 'cage' | 'sol' | 'releve' | 'knockdown' | 'soumission' | 'echappe' | 'miracle'
  | 'victoire' | 'ceinture' | 'defaite' | 'signature' | 'depart' | 'adieu' | 'salle';

const PISTES = import.meta.glob<string>('../assets/sons/*.aac', { eager: true, query: '?inline', import: 'default' });
const VOLUME = 0.9, SALLE = 0.32, BOUCLE = 6;

interface Piste { son: AudioBuffer; debut: number }
const pistes = new Map<string, Piste>();
let ctx: AudioContext | null = null, sortie: GainNode | null = null;
let musique: { source: AudioBufferSourceNode; gain: GainNode } | null = null;
let fond: { source: AudioBufferSourceNode; gain: GainNode } | null = null;
/** L'heure du dernier toucher qui a demandé à ouvrir le son. */
let reveil = 0;
/** Le premier toucher peut arriver avant la fin de la lecture : le son attend un peu, jamais longtemps. */
let attente: { nom: Son; air: boolean; heure: number } | null = null;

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
  if (a && performance.now() - a.heure < 1200) lancer(a.nom, a.air);
}
/** À appeler pendant un toucher : c'est là que le navigateur accepte d'ouvrir ou de rouvrir le son. */
function ouvrir(): void {
  if (!reglages.sons || typeof AudioContext !== 'function') return;
  if (!ctx) {
    ctx = new AudioContext({ latencyHint: 'interactive' });
    // Plusieurs sons à la fois ne doivent jamais saturer. Le navigateur remonte le niveau après le frein : le dernier gain le redescend.
    const frein = ctx.createDynamicsCompressor(), final = ctx.createGain();
    frein.threshold.value = -9; frein.ratio.value = 12; frein.attack.value = 0.002; frein.release.value = 0.16;
    final.gain.value = 0.72;
    sortie = ctx.createGain();
    sortie.gain.value = VOLUME;
    sortie.connect(frein).connect(final).connect(ctx.destination);
  }
  if (ctx.state === 'running') return;
  reveil = performance.now();
  void ctx.resume().catch(() => { /* le prochain toucher réessaiera */ });
}
function emettre(p: Piste, volume: number, retard = 0): { source: AudioBufferSourceNode; gain: GainNode } {
  const source = ctx!.createBufferSource(), gain = ctx!.createGain();
  source.buffer = p.son;
  gain.gain.value = volume;
  source.connect(gain).connect(sortie!);
  source.start(ctx!.currentTime + retard, p.debut);
  return { source, gain };
}
function eteindre(v: { source: AudioBufferSourceNode; gain: GainNode } | null, duree: number): void {
  if (!v || !ctx) return;
  const t = ctx.currentTime;
  const g = v.gain.gain, vu = g.value;
  g.cancelScheduledValues(t);
  g.setValueAtTime(vu, t);
  g.linearRampToValueAtTime(0, t + duree);
  v.source.stop(t + duree + 0.02);
}
function lancer(nom: Son, air: boolean, retard = 0, volume = 1): void {
  if (!reglages.sons || !ctx || document.hidden) return;
  // Son coupé par un appel : on saute ce qui passe, sinon tout éclaterait d'un coup au retour. Juste après un toucher, il est en train de s'ouvrir.
  if (ctx.state !== 'running' && performance.now() - reveil > 1000) return;
  const p = pistes.get(nom);
  if (!p) { if (!pistes.size) attente = { nom, air, heure: performance.now() }; return; }
  if (air) { eteindre(musique, 0.15); musique = emettre(p, volume, retard); } else emettre(p, volume, retard);
}
/** Un bruitage. `retard` en secondes. */
export const jouerSon = (nom: Son, retard = 0, volume = 1): void => lancer(nom, false, retard, volume);
/** Un air : un seul à la fois, et il s'efface quand l'écran change. */
export const jouerAir = (nom: Son): void => lancer(nom, true);
export function taireAir(): void { eteindre(musique, 0.5); musique = null; }
/** Le fond de la salle pendant un combat. */
export function salle(oui: boolean): void {
  if (!oui) { eteindre(fond, 0.6); fond = null; return; }
  const p = pistes.get('salle');
  if (fond || !p || !ctx || !reglages.sons) return;
  fond = emettre(p, 0);
  fond.source.loop = true;
  fond.source.loopStart = 0.2;
  fond.source.loopEnd = 0.2 + BOUCLE;
  fond.gain.gain.setValueAtTime(0, ctx.currentTime);
  fond.gain.gain.linearRampToValueAtTime(SALLE, ctx.currentTime + 0.8);
}

/** Ce qu'un fait du combat fait entendre. La fin joue en plus son air : victoire, ceinture ou défaite. */
export function sonDuFait(f: Fait): Son | null {
  switch (f.t) {
    case 'round': return 'round';
    case 'coup': return !f.touche ? 'esquive' : f.fort ? `fort${f.sec % 2 as 0 | 1}` : `coup${f.sec % 3 as 0 | 1 | 2}`;
    case 'knockdown': return 'knockdown';
    case 'ralenti': return 'fort1';
    case 'cage': return f.ok ? 'cage' : 'esquive';
    case 'amenee': return f.ok ? 'sol' : 'esquive';
    case 'sortie': case 'releve': return 'releve';
    case 'soumission': return 'soumission';
    case 'miracle': return 'miracle';
    case 'cloche': return 'cloche';
    case 'fin': return f.methode === 'KO' || f.methode === 'TKO' ? 'fort0' : null;
  }
}

/** Le bruit de chaque bouton ; les autres font « touche ». Rien quand l'écran joue déjà le sien. */
const GESTES: Record<string, Son | null> = {
  onglet: 'onglet', choisir: 'onglet', de: 'jeton', carte: 'carte', prendre: 'carte', coach: 'progres', caisse: 'caisse',
  mettre: 'carte', echanger: 'carte', ranger: 'carte', vendre: 'argent', reprendre: null, go: null, relancer: null, signer: null, sons: null,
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
  document.addEventListener('visibilitychange', () => { if (document.hidden) void ctx?.suspend(); else if (reglages.sons) void ctx?.resume().catch(() => { /* le prochain toucher réessaiera */ }); });
  void preparer().catch((err: unknown) => console.warn('Sons indisponibles', err));
}
/** Après un changement du réglage. */
export function reglerSons(): void {
  if (reglages.sons) { ouvrir(); jouerSon('progres'); } else { musique = fond = attente = null; void ctx?.close(); ctx = null; }
}
