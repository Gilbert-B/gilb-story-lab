"""Turns "s" sounds that read as "sh" back into "s". Real sh/ch sounds (sheets, matches, champions...) are protected."""
import numpy as np
from scipy.ndimage import uniform_filter1d, gaussian_filter1d
from scipy.signal import butter, sosfiltfilt
# start, end of genuine sh/ch/j sounds in the narration (s), from audio/voice_44k.wav
KEEP=[(4.90,5.09),(6.60,6.74),(23.06,23.27),(29.17,29.36),(31.05,31.31),(50.06,50.17),(62.27,62.41),(65.22,65.65),(70.17,70.29),(83.16,83.30),(86.08,86.21),(90.36,90.55)]
def fix_s(v,SR):
    f=lambda x,a,b,o=4: sosfiltfilt(butter(o,[a,b],"band",fs=SR,output="sos"),x)
    w=int(.016*SR); p=lambda x:10*np.log10(uniform_filter1d(x**2,w)+1e-12)
    hi,lo=p(f(v,3000,11000)),p(f(v,150,2200))
    m=np.clip((hi-lo+3)/6,0,1)*np.clip((hi+56)/10,0,1)           # how much this moment is pure hiss
    t=np.arange(len(v))/SR
    for a,b in KEEP: m*=1-np.clip(np.minimum(t-a+.012,b+.012-t)/.012,0,1)
    m=np.clip(gaussian_filter1d(m,.004*SR),0,1)
    body=f(v,2300,5200,2)                                          # the "sh" region
    env=np.sqrt(uniform_filter1d(f(v,3000,6500)**2,int(.006*SR)))
    r=np.random.default_rng(5).standard_normal(len(v)); air=.75*f(r,5600,8600,2)+.45*f(r,7500,11500,2); air/=np.sqrt((air**2).mean())
    k=.8  # repair strength: 0 = untouched, 1 = full
    return v+k*(m*env*air*.5-m*body*(1-10**(-11/20))), m
