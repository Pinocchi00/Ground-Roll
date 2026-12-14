"""Compose les sons du jeu à partir des enregistrements CC0 (voir src/assets/sons/LICENCES.md).
Tout est en ré mineur : des cuivres graves, des timbales, des tambours, un marimba très bas.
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

class Boucle(Piste):
    """Une musique sans début ni fin : ce qui dépasse revient au départ, réverbération comprise."""
    def met(s, x, t, g=1., salle=True):
        c, n = (s.x if salle else s.sec), len(s.x); i = int(round(t * SR)) % n
        while len(x):
            k = min(len(x), n - i); c[i:i + k] += g * x[:k]; x = x[k:]; i = 0
    def fini(s, crete, salle=.3, queue=2.2, pousse=1.):
        n = len(s.x); r = alea.standard_normal(int(queue * SR)) * np.exp(-np.arange(int(queue * SR)) / SR * 6.9 / queue); r = passe(passe(r, 2600, 'low'), 160, 'high'); r /= np.sqrt((r ** 2).sum())
        y = s.x + salle * np.fft.irfft(np.fft.rfft(s.x) * np.fft.rfft(r, n), n) + s.sec
        y = passe(np.r_[y, y, y], 45, 'high')[n:2 * n]; y = np.tanh(pousse * y / np.abs(y).max() * 1.1); y = y / np.abs(y).max() * crete
        return np.r_[y, y[:int(.8 * SR)]]  # un peu de rab : la boucle se prend n'importe où

SONS = {}
RE2, LA2, RE3, FA3, SOL3, LA3, SIB3, DO4, RE4, FA4, SOL4, LA4 = 38, 45, 50, 53, 55, 57, 58, 60, 62, 65, 67, 69
def grosse(m=.9, ton=0): return fichier('bdrum_muted_fff_1', m, .3, ton)
def timbale(m=1., chute=.8, ton=0): return fichier('Timpani1_Hit_v3_rr1_Sum', m, chute, ton)
# Les timbales enregistrées ne sonnent pas la même note : on mesure, puis on accorde sur le ré.
def _fond(nom):
    x = rogne(lire(S, nom)); w = x[int(.05 * SR):int(.9 * SR)]; F = np.abs(np.fft.rfft(w * np.hanning(len(w)), 1 << 18)); fr = np.fft.rfftfreq(1 << 18, 1 / SR); m = (fr > 60) & (fr < 240)
    return 69 + 12 * np.log2(fr[m][np.argmax(F[m])] / 440)
_t = _fond('Timpani1_Hit_v3_rr1_Sum')
def accord(note):
    """Le décalage, en demi-tons, qui amène la timbale sur la note, à l'octave la plus proche."""
    return (note - _t + 6) % 12 - 6
def cuivres(p, t, notes, d, g=1., trompettes=False):
    """Un accord de cuivres graves : l'attaque aux trombones, la tenue aux cors."""
    for n in notes:
        p.met(joue('trombone', n, min(d, .55), .18), t, .75 * g); p.met(joue('cor', n if n >= 46 else n + 12, d, .3), t, .5 * g)
    if trompettes: p.met(joue('trompette-long', notes[-1] + 12, d, .3), t, .34 * g)

# ---- Les dés : une note grave par face, toutes de la même gamme ----
FACES = [RE3, FA3, SOL3, LA3, DO4, RE4, FA4, SOL4]
for i, n in enumerate(FACES):
    p = Piste(.62); p.met(fichier(f'die-throw-{1 + i % 4}', .5, .22, -5), 0, salle=False); p.met(grosse(.25, 3), 0, .5); p.met(joue('marimba', n, .34, .22), 0, 1.)
    SONS[f'face{i}'] = p.fini(.6, .1, .5, 1.8)
