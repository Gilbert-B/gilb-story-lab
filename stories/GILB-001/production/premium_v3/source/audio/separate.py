"""Separate GilB's voice from the finished 2026-11 mix (no clean recording is archived). HTDemucs, CPU."""
import torch, soundfile as sf, numpy as np
from demucs.pretrained import get_model
from demucs.apply import apply_model
x,sr=sf.read('audio/old_mix_44k.wav',dtype='float32'); assert sr==44100
m=get_model('htdemucs'); m.eval(); torch.manual_seed(0)
w=torch.from_numpy(x.T); ref=w.mean(0); w=(w-ref.mean())/ref.std()
with torch.no_grad(): y=apply_model(m,w[None],shifts=1,overlap=.25,split=True)[0]
y=y*ref.std()+ref.mean()
v=y[m.sources.index('vocals')].numpy().T; rest=x-v
sf.write('audio/voice_44k.wav',v,44100,subtype='FLOAT'); sf.write('audio/rest_44k.wav',rest,44100,subtype='FLOAT')
