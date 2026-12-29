// Скорости выражены в долях синхронной скорости. Исходные данные условные.
const M={r1:0.025,x1:0.09,r2:0.022,x2:0.09,xm:3};
function motor(w){
 const {r1,x1,r2,x2,xm}=M, s=1-w;
 // Yp = 1/(j Xm) + s/(R2 + j s X2) = gp - j bp
 const den=r2*r2+s*s*x2*x2;
 const gp=s*r2/den,bp=1/xm+s*s*x2/den;
 const re=1+r1*gp+x1*bp,im=x1*gp-r1*bp, norm=re*re+im*im;
 return {g:(gp*re-bp*im)/norm,b:(bp*re+gp*im)/norm,k:gp/norm};
}
function at(a,b,E,on,p){
 const A=motor(a),B=on?motor(b):{g:0,b:0,k:0};
 const g=A.g+B.g,h=A.b+B.b,x=p.x,r=x/4;
 const v2=E*E/((1+r*g+x*h)**2+(x*g-r*h)**2);
 return {da:(v2*A.k-p.la)/(2*p.ha),db:(v2*B.k-p.lb*b*b)/(2*p.hb),v:Math.sqrt(v2),i:Math.sqrt((g*g+h*h)*v2)};
}
function equilibrium(p){
 p={...p,ha:1,hb:1}; // В установившемся режиме инерция не входит в баланс моментов.
 let a=.975,b=.975;
 for(let n=0;n<200;n++){
  let {da,db}=at(a,b,1,true,p);
  if(Math.max(Math.abs(da),Math.abs(db))<1e-11)return {a,b};
  a+=.012*p.ha*da; b+=.012*p.hb*db;
 }
 throw Error("No equilibrium");
}
const defaults={x:.078,ha:.45,hb:.32,la:.76,lb:.85,depth:.4,width:.18,gap:.4,wait:.08,end:1};
function simulate(p,dt=.001,record=false){
 let {a,b}=equilibrium(p);
 const init=at(a,b,1,true,p);
 let t=0,trace=[],a0=a,b0=b,loV=1,hiI=0;
 function log(E,on,stage){
  const z=at(a,b,E,on,p);
  trace.push({t,a,b,v:z.v,i:z.i,E,on,stage});
 }
 function part(length,E,on,stage){
  const steps=Math.round(length/dt);
  if(Math.abs(steps*dt-length)>1e-8)throw Error("unaligned "+length);
  if(record)log(E,on,stage);
  for(let n=0;n<steps;n++){
   const d=at(a,b,E,on,p),m=at(a+dt*d.da/2,b+dt*d.db/2,E,on,p);
   a=Math.max(0,a+dt*m.da);b=Math.max(0,b+dt*m.db);
   t+=dt;
   if(record)log(E,on,stage);
   if(stage===5){loV=Math.min(loV,d.v);hiI=Math.max(hiI,d.i);}
  }
 }
 if(record){t=-.1;log(1,true,0);t=0;log(1,true,0)}
 const offset=p.merge?(p.offset||0):0;
 // Сдвиг начала занимает часть паузы. Чтобы Б включился в тот же момент, сокращаем ожидание после провала.
 if(offset)part(offset,1,false,6);
 part(p.width,p.depth,false,1);
 if(!p.merge)part(p.gap,1,false,2);
 const before=a;
 part(p.width,p.omitSecond?1:p.depth,false,3);
 const a2=a,back=at(a,b,1,false,p);
 part(p.wait+(p.merge?p.gap-offset:0),1,false,4);
 const pre=at(a,b,1,false,p),ar=a,br=b,re=at(a,b,1,true,p),tr=t;
 part(p.end,1,true,5);
 const final=at(a,b,1,true,p);
 let ok=Math.min(a,b)>=.94;
 return {a0,b0,v0:init.v,before,a2,backV:back.v,ar,br,v:pre.v,i:pre.i,rv:re.v,ri:re.i,loV,hiI,a,b,vf:final.v,ok,tr,trace};
}
const inertia=[.16,.24,.32,.40,.48];
const gridX=[.070,.074,.078,.082,.086], widths=[.14,.18,.22], source=[.3,.4,.5], gaps=Array.from({length:30},(_,i)=>(i+1)/25);
function subset(x,dt=.001,end=1,omitSecond=false){
 const rows=[];
 for(const width of widths)for(const depth of source)for(const gap of gaps){
  const group=rows.length/5;
  for(const hb of inertia){
   const p={...defaults,x,width,depth,gap,hb,end,omitSecond},z=simulate(p,dt);
   rows.push({x,width,depth,gap,hb,v:z.v,i:z.i,ar:z.ar,br:z.br,a:z.a,b:z.b,ok:+z.ok});
  }
 }
 return rows;
}
function count(rows,t=.94){
 let groups=rows.length/5,errors=0,conflicts=0,yes=0,spread=0,dist=[0,0,0,0,0,0],minw=1;
 for(let j=0;j<rows.length;j+=5){
  let k=0;
  for(let h=0;h<5;h++){
   const q=rows[j+h];
   k+=+(Math.min(q.a,q.b)>=t);
   minw=Math.min(minw,q.ar,q.br,q.a,q.b);
   spread=Math.max(spread,Math.abs(q.v-rows[j].v),Math.abs(q.i-rows[j].i));
  }
  dist[k]++;yes+=k;
  if(k>0&&k<5)conflicts++;
  errors+=Math.min(k,5-k);
 }
 return {groups,conflicts,errors,yes,spread,dist,minw};
}
function coast(z,p){return z.b0/(1+z.b0*p.lb*(2*p.width+p.gap+p.wait)/(2*p.hb))}
function runAll(dt=.001,end=1){return gridX.flatMap(x=>subset(x,dt,end));}
function ambiguous(rows,err=0,t=.94){
 let n=0,sep=1;
 for(let j=0;j<rows.length;j+=5){
  let d=1;
  for(let a=j;a<j+5;a++)for(let b=a+1;b<j+5;b++){
   const A=rows[a],B=rows[b];
   if((Math.min(A.a,A.b)>=t)!==(Math.min(B.a,B.b)>=t))d=Math.min(d,Math.abs(A.br-B.br));
  }
  if(d<=2*err)n++;
  sep=Math.min(sep,d);
 }
 return {n,sep};
}
// Для проверки интегрирования используем точную формулу скорости Б на выбеге.
function reference(p,dt=.0005){
 const mag=([a,b])=>a*a+b*b, inv=([a,b])=>[a/(a*a+b*b),-b/(a*a+b*b)],add=([a,b],[c,d])=>[a+c,b+d],mul=([a,b],[c,d])=>[a*c-b*d,b*c+a*d];
 function circuit(w){
  const rotor=[M.r2/(1-w),M.x2],z=inv(add(inv(rotor),inv([0,M.xm]))),y=inv(add([M.r1,M.x1],z));
  return {y,T:mag(mul(mul(y,z),inv(rotor)))*rotor[0]};
 }
 function f([a,b],E,on){
   const A=circuit(a),B=circuit(b),y=on?add(A.y,B.y):A.y;
   const U2=E*E/mag(add([1,0],mul([p.x/4,p.x],y)));
   return [(A.T*U2-p.la)/(2*p.ha),((on?B.T*U2:0)-p.lb*b*b)/(2*p.hb)];
 }
 let u=[.975,.975];
 for(let n=0;n<100;n++){let y=f(u,1,true);u=add(u,[.018*p.ha*y[0],.018*p.hb*y[1]]);}
 const b0=u[1];
 const offset=p.merge?(p.offset||0):0;
 for(const [len,E,on] of [[offset,1,false],[p.width,p.depth,false],[p.merge?0:p.gap,1,false],[p.width,p.omitSecond?1:p.depth,false],[p.wait+(p.merge?p.gap-offset:0),1,false],[p.end,1,true]]){
  if(on)u[1]=b0/(1+b0*p.lb*(p.gap+2*p.width+p.wait)/(2*p.hb));
  for(let n=0;n<Math.round(len/dt);n++){
   const sample=(offset)=>f(add(u,offset),E,on);
   const k1=f(u,E,on),k2=sample(k1.map(x=>x*dt/2)),k3=sample(k2.map(x=>x*dt/2)),k4=sample(k3.map(x=>x*dt));
   u=u.map((w,i)=>Math.max(0,w+dt*(k1[i]+2*k2[i]+2*k3[i]+k4[i])/6));
  }
 }
 return u;
}

