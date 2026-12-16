/** Réglages du joueur, gardés sur l'appareil. Le stockage peut manquer : le jeu marche sans. */
export interface RecordCourse { etape: number; rang: number; victoires: number; defaites: number; ceintures: number; ultime: boolean; texte: string }
export interface Reglages {
  effets: boolean; sons: boolean; musique: boolean; vite: boolean; succes: string[];
  record: { ceintures: number; victoires: number; texte: string } | null;
  recordCourse: RecordCourse | null;
}
// « huit-faces », le premier nom du jeu : changer ces clés effacerait les carrières en cours.
const CLE = 'huit-faces/reglages-2';
const CLE_PARTIE = 'huit-faces/partie-2';
const CLE_COURSE = 'huit-faces/course-1';

const lire = <T>(cle: string): T | null => {
  try { return JSON.parse(localStorage.getItem(cle) ?? 'null') as T | null; } catch { return null; }
};
const ecrire = (cle: string, v: unknown): void => {
  try { localStorage.setItem(cle, JSON.stringify(v)); } catch { /* stockage refusé : la partie ne survivra pas à la fermeture */ }
};
const calme = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export const reglages: Reglages = { effets: !calme, sons: true, musique: true, vite: false, succes: [], record: null, recordCourse: null, ...lire<Partial<Reglages>>(CLE) };
export const garderReglages = (): void => ecrire(CLE, reglages);
export const lirePartie = <T>(): T | null => lire<T>(CLE_PARTIE);
export const garderPartie = (p: unknown): void => ecrire(CLE_PARTIE, p);
export const lireCourse = <T>(): T | null => lire<T>(CLE_COURSE);
export const garderCourse = (p: unknown): void => ecrire(CLE_COURSE, p);
