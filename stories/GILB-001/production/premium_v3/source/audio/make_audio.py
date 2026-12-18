"""Hearts of Oak premium: original felt-piano score + football sound effects, synthesised in code.
No samples, loops or third-party audio; fixed seeds. SFX read src/data/cues.json, the same cues the picture uses.
Run: python audio/make_audio.py   ->  public/mix.wav (48 kHz stereo) + stems in audio/stems/"""
import json, os, subprocess, sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from fix_s import fix_s
import numpy as np
from scipy.io import wavfile
from scipy.ndimage import uniform_filter1d
from scipy.signal import butter, sosfilt, lfilter, fftconvolve, resample_poly
SR=48000; DUR=2988/30; N=int(round(DUR*SR))
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
C=json.load(open(f"{ROOT}/src/data/cues.json",encoding="utf-8"))
rng=np.random.default_rng(1911)
T=lambda n:np.arange(int(n))/SR
def filt(x,f,k): return sosfilt(butter(2,f,k,fs=SR,output="sos"),x,axis=0)
lp=lambda x,f:filt(x,f,"low"); hp=lambda x,f:filt(x,f,"high"); bp=lambda x,a,b:filt(x,[a,b],"band")
mtof=lambda m:440*2**((m-69)/12)
def add(buf,s,t,pan=0,g=1):
    i=int(round(t*SR)); th=(pan+1)*np.pi/4
    if i<0: s=s[-i:]; i=0
    n=min(len(s),N-i)
    if n>0: buf[i:i+n,0]+=s[:n]*np.cos(th)*1.414*g; buf[i:i+n,1]+=s[:n]*np.sin(th)*1.414*g
def noise(n): return rng.standard_normal(int(n))
def verb(x,dec,wet,seed):
    r=np.random.default_rng(seed); n=int(dec*SR); e=np.exp(-T(n)*6.9/dec)
    ir=np.stack([hp(lp(r.standard_normal(n)*e,5500),250) for _ in "LR"],1); ir/=np.sqrt((ir**2).sum(0))
    return x+wet*np.stack([fftconvolve(x[:,c],ir[:,c])[:N] for c in (0,1)],1)

# ---------------------------------------------------------------- instruments
cache={}
def piano(m,d=3.2,v=1.0):
    """soft felt piano: slightly stretched partials, fast-fading highs, muted hammer"""
    k=(m,d,v)
    if k not in cache:
        n=int(d*SR); t=T(n); f=mtof(m); y=np.zeros(n); r=np.random.default_rng(m)
        for det in (-.8,.7):
            for h in range(1,10):
                fh=f*2**(det/1200)*h*np.sqrt(1+.00035*h*h)
                if fh<7000: y+=np.sin(2*np.pi*fh*t+r.uniform(0,6.28))*np.exp(-h*(.62-.12*v))*(.7*np.exp(-t*(1.0+.75*h)*(f/300)**.4)+.3*np.exp(-t*(.5+.35*h)))
        y+=.10*lp(r.standard_normal(n),600)*np.exp(-t*55)
        y*=np.minimum(1,t/.006)*np.minimum(1,(d-t)/.25); cache[k]=y/np.abs(y).max()*v
    return cache[k]
def pulse(m,d=.42):
    t=T(d*SR); f=mtof(m); return (np.sin(2*np.pi*f*t)+.22*np.sin(4*np.pi*f*t)*np.exp(-t*12))*np.exp(-t*9)*np.minimum(1,t/.006)
def bass(m,d):
    t=T(d*SR); f=mtof(m); return np.tanh(1.2*(np.sin(2*np.pi*f*t)+.28*np.sin(4*np.pi*f*t)*np.exp(-t*3)))*np.minimum(1,t/.02)*np.minimum(1,(d-t)/.12)*np.exp(-t*.5)
def kick(): t=T(.4*SR); return np.sin(2*np.pi*np.cumsum(44+62*np.exp(-t*32))/SR)*np.exp(-t*8.5)*np.minimum(1,t/.002)
def brush(): n=int(.16*SR); t=T(n); return bp(noise(n),500,2200)*np.exp(-t*26)*np.minimum(1,t/.004)*.5
def pad(ms,d):
    t=T(d*SR); out=np.zeros((len(t),2)); r=np.random.default_rng(int(sum(ms)))
    for m in ms:
        for c,ch in ((-7,0),(6,1),(0,0),(1,1)):
            p=r.uniform(0,6.28); out[:,ch]+=sum(np.sin(2*np.pi*mtof(m+c/100)*h*t+p*h)/h**1.9 for h in range(1,6))
    return lp(out,1100)*(np.minimum(1,t/.7)*np.minimum(1,(d-t)/.8))[:,None]/len(ms)/2