// Критерий относится к скоростям в момент проверки. По нему нельзя судить о безопасности пуска.
const schema="X_pu,duration_s,source_dip_pu,gap_s,H_B_s,B_off_s,A_pre_one,A_pre_two,B_pre,U_pre_one,U_pre_two,I_pre_one,I_pre_two,A_end_one,B_end_one,A_end_two,B_end_two,pass_one,pass_two,time_s,step_s,cutoff".split(",");
function pairedSubset(x,dt=.001,end=1,hs=inertia,cut=.94){
 let one=[],two=[],csv=[];
 for(const width of widths)for(const depth of source)for(const gap of gaps)for(const hb of hs){
  const p={...defaults,x,width,depth,gap,hb,end},t=simulate(p,dt),o=simulate({...p,omitSecond:true},dt);
  if(t.tr!==o.tr||t.br!==o.br||Math.abs(coast(t,p)-t.br)>2e-5)throw Error('Coast invariant');
  const label=z=> +(Math.min(z.a,z.b)>=cut);
  for(const z of [t,o]) if(!Number.isFinite(z.a+z.b+z.ar+z.br+z.v+z.i)||Math.max(z.a,z.b)>1.000001)throw Error("Invalid trajectory");
  one.push(o);two.push(t);
  csv.push([x,width,depth,gap,hb,2*width+gap+p.wait,o.ar,t.ar,t.br,o.v,t.v,o.i,t.i,o.a,o.b,t.a,t.b,label(o),label(t),end,dt,cut]);
 }
 return {one,two,csv};
}
function collect(parts){return {one:parts.flatMap(z=>z.one),two:parts.flatMap(z=>z.two),csv:parts.flatMap(z=>z.csv)}}
function sweep(dt=.001,end=1,hs=inertia){return collect(gridX.map(x=>pairedSubset(x,dt,end,hs)))}
function summarize(z,cut=.94,groupSize=5){
 const {one,two}=z,n=one.length;
 const good=v=>+(Math.min(v.a,v.b)>=cut);
 const tab=[0,0,0,0],mixed=[0,0,0,0],err=[0,0],amb=[0,0],success=[0,0];
 let deltaA=0,deltaB=0,invariant=0,lowestA=1,sep=2,sensors=[0,0],minDiff=Infinity,nworse=0;
 for(let j=0;j<n;j+=groupSize){
  let k=0,l=0,minSep=2;
  for(let q=j;q<j+groupSize;q++){
   const u=one[q],v=two[q],a=good(u),b=good(v);
   k+=a;l+=b;tab[2*a+b]++;deltaA+=u.a-v.a;deltaB+=u.b-v.b;
   if(u.b<v.b-1e-9)nworse++;
   lowestA=Math.min(lowestA,u.a,v.a);
   minDiff=Math.min(minDiff,Math.abs(Math.min(u.a,u.b)-cut),Math.abs(Math.min(v.a,v.b)-cut));
   invariant=Math.max(invariant,Math.abs(u.v-one[j].v),Math.abs(u.i-one[j].i),Math.abs(v.v-two[j].v),Math.abs(v.i-two[j].i));
   for(let i=j;i<q;i++)if(good(two[i])!==b)minSep=Math.min(minSep,Math.abs(two[i].br-v.br));
  }
  // При погрешности до 0,02 показания могут совпасть, если разность скоростей не превышает 0,04.
  sep=Math.min(sep,minSep);sensors[0]+=+(minSep<=.04);sensors[1]+=+(minSep<=.06);
  const aa=+(k>0&&k<groupSize),bb=+(l>0&&l<groupSize);
  amb[0]+=aa;amb[1]+=bb;mixed[2*aa+bb]++;
  err[0]+=Math.min(k,groupSize-k);err[1]+=Math.min(l,groupSize-l);success[0]+=k;success[1]+=l;
 }
 return {n,cut,success,tab,amb,err,mixed,invariant,sensors,sep,minDiff,meanLossA:deltaA/n,meanLossB:deltaB/n,lowestA,nworse};
}
function toCSV(z){return [schema.join(","),...z.csv.map(r=>r.map(x=>Number(x.toPrecision(13))).join(","))].join("\n")+"\n"}
function joined(z,dt=.001,end=1){
 const combined=[],out=[];let i=0;
 for(const x of gridX)for(const width of widths)for(const depth of source)for(const gap of gaps)for(const hb of inertia){
  const p={...defaults,x,width,depth,gap,hb,end,merge:true},q=simulate(p,dt);
  const row=z.csv[i++];
  if(Math.abs(row[8]-q.br)>1e-12||Math.abs(row[5]-q.tr)>1e-9)throw Error("Different off-time");
  combined.push(q);out.push([x,width,depth,gap,hb,q.ar,q.br,q.v,q.i,q.a,q.b,+q.ok]);
 }
 return {combined,out,stat:summarize({one:combined,two:z.two})};
}
function mergeCSV(out){return ["X_pu,duration_s,source_dip_pu,gap_s,H_B_s,A_pre_joined,B_pre,U_pre_joined,I_pre_joined,A_end_joined,B_end_joined,pass_joined",...out.map(r=>r.map(x=>Number(x.toPrecision(13))).join(","))].join("\n")+"\n"}
const fs=require("node:fs"),assert=require("node:assert/strict"),path=require("node:path");
const out=process.argv[2]||"results";fs.mkdirSync(out,{recursive:true});
const write=(name,value)=>fs.writeFileSync(path.join(out,name),value);
let details={times:{},thresholds:{},numerics:{},byH:[],byX:[],byGap:[]};
function checks(z,cut=.94,groupSize=5){const s=summarize(z,cut,groupSize);assert.equal(s.invariant,0);assert.equal(s.tab.reduce((a,b)=>a+b),s.n);return s}
const z=sweep();
write("paired.csv",toCSV(z));
const merged=joined(z);details.merged=merged.stat;console.log("Equal dose",merged.stat);
write("joined.csv",mergeCSV(merged.out));
const m=checks(z);details.times["1"]=m;
console.log("main",JSON.stringify(m));
assert.equal(m.n,6750);assert.equal(m.amb[1],840);assert.equal(m.err[1],1277);
const cats=(k,arr)=>arr.map(c=>{let hist=[0,0,0,0];for(const r of z.csv)if(r[k]===c)hist[2*r[17]+r[18]]++;return [c,...hist]});
details.byH=cats(4,inertia);details.byX=cats(0,gridX);details.byGap=cats(3,gaps);
for(const cut of [.90,.92,.94,.96])details.thresholds[cut]=checks(z,cut);
for(const end of [.8,1.2,1.6]){
 const trial=sweep(.001,end);
 let s=checks(trial);details.times[end]=s;console.log(end,s.tab,s.amb,s.err,s.success);
}
for(const dt of [.002,.0005]){
 const trial=sweep(dt);let max=0,changed=0;
 const j=joined(trial,dt);let maxThird=0,changedThird=0;
 for(let i=0;i<m.n;i++){
  const a=merged.combined[i],b=j.combined[i];maxThird=Math.max(maxThird,Math.abs(a.a-b.a),Math.abs(a.b-b.b));changedThird+=+(a.ok!==b.ok);
 }
 for(const key of ["one","two"])for(let i=0;i<m.n;i++){
  const a=z[key][i],b=trial[key][i];
  max=Math.max(max,Math.abs(a.a-b.a),Math.abs(a.b-b.b));changed+=+(a.ok!==b.ok);
 }
 details.numerics[dt]={max,changed,maxThird,changedThird,summary:checks(trial)};console.log("steps",dt,max,changed);
}
let rk=0;
for(const gap of [.04,.4,.96])for(const hb of [.16,.32,.48])for(const mode of [0,1,2]){
 const p={...defaults,gap,hb,omitSecond:mode===0,merge:mode===2},a=simulate(p),b=reference(p);
 rk=Math.max(rk,Math.abs(a.a-b[0]),Math.abs(a.b-b[1]));
}
details.rk27=rk;
console.log("RK4",rk);
write("summary.json",JSON.stringify(details,null,2)+"\n");
console.log('Verified. Results in',out);
