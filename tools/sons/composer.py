"""Compose les sons du jeu à partir des enregistrements CC0 (voir src/assets/sons/LICENCES.md).
Tout est en fa, la note que chante la foule. L'air du jeu a huit notes, une par face du dé.
Usage : python composer.py <dossier des sources> <dossier de sortie des .wav>"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lire import *
from scipy.signal import butter, sosfilt, fftconvolve
S, SORTIE = sys.argv[1], sys.argv[2]
alea = np.random.default_rng(8)

# ---- Les instruments : note réelle de chaque enregistrement (numéro MIDI) ----
TP = 'Sum_SHTrumpet_'
INSTR = {  # le do4 court de la trompette glisse en hauteur : on part du ré dièse
    'trompette': {63: TP+'stac_D#3_v3_rr1', 65: TP+'stac_F3_v3_rr1', 67: TP+'stac_G3_v3_rr1', 70: TP+'stac_A#3_v3_rr1', 74: TP+'stac_D4_v3_rr1', 77: TP+'stac_F4_v3_rr1', 81: TP+'stac_A4_v3_rr1', 84: TP+'stac_C5_v3_rr1'},
    'trompette-long': {60: TP+'susvib_C3_v2_rr1', 65: TP+'susvib_F3_v2_rr1', 70: TP+'susvib_A#3_v2_rr1', 74: TP+'susvib_D4_v2_rr1', 77: TP+'susvib_F4_v2_rr1', 81: TP+'susvib_A4_v2_rr1', 84: TP+'susvib_C5_v2_rr1'},
    'trombone': {41: 'tenortbn_stac_F1_v3_rr1', 46: 'tenortbn_stac_A#1_v3_rr1', 53: 'tenortbn_stac_F2_v3_rr1', 58: 'tenortbn_stac_A#2_v3_rr1', 62: 'tenortbn_stac_D3_v3_rr1', 65: 'tenortbn_stac_F3_v3_rr1'},
    'cor': {53: 'MOHorn_sus_F2_v3_1', 57: 'MOHorn_sus_A2_v3_1', 60: 'MOHorn_sus_C3_v3_1'},
    'carillon': {79: 'glock_medium_G4', 84: 'glock_medium_C5', 91: 'glock_medium_G5', 96: 'glock_medium_C6'},
    'marimba': {65: 'Marimba_hit_Outrigger_F3_loud_01', 72: 'Marimba_hit_Outrigger_C4_loud_01', 79: 'Marimba_hit_Outrigger_G4_loud_01', 83: 'Marimba_hit_Outrigger_B4_loud_01', 89: 'Marimba_hit_Outrigger_F5_loud_01', 96: 'Marimba_hit_Outrigger_C6_loud_01'},
}
_cache = {}
def brut(nom):
    """Un enregistrement rogné, ramené à un niveau commun : les gains de la partition se comparent."""
    if nom not in _cache:
        x = rogne(lire(S, nom)); x = x - x.mean(); d = x[:int(.6 * SR)]
        _cache[nom] = x / (np.sqrt(np.sort(d ** 2)[-len(d) // 3:].mean()) + 1e-9) * .2
    return _cache[nom]
def vitesse(x, k):
    return np.interp(np.arange(0, len(x) - 1, k), np.arange(len(x)), x)
def enveloppe(x, duree, chute, montee=.002):
    n = min(len(x), int((duree + chute) * SR)); x = x[:n].copy(); m, c = int(montee * SR), min(n, int(chute * SR))
    if m: x[:m] *= np.linspace(0, 1, m)
    x[-c:] *= np.cos(np.linspace(0, np.pi / 2, c)) ** 2
    return x
def joue(inst, midi, duree, chute=.12):
    base = min(INSTR[inst], key=lambda b: abs(b - midi)); x = brut(INSTR[inst][base])
    vrai = 69 + 12 * np.log2(_juste(inst, base) / 440)
    return enveloppe(vitesse(x, 2 ** ((midi - vrai) / 12)), duree, chute)
_h = {}
def _juste(inst, base):
    """La hauteur exacte, mesurée autour de la note attendue : chaque instrument est accordé au même la 440."""
    c = (inst, base)
    if c not in _h:
        f0 = 440 * 2 ** ((base - 69) / 12); x = brut(INSTR[inst][base]); w = x[int(.04 * SR):int(1.2 * SR)]; w = w * np.hanning(len(w))
        F = np.abs(np.fft.rfft(w, 1 << 19)); f = np.fft.rfftfreq(1 << 19, 1 / SR)
        H = sum(np.interp(f * k, f, F) for k in (1, 2, 3)) if inst not in ('carillon', 'marimba') else F
        m = (f > f0 * 2 ** (-.6 / 12)) & (f < f0 * 2 ** (.6 / 12)); _h[c] = f[m][np.argmax(H[m])]
    return _h[c]
FA = 65.12  # la hauteur de la foule, mesurée
def foule(midi, duree, voix='ah', chute=.25, montee=.05):
    x = lire(S, 'foule_' + voix); x = x[int((3.4 if voix == 'ah' else 2.9) * SR):int(7 * SR)]; x = x / np.sqrt((x ** 2).mean()) * .13
    return enveloppe(vitesse(x, 2 ** ((midi - FA) / 12)), duree, chute, montee)
def clameur(duree, debut=1.0, chute=.6, montee=.12):
    x = lire(S, 'foule_acclame'); x = x[int(debut * SR):]; return enveloppe(x / np.sqrt((x[:SR] ** 2).mean()) * .13, duree, chute, montee)
def passe(x, f, genre): return sosfilt(butter(2, f, genre, fs=SR, output='sos'), x)

class Piste:
    def __init__(s, duree): s.x = np.zeros(int(duree * SR)); s.sec = np.zeros(int(duree * SR))
    def met(s, x, t, g=1., salle=True):
        i = max(0, int(t * SR)); n = min(len(x), len(s.x) - i)
        if n > 0: (s.x if salle else s.sec)[i:i + n] += g * x[:n]
    def fini(s, crete, salle=.16, queue=.9, pousse=1.):
        n = int(queue * SR); ri = alea.standard_normal(n) * np.exp(-np.arange(n) / SR * 6.9 / queue); ri = passe(passe(ri, 5200, 'low'), 220, 'high'); ri /= np.sqrt((ri ** 2).sum())
        y = s.x + salle * fftconvolve(s.x, ri)[:len(s.x)] + s.sec; y = passe(y, 75, 'high')
        y = np.tanh(pousse * y / np.abs(y).max() * 1.1); y = y / np.abs(y).max() * crete
        f = int(.03 * SR); y[-f:] *= np.linspace(1, 0, f); return y
def fichier(nom, g=1., duree=9, ton=0., chute=.08):
    x = rogne(lire(S, nom)); x = x / np.abs(x).max(); return g * enveloppe(vitesse(x, 2 ** (ton / 12)), duree, chute, .0005)

SONS = {}
DO4, FA4, SOL4, LA4, SIB4, DO5, RE5, FA5, SOL5, LA5, DO6 = 60, 65, 67, 69, 70, 72, 74, 77, 79, 81, 84

# ---- Les dés : une note par face, toutes s'accordent entre elles ----
FACES = [FA4, SOL4, LA4, DO5, RE5, FA5, SOL5, LA5]
for i, n in enumerate(FACES):
    p = Piste(.8); p.met(fichier(f'die-throw-{1 + i % 4}', .35, .25), 0, salle=False); p.met(joue('marimba', n, .45, .25), 0, 1.); p.met(joue('carillon', n + 12, .4, .3), 0, .3)
    SONS[f'face{i}'] = p.fini(.5)
p = Piste(.62); p.met(fichier('dice-shake-1', 1, .5, chute=.1), 0, salle=False); SONS['roule'] = p.fini(.36)
p = Piste(.3); p.met(fichier('chips-stack-3', 1, .25), 0, salle=False); SONS['jeton'] = p.fini(.3)
ACCORD = [FA4, LA4, DO5, FA5, LA5]
for k in (2, 3, 4, 5):
    p = Piste([0, 0, .9, 1.1, 1.9, 2.8][k]); long = [0, 0, .22, .35, .7, 1.2][k]
    for j, n in enumerate(ACCORD[:k]):
        t = j * .055
        p.met(joue('marimba', n + 12, .5, .3), t, .7); p.met(joue('trompette' if k < 4 else 'trompette-long', n, long, .2), t, .42)
        if k >= 3: p.met(joue('carillon', n + 24 if n < 72 else n + 12, .5, .4), t, .22)
    fin = (k - 1) * .055
    if k >= 4:
        for n in (DO4, FA4, LA4): p.met(foule(n, long + .25), fin, .55)
        p.met(fichier('Timpani1_Hit_v3_rr1_Sum', .6, 1.2), fin); p.met(joue('trombone', 53, .5), fin, .6)
        for j in range(2 if k == 4 else 4): p.met(fichier('Clap_rr%d' % (1 + j % 3), .35), fin + .27 * (j + 1))
    if k == 5: p.met(fichier('crash_hit_ff_tight', .4), fin); p.met(clameur(1.2), fin + .3, .6)
    SONS[f'pareils{k}'] = p.fini([0, 0, .5, .62, .8, .88][k], .2)

# ---- Les gestes ----
p = Piste(.16); p.met(fichier('chip-lay-3', 1, .12), 0, salle=False); SONS['touche'] = p.fini(.28)
p = Piste(.42); p.met(fichier('card-slide-4', 1, .34), 0, salle=False); SONS['onglet'] = p.fini(.2)
p = Piste(1.1); p.met(fichier('card-place-2', .7), 0, salle=False)
for j, n in enumerate((FA5, LA5, DO6)): p.met(joue('marimba', n, .4, .3), .05 + j * .06, .6)
SONS['carte'] = p.fini(.5)
p = Piste(1.); p.met(fichier('cards-pack-open-1', 1), 0, salle=False); SONS['caisse'] = p.fini(.5)
p = Piste(2.4)
for j, n in enumerate((FA5, LA5, DO6, 89, 93)): p.met(joue('carillon', n, .9, .6), j * .07, .5)
for n in (DO4, FA4, LA4): p.met(foule(n, 1.2, chute=.7), .3, .5)
SONS['legendaire'] = p.fini(.7, .28, 1.2)
p = Piste(1.); p.met(fichier('chips-handle-1', .8), 0, salle=False); p.met(joue('marimba', DO5, .3), .08, .6); p.met(joue('marimba', FA5, .4, .3), .17, .7); SONS['progres'] = p.fini(.5)
p = Piste(.7); p.met(fichier('chips-handle-5', 1, .55), 0, salle=False); SONS['argent'] = p.fini(.4)

# ---- Le combat ----
def cloche(p, t, g=1.):
    x = vitesse(brut(INSTR['carillon'][79]), 2 ** ((65.5 - 79) / 12)); p.met(enveloppe(x, .5, .8, 0), t, g); p.met(fichier('chips-collide-1', .1), t, g)
p = Piste(1.5); cloche(p, 0); cloche(p, .2); SONS['round'] = p.fini(.55)
p = Piste(1.9); [cloche(p, t) for t in (0, .22, .44)]; p.met(clameur(.9), .1, .5); SONS['cloche'] = p.fini(.6)
for i, (c, m, ton) in enumerate((('Clap_rr1', .9, 3), ('Clap_rr2', .8, 5), ('Clap_rr3', .9, 1))):
    p = Piste(.28); p.met(fichier('bdrum_muted_fff_1', m, .14, ton + 4), 0); p.met(fichier(c, .5, .1, -5), .004, salle=False); SONS[f'coup{i}'] = p.fini(.55, .06, .3, 1.5)
for i, ton in enumerate((0, 2)):
    p = Piste(.75); p.met(fichier('bdrum_fff_1', 1, .4, ton, .25), 0); p.met(fichier('snare3_rimshot_ff_1', .55, .2, -4), .003); p.met(fichier('Clap_rr%d' % (i + 1), .7, .2, -3), .006); p.met(fichier(f'Timpani{1 + i}_Hit_v3_rr1_Sum', .5, .4), 0)
    SONS[f'fort{i}'] = p.fini(.86, .12, .5, 2.2)
p = Piste(.4); p.met(passe(fichier('card-slide-3', 1, .3, 4), 700, 'high'), 0, salle=False); SONS['esquive'] = p.fini(.2)
p = Piste(.7); p.met(fichier('bdrum_muted_fff_1', .8, .3), 0); p.met(fichier('chips-collide-3', .5, .25, -14), .01); p.met(fichier('chips-handle-6', .35, .4, -12), .03); SONS['cage'] = p.fini(.6, .15, .5, 1.6)
p = Piste(1.2); p.met(fichier('bdrum_fff_1', 1, .6, 0, .3), .05); p.met(joue('trombone', 53, .3), .05, .7); p.met(joue('trombone', 48, .4), .05, .5); p.met(clameur(.5, 3), .1, .5); SONS['sol'] = p.fini(.78, .15, .7, 1.6)
p = Piste(.6); p.met(fichier('card-shove-4', .8, .4, 2), 0, salle=False); p.met(joue('marimba', DO5, .25), .05, .6); SONS['releve'] = p.fini(.35)
p = Piste(2.6); p.met(fichier('bdrum_fff_1', 1.1, 1., 0, .4), 0); p.met(fichier('crash_hit_ff_tight', .5), 0); p.met(fichier('snare3_fff_1', .5, .3), 0)
for n in (41, 53, 60): p.met(joue('trombone', n, .6, .3), .02, .7)
for n in (FA4, LA4, DO5): p.met(joue('trompette', n, .5, .25), .02, .5)
p.met(clameur(1.5, 1.0, .9, .05), .08, 1.3); SONS['knockdown'] = p.fini(.92, .18, 1., 1.9)
x = lire(S, 'foule_monte'); x = x / np.abs(x).max()
p = Piste(2.1); p.met(enveloppe(x[int(.75 * SR):], 1.7, .35, .1), 0, .9); p.met(enveloppe(rogne(lire(S, 'Timpani3_Roll_v5_rr1_Sum')), 1.7, .3, .9), 0, 1.6); SONS['soumission'] = p.fini(.75, .1)
p = Piste(1.7); p.met(enveloppe(x[int(3.1 * SR):], 1.2, .4, .02), 0, 1.); SONS['echappe'] = p.fini(.5, .1)
p = Piste(1.9)
for j, n in enumerate((DO5, FA5, LA5, DO6, 89)): p.met(joue('carillon', n, .7, .5), j * .06, .5); p.met(joue('marimba', n, .4, .3), j * .06, .5)
p.met(foule(FA4, .8, chute=.5), .25, .8); p.met(foule(LA4, .8, chute=.5), .25, .6); SONS['miracle'] = p.fini(.7, .25)
# Le fond de salle : six secondes qui bouclent sans couture.
x = passe(lire(S, 'foule_acclame'), 1500, 'low'); n, f = 6 * SR, int(1.2 * SR); x = x[int(3.2 * SR):int(3.2 * SR) + n + f]; y = x[:n].copy(); r = np.sqrt(np.linspace(0, 1, f)); y[:f] = x[:f] * r + x[n:n + f] * r[::-1]; SONS['salle'] = np.r_[y, y[:SR // 2]] / np.abs(y).max() * .5  # une demi-seconde de rab : la boucle se prend n'importe où

# ---- L'air du jeu : do fa sol la, DO, la do FA ----
AIR = [(0, DO4, .45), (.5, FA4, .45), (1, SOL4, .45), (1.5, LA4, .45), (2, DO5, .95), (3, LA4, .45), (3.5, DO5, .45), (4, FA5, 1.9)]
CHOEUR = [-5, 0, 2, 4, 7, 4, 7, 0]
BASSE = [(2, 41, (53, 57, 60), .9), (3, 46, (53, 58, 62), .45), (3.5, 48, (55, 58, 64), .45), (4, 41, (53, 57, 60), 1.9)]
def air(p, t0, q, plein=True, fin=None, choeur=True, g=1.):
    """Une fois l'air. `fin` remplace la dernière note quand il doit repartir."""
    for k, (t, n, d) in enumerate(AIR):
        if k == 7 and fin: n, d = fin
        T, D = t0 + t * q, d * q
        p.met(joue('trompette', n, min(D, .5), .12), T, 1. * g)
        if D > .35: p.met(joue('trompette-long', n, D, .2), T, .95 * g)
        p.met(joue('carillon', n + 12, .5, .4), T, .16 * g)
        if choeur:
            # Sur les notes hautes, une moitié de la salle chante à l'octave du dessous, comme une vraie tribune.
            for c, h in ((CHOEUR[k], .5), (CHOEUR[k] - 12, .5)) if CHOEUR[k] > 5 else ((CHOEUR[k], .85),):
                p.met(foule(FA4 + c, D * .92, chute=.12 if D < .4 else .3, montee=.03), T - .02, h * (1. if plein else .7) * g)
            if k == 7: p.met(foule(LA4, D, chute=.4), T, .7 * g); p.met(foule(DO4, D, chute=.4), T, .7 * g)
    for t, b, acc, d in BASSE:
        if t == 4 and fin: b, acc, d = 48, (55, 58, 64), fin[1]
        T, D = t0 + t * q, d * q
        p.met(joue('trombone', b + 12 if b < 41 else b, min(D, .6), .2), T, .6 * g)
        for n in acc: p.met(joue('cor', n, D, .2), T, .32 * g)
        if plein: p.met(joue('trombone', acc[0], min(D, .5), .15), T, .35 * g)
    for t in (2, 4): p.met(fichier('Timpani1_Hit_v3_rr1_Sum', .75 * g, 1.1), t0 + t * q); p.met(fichier('bdrum_fff_1', .4 * g, .5, 0, .3), t0 + t * q)
    for t in (2, 3, 4, 5): p.met(fichier('Clap_rr%d' % (1 + t % 3), .4 * g), t0 + t * q); p.met(fichier('Clap_rr%d' % (1 + (t + 1) % 3), .3 * g, ton=-1), t0 + t * q + .012)
    for t in (0, .5, 1, 1.25, 1.5, 1.75): p.met(fichier('snare3_rimshot_ff_1', (.14 + .1 * t) * g, .12), t0 + t * q)
