// Сверяем одиннадцать положений одиночного провала и два коротких провала с таблицей программы на C++.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const html=fs.readFileSync(path.join(__dirname,'../Motor_Recovery_Paired.html'),'utf8');
const {simulate,defaults}=Function(html.split('<script id="engine">')[1].split('</script>')[0]+';return {simulate,defaults}')();
const lines=fs.readFileSync(path.join(__dirname,'../appendix/shift.csv'),'utf8').trim().split(/\r?\n/).slice(1);
assert.equal(lines.length,6750);
let max=0,n=0;
for(let row of lines){
 let [x,d,depth,g,hb,T,bc,...ref]=row.split(',').map(Number);
 for(let i=0;i<12;i++){
  let z=simulate({...defaults,x,depth,hb,width:d/1000,gap:g/1000,merge:i<11,offset:i*g/10000});
  assert.ok(Math.abs(z.tr-T/1000)<1e-9&&Math.abs(z.br-bc)<.000002);
  let w=Math.min(z.a,z.b);
  max=Math.max(max,Math.abs(w-ref[i]));n++;
  assert.equal(z.ok,ref[i]>=.94);
 }
}
console.log({n,max});assert.ok(max<.0001);
