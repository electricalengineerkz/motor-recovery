"""Подсчёт исходов для одиннадцати положений провала. Файл fine.csv нужен для проверки шага, baseline.csv — для сопоставления четырёх общих режимов."""
from pathlib import Path
from itertools import product
import sys,csv,json
def read(path):
 with open(path,encoding='utf8',newline='') as f:
  r=csv.reader(f);next(r)
  return [tuple(map(float,v)) for v in r]
assert __debug__, "Do not disable assertions"
a=read(sys.argv[1] if len(sys.argv)>1 else 'shift.csv')
keys=list(product([.07,.074,.078,.082,.086],[140,180,220],[.3,.4,.5],range(40,1201,40),[.16,.24,.32,.4,.48]))
assert [v[:5] for v in a]==keys
for v in a:
 assert len(v)==19 and v[5]==2*v[1]+v[3]+80 and all(0<=s<=1 for s in v[6:])
L=[v[7:-1] for v in a]
D=[v[-1] for v in a]
flags=[[int(w>=.94) for w in r] for r in L]
h=[sum(col) for col in zip(*flags)]
q=dict(rows=len(a),profiles=12,pass_long=h,pass_D=sum(w>=.94 for w in D),
 varying=sum(min(f)!=max(f) for f in flags),
 recovered_on_later_shift=sum(any(i<j for i,j in zip(f,f[1:])) for f in flags),
 only_D=sum(max(l)<.94<=d for l,d in zip(L,D)),
 only_D_robust=sum(max(l)<.92 and d>=.96 for l,d in zip(L,D)),
 min_margin=min(abs(w-.94) for row in a for w in row[7:]),
 min_errors=sum(min(k,5-k) for k in [sum(d>=.94 for d in D[i:i+5]) for i in range(0,len(D),5)]))
if len(sys.argv)>2:
 b=read(sys.argv[2]);assert len(b)==len(a)
 assert all(v[:6]==w[:6] and len(v)==len(w) for v,w in zip(a,b))
 q['step_diff']=sum((x>=.94)!=(y>=.94) for v,w in zip(a,b) for x,y in zip(v[7:],w[7:]))
 q['step_max_abs']=max(abs(x-y) for v,w in zip(a,b) for x,y in zip(v[6:],w[6:]))
 assert q['step_diff']==0
if len(sys.argv)>3:
 b=read(sys.argv[3]);assert len(b)==len(a)
 assert all(v[:6]==w[:6] and abs(v[6]-w[6])<1e-9 for v,w in zip(a,b))
 pairs=[(v[i],min(w[j-2],w[j-1]),w[j]) for v,w in zip(a,b) for i,j in [(7,10),(12,14),(17,18),(18,22)]]
 q['reference_differences']=sum((s>=.94)!=t or (r>=.94)!=t for s,r,t in pairs)
 q['reference_max_abs']=max(abs(s-r) for s,r,t in pairs)
 assert q['reference_differences']==0
print(json.dumps(q,indent=2))