Q = 60 / 134
p = Piste(4.6); air(p, .03, Q); p.met(fichier('crash_hit_ff_tight', .45), .03 + 4 * Q); p.met(clameur(1.7, 1., .9, .2), .03 + 4.2 * Q, .75); SONS['victoire'] = p.fini(.9, .2, 1., 1.5)
p = Piste(10.4); air(p, .03, Q, False, (RE5, 1.4)); T = .03 + 6 * Q; air(p, T, Q); p.met(fichier('crash_hit_ff_tight', .4), T + 4 * Q)
for j, t in enumerate((6, 6.5, 7)):
    for n in (FA4, LA4, DO5, FA5): p.met(joue('trompette', n, .16, .08), T + t * Q, .4)
    p.met(joue('trombone', 53, .16), T + t * Q, .6); p.met(fichier('snare3_rimshot_ff_1', .4), T + t * Q); p.met(foule(FA4, .15, chute=.08, montee=.02), T + t * Q, .8)
T += 8 * Q
for n in (FA4, LA4, DO5, FA5, LA5): p.met(joue('trompette-long', n, 1.7, .5), T, .42); p.met(joue('trompette', n, .4), T, .3); p.met(joue('carillon', n + 12, .9, .8), T + .03 * (n % 5), .2)
for n in (53, 57, 60): p.met(joue('cor', n, 1.7, .5), T, .4)
for n in (41, 53): p.met(joue('trombone', n, .7, .4), T, .7)
for n in (DO4, FA4, LA4): p.met(foule(n, 1.8, chute=.6), T, 1.)
p.met(fichier('Timpani1_Hit_v3_rr1_Sum', 1., 2.), T); p.met(fichier('bdrum_fff_1', .7, 1.), T); p.met(fichier('crash_hit_ff_tight', .6), T); p.met(clameur(2., 1., 1.1, .2), T + .3, 1.); SONS['ceinture'] = p.fini(.92, .22, 1.2, 1.5)
# La défaite : le même départ, en mineur, aux cors. Court : on relance vite.
p = Piste(3.6); q = 60 / 96
for t, n, d in ((0, DO4, .45), (.5, FA4, .45), (1, SOL4, .45), (1.5, 68, 1.3), (3, FA4, 1.4)): p.met(joue('cor', n - 12 if n > 65 else n, d * q, .25), .03 + t * q, .8); p.met(joue('marimba', n + 12, .5, .3), .03 + t * q, .3)
for n in (41, 53, 56): p.met(joue('trombone', n, .7, .4), .03 + 3 * q, .4)
p.met(foule(FA4, .9, 'ou', .6, .2), .03 + 3 * q, .5); p.met(fichier('Timpani1_Hit_v3_rr1_Sum', .5, 1.), .03 + 3 * q); SONS['defaite'] = p.fini(.62, .25, 1.1)
# La signature : les cinq premières notes, puis la salle.
p = Piste(2.9)
for t, n, d in AIR[:5]: p.met(joue('trompette', n, min(d * Q, .4)), .03 + t * Q, .7); p.met(joue('marimba', n + 12, .4, .3), .03 + t * Q, .5)
p.met(joue('trompette-long', DO5, 1.6 * Q, .3), .03 + 2 * Q, .6); [p.met(joue('cor', n, 1.6 * Q, .3), .03 + 2 * Q, .35) for n in (53, 57, 60)]; p.met(fichier('Timpani1_Hit_v3_rr1_Sum', .7, 1.), .03 + 2 * Q); p.met(foule(LA4, 1.6 * Q), .03 + 2 * Q, .7); p.met(foule(FA4, 1.6 * Q), .03 + 2 * Q, .7); p.met(clameur(.9, 1., .7), .03 + 2.4 * Q, .7); SONS['signature'] = p.fini(.8, .2)
p = Piste(1.7)
for t, n, d in AIR[:5]: p.met(joue('marimba', n + 12, .5, .3), .02 + t * Q * .62, .8); p.met(joue('carillon', n + 12, .5, .4), .02 + t * Q * .62, .25)
p.met(foule(LA4, .4, chute=.3), .02 + 2 * Q * .62, .6); p.met(foule(FA4, .4, chute=.3), .02 + 2 * Q * .62, .6); SONS['depart'] = p.fini(.6, .2)
# La fin de carrière : l'air entier, lent, aux cors et au carillon, la foule derrière.
p = Piste(6.4); q = 60 / 88
for k, (t, n, d) in enumerate(AIR): p.met(joue('cor', n - 12 if n > 66 else n, d * q, .25), .03 + t * q, .8); p.met(joue('carillon', n + 12, .8, .7), .03 + t * q, .35); p.met(foule(FA4 + CHOEUR[k], d * q, 'ou', .25), .03 + t * q, .5)
for t, b, acc, d in BASSE: [p.met(joue('cor', n, d * q, .25), .03 + t * q, .3) for n in acc]
p.met(foule(LA4, 1.6, 'ou', .7), .03 + 4 * q, .5); p.met(clameur(1.2, 1., 1., .5), .03 + 4.6 * q, .45); SONS['adieu'] = p.fini(.75, .28, 1.4)