def add2(buf,s,t,g):
    i=int(round(t*SR)); n=min(len(s),N-i); buf[i:i+n]+=s[:n]*g

# ---------------------------------------------------------------- score, 92 BPM, A minor opening out to C major
Am,Fj,Cj,G,Em,Dm=[57,60,64,71],[57,60,64,65],[55,60,64,67],[55,59,62,67],[55,59,64,67],[57,60,62,65]
RO={id(Am):33,id(Fj):29,id(Cj):36,id(G):31,id(Em):28,id(Dm):38}
# start, end, chords, layers: p pad, n piano chord, m piano melody, a soft pulse, b bass, k kick, r brush
S=[(0,7.45,[Am,Fj,Cj,G],"pnak"),(7.45,10.55,[Dm],"pn"),(10.55,20.75,[Am,Fj,Cj,G],"pnabkr"),(20.75,24.2,[Fj,G],"pnabkr"),
   (24.2,27.65,[Dm,Em],"pn"),(27.65,32.45,[Am,Fj],"pnabkr"),(32.45,38.2,[Dm,Am,Em],"pna"),(38.2,45.2,[Am,Em,Fj],"pnbk"),
   (45.2,57.95,[Fj,G,Am,Cj],"pnmabkr"),(57.95,63.25,[Dm,Am],"pnabk"),(63.25,70.75,[Fj,G,Am],"pnab"),(70.75,81.3,[Fj,G,Am,Cj],"pnmabkr"),
   (81.3,84.65,[Dm],"p"),(84.65,88.95,[Fj,G],"pnm"),(88.95,92.75,[Am,Em],"pnb"),(92.75,97.0,[Fj,G],"pnmabkr")]
MEL={id(Fj):[(1,76),(2.5,72)],id(G):[(1,74),(2.5,79)],id(Am):[(1,76),(3,72)],id(Cj):[(.5,79),(2,76)]}
mus=np.zeros((N,2)); K,B=kick(),brush()
for a,b,ch,L in S:
    nb=max(1,round((b-a)/(60/92))); bt=(b-a)/nb; nch=max(1,round(nb/4)); bars=[(a+(b-a)*i/nch) for i in range(nch+1)]
    for i in range(nch):                                           # harmony moves evenly across the section
        t0,t1=bars[i],bars[i+1]; c=ch[i%len(ch)]; d=t1-t0
        add2(mus,pad(c,d+.9),t0-.15 if t0>.15 else 0,.15)
        if "n" in L:
            add(mus,piano(RO[id(c)]+12,3.2,.8),t0,-.2,.17)
            for j,m in enumerate(c): add(mus,piano(m,3.2,.8),t0+.012+j*.016,-.35+.2*j,.15)
            if d>2: add(mus,piano(c[2],2.4,.6),t0+d*.625,.1,.10); add(mus,piano(c[1]+12,2.4,.6),t0+d*.75,.25,.09)
        if "m" in L:
            for x,m in MEL.get(id(c),[]): add(mus,piano(m,2.8,.9),t0+x*d/4,.28,.17)
        if "b" in L: add(mus,bass(RO[id(c)]+(12 if RO[id(c)]<31 else 0),d*.6),t0,0,.12); add(mus,bass(RO[id(c)]+(12 if RO[id(c)]<31 else 0),d*.3),t0+d*.625,0,.09)
    for i in range(nb):
        t=a+i*bt; c=ch[min(nch-1,int((t-a)/(b-a)*nch))%len(ch)]
        if "k" in L and i%2==0: add(mus,K,t,0,.24)
        if "r" in L and i%2==1: add(mus,B,t,.08,.16)
        if "a" in L:
            for j in (0,1): q=2*i+j; add(mus,pulse(c[[0,2,3,1,2,3,0,2][q%8]]+12),t+j*bt/2,.4 if j else -.4,.085*(1 if j==0 else .75))
for j,m in enumerate([36,48,55,60,64,67,74]): add(mus,piano(m,2.5,.8),97.05+j*.03,-.4+.13*j,.2)
add2(mus,pad(Cj,2.55),97.0,.2)
mus=verb(hp(mus,32),2.2,.24,7)

# ---------------------------------------------------------------- effects on the picture's own cues
fx=np.zeros((N,2))
def thud(g=1):  # ball into heavy cloth
    n=int(.32*SR); t=T(n); return g*(np.sin(2*np.pi*np.cumsum(62+80*np.exp(-t*40))/SR)*np.exp(-t*17)+.55*bp(noise(n),180,1100)*np.exp(-t*30))
