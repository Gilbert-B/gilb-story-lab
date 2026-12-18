"""Builds src/data/cues.json (match data, hit times) and src/data/captions.json. Data: verified 34-match transcription."""
import csv,json,re,difflib,sys
G=sys.argv[1]
M=[dict(n=int(r['round']),gf=int(r['hearts_goals']),ga=int(r['opponent_goals'])) for r in csv.DictReader(open(G+'/GILB-001/data/raw/hearts_2025-26_results_transcribed.csv',encoding='utf-8-sig'))]
cs=[m for m in M if m['ga']==0]; nil=[m for m in cs if m['gf']==0]; blank=[m for m in M if m['gf']==0]
W=sum(m['gf']>m['ga'] for m in M); D=sum(m['gf']==m['ga'] for m in M); L=34-W-D
chk=dict(matches=len(M),clean=len(cs),nilnil=len(nil),scored=sum(m['gf'] for m in M),conceded=sum(m['ga'] for m in M),blank=len(blank),W=W,D=D,L=L,pts=3*W+D)
assert chk==dict(matches=34,clean=24,nilnil=13,scored=25,conceded=15,blank=18,W=13,D=15,L=6,pts=54),chk
assert 3*17+11==62
def spread(n,a,b,p=1.0): return [round(a+(b-a)*(i/(n-1))**p,3) for i in range(n)]
cues=dict(matches=M,
 sheetHits=spread(24,0.0,4.02,.72),            # 24th lands on the word "24"
 concede=spread(15,14.95,16.5,1.0),            # 15th lands on "15"
 flip24=spread(24,21.25,22.75,1.0), flip13=spread(13,27.7,30.9,1.0),
 goals=spread(25,46.75,48.75,1.0), blank=spread(18,60.0,61.5,1.0),
 loss=spread(6,68.6,69.75,1.0),
 winM=spread(17,71.7,72.95,1.0), winH=spread(13,74.35,75.7,1.0),
 drawM=spread(11,79.1,80.1,1.0), drawH=spread(15,79.1,80.5,1.0),
 sink=spread(13,89.0,91.2,1.0))
json.dump(cues,open('src/data/cues.json','w'),indent=0)
# captions: approved script wording on the recorded timing
srt=open(G+'/GILB-001/production/final/GILB001_Hearts_of_Oak_Final.en.srt',encoding='utf-8-sig').read().strip().split('\n\n')
ws=[w for s in json.load(open('timing/words.json',encoding='utf-8')) for w in s['words']]
sec=lambda t:sum(float(x)*k for x,k in zip(t.replace(',','.').split(':'),(3600,60,1)))
N=lambda s:re.sub(r'[^a-z0-9.]','',s.lower()).strip('.')
toks=[]
for c in srt:
    l=c.split('\n'); a,b=[sec(x) for x in l[1].split(' --> ')]
    for w in ' '.join(l[2:]).split(): toks.append(dict(w=w,a=a,b=b,s=None))
sm=difflib.SequenceMatcher(None,[N(t['w']) for t in toks],[N(w['w']) for w in ws],autojunk=False)
for i,j,k in sm.get_matching_blocks():
    for q in range(k): toks[i+q]['s']=ws[j+q]['s']
miss=[t['w'] for t in toks if t['s'] is None]
i=0
while i<len(toks):
    if toks[i]['s'] is None:
        j=i
        while j<len(toks) and toks[j]['s'] is None: j+=1
        lo=toks[i-1]['s'] if i and toks[i-1]['a']==toks[i]['a'] else toks[i]['a']-.35
        hi=toks[j]['s'] if j<len(toks) and toks[j]['a']==toks[i]['a'] else toks[i]['b']
        for q in range(i,j): toks[q]['s']=lo+(hi-lo)*(q-i+1)/(j-i+1)
        i=j
    i+=1
# pages of <=6 words / 30 characters, never across sentences
pages=[]
from itertools import groupby, combinations
for _,grp in groupby(toks,key=lambda t:t['a']):
    g=list(grp); L=lambda x:sum(len(t['w'])+1 for t in x)-1
    n=1
    while True:   # fewest pages that fit, most even split, prefer breaks after punctuation
        best=None
        for cut in combinations(range(1,len(g)),n-1):
            ps=[g[i:j] for i,j in zip((0,)+cut,cut+(len(g),))]
            if max(map(L,ps))>30: continue
            c=sum(L(q)**2 for q in ps)-sum(120 for q in ps[:-1] if q[-1]['w'][-1] in ',.')
            if best is None or c<best[0]: best=(c,ps)
        if best: pages+=best[1]; break
        n+=1
out=[]
for k,p in enumerate(pages):
    s=p[0]['s']; nxt=pages[k+1][0]['s'] if k+1<len(pages) else 97.6
    e=min(nxt,p[0]['b']+.35) if k+1<len(pages) and pages[k+1][0]['a']!=p[0]['a'] else nxt
    out.append(dict(s=round(s-.05,2),e=round(e-.05,2),w=[[t['w'],round(t['s'],2)] for t in p]))
json.dump(out,open('src/data/captions.json','w',encoding='utf-8'),ensure_ascii=False)
print(chk,'\nnot directly matched, interpolated:',miss,'\npages',len(out)); [print(p['s'],p['e'],' '.join(w[0] for w in p['w'])) for p in out]