p = Piste(.62); p.met(fichier('dice-shake-1', 1, .5, -4, .1), 0, salle=False); SONS['roule'] = p.fini(.5)
p = Piste(.26); p.met(fichier('chips-stack-3', 1, .2, -5), 0, salle=False); SONS['jeton'] = p.fini(.4)
ACCORD = [RE3, LA3, RE4, FA4, LA4]
for k in (2, 3, 4, 5):
    p = Piste([0, 0, .8, 1.2, 1.7, 2.3][k]); long = [0, 0, .25, .5, .8, 1.2][k]
    for j, n in enumerate(ACCORD[:k]): p.met(joue('marimba', n, .5, .3), j * .05, .8); p.met(joue('trombone' if n <= 65 else 'trompette', n, min(long, .5), .2), j * .05, .5)
    fin = (k - 1) * .05; p.met(grosse(), fin, .8)
    if k >= 3: cuivres(p, fin, (RE2 + 12, LA3, RE4), long, .7); p.met(timbale(.8, .7, accord(RE3)), fin, .9)
    if k >= 4: p.met(fichier('bdrum_fff_1', 1, .7, 0, .3), fin, .9); p.met(clameur(long + .4, 1., .6, .1), fin + .05, .6)
    if k == 5: cuivres(p, fin, (FA4,), long, .5, True); p.met(fichier('crash_hit_ff_tight', .35), fin)
    SONS[f'pareils{k}'] = p.fini(.85, .2, .8, 1.5)

# ---- Les gestes ----
p = Piste(.14); p.met(fichier('chip-lay-3', 1, .1, -6), 0, salle=False); SONS['touche'] = p.fini(.4)
p = Piste(.4); p.met(fichier('card-slide-4', 1, .32, -4), 0, salle=False); SONS['onglet'] = p.fini(.35)
p = Piste(.8); p.met(fichier('card-place-2', 1., .3, -4), 0, salle=False); p.met(grosse(.4, 5), .01, .6); p.met(joue('marimba', RE3, .4, .3), .02, .7); p.met(joue('marimba', LA3, .4, .3), .09, .6); SONS['carte'] = p.fini(.7, .15, .6, 1.5)
p = Piste(1.1); p.met(fichier('cards-pack-open-1', 1, .6, -4), 0, salle=False); p.met(enveloppe(rogne(lire(S, 'Timpani3_Roll_v5_rr1_Sum')), 1., .1, .7), 0, .6); SONS['caisse'] = p.fini(.7)
p = Piste(2.2); p.met(fichier('bdrum_fff_1', 1., .9, 0, .4), 0); p.met(timbale(1., 1., accord(RE3)), 0); cuivres(p, .02, (RE3, LA3, RE4), 1.3, .9, True)
for j, n in enumerate((RE3, LA3, RE4, FA4, LA4)): p.met(joue('marimba', n, .5, .4), .05 + j * .07, .6)
for n in (RE3, FA3): p.met(foule(n, 1.1, 'ou', .7, .3), .2, .5)
SONS['legendaire'] = p.fini(.9, .3, 1.2, 1.6)
p = Piste(.8); p.met(fichier('chips-handle-1', .8, .4, -5), 0, .7, salle=False); p.met(grosse(.4, 2), .02, .7); p.met(joue('marimba', LA3, .3), .03, .7); p.met(joue('marimba', RE4, .4, .3), .13, .8); SONS['progres'] = p.fini(.7, .15, .6, 1.5)
p = Piste(.6); p.met(fichier('chips-handle-5', 1, .45, -4), 0, salle=False); SONS['argent'] = p.fini(.5)

# ---- Le combat ----
def gong(p, t, g=1.):
    """La cloche du round : une barre de métal descendue très bas, un coup de bois dessus."""
    x = vitesse(brut(INSTR['carillon'][79]), 2 ** ((RE4 - 5 - 79) / 12)); p.met(enveloppe(x, .7, 1., 0), t, g); p.met(grosse(.2, 8), t, .5 * g)
p = Piste(1.5); gong(p, 0); p.met(fichier('bdrum_fff_1', .8, .7, 0, .3), 0, .8); SONS['round'] = p.fini(.8, .2, .9, 1.6)
p = Piste(1.9); gong(p, 0); gong(p, .27); p.met(clameur(1., 1., .7), .1, .5); SONS['cloche'] = p.fini(.8, .2, .9, 1.5)
# Les coups : du mat et du grave, comme un gant sur un sac. Le claquement reste court.
for i, (m, ton) in enumerate(((1., 2), (.95, 4), (1., 0))):
    p = Piste(.24); p.met(fichier('bdrum_muted_fff_1', m, .12, ton), 0); p.met(fichier('snare3_fff_1', .3, .04, -9), .002, salle=False); p.met(passe(fichier('Clap_rr%d' % (1 + i), .5, .06, -12), 1800, 'low'), .003, salle=False); SONS[f'coup{i}'] = p.fini(.85, .05, .3, 2.6)
