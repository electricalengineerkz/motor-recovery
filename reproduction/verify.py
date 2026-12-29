"""Пересчёт результатов парных опытов и сравнение с числами из статьи."""
from pathlib import Path
from collections import Counter,defaultdict
import csv,json,sys
root=Path(sys.argv[1] if len(sys.argv)>1 else "results")
def read(name):
    with (root/name).open(encoding="utf8",newline="") as f:
        return [{k:float(v) for k,v in r.items()} for r in csv.DictReader(f)]
def check(ok,msg):
    if not ok: raise ValueError(msg)
s=read("paired.csv")
l=read("joined.csv")
check(len(s)==len(l)==6750,"row counts")
gr=defaultdict(list)
for r,q in zip(s,l):
    check(all(r[k]==q[k] for k in r.keys() & q.keys()),"misaligned records")
    r.update(q)
    check(abs(r["B_off_s"]-2*r["duration_s"]-r["gap_s"]-.08)<1e-10,"B off-time")
    check((r["time_s"],r["cutoff"],r["step_s"])==(1,.94,.001),"reference settings")
    for mode in ("one","joined","two"):
        passed=min(r["A_end_"+mode],r["B_end_"+mode])>=.94
        check(r["pass_"+mode]==int(passed),"inconsistent outcome")
    gr[tuple(r[k] for k in ("X_pu","duration_s","source_dip_pu","gap_s"))].append(r)
check(len(gr)==1350,"group count")
for group in gr.values():
    check(sorted(v['H_B_s'] for v in group)==[.16,.24,.32,.4,.48],"H grid")
for mode,expected in [("one",(4041,873)),("joined",(3123,781)),("two",(3443,840))]:
    for group in gr.values():
        check(len({(v["U_pre_"+mode],v["I_pre_"+mode]) for v in group})==1,"non-identical electrical observation")
    hist=Counter(int(sum(v["pass_"+mode] for v in group)) for group in gr.values())
    passed=sum(k*hist[k] for k in hist)
    mixed=sum(hist[k] for k in range(1,5))
    low=sum(min(k,5-k)*hist[k] for k in hist)
    print(mode, "pass",passed,"mixed",mixed,"min errors",low)
    check((passed,mixed)==expected,"pass/mixed "+mode)
    if mode=="two":
        check([hist[k] for k in range(6)]==[126,361,317,120,42,384] and low==1277,"information bound")
    else:
        pairs=Counter((int(r["pass_"+mode]),int(r["pass_two"])) for r in s)
        tab=[pairs[a,b] for a in (0,1) for b in (0,1)]
        check(tab==([2709,0,598,3443] if mode=="one" else [3163,464,144,2979]),"paired table")
check(sum(r['A_end_joined']==0 for r in s)==43,"zero-speed boundary")
demo=sorted(gr[(.078,.18,.4,.96)],key=lambda v:v["H_B_s"])
check((demo[0]["pass_two"],demo[2]["pass_two"])==(1,0),"counterexample")
for j in (0,2):
    print("Counterexample",*(demo[j][k] for k in ["H_B_s","U_pre_two","I_pre_two","B_pre","A_end_two","B_end_two"]))
for t,expected in [("0.8",[741,919]),("1",[840,1277]),("1.2",[651,1064]),("1.6",[202,322])]:
    rec=json.loads((root/"summary.json").read_text())["times"][t]
    check([rec["amb"][1],rec["err"][1]]==expected,"observation time "+t)
audit=json.loads((root/"audit.json").read_text())
for v in audit["regimes"].values():
    check(v["changed"]==0 and v["max_omega_error"]<.000017,"integrator comparison")
for name,outcome in (("original",[840,0,227]),("refined",[840,724,840])):
    check([audit[name][k] for k in ("mixed","amb_at_002","amb_at_003")]==outcome,"sensor sensitivity")
print("PASS: paired counts, control timing, observation groups, counterexample, time and sensor tables.")
