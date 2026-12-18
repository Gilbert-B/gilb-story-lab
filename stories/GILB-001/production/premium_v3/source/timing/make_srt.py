import json,sys
f=lambda s:"%02d:%02d:%02d,%03d"%(s//3600,s//60%60,s%60,round(s*1000)%1000)
P=json.load(open("src/data/captions.json",encoding="utf-8"))
open(sys.argv[1],"w",encoding="utf-8").write("\n".join(f"{i}\n{f(p['s'])} --> {f(p['e'])}\n{' '.join(w for w,_ in p['w'])}\n" for i,p in enumerate(P,1)))
bad=[(i,p['s'],p['e']) for i,p in enumerate(P) if p['e']<=p['s'] or (i and p['s']<P[i-1]['e']-1e-6)]
print(len(P),"captions; overlaps/negatives:",bad,"; shortest",min(round(p['e']-p['s'],2) for p in P))