def boot(): n=int(.09*SR); t=T(n); return np.sin(2*np.pi*np.cumsum(120+260*np.exp(-t*90))/SR)*np.exp(-t*48)+.3*bp(noise(n),800,3500)*np.exp(-t*120)
def swish(d=.38): n=int(d*SR); t=T(n); return bp(noise(n),2200,8500)*np.minimum(1,t/.02)*np.exp(-t*11)*(1+.5*np.sin(2*np.pi*38*t))
def tick(p=0): n=int(.07*SR); t=T(n); f=mtof(79+p); return (np.sin(2*np.pi*f*t)*.6+np.sin(2*np.pi*f*2.76*t)*.25)*np.exp(-t*60)+.25*bp(noise(n),1500,5000)*np.exp(-t*160)
def tock(p=0): n=int(.14*SR); t=T(n); f=170*2**(p/12); return np.sin(2*np.pi*f*t*(1+.2*np.exp(-t*60)))*np.exp(-t*30)+.3*bp(noise(n),500,2600)*np.exp(-t*90)
def whoosh(d=.8):
    n=int(d*SR); x=np.linspace(0,1,n); z=noise(n); e=np.sin(np.pi*x)**2; return (bp(z,250,900)*(1-x)+bp(z,900,3800)*.7*e)*e
def shimmer(d=1.8):
    n=int(d*SR); t=T(n); return sum(np.sin(2*np.pi*mtof(m)*t+i)*np.exp(-t*(2.2+i*.3))*(t>i*.05) for i,m in enumerate([77,81,84,89,93,96]))/5
def crowd(d,up):  # synthetic stadium swell: many slow-moving noise bands, no recording
    n=int(d*SR); t=T(n); y=sum(bp(noise(n),f*.82,f*1.2)*(1+.5*np.sin(2*np.pi*(.7+i*.37)*t+i)) for i,f in enumerate([420,640,900,1250,1700]))/3
    return y*np.minimum(1,t/up)*np.minimum(1,(d-t)/(d*.55))**1.5
