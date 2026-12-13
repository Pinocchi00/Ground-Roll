import numpy as np, os, glob
from scipy.io import wavfile
from scipy.signal import resample_poly
SR=44100
def lire(S,nom):
    f=f'{S}/sons-wav/{nom}.f32'
    if os.path.exists(f): return np.fromfile(f,dtype='<f4').astype(float)
    sr,x=wavfile.read(f'{S}/sons-bruts/{nom}.wav')
    x=x.astype(float)/({'int16':32768,'int32':2147483648,'uint8':128}.get(str(x.dtype),1))
    if x.ndim>1: x=x.mean(1)
    if sr!=SR:
        g=np.gcd(sr,SR); x=resample_poly(x,SR//g,sr//g)
    return x
def rogne(x,seuil=.02,avant=.003):
    k=np.flatnonzero(np.abs(x)>seuil*np.abs(x).max()); return x[max(0,k[0]-int(avant*SR)):]
def hauteur(x,lo=40,hi=2500):
    n=1<<17; w=x[:n]*np.hanning(min(len(x),n)); F=np.abs(np.fft.rfft(w,n)); f=np.fft.rfftfreq(n,1/SR)
    H=F.copy()
    for k in (2,3,4): H[:len(F)//k]+= .8**(k-1)*F[::k][:len(F)//k]
    m=(f>lo)&(f<hi); i=np.argmax(np.where(m,H,0)); return f[i]
N=['do','do#','ré','ré#','mi','fa','fa#','sol','sol#','la','la#','si']
def note(h): m=69+12*np.log2(h/440); r=round(m); return f'{N[r%12]}{r//12-1} {100*(m-r):+.0f}c',m
