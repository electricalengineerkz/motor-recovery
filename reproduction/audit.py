"""Сверка трёх исходных режимов с paired.csv и joined.csv. На выбеге скорость Б вычисляется по точной формуле. После включения для обоих валов используется метод Рунге — Кутты четвёртого порядка."""
import sys, json
from pathlib import Path
from itertools import product
import numpy as np
root=Path(sys.argv[1] if len(sys.argv)>1 else 'results')
def table(name): return np.genfromtxt(root/name,delimiter=',',names=True,dtype=float)
d,c=table("paired.csv"),table("joined.csv")
grid=np.array(list(product([.070,.074,.078,.082,.086],[.14,.18,.22],[.3,.4,.5],np.arange(1,31)/25,[.16,.24,.32,.40,.48])))
def verify(ok,msg):
    if not ok: raise ValueError(msg)
for data in (d,c):
    verify(np.allclose(np.array([data[n] for n in data.dtype.names[:5]]).T,grid,rtol=0,atol=1e-12),"grid order or dimensions")
X,dur,depth,gap,_=grid[::5].T
Z=X*(.25+1j)
def circuit(w):
    slip=1-w
    rotor=.022/slip+.09j
    par=1/(1/rotor+1/(3j))
    y=1/(.025+.09j+par)
    return y,abs(y*par/rotor)**2*rotor.real
def supply(a,b=None):
    ya,ka=circuit(a)
    if b is not None: yb,kb=circuit(b)
    else: yb,kb=0,0
    y=ya+yb
    v=abs(1/(1+(Z if a.ndim==1 else Z[:,None])*y))
    return v,abs(y)*v,v*v*ka,v*v*kb
# Начинаем со скорости 0,96 для обоих валов. После выхода на установившийся режим проверяем баланс моментов.
a=np.full_like(X,.96);b=a.copy()
for n in range(140):
    v,i,ta,tb=supply(a,b)
    a+=.01*(ta-.76)
    b+=.01*(tb-.85*b*b)
v,i,ta,tb=supply(a,b)
verify(max(abs(ta-.76).max(),abs(tb-.85*b*b).max())<1e-11,"steady state")
def open_step(w,E,T):
    # Число шагов одинаково для всех строк. Конец интервала точно совпадает с переключением.
    n=int(np.ceil(np.max(T)*1000));h=T/n
    def f(w):return (supply(w)[2]*E**2-.76)/.9
    for k in range(n):
        q1=f(w);q2=f(w+h*q1/2);q3=f(w+h*q2/2);q4=f(w+h*q3)
        w=np.maximum(0,w+(h/6)*(q1+2*q2+2*q3+q4))
    return w
u=open_step(a,depth,dur)
u1=open_step(u,1,gap+dur+.08)
u2=open_step(open_step(open_step(u,1,gap),depth,dur),1,.08)
u3=open_step(open_step(a,depth,2*dur),1,gap+.08)
pre=np.stack([u1,u2,u3],axis=1)
toff=2*dur+gap+.08
verify(np.max(abs(toff.repeat(5)-d["B_off_s"]))<1e-12,"off time")
def closed(hs,ids):
    H=np.array(hs)[None,:]
    W=b[:,None]/(1+b[:,None]*.85*toff[:,None]/(2*H))
    A=np.repeat(pre[:,ids],len(hs),axis=1)
    B=np.tile(W,(1,len(ids)));H=np.tile(H,(1,len(ids)))
    def f(aa,bb):
        _,_,ta,tb=supply(aa,bb)
        return (ta-.76)/.9,(tb-.85*bb*bb)/(2*H)
    h=.001
    for step in range(1000):
        k,l=f(A,B);m,n=f(A+h*k/2,B+h*l/2);o,p=f(A+h*m/2,B+h*n/2);q,r=f(A+h*o,B+h*p)
        A=np.maximum(0,A+h*(k+2*m+2*o+q)/6)
        B=np.maximum(0,B+h*(l+2*n+2*p+r)/6)
    return W,np.split(A,len(ids),axis=1),np.split(B,len(ids),axis=1)
W,As,Bs=closed([.16,.24,.32,.4,.48],[0,1,2])
base={"pre_B_error":float(abs(W.ravel()-d["B_pre"]).max()),"regimes":{}}
verify(base["pre_B_error"]<.00001,"analytic coast")
for j,(name,t) in enumerate([("one",d),("two",d),("joined",c)]):
    a1,b1=As[j].ravel(),Bs[j].ravel()
    ok=(np.minimum(a1,b1)>=.94)
    err=float(max(abs(a1-t["A_end_"+name]).max(),abs(b1-t["B_end_"+name]).max()))
    mismatch=int(np.sum(ok!=t["pass_"+name]))
    pre_err=float(np.max(abs(pre[:,j].repeat(5)-t["A_pre_"+name])))
    base["regimes"][name]=dict(passed=int(ok.sum()),max_omega_error=err,changed=mismatch,max_pre_A_error=pre_err)
    verify(err<.0001 and mismatch==0 and pre_err<.0001,"solver agreement: "+name+" "+str(base))
def refine(W,A,B):
    good=np.minimum(A,B)>=.94
    mixed=(good.any(axis=1)&(~good).any(axis=1))
    cross=good[:,:,None]!=good[:,None,:]
    sep=np.min(np.where(cross,abs(W[:,:,None]-W[:,None,:]),np.inf),axis=(1,2))
    return dict(n=int(good.size),passed=int(good.sum()),mixed=int(mixed.sum()),min_separation=float(sep.min()),amb_at_002=int((sep<=.04).sum()),amb_at_003=int((sep<=.06).sum()))
base["original"]=refine(W,As[1],Bs[1])
W2,AA,BB=closed([.2,.28,.36,.44],[1])
def interleave(odd,even):
    arr=np.empty((len(odd),9));arr[:,::2]=odd;arr[:,1::2]=even;return arr
base["refined"]=refine(interleave(W,W2),interleave(As[1],AA[0]),interleave(Bs[1],BB[0]))
print(json.dumps(base,indent=2))
(root/"audit.json").write_text(json.dumps(base,indent=2)+"\n",encoding="utf8")
