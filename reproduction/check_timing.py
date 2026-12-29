"""Сравнение двух коротких провалов с одним длинным. Буквы E, M и L задают начало в 0, g/2 и g. Буква D обозначает два провала. Во всех четырёх режимах строки момент T одинаков. Время указано в миллисекундах, постоянная инерции H_B_s — в секундах."""
from pathlib import Path
from itertools import product
import numpy as np
import sys,csv,json
base=Path(__file__).resolve().parent
out=Path(sys.argv[1] if len(sys.argv)>1 else 'supplement')
out.mkdir(exist_ok=True,parents=True)
dt=float(sys.argv[2]) if len(sys.argv)>2 else 1.
assert dt in (.5,1.)
def load(f):
    return np.genfromtxt(base/'results'/f,delimiter=',',names=True)
p,q=load('paired.csv'),load('joined.csv')
def torque(w):
    s=1-w
    y=s/(.022+1j*.09*s)
    den=1+(.025+.09j)*(y-1j/3)
    return (y-1j/3)/den,y.real/(den.real**2+den.imag**2)
def run(tag,axes,exponent=2):
    # В равновесии суммарный момент равен нулю. Начальная скорость каждого двигателя одинакова при всех H.
    X,d,e,g=np.array(list(product(*axes[:4]))).T
    hvals=np.array(axes[4])
    N=len(hvals)
    Z=X*(.25+1j)
    def mech(a,b,z):
        ya,ka=torque(a); yb,kb=torque(b)
        r=1+z*(ya+yb)
        m=1/(r.real*r.real+r.imag*r.imag)
        return ka*m-.76,kb*m-.85*b**exponent
    a=np.full(len(X),.975); b=a.copy()
    for _ in range(120):
        da,db=mech(a,b,Z);a+=da*.01;b+=db*.01
    assert max(np.max(abs(da)),np.max(abs(db)))<1e-10
    initial_v=abs(1/(1+Z*(torque(a)[0]+torque(b)[0])))
    # Ток потребляет только А. Подбираем шаг каждой строки так, чтобы последний шаг
    # заканчивался при изменении напряжения или включении Б.
    def evolve(w,ms,level=1.):
        m=int(np.ceil(np.max(ms)/dt))
        if not m:return w.copy()
        h=ms/(m*1000.)
        def f(a):
            y,k=torque(a);r=1+Z*y
            return (level*level*k/(r.real*r.real+r.imag*r.imag)-.76)/.9
        for _ in range(m):
            k=f(w);l=f(w+k*h/2);s=f(w+l*h/2);t=f(w+s*h)
            w=np.maximum(0.,w+h*(k+2*l+2*s+t)/6)
        return w
    def case(start):
        v=evolve(evolve(a,start),2*d,e)
        return evolve(v,g-start+80.)
    split=evolve(evolve(evolve(evolve(a,d,e),g),d,e),80.)
    pre=np.stack([case(0*g),case(.5*g),case(g),split],axis=1)
    # Аналитический расчёт выбега при T_load = 0.85*w**exponent, где exponent > 1.
    H=hvals[None,:];total=2*d+g+80
    b0=(b[:,None]**(1-exponent)+(exponent-1)*.85*(total[:,None]/1000.)/(2*H))**(-1/(exponent-1))
    A=np.repeat(pre[:,:,None],N,axis=2)
    B=np.repeat(b0[:,None,:],4,axis=1)
    def f(x,y):
        t,u=mech(x,y,Z[:,None,None])
        return t/.9,u/(2*H)
    h=dt/1000
    for _ in range(int(1000/dt)):
        k,l=f(A,B);m,n=f(A+k*h/2,B+l*h/2);u,v=f(A+m*h/2,B+n*h/2);r,s=f(A+u*h,B+v*h)
        A=np.maximum(0,A+h*(k+2*m+2*u+r)/6)
        B=np.maximum(0,B+h*(l+2*n+2*v+s)/6)
    speed=np.minimum(A,B)
    S=speed>=.94
    if tag=='baseline':
        for index,src,suffix in [(0,q,'joined'),(3,p,'two')]:
            assert np.array_equal(S[:,index].ravel(),src['pass_'+suffix].astype(bool))
            assert np.max(abs(A[:,index].ravel()-src['A_end_'+suffix]))<.00002
            assert np.max(abs(B[:,index].ravel()-src['B_end_'+suffix]))<.00002
            assert np.max(abs(b0.ravel()-src['B_pre']))<.000002
    # При фиксированных X, d, e и g проверяем четыре значения H на промежуточной сетке и пять на остальных.
    def counts(mask):
        D=mask[:,3]
        def comp(C):
            m=C.astype(int)*2+D.astype(int)
            tab=np.bincount(m.ravel(),minlength=4).tolist()
            t=m.reshape(-1,len(axes[3]),N)
            both=int(((t==1).any(axis=1)&(t==2).any(axis=1)).sum())
            return dict(neither=tab[0],only_D=tab[1],only_long=tab[2],both=tab[3],reversal_families=both)
        k=D.sum(axis=1)
        return dict(tables={k:comp(mask[:,i]) for i,k in enumerate('EML')},
                    D_only_against_all=int((D&~mask[:,:3].any(axis=1)).sum()),
                    all_long_but_not_D=int((~D&mask[:,:3].all(axis=1)).sum()),
                    control_sensitive=int((mask[:,:3].any(axis=1)&~mask[:,:3].all(axis=1)).sum()),
                    D_lower_bound=int(np.minimum(k,N-k).sum()))
    summary=dict(sets=int(S[:,0].size),exponent=exponent,
          initial_voltage=[float(min(initial_v)),float(max(initial_v))],
          hits=S.sum(axis=(0,2)).tolist(),zeros_A=(A==0).sum(axis=(0,2)).tolist(),
          nearest_margin=float(abs(speed-.94).min()),
          thresholds={str(t):counts(speed>=t) for t in [.90,.92,.94,.96]})
    with (out/(tag+'.csv')).open('w',newline='') as f0:
        wr=csv.writer(f0);wr.writerow(['X','d_ms','source_level','g_ms','H_B_s','T_ms','B_pre']+
          [name+'_'+var for name in 'EMLD' for var in ['A_pre','A_1s','B_1s','hit']])
        for i in range(len(X)):
            for j in range(N):
                wr.writerow([X[i],int(d[i]),e[i],int(g[i]),hvals[j],int(total[i]),b0[i,j]]+
                    [v for r in range(4) for v in (pre[i,r],A[i,r,j],B[i,r,j],int(S[i,r,j]))])
    print(tag,summary['hits'],summary['thresholds']['0.94'],flush=True)
    return summary
stiff=[[.022,.026,.03,.034,.038],[140,180,220],[.3,.4,.5],range(40,1201,40),[.16,.24,.32,.4,.48]]
axes=[[.07,.074,.078,.082,.086],[140,180,220],[.3,.4,.5],range(40,1201,40),[.16,.24,.32,.4,.48]]
other=[[.072,.076,.080,.084],[160,200],[.35,.45],range(60,1200,40),[.20,.28,.36,.44]]
r={'dt_ms':dt,'baseline':run('baseline',axes),'midpoints':run('midpoints',other),'load15':run('load15',axes,1.5),'stiff':run('stiff',stiff)}
(out/'timing.json').write_text(json.dumps(r,indent=2)+'\n',encoding='utf8')
