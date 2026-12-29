// Проверка кнопок и экспорта в CSV на макете страницы. Тест не проверяет внешний вид.
const fs=require("node:fs"),assert=require("node:assert/strict");
const html=fs.readFileSync(process.argv[2]||"Motor_Recovery_Paired.html","utf8");
const [core,check,ui]=[...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(x=>x[1]);
const nodes={};
for(let m of html.matchAll(/ id="([^"]+)"/g)){
 assert.ok(!nodes[m[1]],m[1]);nodes[m[1]]={innerHTML:"",disabled:false,value:"",textContent:"",style:{}}
}
nodes.engine.textContent=core;nodes.check.textContent=check;nodes.delta.value=1;nodes.horizon.value=1;
const document={getElementById:k=>nodes[k],body:{appendChild(){}},createElement(){return {click(){},remove(){}}}};
let payload;const URL={createObjectURL:b=>{payload=b;return "blob:test"},revokeObjectURL(){}};
const results=process.argv[3]||"results";
let onHashChange;
const view = {
  location: {hash: "#long"},
  addEventListener: (event, handler) => {
    if (event === "hashchange") onHashChange = handler;
  }
};
const test=async function(){
 const key=el=>pair.map(x=>+x.z.ok).join("");
 assert.equal(key(),"10");
 assert.ok(Math.abs(pair[0].z.tr-1.56)<1e-9);
 for (const [hash, expected, mode] of [
   ["#short", "01", "joined"], ["#long", "10", "joined"],
   ["#extra", "10", "one"], ["#inertia", "10", "inertia"],
   ["#unknown", "01", "joined"]
 ]) {
   window.location.hash=hash;
   onHashChange();
   assert.equal(key(),expected);
   assert.equal(el("mode").value,mode);
 }
 for(const [presetName,flags] of [["short","01"],["long","10"],["extra","10"],["hiddenMotor","10"]]){
  el(presetName).onclick();assert.equal(key(),flags);console.log(presetName,flags,pair.map(x=>[x.z.ar,x.z.br,x.z.a,x.z.b]));
  assert.ok(picture.includes("</svg>")&&!picture.includes("NaN"));
  assert.ok(Math.abs(pair[0].z.tr-pair[1].z.tr)<1e-9);
  if(presetName!=="hiddenMotor")assert.equal(pair[0].z.br,pair[1].z.br);
  else {for(const [i,t] of pair[0].z.trace.entries()){if(t.stage===5)break;const v=pair[1].z.trace[i];assert.equal(t.i,v.i);assert.equal(t.v,v.v)}}
  el("blind").onclick();assert.ok(el("csvpair").disabled);el("blind").onclick();
  el("csvpair").onclick();assert.ok((await payload.text()).split("\n").length>2000);
 }
 el("short").onclick();
 for(let j=0;j<=10;j++){
  el("shift").value=j;el("shift").oninput();
  assert.ok(Math.abs(pair[0].z.tr-.92)<1e-10&&Math.abs(pair[1].z.tr-.92)<1e-10);
  assert.ok(Math.abs(pair[0].z.trace.find(t=>t.stage===1).t-j*.04)<1e-10);
  el("csvpair").onclick();assert.ok((await payload.text()).includes("first_sag_start_s"));
  el("svgfile").onclick();assert.equal(await payload.text(),picture);assert.equal((picture.match(/<path /g)||[]).length,8);
  if(typeof process!=="undefined"&&process.argv[4]&&j===0)fs.writeFileSync(process.argv[4],picture);
 }
 el("source").onclick();const text=await payload.text();assert.equal(text.trim().replace(/\s+/g," "),fs.readFileSync(require("node:path").join(__dirname,"study.js"),"utf8").trim().replace(/\s+/g," "));
 for(let g=40;g<=1200;g+=40) {el("gap").value=g;el("gap").oninput();assert.ok(!picture.includes("NaN"))}
 await el("rerun").onclick();el("export").onclick();let csv=(await payload.text()).trim().split(/\r?\n/);
 assert.equal(csv.length,6751);assert.ok(el("stat").textContent.includes("3443"));assert.ok(el("out").innerHTML.includes("464"));
 const ref=fs.readFileSync(results+"/paired.csv","utf8").trim().split(/\r?\n/),join=fs.readFileSync(results+"/joined.csv","utf8").trim().split(/\r?\n/);
 for(let j=1;j<csv.length;j++){
   let c=join[j].split(",");
   assert.equal(csv[j],ref[j]+","+[c[5],...c.slice(7)].join(","));
 }
 console.log("PASS: 4 presets, chart, exports, identical 6750 rows.");
};
const run=Function("window","onHashChange","require","document","URL","fs","assert","results","__dirname","payloadRead",core+"\n"+ui+"\nreturn ("+test.toString().replaceAll("payload.text()","payloadRead().text()")+")()");
run(view,()=>onHashChange(),require,document,URL,fs,assert,results,__dirname,()=>payload).catch(e=>{console.error(e);process.exitCode=1});
