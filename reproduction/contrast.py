"""Подсчёт серий, в которых пауза меняет преимущество режимов. Сохранение точек рисунка 2."""
from pathlib import Path
from itertools import groupby
import sys,json,csv
root=Path(sys.argv[1] if len(sys.argv)>1 else "results")
def read(name):
    with (root/name).open(encoding='utf8') as f:
        return [{k:float(v) for k,v in row.items()} for row in csv.DictReader(f)]
r=read('paired.csv')
b=read('joined.csv')
assert len(r)==len(b)==6750
for x,y in zip(r,b):
    assert all(x[k]==y[k] for k in x.keys() & y.keys())
    x.update(y)
    assert abs(x["B_off_s"]-(2*x["duration_s"]+x["gap_s"]+.08))<1e-9
    for name in ('one','joined','two'):
        x['z_'+name]=min(x['A_end_'+name],x['B_end_'+name])
        assert (x['z_'+name]>=.94)==bool(x['pass_'+name])
def key(x): return tuple(x[k] for k in ('X_pu','duration_s','source_dip_pu','H_B_s'))
families={}
for k,vs in groupby(sorted(r,key=key),key):
    v=list(vs)
    assert len(v)==30
    families[k]=v
def result(cut):
    rev=0;tbl=[0,0,0,0]
    for group in families.values():
        signs=set()
        for x in group:
            a=int(x['z_joined']>=cut);b=int(x['z_two']>=cut)
            tbl[2*a+b]+=1;signs.add(b-a)
        rev+=int({-1,1}<=signs)
    return dict(table=tbl,both_directions=rev)
tables={str(t):result(t) for t in (.90,.92,.94,.96)}
assert tables["0.94"]["table"]==[3163,464,144,2979]
assert tables["0.94"]["both_directions"]==55
with (root/"contrast.json").open('w') as f:json.dump(tables,f,indent=2)
print(tables)
with (root/"figure.csv").open("w",newline="") as f:
    u=csv.writer(f);u.writerow(["gap_s","min_joined","min_two","A_pre_joined","A_pre_two","B_pre","A_end_joined","B_end_joined","A_end_two","B_end_two"])
    for v in families[(.074,.22,.3,.24)]:
        u.writerow([v[k] for k in ('gap_s','z_joined','z_two','A_pre_joined','A_pre_two','B_pre','A_end_joined','B_end_joined','A_end_two','B_end_two')])