for i, ton in enumerate((-1, 1)):
    p = Piste(.8); p.met(fichier('bdrum_fff_1', 1.1, .45, ton, .25), 0); p.met(fichier('bdrum_muted_fff_1', .9, .2, ton + 3), .002); p.met(fichier('snare3_fff_1', .5, .12, -7), .003); p.met(timbale(.5, .5, accord(RE3)), 0); SONS[f'fort{i}'] = p.fini(.93, .12, .6, 3.2)
p = Piste(.34); p.met(passe(fichier('card-slide-3', 1, .26, -2), 350, 'high'), 0, salle=False); SONS['esquive'] = p.fini(.35)
p = Piste(.7); p.met(grosse(.9, -2), 0); p.met(fichier('chips-collide-3', .5, .25, -17), .01); p.met(fichier('chips-handle-6', .4, .4, -15), .03); SONS['cage'] = p.fini(.8, .15, .5, 2.)
p = Piste(1.2); p.met(fichier('bdrum_fff_1', 1.1, .6, -2, .3), .03); p.met(grosse(.8, -3), .03); p.met(timbale(.7, .6, accord(LA2)), .03); p.met(clameur(.6, 3, .5), .08, .5); SONS['sol'] = p.fini(.92, .15, .7, 2.6)
p = Piste(.6); p.met(fichier('card-shove-4', .9, .4, -3), 0, salle=False); p.met(grosse(.4, 4), .05, .6); SONS['releve'] = p.fini(.6, .1, .4, 1.5)
p = Piste(2.5); p.met(fichier('bdrum_fff_1', 1.2, 1., -1, .4), 0); p.met(grosse(1., -3), 0); p.met(fichier('snare3_fff_1', .6, .3, -6), 0); p.met(timbale(1., 1.2, accord(RE3)), 0); cuivres(p, .02, (RE2, LA2, RE3), 1., .8); p.met(clameur(1.6, 1., .9, .06), .07, 1.3); SONS['knockdown'] = p.fini(.95, .2, 1.2, 2.6)
x = lire(S, 'foule_monte'); x = x / np.abs(x).max()
p = Piste(1.9); p.met(enveloppe(x[int(.75 * SR):], 1.6, .3, .1), 0, .9); p.met(enveloppe(rogne(lire(S, 'Timpani3_Roll_v5_rr1_Sum')), 1.6, .3, .9), 0, 1.8); SONS['soumission'] = p.fini(.85, .1, .6, 1.5)
p = Piste(1.5); p.met(enveloppe(x[int(3.1 * SR):], 1.1, .4, .02), 0, 1.); SONS['echappe'] = p.fini(.6, .1)
p = Piste(1.7); p.met(grosse(), 0); p.met(grosse(), .28); p.met(grosse(1, 1), .56); p.met(timbale(.9, .9, accord(RE3)), .56); cuivres(p, .56, (RE3, LA3, RE4), .7, .8); p.met(clameur(.8, 1., .5, .2), .6, .8); SONS['miracle'] = p.fini(.88, .2, 1., 1.7)
# Le fond de salle : six secondes qui bouclent sans couture.
x = passe(lire(S, 'foule_acclame'), 1300, 'low'); n, f = 6 * SR, int(1.2 * SR); x = x[int(3.2 * SR):int(3.2 * SR) + n + f]; y = x[:n].copy(); r = np.sqrt(np.linspace(0, 1, f)); y[:f] = x[:f] * r + x[n:n + f] * r[::-1]; SONS['salle'] = np.r_[y, y[:SR // 2]] / np.abs(y).max() * .5

# ---- Les airs : si bémol, do, ré. Trois accords qui montent, aux cuivres graves ----
def montee(p, t0, q, g=1.):
    for k, (b, d) in enumerate((((46, 53, 58, 62), q), ((48, 55, 60, 64), q))): cuivres(p, t0 + k * q, b, d * .95, .8 * g); p.met(timbale(.7, .6, accord(b[0])), t0 + k * q, .8 * g); p.met(grosse(), t0 + k * q, .6 * g)
def arrive(p, t, d, g=1.):
    cuivres(p, t, (RE2, LA2, RE3, LA3, RE4), d, g, True); p.met(joue('trompette', RE4, .5, .2), t, .5 * g); p.met(joue('trompette-long', LA4, d, .4), t, .28 * g)
    p.met(timbale(1., 1.5, accord(RE3)), t, 1.2 * g); p.met(fichier('bdrum_fff_1', 1., 1., 0, .4), t, g); p.met(fichier('crash_hit_ff_tight', .3), t)
p = Piste(3.1); montee(p, .02, .36); arrive(p, .74, 1.3); p.met(clameur(1.5, 1., .8, .2), .8, .8); SONS['victoire'] = p.fini(.94, .22, 1.3, 1.7)
p = Piste(5.); q = .42
for t, n in ((0, RE3), (.5, FA3), (1, LA3), (1.5, DO4)): cuivres(p, .02 + t * q, (n - 12, n), .5 * q, .8); p.met(grosse(), .02 + t * q, .7)
T = .02 + 2 * q; montee(p, T, q); T += 2 * q; arrive(p, T, 2.3, 1.1)
for n in (RE3, FA3, LA3): p.met(foule(n, 1.8, 'ou', .8, .3), T + .1, .5)
for k in range(4): p.met(timbale(.5, .5, accord(RE3)), T + (1.5 + k * .25) * q * 2, .5 + .12 * k)
p.met(clameur(2.3, 1., 1.1, .25), T + .1, 1.); SONS['ceinture'] = p.fini(.95, .25, 1.6, 1.7)
p = Piste(2.9); q = .5
for t, n, d in ((0, FA3, .95), (1, 52, .95), (2, RE3, 2.4)): cuivres(p, .02 + t * q, (n - 12, n), d * q, .8); p.met(joue('marimba', n, .5, .3), .02 + t * q, .4)
p.met(timbale(.9, 1.2, accord(RE3)), .02 + 2 * q); p.met(grosse(1, -3), .02 + 2 * q); SONS['defaite'] = p.fini(.85, .28, 1.4, 1.5)
p = Piste(2.2); p.met(fichier('card-slide-4', 1, .3, -4), 0, .5, salle=False); cuivres(p, .12, (48, 55, 60), .32, .8); cuivres(p, .46, (RE3, LA3, RE4), 1., 1., True); p.met(timbale(.9, 1., accord(RE3)), .46); p.met(fichier('bdrum_fff_1', .9, .8, 0, .3), .46); p.met(clameur(.8, 1., .6, .3), .6, .5); SONS['signature'] = p.fini(.9, .2, 1., 1.6)
p = Piste(6.2); q = .68
for t, n, d in ((0, RE3, .95), (1, LA3, .95), (2, SIB3, 1.4), (3.5, LA3, .45), (4, FA3, .95), (5, SOL3, .95), (6, RE3, 2.4)): p.met(joue('cor', n, d * q, .35), .03 + t * q, .9); p.met(joue('cor', n - 12, d * q, .35), .03 + t * q, .5); p.met(joue('marimba', n, .7, .5), .03 + t * q, .4)
for t, acc in ((0, (RE3, FA3)), (2, (46, FA3)), (4, (46, RE3)), (6, (RE2, LA2))): [p.met(foule(n, 1.9 * q, 'ou', .6, .25), .03 + t * q, .4) for n in acc if n > 44]; p.met(timbale(.7, 1.3, accord(acc[0])), .03 + t * q, .6)
SONS['adieu'] = p.fini(.88, .32, 1.8, 1.4)

# ---- La musique. Douce pendant la carrière, tendue pendant le combat ----
# Carrière : 90 à la minute, douze mesures. Un battement de cœur, un motif de marimba très grave, des cors qui chantent.
q = 60 / 90; M = 4 * q; p = Boucle(12 * M)
ACC = [(RE3, FA3, LA3), (RE3, FA3, LA3), (46, RE3, FA3), (48, 52, SOL3), (RE3, FA3, LA3), (RE3, FA3, LA3), (46, RE3, FA3), (48, 52, SOL3), (43, 46, RE3), (46, RE3, FA3), (48, 52, SOL3), (45, 52, LA3)]
CHANT = [(1, 0, LA3, 2), (1, 2, SOL3, 1), (1, 3, FA3, 1), (2, 0, FA3, 3), (3, 0, SOL3, 2), (3, 2, 52, 2), (4, 0, RE3, 4), (5, 0, LA3, 2), (5, 2, DO4, 2), (6, 0, SIB3, 3), (6, 3, LA3, 1), (7, 0, SOL3, 4), (8, 0, SIB3, 2), (8, 2, LA3, 1), (8, 3, SOL3, 1), (9, 0, LA3, 3), (9, 3, FA3, 1), (10, 0, SOL3, 4), (11, 0, LA3, 3.6)]
for m, acc in enumerate(ACC):
    t = m * M
    for n in acc: p.met(passe(joue('cor', n, M * .96, .5), 900, 'low'), t, .26)
    p.met(passe(joue('cor', acc[0] - 12, M * .96, .5), 500, 'low'), t, .42)
    for k, n in enumerate((acc[0], acc[2], acc[1] + 12, acc[2], acc[0], acc[2], acc[1] + 12, acc[0] + 12)): p.met(joue('marimba', n, .5, .35), t + k * q / 2, .2 + .08 * (k % 4 == 0))
    for b, g in ((0, .8), (.5, .4), (2, .65), (2.5, .35)): p.met(passe(grosse(.8, -4), 700, 'low'), t + b * q, g)
    p.met(passe(timbale(.6, 1., accord(acc[0])), 900, 'low'), t, .35)
    if m % 4 == 3: [p.met(passe(timbale(.5, .5, accord(acc[0])), 1100, 'low'), t + b * q, .18 + .06 * b) for b in (3, 3.5)]
for m, b, n, d in CHANT: p.met(joue('cor', n, d * q * .97, .35, ), m * M + b * q, .46); p.met(foule(n, d * q * .95, 'ou', .3, .12), m * M + b * q, .16)
SONS['musique-camp'] = p.fini(.8, .42, 2.4, 1.3)
# Combat : 100 à la minute, huit mesures. Trombones hachés sur le ré, tambours, cors en montée.
q = 60 / 100; M = 4 * q; p = Boucle(8 * M)
BASSE = [RE3, RE3, RE3, RE3, 46, 46, 48, 48]
for m, b in enumerate(BASSE):
    t = m * M
    for k, x in enumerate((1, 0, 1, 1, 0, 1, 1, 0)):
        if x: p.met(joue('trombone', b - 12 if b > 48 else b - 5 if b == 46 and k == 6 else b, .16, .08), t + k * q / 2, .5 if k % 4 == 0 else .36)
    for k, g in ((0, 1.), (.75, .45), (1.5, .6), (2, .9), (2.75, .45), (3.5, .6)): p.met(grosse(.6, -2), t + k * q, .75 * g)
    for k in (1, 3): p.met(fichier('snare3_rimshot_ff_1', .35, .12, -7), t + k * q, .5)
    for k in range(8): p.met(passe(fichier('snare3_rimshot_ff_1', .2, .05, -3), 2500, 'low'), t + (k / 2 + .25) * q, .1)
    p.met(timbale(.7, .6, accord(b)), t, .5)
    for n in ((RE3, LA3) if b == RE3 else (b, b + 7)): p.met(passe(joue('cor', n, M * .95, .3), 1100, 'low'), t, .24)
for m, b, n, d in ((2, 0, LA3, 2), (2, 2, SOL3, 1), (2, 3, FA3, 1), (3, 0, SOL3, 2), (3, 2, LA3, 2), (4, 0, SIB3, 3), (4, 3, LA3, 1), (5, 0, FA3, 4), (6, 0, SOL3, 2), (6, 2, SIB3, 2), (7, 0, DO4, 3.6)): p.met(joue('cor', n, d * q * .95, .25), m * M + b * q, .42); p.met(joue('trombone', n, .4, .2), m * M + b * q, .2)
SONS['musique-combat'] = p.fini(.85, .28, 1.4, 1.7)

# ---- L'équilibre : mesuré au-dessus de 300 Hz, ce qu'un téléphone restitue vraiment ----
NIVEAUX = {'face': -13, 'roule': -20, 'jeton': -21, 'touche': -24, 'onglet': -25, 'pareils2': -12, 'pareils3': -10, 'pareils4': -9, 'pareils5': -8, 'carte': -13, 'caisse': -15, 'legendaire': -8.5,
           'progres': -13, 'argent': -18, 'round': -11, 'cloche': -11, 'coup': -13, 'fort': -8.5, 'esquive': -23, 'cage': -13, 'sol': -10, 'releve': -18, 'knockdown': -7.5, 'soumission': -11, 'echappe': -14,
           'miracle': -9, 'salle': -20, 'victoire': -7.5, 'ceinture': -7.5, 'defaite': -10, 'signature': -8.5, 'adieu': -10, 'musique-camp': -14, 'musique-combat': -11}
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
