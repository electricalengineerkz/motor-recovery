"""Сопоставление строк для шагов 1 и 0,5 мс. Сравнение скоростей и числа успешных случаев."""
from pathlib import Path
import sys,csv,json
from collections import Counter
def check(A,B):
    r={}
    for name,n,expected in [('baseline',6750,(2109,464,0,1277)),('midpoints',1856,(765,134,0,340)),('load15',6750,(556,130,0,436)),('stiff',6750,(0,0,0,0))]:
        def load(folder):
            with (Path(folder)/(name+'.csv')).open(encoding="utf8",newline='') as f:
                return [list(map(float,row)) for row in list(csv.reader(f))[1:]]
        one=load(A);fine=load(B)
        assert len(one)==len(fine)==n
        assert len({tuple(v[:5]) for v in one})==n
        hist=Counter()
        misses=0;delta=0;groups=Counter(); zeros=0;outside=0
        for v,w in zip(one,fine):
            assert v[:6]==w[:6] and v[5]==2*v[1]+v[3]+80
            delta=max(delta,max(abs(x-y) for i,(x,y) in enumerate(zip(v,w)) if i>=6 and i not in (10,14,18,22)))
            mask=tuple(int(v[i]) for i in [10,14,18,22]);hist[mask]+=1
            for i in [10,14,18,22]:
                assert all(int(row[i])==int(min(row[i-1],row[i-2])>=.94) for row in [v,w])
                misses+=int(v[i]!=w[i])
            groups[tuple(v[:4])]+=mask[3]
            if mask==(0,0,0,1) and any(v[i]==0 for i in (8,12,16)):zeros+=1
            if mask==(0,0,0,1) and max(min(v[i-2],v[i-1]) for i in [10,14,18])<.92 and min(v[20:22])>=.96:outside+=1
        nh=n//len(groups)
        err=sum(min(k,nh-k) for k in groups.values())
        changed=sum(cnt for (e,m,l,d),cnt in hist.items() if len({e,m,l})>1)
        vals=(changed,hist[0,0,0,1],hist[1,1,1,0],err)
        assert vals==expected,(name,vals)
        assert not misses and delta<.00001
        r[name]={"sets":n,"changed":changed,"only_D":vals[1],"only_long_all":vals[2],"error_bound":err,"hits_differ_by_step":misses,"max_speed_change":delta,"only_D_with_any_A_end_zero":zeros,"only_D_at_96_vs_all_below_92":outside,"pattern_counts_EMLD":{"".join(map(str,c)):k for c,k in sorted(hist.items())}}
    return r
if __name__=='__main__':
    a,b=(sys.argv[1:3] if len(sys.argv)>2 else ['supplement','fine_check'])
    data=check(a,b)
    print(json.dumps(data,indent=2))
    (Path(a)/"step_check.json").write_text(json.dumps(data,indent=2)+'\n',encoding="utf8")