# ---- L'équilibre : mesuré au-dessus de 300 Hz, ce qu'un téléphone restitue vraiment ----
NIVEAUX = {'face': -18, 'roule': -27, 'jeton': -27, 'touche': -30, 'onglet': -32, 'pareils2': -16, 'pareils3': -14, 'pareils4': -12, 'pareils5': -10, 'carte': -17, 'caisse': -21, 'legendaire': -12,
           'progres': -17, 'argent': -23, 'round': -17, 'cloche': -15, 'coup': -18, 'fort': -12, 'esquive': -28, 'cage': -17, 'sol': -14, 'releve': -23, 'knockdown': -9, 'soumission': -14, 'echappe': -17,
           'miracle': -13, 'salle': -22, 'victoire': -9, 'ceinture': -8.5, 'defaite': -14, 'signature': -11, 'depart': -15, 'adieu': -12}
def niveau(x):
    w = int(.1 * SR); x = passe(x, 300, 'high'); return 10 * np.log10(np.convolve(x ** 2, np.ones(w) / w).max() + 1e-12)
for nom, y in SONS.items():
    y = y * 10 ** ((NIVEAUX.get(nom, NIVEAUX.get(nom.rstrip('0123456789'), -18)) - niveau(y)) / 20)
    SONS[nom] = .9 * np.tanh(y / .9)

if __name__ == '__main__':
    os.makedirs(SORTIE, exist_ok=True); total = 0
    for nom, y in SONS.items():
        assert np.isfinite(y).all() and np.abs(y).max() <= .93, nom
        wavfile.write(f'{SORTIE}/{nom}.wav', SR, (y * 32767).astype('<i2')); total += len(y) / SR
    print(len(SONS), 'sons', round(total, 1), 's')
