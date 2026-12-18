from scipy.io import wavfile
from scipy.signal import resample_poly
a=wavfile.read('public/mix.wav')[1]/32768
import json,re,difflib
from faster_whisper import WhisperModel
m=WhisperModel("base.en",compute_type="int8",cpu_threads=4)
seg,_=m.transcribe(resample_poly(a.mean(1),1,3).astype("float32"),word_timestamps=True)
h=[(re.sub(r"[^a-z0-9.]","",w.word.lower()).strip("."),w.start) for s in seg for w in s.words]
r=[(re.sub(r"[^a-z0-9.]","",w.lower()).strip("."),t) for p in json.load(open("src/data/captions.json",encoding="utf-8")) for w,t in p["w"]]
sm=difflib.SequenceMatcher(None,[a for a,_ in r],[a for a,_ in h],autojunk=False)
d=sorted(h[b.b+k][1]-r[b.a+k][1] for b in sm.get_matching_blocks() for k in range(b.size))
print("words",len(r),"matched",len(d),"median offset",round(d[len(d)//2],3),"95% abs",round(sorted(map(abs,d))[int(.95*len(d))],3))
for t,a,b,c,e in sm.get_opcodes():
    if t!="equal": print(t,[x for x,_ in r[a:b]],"->",[x for x,_ in h[c:e]])
