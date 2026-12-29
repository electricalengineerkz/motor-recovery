// Пересчитываем четыре режима методом средней точки и сравниваем каждую строку с расчётом на Python.
// Расхождение означает, что через секунду методы дали разные результаты проверки.
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const base=process.argv[2]||"supplement", step=+(process.argv[3]||1);
assert.ok([1,.5].includes(step));
const h=step*.001;
let da,db;
function field(a,b,x,inv,load,E,on){
 let sa=1-a,sb=1-b;
 let ra=.022*.022+.0081*sa*sa,rb=.022*.022+.0081*sb*sb;
 let ga=.022*sa/ra,ba=1/3+.09*sa*sa/ra,gb=.022*sb/rb,bb=1/3+.09*sb*sb/rb;
 let a1=1+.025*ga+.09*ba,a2=.09*ga-.025*ba,b1=1+.025*gb+.09*bb,b2=.09*gb-.025*bb;
 let an=a1*a1+a2*a2,bn=b1*b1+b2*b2;
 let G=(ga*a1-ba*a2)/an+(on?(gb*b1-bb*b2)/bn:0);
 let B=(ba*a1+ga*a2)/an+(on?(bb*b1+gb*b2)/bn:0);
 let v=E*E/((1+x*(G*.25+B))**2+(x*(G-.25*B))**2);
 da=(v*ga/an-.76)/.9;db=((on?v*gb/bn:0)-.85*b*(load?Math.sqrt(b):b))*inv;
}
function calc([x,d,e,g,H,T],kind,load){
 let a=.975,b=.975;
 for(let j=0;j<160;j++){
  field(a,b,x,1,load,1,true);a+=.009*da;b+=.01*db;
 }
 const inv=.5/H;
 function part(ms,E,on=false){
  for(let n=0;n<ms/step;n++){
    field(a,b,x,inv,load,E,on);
    field(a+.5*h*da,b+.5*h*db,x,inv,load,E,on);
    a=Math.max(0,a+h*da);b=Math.max(0,b+h*db);
  }
 }
 if(kind===3){part(d,e);part(g,1);part(d,e);part(80,1)}
 else {const start=g*kind/2;part(start,1);part(2*d,e);part(T-start-2*d,1)}
 const a0=a,b0=b;part(1000,1,true);return [a0,a,b,+ (Math.min(a,b)>=.94),b0]
}
for(const name of ["baseline","midpoints","load15","stiff"]){
 let rows=fs.readFileSync(path.join(base,name+".csv"),"utf8").trim().split(/\r?\n/).slice(1);
 let flags=0,max=0,unique=0,sens=0,reverse=0,seen=new Set();
 assert.equal(rows.length,name==="midpoints"?1856:6750);
 for(const row of rows){
    let f=row.split(",").map(Number),marks=[];
    const key=f.slice(0,5).join("-");
    assert.ok(!seen.has(key));seen.add(key);
    assert.equal(f[5],2*f[1]+f[3]+80);
    for(let j=0;j<4;j++){
      const q=calc(f,j,name==="load15");
      for(let k=0;k<3;k++) max=Math.max(max,Math.abs(q[k]-f[7+4*j+k]));
      max=Math.max(max,Math.abs(q[4]-f[6]));
      flags+=+(q[3]!==f[10+4*j]); marks.push(q[3])
    }
    let [a,b,c,d]=marks;
    unique+=+(d&&!a&&!b&&!c);reverse+=+(!d&&a&&b&&c);sens+=+(a!==b||a!==c);
 }
 console.log(JSON.stringify({name,step,labels:4*rows.length,flags,max,unique,sens,reverse}))
 assert.equal(flags,0);assert.ok(max<1e-4);
}