for i,t in enumerate(C["sheetHits"]): add(fx,boot(),t-.48,(i%5-2)*.2,.18); add(fx,thud(),t,(i%5-2)*.18,.75 if i==23 else .42)
add(fx,crowd(3.6,.5),3.9,0,.16)
add(fx,shimmer(),7.55,0,.16); add(fx,whoosh(1),8.75,.4,.28)
add(fx,whoosh(1.1),11.35,-.2,.34)
for i,t in enumerate(C["concede"]): add(fx,boot(),t-.72,(i%5-2)*.2,.2); add(fx,swish(),t-.28,(i%5-2)*.25,.26)
for i in range(34): add(fx,tock(i%5),20.75+i*.016,(i%6-2.5)*.25,.1)
for k,(key,st,g) in {"a":("flip24",(0,2,4,7,9),.2),"b":("flip13",(0,4,7,12),.26),"c":("blank",(0,-2,-5),.22)}.items():
    for i,t in enumerate(C[key]): add(fx,tick(st[i%len(st)]+(i//len(st))),t,(i%6-2.5)*.25,g)
for t in (35.1,37.0): add(fx,boot(),t-.6,0,.3); add(fx,thud(),t,0,.75); 
add(fx,crowd(2.0,.3),35.1,-.3,.09); add(fx,crowd(2.0,.3),37.0,.3,.09)
add(fx,boot(),42.56,0,.4); add(fx,thud(),42.98,0,.95); add(fx,whoosh(.8),43.95,0,.26)
add(fx,boot(),44.6,0,.4); add(fx,swish(.6),45.2,.1,.6); add(fx,thud(.6),45.2,0,.5); add(fx,crowd(4.2,.22),45.2,0,.26)
for i,t in enumerate(C["goals"]): add(fx,tock(3+i%5),t,(i%6-2.5)*.25,.3)
for a,b in ((51.9,53.0),(55.5,56.75)):
    n=int((b-a)*SR); f=np.linspace(120,310 if a<55 else 390,n); add(fx,np.sin(2*np.pi*np.cumsum(f)/SR)*np.linspace(.2,1,n)*np.minimum(1,(n-np.arange(n))/900),a,-.3 if a<55 else .3,.07); add(fx,tick(5),b,0,.3)
add(fx,shimmer(),65.45,.3,.14); add(fx,thud(),65.75,.3,.4)
for i,t in enumerate(C["loss"]): add(fx,tock(-5),t,-.45,.28); add(fx,tock(-5),t+.01,.45,.28)
for i,t in enumerate(C["winM"]): add(fx,tock(i*.5),t,.4,.36)
for i,t in enumerate(C["winH"]): add(fx,tock(i*.5),t,-.4,.36)
for i,t in enumerate(C["drawM"]): add(fx,tick(i*.4),t,.4,.1)
for i,t in enumerate(C["drawH"]): add(fx,tick(i*.4),t,-.4,.1)
add(fx,thud(),81.6,0,.75)
for t,g in ((85.5,.5),(86.35,.8)): add(fx,boot(),t-.55,0,.22); add(fx,thud(),t,0,g)
add(fx,crowd(2.4,.3),86.35,0,.12)
for i,t in enumerate(C["sink"]): add(fx,tock(-i*.6),t+.2,(i%6-2.5)*.2,.24)
add(fx,whoosh(1.1),92.35,0,.36); add(fx,thud(),93.45,0,.5); add(fx,shimmer(2.2),95.2,0,.1)
for t in (20.75,32.5,38.5,46.5,51.0,58.2,63.4,84.6,87.75): add(fx,whoosh(.75),t-.25,0,.2)
fx=verb(fx,.9,.12,9)

# ---------------------------------------------------------------- GilB's voice (separated from the first master), cleaned gently
sr,v=wavfile.read(f"{ROOT}/audio/voice_44k.wav"); v=v.astype(np.float64)
if v.ndim>1: v=v.mean(1)
v=resample_poly(v,160,147); v=np.pad(v,(0,max(0,N-len(v))))[:N]; v=hp(v,75); v,_=fix_s(v,SR)
w=int(.02*SR); env=np.sqrt(uniform_filter1d(v**2,w)+1e-12); db=20*np.log10(env)
gate=np.interp(db,[-58,-40],[.12,1]); gate=np.maximum.reduce([gate,np.roll(gate,int(.09*SR)),np.roll(gate,-int(.04*SR))]); gate=lfilter([1-.9985],[1,-.9985],gate); gate=np.roll(gate,-int(.01*SR))
v*=gate
act=uniform_filter1d((db>-38).astype(float),int(.28*SR)); act=np.clip(act*1.6,0,1)
def rms(x,m): return 20*np.log10(np.sqrt((x[m]**2).mean())+1e-12)
on=act>.9; V=rms(v,on)
m1=mus.mean(1); mus*=10**((V-14.5-rms(m1,on))/20); mus*=(10**(-5*act/20)*1.0)[:,None]      # 18 dB under speech, 5 dB up in pauses
fx*=10**((V+2.5)/20)*1.6*(10**(-3.5*act/20))[:,None]
vs=np.stack([v,v],1)
f=np.minimum(1,(N-np.arange(N))/(.35*SR))[:,None]; mix=(vs+mus+fx)*f
os.makedirs(f"{ROOT}/audio/stems",exist_ok=True); os.makedirs(f"{ROOT}/public",exist_ok=True)
for n,x in (("voice",vs),("music",mus),("effects",fx)): wavfile.write(f"{ROOT}/audio/stems/{n}.wav",SR,x.astype(np.float32))
raw=f"{ROOT}/audio/stems/premix.wav"; wavfile.write(raw,SR,mix.astype(np.float32))
def lufs(p,af="anull"):
    o=subprocess.run(["ffmpeg","-hide_banner","-nostats","-i",p,"-af",af+",ebur128=peak=true","-f","null","-"],capture_output=True,text=True).stderr.split("Summary:")[1]
    g=lambda k:float(o.split(k)[1].split()[0]); return g("I:"),g("Peak:")
gain=-14-lufs(raw)[0]
lim=lambda g:f"volume={g}dB,aresample=192000,alimiter=limit=0.82:attack=2:release=80:level=disabled,aresample=48000"
for _ in range(3): gain+=-14-lufs(raw,lim(gain))[0]
subprocess.run(["ffmpeg","-y","-v","error","-i",raw,"-af",lim(gain),"-c:a","pcm_s16le",f"{ROOT}/public/mix.wav"],check=True)
print("speech",round(V,1),"music under speech",round(rms(mus.mean(1),on)-V,1),"music in pauses",round(rms(mus.mean(1),act<.05)-V,1),"fx peak/voice peak",round(np.abs(fx).max()/np.abs(v).max(),2),"LUFS/TP",lufs(f"{ROOT}/public/mix.wav"),"gain",round(gain,1))
