import { modele, MODELES, pleine, type Modele } from './cartes.ts';
import { PLACES, SOMMET } from './donnees.ts';
import { COACH_MAX, nbDes, pro, victoires, type Depart, type Ligne, type Partie } from './partie.ts';

/** Les succès restent d'une carrière à l'autre. Ils ouvrent de meilleurs départs, et certains mettent une carte dans les packs. */
export interface Succes { id: string; nom: string; texte: string; ok: (p: Partie) => boolean }

const gagnes = (p: Partie): Ligne[] => p.carriere.filter((l) => l.issue === 'V');
const cartes = (p: Partie): number[] => [...p.main, ...p.reserve].map((c) => modele(c.id).rar);
const revanche = (p: Partie): boolean => p.carriere.some((l, i) => l.issue === 'V' && p.carriere.slice(0, i).some((x) => x.issue === 'D' && x.identite.nom === l.identite.nom && x.identite.prenom === l.identite.prenom));
const invaincu = (p: Partie, n: number): boolean => { const l = pro(p).slice(0, n); return l.length === n && l.every((x) => x.issue === 'V'); };

export const SUCCES: readonly Succes[] = [
  { id: 'ko', nom: 'Premier KO', texte: 'Gagner par KO', ok: (p) => gagnes(p).some((l) => l.methode === 'KO') },
  { id: 'soumission', nom: 'Il tape', texte: 'Gagner par soumission', ok: (p) => gagnes(p).some((l) => l.methode === 'Soumission') },
  { id: 'amateur', nom: 'Déjà champion', texte: 'Gagner la ceinture amateur', ok: (p) => p.ceintures.includes(0) },
  { id: 'pro', nom: 'Passer pro', texte: 'Signer un contrat', ok: (p) => p.org > 0 || pro(p).length > 0 },
  { id: 'eclair', nom: 'Rentré tôt', texte: 'Finir un combat au 1er round', ok: (p) => gagnes(p).some((l) => l.round === 1) },
  { id: 'serie5', nom: 'Cinq de suite', texte: '5 victoires d’affilée', ok: (p) => p.totaux.serie >= 5 },
  { id: 'deck', nom: 'Deck complet', texte: `${PLACES} cartes dans le deck`, ok: (p) => p.main.length === PLACES },
  { id: 'revanche', nom: 'La revanche', texte: 'Battre quelqu’un qui t’avait battu', ok: revanche },
  { id: 'geant', nom: 'Contre toute attente', texte: 'Battre un adversaire 8 niveaux au-dessus', ok: (p) => gagnes(p).some((l) => l.niveau >= l.moi + 8) },
  { id: 'epique', nom: 'Belle pioche', texte: 'Avoir une carte épique', ok: (p) => cartes(p).some((r) => r >= 3) },
  { id: 'ceinture', nom: 'Champion', texte: 'Gagner une ceinture chez les pros', ok: (p) => p.ceintures.some((o) => o > 0) },
  { id: 'forme', nom: 'En feu', texte: 'Entrer dans la cage avec 25 % de forme', ok: (p) => p.totaux.forme >= 0.25 - 1e-9 },
  { id: 'niv50', nom: 'Niveau 50', texte: 'Atteindre le niveau 50', ok: (p) => p.niveauMax >= 50 },
  { id: 'invaincu', nom: 'Invaincu', texte: 'Gagner tes 8 premiers combats pros', ok: (p) => invaincu(p, 8) },
  { id: 'frappes', nom: 'Mitraillette', texte: 'Toucher 200 fois dans une carrière', ok: (p) => p.totaux.touches >= 200 },
  { id: 'coach', nom: 'Bien entouré', texte: 'Un entraîneur au niveau maximum', ok: (p) => p.coachs.some((n) => n >= COACH_MAX) },
  { id: 'gains', nom: 'Gros contrat', texte: 'Gagner 100 000 € dans une carrière', ok: (p) => p.totaux.gains >= 100_000 },
  { id: 'defense', nom: 'Elle reste là', texte: 'Défendre une ceinture', ok: (p) => p.totaux.defenses > 0 },
  { id: 'legendaire', nom: 'Légendaire', texte: 'Avoir une carte légendaire', ok: (p) => cartes(p).some((r) => r >= 4) },
  { id: 'maximum', nom: 'Au maximum', texte: 'Monter une carte au niveau 5', ok: (p) => [...p.main, ...p.reserve].some((c) => modele(c.id).max === 5 && pleine(c)) },
  { id: 'serie10', nom: 'Dix de suite', texte: '10 victoires d’affilée', ok: (p) => p.totaux.serie >= 10 },
  { id: 'niv75', nom: 'Niveau 75', texte: 'Atteindre le niveau 75', ok: (p) => p.niveauMax >= 75 },
  { id: 'niv100', nom: 'Niveau 100', texte: 'Atteindre le niveau 100', ok: (p) => p.niveauMax >= 100 },
  { id: 'trois', nom: 'Collection', texte: '3 ceintures dans une carrière', ok: (p) => p.ceintures.length >= 3 },
  { id: 'des8', nom: 'Pleine main', texte: 'Lancer huit dés', ok: (p) => nbDes(p) === 8 },
  { id: 'veteran', nom: 'Vétéran', texte: '35 combats dans une carrière', ok: (p) => p.carriere.length >= 35 },
  { id: 'adieu', nom: 'La grande porte', texte: 'Gagner ton dernier combat', ok: (p) => p.totaux.adieu },
  { id: 'mythique', nom: 'Mythique', texte: 'Avoir une carte mythique', ok: (p) => cartes(p).some((r) => r >= 5) },
  { id: 'sommet', nom: 'Le sommet', texte: 'Champion du Fighting Pacific', ok: (p) => p.ceintures.includes(SOMMET) },
  { id: 'regne', nom: 'Le règne', texte: '5 défenses dans une carrière', ok: (p) => p.totaux.defenses >= 5 },
  { id: 'trente', nom: 'Trente victoires', texte: '30 victoires dans une carrière', ok: (p) => victoires(p) >= 30 },
  { id: 'niv150', nom: 'Niveau 150', texte: 'Atteindre le niveau 150', ok: (p) => p.niveauMax >= 150 },
];
export const DEPARTS: readonly { id: Depart; nom: string; texte: string; succes: number }[] = [
  { id: 'rien', nom: 'De zéro', texte: 'Rien', succes: 0 },
  { id: 'pecule', nom: 'Pécule', texte: '2 500 €', succes: 4 },
  { id: 'carte', nom: 'Carte rare', texte: 'Dans ton deck', succes: 8 },
  { id: 'coach', nom: 'Entraîneur', texte: 'Un au niveau 2', succes: 12 },
  { id: 'talent', nom: 'Talent', texte: '+2 à toutes tes stats', succes: 17 },
  { id: 'epique', nom: 'Carte épique', texte: 'Dans ton deck', succes: 23 },
];
/** Les succès que cette carrière vient d'ajouter. */
export const nouveauxSucces = (p: Partie, deja: readonly string[]): Succes[] => SUCCES.filter((s) => !deja.includes(s.id) && s.ok(p));
/** La carte qu'un succès met dans les packs, s'il en a une. */
export const carteDe = (succes: string): Modele | undefined => MODELES.find((m) => m.succes === succes);
