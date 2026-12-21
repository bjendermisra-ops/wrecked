'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8').replace(/^\uFEFF/,'');
const c3=fs.existsSync(path.join(root,'data.json'));
const data=JSON.parse(read(c3?'data.json':'data.js')).project;
const manifest=JSON.parse(read(c3?'offline.json':'offline.js'));
const app=JSON.parse(read('appmanifest.json'));
const portrait=data[11]>data[10];
assert.equal(app.orientation,portrait?'portrait':'landscape');
assert.equal(data[12],4,'engine retains original letterbox layout internally');
assert.equal(manifest.version,2026122101);
for(const f of manifest.fileList)assert(fs.statSync(path.join(root,f)).isFile(),f);
for(const f of ['game.html','hub-player.js','hub-player.css','hub-game.js','appmanifest.json'])assert(manifest.fileList.includes(f));
for(const f of ['hub-player.js','hub-game.js','sw.js',c3?'scripts/c3runtime.js':'c2runtime.js',...(c3?['scripts/main.js']:[])])execFileSync(process.execPath,['--check',path.join(root,f)]);
assert(!read('game.html').includes('setInterval(resizeGame'));
assert(read('index.html').includes('sandbox="allow-scripts allow-same-origin"'));
assert(read('game.html').includes('hub-game.js'));
const refs=new Set([...read(c3?'data.json':'data.js').matchAll(/"(images\/[^"]+\.(?:png|webp|jpg|jpeg))"/g)].map(m=>m[1]));
for(const r of refs)assert(fs.existsSync(path.join(root,r)),r);
for(const audio of data[7])if(c3){for(const format of audio[1])assert(fs.existsSync(path.join(root,'media',audio[0]+format[1])))}else assert(fs.existsSync(path.join(root,'media',audio[0])));
function fit(w,h,search=''){
 const css={};const stage={clientWidth:w,clientHeight:h,dataset:{orientation:portrait?'portrait':'landscape',game:'test'},style:{setProperty:(k,v)=>css[k]=v}};
 const frame={addEventListener(){}};const loading={};const retry={addEventListener(){}};
 const el={player:stage,game:frame,loading,'game-status':{},retry};
 vm.runInNewContext(read('hub-player.js'),{document:{getElementById:k=>el[k],addEventListener(){}},window:{addEventListener(){}},navigator:{},location:{search,origin:'https://test'},URLSearchParams,requestAnimationFrame:f=>f(),clearTimeout(){},setTimeout(){return 1}});
 const fw=parseFloat(css['--game-width']),fh=parseFloat(css['--game-height']),sx=+css['--sx'],sy=+css['--sy'],rotate=css['--rotation']==='90deg';
 assert.equal(fw/fh,portrait?9/16:16/9);
 const ax=rotate?fh*sy:fw*sx,ay=rotate?fw*sx:fh*sy;
 const mismatch=portrait?w>h:h>w;
 if(search.includes('contain')||search.includes('rotate=off')&&mismatch){assert(ax<=w+1e-6&&ay<=h+1e-6);assert.equal(sx,sy);}
 else{assert(Math.abs(ax-w)<1e-6);assert(Math.abs(ay-h)<1e-6);}
}
for(const size of [[320,568],[360,800],[390,844],[412,915],[686,1404],[1418,629],[844,390],[1280,720],[1920,1080],[2560,1080],[1024,768],[768,1024],[800,600],[915,412],[540,960]])for(const q of ['', '?fit=contain','?rotate=off'])fit(...size,q);
console.log('PASS',app.name,':',data[5].length,'layouts,',data[3].length,'object classes,',manifest.fileList.length,'offline files, 45 viewport cases, JS syntax and asset references.');
async function testQuestions(){
 if(!['Build your home','City Ride'].includes(app.name))return;
 const runtime=read('scripts/c3runtime.js');
 const math=app.name==='Build your home';
 const start=runtime.indexOf(math?'async Game_Event9_Act1(':'async Game_Event36_Act1(');
 const end=runtime.indexOf(math?'async Game_Event10_Act3(':'self.C3.ScriptsInEvents=',start);
 const method=runtime.slice(start,end).trim().replace(math? /,$/: /};$/,'');
 const fn=vm.runInNewContext('({'+method+'})',{Math,Number,String})[math?'Game_Event9_Act1':'Game_Event36_Act1'];
 let cases=0;const slots=[0,0,0];
 for(const difficulty of math?['easy','medium','hard','veryhard']:['test'])for(let level=1;level<=5;level++)for(let run=0;run<200;run++){
  const question={},labels=[{},{},{}],vars={difficulty,level};
  for(const key of ['deboarded','boarded','leftOnStation','standingBeforeBus','maleboarded','maledeboarded','femaleboarded','femaledeboarded'])vars[key]=run%23;
  const objects=math?{qTxt:{getFirstInstance:()=>question},answerTxt:{getAllInstances:()=>labels}}:{qText:{getFirstInstance:()=>question},optionTxt:{getAllInstances:()=>labels}};
  await fn({globalVars:vars,objects});
  const texts=labels.map(x=>x.text);
  assert.equal(new Set(texts).size,3);
  const i=texts.indexOf(vars.answer);assert(i>=0);slots[i]++;
  assert(!texts.some(x=>!Number.isFinite(Number(x))));assert(question.text);
  if(math){
    const expression=question.text.split('=')[0].replace(/÷/g,'/').replace(/x/g,'*').trim();
    assert(/^[\d\s()+*/-]+$/.test(expression));
    const expected=vm.runInNewContext(expression);
    assert(Math.abs(expected-Number(vars.answer))<1e-6,question.text+' => '+vars.answer);
  }else assert.equal(vars.answer,String(run%23));
  cases++;
 }
 assert(slots.every(x=>x>cases*.22&&x<cases*.45),'answer slots not randomized');
 console.log('PASS',cases,'question cases, unique correct answer, randomized slots.');
}
(async()=>{await testQuestions();if(app.name==='Wrecked'){
 let restart=false,ads=0;
 function walk(e){if(!Array.isArray(e))return;if(e[0]===0&&e.length>=7&&Array.isArray(e[6])){
   if(e[4]===259387084402444)restart=e[6].some(a=>a[0]===-1&&a[1]===108&&a[5][0][1]==='Game');
   ads+=e[6].filter(a=>a[0]===32&&[101,112].includes(a[1])).length;
 }e.forEach(walk);}
 walk(data[6]);assert(restart);assert.equal(ads,0);console.log('PASS Wrecked continue resets game, ad actions absent.');
 }
 // Execute the actual cached-media range handler.
 const sw=read('sw.js'),begin=sw.indexOf('async function ranged('),end=sw.indexOf("self.addEventListener('fetch'",begin);
 const range=vm.runInNewContext(sw.slice(begin,end)+';ranged',{Response,Headers,Number,Math});
 const r=await range(new Response('abcdef'), 'bytes=2-4');assert.equal(r.status,206);assert.equal(await r.text(),'cde');
 const bad=await range(new Response('abcdef'),'bytes=12-');assert.equal(bad.status,416);
 console.log('PASS offline media range handling.');
})().catch(e=>{console.error(e);process.exitCode=1;});
