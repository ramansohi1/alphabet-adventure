// Node-only behavioral harness: real application handlers, lightweight DOM,
// and an independent M/L/C SVG curve sampler. No browser or dependencies needed.
const fs=require('node:fs');const vm=require('node:vm');const assert=require('node:assert/strict');const path=require('node:path');
function geometry(d){const t=d.match(/[MLC]|-?\d+(?:\.\d+)?/g)||[];let i=0,p={x:0,y:0},points=[];const next=()=>({x:+t[i++],y:+t[i++]});while(i<t.length){const op=t[i++];if(op==='M'){p=next();points.push(p);}else if(op==='L'){p=next();points.push(p);}else if(op==='C'){const from=p,a=next(),b=next(),end=next();for(let n=1;n<=150;n++){const u=n/150,v=1-u;points.push({x:v*v*v*from.x+3*v*v*u*a.x+3*v*u*u*b.x+u*u*u*end.x,y:v*v*v*from.y+3*v*v*u*a.y+3*v*u*u*b.y+u*u*u*end.y});}p=end;}else throw Error('Unexpected SVG '+op);}let sum=0;const segments=[];for(let n=1;n<points.length;n++){const a=points[n-1],b=points[n],length=Math.hypot(a.x-b.x,a.y-b.y);segments.push({a,b,start:sum,length});sum+=length;}return {length:sum,at(value){value=Math.max(0,Math.min(sum,value));const s=segments.find(s=>value<=s.start+s.length)||segments.at(-1);if(!s)return points[0];const u=s.length?(value-s.start)/s.length:0;return{x:s.a.x+(s.b.x-s.a.x)*u,y:s.a.y+(s.b.y-s.a.y)*u};}};}
class Element{constructor(tag='div'){this.tag=tag;this.attrs={};this.style={setProperty(){}};this.children=[];this.listeners={};this.classList={toggle(){}};this.dataset={};this.hidden=false;}setAttribute(k,v){this.attrs[k]=String(v);if(k==='d')this.geo=geometry(v);}getAttribute(k){return this.attrs[k];}append(...e){this.children.push(...e);}replaceChildren(...e){this.children=e;}addEventListener(k,fn){this.listeners[k]=fn;}getTotalLength(){return this.geo.length;}getPointAtLength(x){return this.geo.at(x);}getScreenCTM(){return{inverse(){return {};}};}setPointerCapture(){}showModal(){this.open=true;}close(){this.open=false;}focus(){}remove(){} }
const els=new Map();const get=id=>{if(!els.has(id))els.set(id,new Element());return els.get(id);};const storage=new Map();const context={console,Math,document:{getElementById:get,createElement:t=>new Element(t),createElementNS:(_,t)=>new Element(t),querySelectorAll:()=>[],body:new Element(),addEventListener(){}},window:{},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},matchMedia:()=>({matches:true}),setInterval:()=>1,clearInterval(){},setTimeout:()=>1,clearTimeout(){},requestAnimationFrame:()=>1,cancelAnimationFrame(){},DOMPoint:class{constructor(x,y){this.x=x;this.y=y;}matrixTransform(){return this;}},confirm:()=>false};vm.createContext(context);const root=fs.existsSync(path.resolve(__dirname,'../dist'))?path.resolve(__dirname,'../dist'):path.resolve(__dirname,'..');for(const f of ['learner.js','letters.js','scene.js','learning.js','accessibility.js','play.js','pencil-shape.js','progress.js','studio.js','narration.js','rewards.js','recognition-data.js','recognition.js','examples.js','pencil-directions.js','recognition-client.js','pencil-feedback.js','practice-plan.js','app.js'])vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),context);
// Run pure geometry in the host realm to avoid VM global-lookup overhead in
// millions of distance comparisons. Event handlers still execute in the DOM harness.
const geometryKernel=Function('distance',['pencil-shape.js','recognition-data.js','recognition.js'].map(f=>fs.readFileSync(path.join(root,f),'utf8')).join('\n')+';return {matchPencilShape,classifyPencil};')((a,b)=>Math.hypot(a.x-b.x,a.y-b.y));
Object.assign(context,geometryKernel);
const run=code=>vm.runInContext(code,context);let checks=0;const ok=(v,label)=>{assert.ok(v,label);checks++;};run('started=true;saved.sound=false;saved.animations=false;');
function event(kind,p,id=1){get('board').listeners[kind]({clientX:p.x,clientY:p.y,pointerId:id,type:kind,button:0,preventDefault(){}});}
function traceStroke(points){event('pointerdown',points[0]);for(const p of points.slice(1))event('pointermove',p);event('pointerup',points.at(-1));}
for(const difficulty of ['gentle','focused'])for(const letterCase of ['upper','lower'])for(const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'){
 run(`current='${letter}';letterCase='${letterCase}';saved.difficulty='${difficulty}';render();`);
 const trajectories=run('samples.map(p=>p.map(q=>({x:q.x,y:q.y})))');
 ok(trajectories.every(a=>a.length>=2&&a.every(p=>p.x>=0&&p.x<=600&&p.y>=0&&p.y<=460)),`${letterCase} ${letter} fits board`);
 for(const pts of trajectories)traceStroke(pts);
 ok(run('finished'),`${difficulty} ${letterCase} ${letter} completes by tracing`);
 ok(run(`saved.completed.includes('${letterCase}:${letter}')`),'earned sticker is saved');
}
ok(run('saved.completed.length===52'),'Repeated tracing does not duplicate stickers');
run("current='L';letterCase='upper';render();");let pts=run('samples[0]');event('pointerdown',pts.at(-1));event('pointerup',pts.at(-1));ok(run('stroke===0&&progress===0'),'Tapping endpoint does not complete');event('pointerdown',pts[0]);event('pointermove',pts.at(-1));event('pointerup',pts.at(-1));ok(run('!finished'),'Teleporting to end does not complete');
run("current='I';letterCase='lower';render();");pts=run('samples[0]');event('pointerdown',pts[0]);const halfway=Math.floor(pts.length/2);for(const p of pts.slice(1,halfway))event('pointermove',p);event('pointercancel',pts[halfway-1]);ok(run('activePointer===null&&!drawing'),'Interrupted touch releases capture state');const resume=run('samples[stroke].slice(progress)');traceStroke(resume);ok(run('stroke===1&&!finished'),'First stroke requires second stroke');traceStroke(run('samples[1]'));ok(run('finished'),'Dot stroke completes lowercase i');
run("current='O';letterCase='upper';render();");pts=run('samples[0]');event('pointerdown',pts[0]);event('pointerup',pts[0]);ok(run('!finished'),'Closed loop cannot complete from start/end tap');
run("current='L';letterCase='lower';render();");pts=run('samples[0]');event('pointerdown',pts[0]);const before=run('progress');event('pointermove',pts[30],2);ok(run(`progress===${before}`),'Second finger ignored');event('pointerup',pts[0]);
run('showDemo();render();');ok(get('start-marker').attrs.visibility==='visible','Changing letter cancels demo and restores dot');
context.localStorage.setItem=()=>{throw Error('Storage blocked');};run('save()');ok(run('storageOK===false'),'Blocked storage handled without breaking game');
console.log(`PASS: ${checks} assertions; all 52 letter forms traced at both tolerance levels; endpoint/jump prevention, interruption recovery, multi-touch, dot strokes, duplicate rewards and storage failure checked.`);

let spoken=[];context.SpeechSynthesisUtterance=class{constructor(text){this.text=text;}};context.window.speechSynthesis={getVoices(){return [{name:'Sandy',lang:'en-US',voiceURI:'sandy-us'}];},cancel(){},speak(u){spoken.push(u);}};
run("current='C';saved.sound=true;describe();");assert.equal(spoken.at(-1).text,'See is for cat.');
const oldUtterance=spoken.at(-1);run("current='D';render();describe();");assert.equal(typeof oldUtterance.onend,'function','Letter introduction leads to drawing guidance');assert.equal(spoken.at(-1).text,'Dee is for dog.');
run('saved.sound=false;startAdventure();');assert.equal(run('current'),'L');
for(const letter of ['L','T','I']){assert.equal(run('current'),letter);for(const pts of run('samples.map(p=>p.map(q=>({x:q.x,y:q.y})))'))traceStroke(pts);assert.ok(run('finished'));if(letter!=='I')run('nextAdventureLetter();');}
assert.equal(run('adventure.done.length'),3);assert.equal(get('reward-title').textContent,'Three-letter superstar!');run('nextAdventureLetter();');assert.equal(run('adventure'),null);
console.log('PASS: single letter announcement, canceled speech callbacks and three-letter adventure sequence.');
run("practice={};current='L';letterCase='upper';render();setGuide('dots');");for(const pts of run('samples.map(p=>p.map(q=>({x:q.x,y:q.y})))'))traceStroke(pts);assert.equal(run("practice['upper:L'].dots"),1);assert.equal(run("practice['upper:L'].traces"),1);
run('helpCurrentStroke();');assert.equal(run('guideMode'),'dots');assert.equal(run('demoRunning'),false);
run("practice={};current='A';");assert.equal(run('suggestedLetter()'),'L');run("practice['upper:L']={traces:2,dots:0};");assert.equal(run('suggestedLetter()'),'T');
run('render();offerHelp();offerHelp();offerHelp();');assert.equal(get('help').textContent,'☝ Let’s do it together');
run('sessionLetters=3;takeBreak();');assert.ok(get('break-dialog').open);assert.match(get('break-message').textContent,/3 letters/);
console.log('PASS: dots practice records, non-demonstrating hints, less-practiced letter selection, repeated wrong-start support and optional break.');

assert.equal(run("spokenLetter('A')"),'A');run("saved.accent='en-GB';");assert.equal(run("spokenLetter('Z')"),'Zee');run("saved.hand='left';applyHandwritingSettings();");assert.equal(get('writing-guides').children.length,8);assert.equal(get('writing-guides').children[1].attrs['text-anchor'],'start');assert.equal(get('writing-guides').children[6].attrs.d,'M12 425 L588 425');run("saved.hand='right';applyHandwritingSettings();");assert.equal(get('writing-guides').children[1].attrs['text-anchor'],'start');console.log('PASS: American letter names and four guide lines with handed layouts.');

run("current='G';saved.sound=true;describe();");assert.equal(spoken.at(-1).text,'Jee is for goat.');assert.equal(typeof spoken.at(-1).onend,'function');console.log('PASS: goat announcement ends without a sound-effect callback.');

run("saved.adaptive=false;current='A';randomBag=[];");const picks=new Set();for(let i=0;i<26;i++){const before=run('current');run('current=drawRandomLetter();');assert.notEqual(run('current'),before);picks.add(run('current'));}assert.equal(picks.size,26);
run("current='L';letterCase='upper';render();setGuide('pencil');");for(const pts of run('samples.map(p=>p.map(q=>({x:q.x,y:q.y})))'))traceStroke(pts);run('assessPencilShape()');assert.equal(run('finished'),true);assert.ok(get('letter-paths').children.some(e=>e.attrs.class==='pencil-ink'));
for(const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'){run(`current='${letter}';describe();`);assert.equal(typeof spoken.at(-1).onend,'function');}
assert.ok(!fs.readFileSync(path.join(root,'scene.js'),'utf8').includes('function playSceneSound'));console.log('PASS: shuffled cycle, fine pencil movement and no animal calls for all letters.');

run("saved.adaptive=false;observations=[];attempt=null;current='L';letterCase='upper';setGuide('pencil');render();");for(const points of run('samples.map(p=>p.map(q=>({x:q.x,y:q.y})))'))traceStroke(points);run('assessPencilShape()');assert.equal(run('observations.length'),1);assert.equal(run('observations[0].completed'),true);assert.equal(run('observations[0].onLine'),run('observations[0].samples'));assert.equal(run('observations[0].mode'),'pencil');assert.match(get('line-coach').textContent,/sky/);assert.match(get('line-coach').textContent,/grass/);
run("render();observeError('starts');observeError('starts');observeError('starts');endAttempt();");assert.equal(run('observations.at(-1).completed'),false);assert.equal(run('observations.at(-1).starts'),3);assert.equal(run('observations.at(-1).strokes[0].errors'),3);
run("current='A';");assert.equal(run('reviewLetter()'),'L');run('sessionLetters=2;praiseMilestone();');assert.equal(spoken.at(-1).text,'Good job!');assert.equal(spoken.at(-1).rate,.8);
run('showProgress();');assert.ok(get('observation-rows').children.length);run("observations=Array.from({length:150},()=>observations[0]);current='L';render();observeError('starts');endAttempt();");assert.equal(run('observations.length'),150);console.log('PASS: local accuracy observations, incomplete attempts, stroke errors, adaptive review, named praise and bounded storage.');

run("attempt=null;current='L';render();var fakeNow=100000;Date.now=()=>fakeNow;lastEncouragement=0;observeError('starts');observeError('starts');observeError('starts');");assert.equal(spoken.at(-1).text,'You got this! Take your time.');const speechCount=spoken.length;run("observeError('starts');");assert.equal(spoken.length,speechCount);run('observeTouch(samples[0][0]);fakeNow+=60;observeTouch(samples[0][2]);pauseObservation();fakeNow+=60000;observeTouch(samples[0][3]);');assert.equal(run('attempt.activeMs'),60);console.log('PASS: encouragement cooldown and idle time excluded from active tracing time.');

const originalVoices=context.window.speechSynthesis.getVoices;context.window.speechSynthesis.getVoices=()=>[{name:'Other',lang:'en-US'},{name:'Sandy',lang:'en-GB'}];const beforeMissing=spoken.length;run('describe();');assert.equal(spoken.length,beforeMissing+1,'Another English voice speaks when Sandy US is absent');assert.equal(spoken.at(-1).voice.name,'Other');context.window.speechSynthesis.getVoices=originalVoices;run('describe();');assert.equal(spoken.at(-1).voice.name,'Sandy');assert.equal(spoken.at(-1).voice.lang,'en-US');
run("current='A';render();setGuide('pencil');attempt=null;");event('pointerdown',{x:40,y:230});event('pointermove',{x:70,y:250});event('pointerup',{x:70,y:250});assert.ok(get('letter-paths').children.some(e=>e.attrs.class==='pencil-ink'&&e.attrs.d.includes('40')));assert.equal(run('progress'),0);assert.ok(run('attempt.samples>0'),'Pencil records movement anywhere on the paper');
run('helpCurrentStroke();');assert.equal(run('demoRunning'),true,'Requested Help demonstrates the current Pencil part');run('showDemo();');assert.equal(run('demoRunning'),true,'Watch runs full letter demonstration');run('stopDemo();');assert.equal(get('alphabet').children.length,26,'All letters live in one tray');
const stat=run('dashboardStats([{samples:10,onLine:8,completed:true,activeMs:1500,helps:1},{samples:10,onLine:4,completed:false,activeMs:500,helps:2}])');assert.equal(stat.accuracy,60);assert.equal(stat.finished,1);assert.equal(stat.seconds,2);assert.equal(stat.help,3);run('observations=[];drawDashboard();');assert.ok(get('progress-dashboard').children.some(x=>x.className==='chart-empty'));console.log('PASS: automatic English speech, free pencil exploration, distinct hint/watch, continuous tray and chart aggregation.');
for(const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ')for(const kind of ['upper','lower']){assert.equal(run(`WATCH_SCRIPTS.${letter}.${kind}.length`),run(`LETTERS.${letter}.${kind}.length`));assert.ok(run(`WATCH_SCRIPTS.${letter}.${kind}.every(s=>s.split(/\s+/).length<=7)`));}
let anim,scheduled=new Map(),timerId=0;context.requestAnimationFrame=fn=>{anim=fn;return 1;};context.cancelAnimationFrame=()=>{anim=null;};context.setTimeout=(fn,ms)=>{scheduled.set(++timerId,{fn,ms});return timerId;};context.clearTimeout=id=>scheduled.delete(id);
function runPause(){const entry=[...scheduled.entries()].find(([,v])=>v.ms===250);assert.ok(entry,'Next stroke gets a pause');scheduled.delete(entry[0]);entry[1].fn();}
for(const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ')for(const kind of ['upper','lower']){scheduled.clear();run(`current='${letter}';letterCase='${kind}';saved.sound=true;render();showDemo();`);assert.match(spoken.at(-1).text,/Watch how to write/);spoken.at(-1).onend();const count=run('paths.length');for(let i=0;i<count;i++){assert.equal(spoken.at(-1).text,run(`demoInstruction(${i})`));const utterance=spoken.at(-1);anim(0);anim(100000);assert.equal(spoken.at(-1),utterance,'Animation waits for speech');utterance.onend();runPause();}assert.equal(run('demoRunning'),false);assert.equal(spoken.at(-1).text,'Your turn!');}
run("current='A';letterCase='upper';render();showDemo();");const stale=spoken.at(-1),nBefore=spoken.length;run("current='B';render();");stale.onend();assert.equal(spoken.length,nBefore,'Canceled introduction cannot start old stroke');assert.equal(run('demoRunning'),false);
run('showDemo();');spoken.at(-1).onerror();assert.equal(spoken.at(-1).text,run('demoInstruction(0)'),'Speech error does not trap introduction');run('stopDemo();');
run('saved.sound=false;showDemo();');assert.equal(get('watch-caption').textContent,run('demoInstruction(0)'));assert.equal(typeof anim,'function');run('stopDemo();');console.log('PASS: all 52 narrated Watch lessons, per-stroke sequencing, cancellation, speech errors and muted captions.');
run("saved.sound=false;current='L';letterCase='upper';setGuide('pencil');render();");for(let i=0;i<16;i++)traceStroke([{x:30,y:200},{x:60,y:210}]);assert.equal(run('pencilLocked'),true,'Page is bounded without erasing ink');assert.ok(run('pencilStrokes.length')>0);run('render()');assert.equal(run('pencilLocked'),false);run('render()');assert.equal(run('pencilLocked'),false);
run('render();');event('pointerdown',{x:30,y:200});event('pointermove',{x:60,y:210});get('board').listeners.pointercancel({pointerId:1,type:'pointercancel'});assert.equal(run('pencilMisses'),0,'Canceled touch is not a failed try');run('render();');for(const points of run('samples.map(p=>p.map(q=>({x:q.x,y:q.y})))'))traceStroke(points);assert.equal(run('finished'),false,'Lift alone does not award success');run('assessPencilShape()');assert.equal(run('finished'),true);assert.ok([...scheduled.values()].some(v=>v.ms===650),'Finished work remains visible for 0.65 seconds');
console.log('PASS: bounded pencil page, explicit new page, cancellation exemption and delayed reward.');

run('saved.sound=true;unavailableVoices.clear();');context.window.speechSynthesis.getVoices=()=>[];run('describe();');assert.equal(spoken.at(-1).voice,undefined);assert.equal(spoken.at(-1).lang,'en-US');assert.ok(spoken.at(-1).text==='A.'||spoken.at(-1).text.includes(' is for '),'An initially empty voice list still requests speech');
context.window.speechSynthesis.getVoices=()=>[{name:'French',lang:'fr-FR'},{name:'English UK',lang:'en-GB',localService:true},{name:'English US',lang:'en-US',localService:true}];run('describe();');assert.equal(spoken.at(-1).voice.name,'English US');context.window.speechSynthesis.getVoices=originalVoices;run('describe();');assert.equal(spoken.at(-1).voice.name,'Sandy','Voices appearing later are selected on the next prompt');
context.window.speechSynthesis.getVoices=()=>[{name:'Sandy',lang:'en-US',voiceURI:'sandy-us'},{name:'Backup English',lang:'en-US',voiceURI:'backup'}];run('describe();');spoken.at(-1).onerror({error:'voice-unavailable'});run('describe();');assert.equal(spoken.at(-1).voice.name,'Backup English');run('saved.sound=true;unavailableVoices.clear();');context.window.speechSynthesis.getVoices=()=>[];run('showDemo();');assert.match(spoken.at(-1).text,/Watch how to write/);spoken.at(-1).onend();assert.equal(spoken.at(-1).text,run('demoInstruction(0)'));run('stopDemo();');context.window.speechSynthesis.getVoices=originalVoices;console.log('PASS: missing Sandy, empty voice list, delayed voice loading, failed voice fallback and default-voice Watch narration.');
for(const mode of ['trail','pencil'])for(const kind of ['upper','lower'])for(const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'){run(`saved.sound=false;current='${letter}';letterCase='${kind}';setGuide('${mode}');render();`);const points=run('samples[0]');for(let i=0;i<30;i++){const p=points[Math.floor(i/29*(points.length-1))];event('pointerdown',p);event('pointermove',p);event('pointerup',p);}assert.equal(run('progress'),0,`${mode} ${kind} ${letter}: taps cannot advance`);assert.equal(run('finished'),false);}
run("current='L';letterCase='lower';setGuide('trail');render();");const midway=run('samples[0][45]');event('pointerdown',midway);assert.equal(run('drawing'),true,'Touch anywhere along active stroke is accepted');assert.equal(run('progress'),0,'Mid-stroke contact skips nothing');assert.equal(get('touch-feedback').attrs.visibility,'visible');event('pointerup',midway);
run('render();');const offset=run('samples[0].map(p=>({x:p.x+20,y:p.y}))');traceStroke(offset);assert.equal(run('finished'),true,'Natural offset completes without endpoint scrubbing');
run('render();');traceStroke(run('samples[0].map(p=>({x:p.x+35,y:p.y}))'));assert.equal(run('finished'),false,'A distant endpoint still requires finishing the stroke');
run("current='I';letterCase='lower';render();");traceStroke(run('samples[0]'));const dotPoint=run('samples[1][0]');for(let i=0;i<20;i++){event('pointerdown',dotPoint);event('pointerup',dotPoint);}assert.equal(run('finished'),false,'Even the dot stroke cannot be completed by repeated marker taps');traceStroke(run('samples[1]'));assert.equal(run('finished'),true);console.log('PASS: tap/stationary-event prevention across 52 forms and two modes, broad stroke contact, endpoint checks and dot-stroke movement.');

// Pencil recognizes the child's complete shape, not ordered guide checkpoints.
for(const level of ['gentle','focused'])for(const kind of ['upper','lower'])for(const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'){
 run(`current='${letter}';letterCase='${kind}';saved.difficulty='${level}';setGuide('pencil');render();`);
 const template=run('samples.map(s=>s.map(p=>({...p})))');
 for(const scale of [.55,1,1.4]){
  context.testInk=template.slice().reverse().map(s=>s.slice().reverse().map((p,i)=>({x:(p.x-300)*scale+170+Math.sin(i/7)*2,y:(p.y-230)*scale+240+Math.cos(i/9)*2})));
  const match=run('matchPencilShape(testInk,samples,saved.difficulty)');
  assert.ok(match.pass,`${level} ${kind} ${letter} translated/scaled/reversed: ${JSON.stringify(match)}`);
 }
 // Real pointer handlers must also accept reordered/reversed, shifted strokes.
 for(const s of template.slice().reverse())traceStroke(s.slice().reverse().map(p=>({x:p.x*.8-30,y:p.y*.8+35})));
 run('assessPencilShape()');assert.ok(run('finished'),`Pencil event recognition: ${kind} ${letter}`);
 assert.equal(run('observations.at(-1).version'),4);
 assert.ok(run('observations.at(-1).shapeMatch')>=93);
}
for(const letter of ['A','E','F','H','K','Q','R','T','X']){
 run(`current='${letter}';letterCase='upper';setGuide('pencil');render();`);
 const parts=run('samples.map(s=>s.map(p=>({...p})))');
 for(let missing=0;missing<parts.length;missing++){
  context.testInk=parts.filter((_,i)=>i!==missing);
  assert.equal(run('matchPencilShape(testInk,samples).pass'),false,`${letter} missing part ${missing} must fail`);
 }
}
for(const letter of ['I','J']){
 run(`current='${letter}';letterCase='lower';render();`);
 assert.equal(run('matchPencilShape([samples[0]],samples).pass'),false,'A missing dot fails');
}
run("current='O';letterCase='upper';render();");
context.testInk=[[{x:200,y:80},{x:200,y:360}]];
assert.equal(run('matchPencilShape(testInk,samples).pass'),false,'A line is not O');
context.testInk=Array.from({length:12},(_,i)=>[{x:150,y:80+i*25},{x:450,y:80+i*25}]);
assert.equal(run('matchPencilShape(testInk,samples).pass'),false,'A scribbled rectangle is not O');
context.testInk=run('samples.map(s=>s.map(p=>({...p})))').flatMap(s=>[s,s,s]);
assert.equal(run('matchPencilShape(testInk,samples).pass'),true,'Retracing the same shape remains a valid letter');
run("saved.sound=true;describe();");
assert.equal(spoken.at(-1).pitch,1,'Gentle pitch retains automatic voice fallback');
assert.equal(spoken.at(-1).rate,.8,'Letter speech stays measured');
console.log('PASS: whole-shape Pencil matching for all 52 forms, two support levels, three sizes, translated/reversed strokes; missing parts, missing dots and scribbles rejected.');
for(const [wanted,drawn,kind] of [['C','O','upper'],['O','C','upper'],['E','F','upper'],['F','E','upper'],['R','P','upper'],['P','R','upper'],['B','D','lower'],['D','B','lower']]){
 run(`current='${drawn}';letterCase='${kind}';render();`);context.otherLetter=run('samples.map(s=>s.map(p=>({...p})))');
 run(`current='${wanted}';render();`);
 assert.equal(run('matchPencilShape(otherLetter,samples).pass'),false,`Drawing ${drawn} must not pass for ${wanted}`);
}
run("current='L';letterCase='upper';render();");
context.otherLetter=run('samples.map(s=>s.map(p=>({x:600-p.x,y:p.y})))');
assert.equal(run('matchPencilShape(otherLetter,samples).pass'),false,'Mirrored letters do not pass');
assert.equal(run("dashboardStats([{mode:'pencil',shapeMatch:80,samples:5,onLine:0,activeMs:10,helps:0,completed:false}]).accuracy"),80,'Pencil charts use shape, not guide placement');
console.log('PASS: confusable wrong-letter pairs, mirrored letters and shape-based parent metrics.');

// Pause checks cover a finger held still, released incomplete work, and teardown.
function firePencilPause(){const id=run('pencilPauseTimer');const job=scheduled.get(id);assert.ok(job,'A real drawing schedules an idle check');assert.equal(job.ms,3000);scheduled.delete(id);job.fn();}
run("current='L';letterCase='lower';setGuide('pencil');saved.sound=false;render();");
let idlePoints=run('samples[0]');event('pointerdown',idlePoints[0]);for(const p of idlePoints.slice(1))event('pointermove',p);
assert.equal(run('finished'),false,'Pencil waits for release or pause');
assert.equal(run('pencilPauseTimer'),null,'Held finger is not assessed mid-stroke');event('pointerup',idlePoints.at(-1));firePencilPause();assert.equal(run('finished'),true,'Released complete ink is recognized');
assert.equal(run('pencilPauseTimer'),null,'No duplicate check after completion');
run("current='E';letterCase='upper';render();");
traceStroke(run('samples[0]'));const beforeInk=run('pencilStrokes.length');firePencilPause();
assert.equal(run('finished'),false);assert.equal(get('coach-bubble').hidden,true);assert.match(get('pencil-coach').textContent,/Tap Check/);assert.equal(run('pencilAutoTimer'),null,'Thinking pauses never start demonstrations');assert.equal(get('pencil-cue').children.length,0,'Pencil never forces glowing preset points');assert.equal(run('pencilStrokes.length'),beforeInk,'Help preserves ink');
run('schedulePencilPause()');assert.equal(run('pencilPauseTimer'),null,'Unchanged ink does not repeatedly trigger prompts');
run('render()');event('pointerdown',{x:250,y:250});event('pointerup',{x:250,y:250});assert.ok(run('pencilPauseTimer'),'Taps are real pencil ink');
traceStroke(run('samples[0]'));run('showDemo()');assert.equal(run('pencilPauseTimer'),null,'Watch cancels idle assessment');run('stopDemo();render()');
traceStroke(run('samples[0]'));run('pauseForDialog()');assert.equal(run('pencilPauseTimer'),null,'Opening parent settings cancels idle assessment');
run('render()');traceStroke(run('samples[0]'));run('current="A";render()');assert.equal(run('pencilPauseTimer'),null,'Changing letters cancels stale checks');
let prevented=0;for(const kind of ['contextmenu','selectstart','dragstart'])get('board').listeners[kind]({preventDefault(){prevented++;}});
get('board').listeners.touchstart({touches:[{},{}],preventDefault(){prevented++;}});assert.equal(prevented,4,'Writing surface suppresses selection and two-finger browser gestures');
console.log('PASS: three-second idle assessment, released-finger completion, helpful partial feedback, no repeat chatter, timer teardown and native selection prevention.');

// Independent hand-authored ink, not sampled from the application's templates.
const manualE=[[[120,310],[305,308]],[[120,100],[117,203],[120,310]],[[120,100],[310,102]],[[118,204],[280,208]]].map(s=>s.map(([x,y])=>({x,y})));
const manualF=manualE.slice(1);
context.manualE=manualE;context.manualF=manualF;
for(const [ink,wanted,state] of [['manualE','F','different'],['manualE','E','correct'],['manualF','F','correct'],['manualF','E','incomplete']]){
 const result=run(`classifyPencil(${ink},'${wanted}','upper')`);assert.equal(result.state,state,`${ink} for ${wanted}: ${JSON.stringify(result)}`);
}
// Replay real pointer handlers in short segments, keeping human pauses explicit.
function manualStroke(points){const dense=[];for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],n=Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/8);for(let j=0;j<n;j++)dense.push({x:a.x+(b.x-a.x)*j/n,y:a.y+(b.y-a.y)*j/n});}dense.push(points.at(-1));traceStroke(dense);}
run("current='F';letterCase='upper';saved.difficulty='gentle';render();");
for(const s of manualF)manualStroke(s);
assert.equal(run('finished'),false,'No early success at lift before a fourth bar');manualStroke(manualE[0]);firePencilPause();
assert.equal(run('pencilDecision.recognized'),'E');assert.equal(run('pencilLocked'),false);assert.equal(run('finished'),false);
// Wrong-letter feedback does not freeze drawing; the existing page budget still bounds attempts.
run('render()');assert.equal(run('pencilLocked'),false);for(const s of manualF)manualStroke(s);firePencilPause();assert.equal(run('finished'),true,'New page allows a fresh F');
run("current='E';render();");for(const s of manualF)manualStroke(s);firePencilPause();assert.equal(run('pencilLocked'),false,'Partial E remains writable');manualStroke(manualE[0]);firePencilPause();assert.equal(run('finished'),true);
run("current='F';render();");manualStroke(manualF[0]);const beforeExample=run('pencilStrokes.length');get('picture-examples').children[1].onclick();assert.equal(run('pencilStrokes.length'),beforeExample,'Picture changes preserve writing');assert.equal(run('currentExample().word'),'fish');
for(const l of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'){const examples=run(`letterExamples('${l}')`);assert.ok(examples.length>=2);assert.ok(examples.every(x=>x.word[0].toUpperCase()===l));}
console.log('PASS: independent E/F drawings, three-second decision, no early reward, wrong-letter repair, new-page retry, partial-letter continuation and picture vocabulary.');

// Free speech recovery: retry this prompt once, never revive canceled narration.
context.window.speechSynthesis.getVoices=()=>[{name:'Samantha',lang:'en-US',voiceURI:'first'},{name:'Backup',lang:'en-US',voiceURI:'backup'}];
run("saved.sound=true;unavailableVoices.clear();stopDemo();var speechDone=0,speechFailed=0;say('Test phrase.',()=>speechDone++,()=>speechFailed++);");
const firstVoice=spoken.at(-1),countBeforeRetry=spoken.length;firstVoice.onerror({error:'voice-unavailable'});
assert.equal(spoken.length,countBeforeRetry+1);assert.equal(spoken.at(-1).text,'Test phrase.');assert.equal(spoken.at(-1).voice.name,'Backup');
firstVoice.onend();assert.equal(run('speechDone'),0,'Failed voice cannot also finish');spoken.at(-1).onend();assert.equal(run('speechDone'),1);
run("unavailableVoices.clear();say('Bounded retry.',()=>speechDone++,()=>speechFailed++);");spoken.at(-1).onerror({error:'synthesis-failed'});const retryVoice=spoken.at(-1),retryCount=spoken.length;retryVoice.onerror({error:'synthesis-failed'});retryVoice.onerror({error:'synthesis-failed'});assert.equal(spoken.length,retryCount);assert.equal(run('speechFailed'),1);
run("unavailableVoices.clear();say('Permission.',null,()=>speechFailed++);");const permissionCount=spoken.length;spoken.at(-1).onerror({error:'not-allowed'});assert.equal(spoken.length,permissionCount);
run("say('Old letter.');");const canceledVoice=spoken.at(-1);run('cancelVoices()');const cancelCount=spoken.length;canceledVoice.onerror({error:'voice-unavailable'});assert.equal(spoken.length,cancelCount);
for(const word of ['igloo','xylophone','zipper']){run(`setPicture($('word-emoji'),{word:'${word}',emoji:'?'});`);assert.equal(get('word-emoji').children[0].src,'pictures/'+word+'.svg');assert.ok(fs.existsSync(path.join(root,'pictures',word+'.svg')));}
console.log('PASS: same-prompt fallback, bounded failures, stale callback prevention, permission handling and bundled picture assets.');

// Introductions name the letter, without listing the picture vocabulary.
for(const l of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'){
 run(`current='${l}';saved.sound=true;render();describe();`);
 assert.equal(spoken.at(-1).text,run("['A','E'].includes(current)?current+'.':spokenLetter(current)+' is for '+LETTERS[current].word+'.'"));
 assert.equal(run('letterExamples().length'),3);
}
for(const l of ['B','H']){
 run(`current='${l}';letterCase='lower';saved.sound=false;render();`);
 manualStroke([{x:225,y:80},{x:225,y:360}]);firePencilPause();
 assert.equal(run('pencilDecision.state'),'incomplete');assert.equal(run('pencilLocked'),false);
 const n=run('pencilStrokes.length');manualStroke([{x:225,y:220},{x:300,y:180}]);assert.equal(run('pencilStrokes.length'),n+1,'Child can keep drawing after pause');
}
run("current='I';letterCase='lower';render();");
manualStroke([{x:300,y:190},{x:300,y:360}]);firePencilPause();assert.equal(run('finished'),false);
event('pointerdown',{x:300,y:115});event('pointerup',{x:300,y:115});firePencilPause();assert.equal(run('finished'),true,'Tapped dot completes i after a thinking pause');
console.log('PASS: short letter introductions, b/h pause continuation and actual tapped i dot.');
const variations=JSON.parse(fs.readFileSync(path.join(__dirname,'pencil-variations.json'),'utf8'));
for(const test of variations){context.variationInk=test.ink;const result=run(`classifyPencil(variationInk,'${test.target}','${test.kind}')`);
 if(test.expected==='correct'||test.expected==='near-letter'&&!test.name.includes('tiny'))assert.equal(result.state,'correct',test.name);
 if(test.expected==='continue')assert.ok(['incomplete','uncertain'].includes(result.state),test.name);
 if(test.expected==='different')assert.equal(result.state,'different',test.name);
 if(test.expected==='reject'||test.expected==='empty')assert.notEqual(result.state,'correct',test.name);
}
console.log('PASS: 31 independent variations: gaps, tilt, retracing, dots, stray ink, partial letters and wrong-letter rejection.');

// Canceling an introduction must cancel its follow-up directions.
run("current='A';saved.sound=true;render();describe();");const oldIntro=spoken.at(-1);
run("current='B';render();describe();");const afterSwitch=spoken.length;
oldIntro.onend();assert.equal(spoken.length,afterSwitch);
const drawingIntro=spoken.at(-1);run('cancelVoices()');drawingIntro.onend();assert.equal(spoken.length,afterSwitch);
console.log('PASS: canceled introductions cannot speak stale directions.');

// Coaching is independent of recognition and never adds synthetic ink.
for(const kind of ['upper','lower'])for(const l of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'){
 run(`current='${l}';letterCase='${kind}';saved.sound=false;saved.pencilDirections=true;setGuide('pencil');render();`);
 const count=run('paths.length');for(let i=0;i<count;i++){
  run('pencilTipHelp()');assert.ok(get('pencil-directions').children.length>=2);assert.match(get('coach-message').textContent,/1/);
  assert.equal(run('pencilStrokes.length'),0);assert.equal(run('finished'),false);
 }
 assert.equal(run('pencilTip'),0,'Help repeats the current step without affecting progress');
 run('saved.pencilDirections=false;drawPencilDirections()');assert.equal(get('pencil-directions').children.length,0);
}
console.log('PASS: optional numbered coaching for all 52 forms never earns progress or creates ink.');

// Regression: help must not swallow a valid drawing's idle check.
run("current='L';letterCase='upper';saved.sound=false;saved.pencilDirections=true;setGuide('pencil');render();");
for(const pts of run('samples'))traceStroke(pts);
run('helpCurrentStroke()');assert.ok(run('pencilPauseTimer'),'Help re-arms pending check');firePencilPause();assert.equal(run('finished'),true);
// Explicit checking, selected-mode preservation, and no checkpoint progress from Pencil.
run("current='L';render();");traceStroke(run('samples[0]'));const kept=run('JSON.stringify(pencilStrokes)');
get('pencil-mode').onclick();assert.equal(run('JSON.stringify(pencilStrokes)'),kept);
assert.equal(run('stroke'),0,'Pencil does not advance trace checkpoints');get('check-pencil').onclick();assert.equal(run('finished'),true);
assert.equal(get('check-pencil').disabled,true);assert.equal(get('again').textContent,'↻ Draw it again');
// Named and anonymous play, literal text sanitation, Unicode names.
context.localStorage.setItem=(k,v)=>storage.set(k,v);
get('player-name').value='  Amara  ';get('start').onclick();assert.equal(run('playerName'),'Amara');
assert.equal(storage.get('alphabet-player-name'),'Amara');assert.equal(run("personal('Good job!')"),'Good job, Amara!');
get('player-name').value='';get('start').onclick();assert.equal(run("personal('Good job!')"),'Good job!');
assert.equal(run("cleanPlayerName('  ਗੁਰਲੀਨ  ਕੌਰ  ')"),'ਗੁਰਲੀਨ ਕੌਰ');assert.equal(run("cleanPlayerName('<Ada>')"),'Ada');
assert.ok(fs.readFileSync(path.join(root,'index.html'),'utf8').includes('id="undo-pencil"'));
// Async recognition must never reward a newly selected page or overwrite new ink.
const pending=[];context.recognizePencilInk=(ink,letter,kind,level,done)=>pending.push(()=>done(geometryKernel.classifyPencil(ink,letter,kind,level)));
run("current='L';render();");traceStroke(run('samples[0]'));get('check-pencil').onclick();assert.equal(run('pencilChecking'),true);
run("current='A';render();");pending.shift()();assert.equal(run('finished'),false);assert.equal(run('current'),'A');
run("current='L';render();");traceStroke(run('samples[0]'));get('check-pencil').onclick();run('pauseForDialog()');pending.shift()();assert.equal(run('finished'),false);
run('schedulePencilPause()');assert.ok(run('pencilPauseTimer'),'Interrupted async check can resume');
console.log('PASS: Help resume, explicit Check, mode preservation, no checkpoints, custom/blank/Unicode names, additive Undo, stale async result rejection.');

// Pencil releases automatically advance coaching while Trace checkpoints stay separate.
run("current='H';letterCase='lower';saved.sound=false;saved.pencilDirections=true;setGuide('pencil');render();");
traceStroke(run('samples[0]'));
assert.equal(run('pencilTip'),1,'h stem advances the numbered guide to its hump');
assert.equal(run('pencilShownTip'),1);assert.equal(run('stroke'),0);
assert.equal(run('finished'),false,'One part does not reward the whole letter');
run('pencilTipHelp()');assert.equal(run('pencilTip'),1,'Help repeats the current part');
traceStroke(run('samples[1]'));assert.equal(run('pencilTip'),2);
assert.equal(run('finished'),false,'Guide completion still waits for recognition');
run('render()');assert.equal(run('pencilTip'),0);assert.equal(run('pencilGuideDone.length'),0);
console.log('PASS: Pencil release advances h guidance, Help repeats, and reset clears coaching progress.');

// Additive repair UI: missing parts, alignment, automatic Watch and parent actions.
context.recognizePencilInk=(ink,letter,kind,level,done)=>done(geometryKernel.classifyPencil(ink,letter,kind,level));
run("saved.sound=false;saved.autoPencil=true;current='H';letterCase='upper';setGuide('pencil');render();");
traceStroke(run('samples[0]'));traceStroke(run('samples[1]'));
get('check-pencil').onclick();
assert.equal(run('pencilRepair.focus'),'missing','Missing H crossbar gets a focused repair');
assert.equal(run('pencilRepair.part'),2);
assert.ok(get('pencil-repair').children.length);
assert.equal(get('pencil-repair-key').hidden,false);
const keptH=run('JSON.stringify(pencilStrokes)');
let timer=run('pencilAutoTimer');assert.ok(scheduled.has(timer),'Auto demonstration scheduled');scheduled.get(timer).fn();scheduled.delete(timer);
assert.equal(run('demoRunning'),true,'Missing part starts without Watch click');
assert.equal(get('stop-pencil-watch').hidden,false);assert.match(get('watch-caption').textContent,/Join them across/);
assert.equal(run('JSON.stringify(pencilStrokes)'),keptH);
get('stop-pencil-watch').onclick();assert.equal(run('demoRunning'),false);assert.equal(run('finished'),false);
get('check-pencil').onclick();assert.equal(run('pencilAutoTimer'),null,'Same ink does not loop a demonstration');
traceStroke(run('samples[2]'));get('check-pencil').onclick();assert.equal(run('finished'),true,'Adding missing part passes through existing recognition');
assert.equal(run('observations.at(-1).coaching.focus'),'missing');assert.equal(run('observations.at(-1).coaching.autoDemos'),1);
// A scaled, translated H keeps blue marks on that letter, not the preset model.
run("current='H';render();");for(const s of run('samples.slice(0,2)'))traceStroke(s.map(p=>({x:p.x*.6+90,y:p.y*.6+65})));
get('check-pencil').onclick();assert.equal(run('pencilRepair.focus'),'missing');
assert.ok(run('pencilRepair.missing.flat().every(p=>p.x>=210&&p.x<=330&&Math.abs(p.y-197)<1)'));
// A new touch cancels pending automatic playback.
const staleAuto=scheduled.get(run('pencilAutoTimer')).fn;event('pointerdown',{x:250,y:200});staleAuto();assert.equal(run('demoRunning'),false);event('pointerup',{x:250,y:200});
run('render();');traceStroke(run('samples[0]'));traceStroke(run('samples[1]'));const firstH=run('JSON.stringify(pencilStrokes[0])');get('undo-pencil').onclick();assert.equal(run('pencilStrokes.length'),1);assert.equal(run('JSON.stringify(pencilStrokes[0])'),firstH);assert.equal(run('pencilLocked'),false);
// Parent setting stops auto playback but leaves the check and hints available.
run('saved.autoPencil=false;');get('check-pencil').onclick();assert.equal(run('pencilAutoTimer'),null);assert.equal(run('demoRunning'),false);
run("saved.autoPencil=true;render();");traceStroke(run('samples[0]'));get('check-pencil').onclick();const interrupted=scheduled.get(run('pencilAutoTimer'))?.fn;run('pauseForDialog()');if(interrupted)interrupted();assert.equal(run('demoRunning'),false);
get('chart-mode').value='pencil';get('chart-level').value=run('saved.difficulty');run('drawDashboard()');assert.equal(get('pencil-parent-plan').hidden,false);assert.ok(get('pencil-parent-plan').children.some(x=>x.tag==='ol'));
get('chart-mode').value='trail';run('drawDashboard()');assert.equal(get('pencil-parent-plan').hidden,true,'Crayon parent chart unaffected');
console.log('PASS: localized missing-part marks, shifted/scaled alignment, automatic partial demo, preserved ink, no replay loop, repair completion, Undo, cancellation and parent guidance.');

run("setGuide('pencil');render();");get('hide-pencil-guide').onclick();assert.equal(run('pencilModelHidden'),true);assert.equal(get('watch-guide').attrs.visibility,'hidden');run('render()');assert.equal(run('pencilModelHidden'),false);

// Recording regression: changed ink must not restart the same automatic lesson.
run("current='H';letterCase='upper';saved.autoPencil=true;render();");
traceStroke(run('samples[0]'));traceStroke(run('samples[1]'));get('check-pencil').onclick();
const once=scheduled.get(run('pencilAutoTimer'));once.fn();get('stop-pencil-watch').onclick();
traceStroke(run('samples[1]'));get('check-pencil').onclick();assert.equal(run('pencilAutoTimer'),null,'Retracing does not loop the same lesson');
assert.equal(get('coach-bubble').hidden,true,'Pencil feedback never obscures the paper');
assert.ok(run('pencilRepair.missing[0].length > 20'),'Full repair route replaces tiny isolated marks');
assert.equal(get('pencil-repair').children.filter(x=>x.tag==='text').length,2,'Blue repair has start and finish numbers');
console.log('PASS: video regressions: quiet thinking pauses, off-paper feedback, numbered full-part repairs, and no repeat lesson after retracing.');

// Separate placement coaching, check history, and a complete crayon-to-pencil round.
run("saved.difficulty='gentle';saved.sound=false;current='C';letterCase='upper';setGuide('pencil');render();");
const offPaperC=run('samples[0]').map(p=>({x:p.x+55,y:p.y+90}));traceStroke(offPaperC);get('check-pencil').onclick();
assert.equal(run('finished'),true,'A recognized C passes away from guide lines');
assert.ok(run('observations.at(-1).placement.below>0'),'Parent sees below-line placement');
assert.equal(run('observations.at(-1).recognition'),'correct');
assert.equal(run('observations.at(-1).checks.length'),1);
run("current='H';render();");traceStroke(run('samples[0]'));get('check-pencil').onclick();
const countBefore=run('attempt.checkCount');get('check-pencil').onclick();assert.equal(run('attempt.checkCount'),countBefore,'Unchanged check is not a new try');
traceStroke(run('samples[1]'));get('check-pencil').onclick();assert.equal(run('attempt.checkCount'),countBefore+1,'New drawing gets a distinct check');
assert.equal(run('attempt.bestCheck.number'),2);const savedTries=run('observations.length');get('retry').onclick();assert.equal(run('observations.length'),savedTries+1,'New try saves previous page');assert.equal(run('pencilStrokes.length'),0);
run("startTargetPractice('C')");assert.equal(run('guideMode'),'trail');assert.equal(run('current'),'C');assert.equal(get('practice-banner').hidden,false);
for(const s of run('samples'))traceStroke(s);assert.equal(run('finished'),true);
const celebration=scheduled.get(run('celebrationTimer'));celebration.fn();assert.equal(run('guideMode'),'pencil','Crayon completion automatically opens pencil for same letter');assert.equal(run('current'),'C');assert.equal(run('finished'),false);
for(const s of run('samples'))traceStroke(s);get('check-pencil').onclick();assert.equal(run('finished'),true);
run('startPictureGame();choosePicture(pictureGame.target)');const autoNext=scheduled.get(run('pictureNextTimer'));assert.ok(autoNext,'Correct quiz schedules automatic progression');autoNext.fn();assert.equal(run('practicePlan'),null);assert.equal(get('practice-done').open,true,'Practice ends with paper suggestion');
get('practice-done-close').onclick();run("startTargetPractice('C');current='D';render();");assert.equal(run('practicePlan'),null,'Manual letter selection exits routine');
console.log('PASS: off-guide recognition, placement summaries, deduplicated checks, best-check history, fresh tries, crayon-to-pencil flow and automatic quiz finish.');

context.placementRows=[{key:'upper:C',mode:'pencil',version:4,difficulty:'gentle',completed:true,shapeMatch:99,placement:{band:70}},{key:'upper:A',mode:'pencil',version:4,difficulty:'gentle',completed:true,shapeMatch:99,placement:{band:100}}];
run("letterCase='upper';saved.difficulty='gentle'");assert.equal(run('pencilPracticeCandidates(placementRows)[0].letter'),'C','Correct but off-line letters are prioritized for practice');
console.log('PASS: placement can select practice without turning a recognized letter into a failure.');


// Pencil zoom must keep every numbered endpoint and guide line on the paper.
for(const [width,height] of [[1024,500],[768,700],[390,520],[1366,650]]){
 get('board').getBoundingClientRect=()=>({width,height});
 run("setGuide('pencil');fitPaper();");
 const box=get('board').attrs.viewBox.split(' ').map(Number);
 assert.ok(box[1]<65&&box[1]+box[3]>440,'Sky markers and worm line remain visible');
 for(const kind of ['upper','lower'])for(const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'){
  run(`current='${letter}';letterCase='${kind}';render();`);
  for(const points of run('samples'))for(const point of points){
   assert.ok(point.x-19>=box[0]&&point.x+19<=box[0]+box[2],kind+letter+' has horizontal marker room');
   assert.ok(point.y-19>=box[1]&&point.y+19<=box[1]+box[3],kind+letter+' has vertical marker room');
  }
 }
}
run("current='A';letterCase='upper';saved.sound=true;render();describe();");
assert.equal(spoken.at(-1).text,'A.','A is spoken in isolation, never as an article');
spoken.at(-1).onend();assert.equal(spoken.at(-1).text,'is for apple.','Apple follows without repeating A');
console.log('PASS: enlarged Pencil geometry at four aspect ratios for all 52 forms; isolated A followed by its example.');

// Automatic fresh pages preserve earned rewards and never erase beneath a finger.
function fireFreshPage(){const id=run('retryTimer'),job=scheduled.get(id);assert.ok(job,'Fresh page timer exists');scheduled.delete(id);job.fn();}
run("current='F';letterCase='upper';setGuide('pencil');saved.sound=false;render();practice={};updateStarRewards();");
run("notePencilDifficulty({state:'different'},1);notePencilDifficulty({state:'different'},1);");
assert.equal(run('pencilMisses'),1,'Rechecking unchanged work is not another mistake');
run("notePencilDifficulty({state:'incomplete'},2);");assert.equal(run('pencilMisses'),0,'Incomplete work is allowed time');
for(let i=3;i<=5;i++)run(`notePencilDifficulty({state:'different'},${i});`);
assert.equal(run('retryPending'),true);assert.equal(get('retry-notice').hidden,false);
run('activePointer=42;');fireFreshPage();assert.equal(run('retryPending'),true,'Held finger delays clearing');
run('activePointer=null;');context.document.hidden=true;fireFreshPage();assert.equal(run('retryPending'),true,'Hidden page delays clearing');context.document.hidden=false;
fireFreshPage();assert.equal(run('current'),'F');assert.equal(run('pencilStrokes.length'),0);assert.equal(run('pencilLocked'),false);assert.equal(run('retryPending'),false);assert.equal(run('starRewardState().total'),0,'Fresh page earns no completion stars');
run('queuePencilRestart();');const oldRestart=scheduled.get(run('retryTimer')).fn;run("current='C';render();");oldRestart();assert.equal(run('current'),'C');assert.equal(run('retryPending'),false,'Changing letters cancels pending fresh page');
run("current='L';letterCase='upper';setGuide('pencil');render();");
for(let i=0;i<16;i++)traceStroke([{x:30,y:200},{x:60,y:210}]);
assert.equal(run('retryPending'),true,'Crowded page triggers automatic transition');fireFreshPage();assert.equal(run('pencilStrokes.length'),0);assert.equal(run('current'),'L');
run("practice={};setGuide('trail');render();");
for(let count=1;count<=3;count++){
 run('render();');for(const points of run('samples'))traceStroke(points);
 assert.equal(run('starRewardState().total'),count);run('completeLetter()');assert.equal(run('starRewardState().total'),count,'Duplicate completion cannot award twice');
}
assert.equal(run('starRewardState().badges'),1);assert.match(get('reward-earned').textContent,/Three letters practiced/);
assert.equal(JSON.parse(storage.get('alphabet-adventure-practice-v1'))['upper:L'].traces,3,'Stars use persisted completed practice');
run('render();');assert.equal(run('starRewardState().total'),3,'A new page keeps stars');
console.log('PASS: automatic fresh pages, repeated-check protection, held-finger/background safety, cancellation, saved stars, three-star garden reward and duplicate-award prevention.');

// Three whole-letter pages use separate ink, not three finger lifts.
run("current='W';letterCase='upper';setGuide('pencil');saved.sound=false;render();");
for(let number=1;number<=3;number++){
 assert.equal(run('pencilAttemptNumber'),number);
 manualStroke([{x:200,y:100},{x:220,y:200}]);
 const path=get('letter-paths').children.find(el=>el.attrs.class==='pencil-ink');
 assert.equal(path.attrs.style,'stroke:'+run(`PENCIL_COLORS[${number-1}]`));
 assert.equal(path.attrs['data-attempt'],String(number));
 if(number===1){manualStroke([{x:220,y:200},{x:240,y:100}]);assert.equal(run('pencilAttemptNumber'),1,'Finger lifts are part of one letter attempt');}
 run('openNextPencilAttempt();');assert.equal(run('pencilStrokes.length'),0,'Recognition sees only new attempt');
 if(number<3){assert.equal(get('pencil-attempts').children.length,0,'No child-facing attempt previews');assert.equal(run('demoRunning'),false);}
}
assert.equal(run('pencilAttemptNumber'),1);assert.equal(run('demoRunning'),true,'Three attempts lead to Watch, then a fresh round');
run("stopDemo();current='C';render();");assert.equal(run('pencilAttemptNumber'),1);assert.equal(get('pencil-attempts').hidden,true,'Attempt cards remain hidden');

// Introduction and quiz use different words, including a chosen alternate example.
for(const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'){
 run(`current='${letter}';letterCase='upper';render();saved.sound=true;describe();finished=true;`);
 for(let n=0;n<4;n++){
  run('startPictureGame();');assert.notEqual(run('pictureGame.items[pictureGame.target].word'),run('announcedExamples[current]'));
  assert.equal(spoken.at(-1).text,run("'Find the '+(pictureGame.items[pictureGame.target].word==='grapes'?'bunch of grapes':pictureGame.items[pictureGame.target].word)+'.'"));
 }
 run('announcedExamples[current]=letterExamples()[1].word;startPictureGame();');
 assert.notEqual(run('pictureGame.items[pictureGame.target].word'),run('announcedExamples[current]'));
}
run("current='A';letterCase='upper';finished=true;announcedExamples.A='apple';startPictureGame();");
const quizWord=run('pictureGame.items[pictureGame.target].word');
run('choosePicture((pictureGame.target+1)%3);choosePicture(pictureGame.target);');
const quizRow=JSON.parse(storage.get('alphabet-picture-progress-v1'))['upper:A:'+quizWord];assert.ok(quizRow.completed>=1&&quizRow.errors>=1);
run("resetPictureGame();finished=true;showRewardThenQuiz();");assert.equal(run('pictureGame'),null,'Reward has its own visible moment');
let rewardTimer=scheduled.get(run('rewardQuizTimer'));rewardTimer.fn();assert.ok(run('pictureGame'),'Quiz follows reward');
run('showRewardThenQuiz();');rewardTimer=scheduled.get(run('rewardQuizTimer'));run("current='B';render();");rewardTimer.fn();assert.equal(run('pictureGame'),null,'Changing letter cancels old reward quiz');
assert.ok(get('line-landscape').children.length>10,'Sky, plane, grass and worm landscape renders');
console.log('PASS: three colored pages, separate recognition ink, preview cleanup, third-try Watch, all-letter alternate quiz examples, concise speech, quiz summaries and reward timing.');

// Fresh-page speech completes before render cancels the speech queue.
run("stopDemo();current='F';letterCase='upper';setGuide('pencil');saved.sound=true;render();queuePencilRestart();");
const freshSpeech=spoken.at(-1);assert.equal(freshSpeech.text,'Fresh paper. Let’s try again.');
fireFreshPage();assert.equal(run('retryPending'),true,'The minimum delay cannot cut off the spoken prompt');
freshSpeech.onend();fireFreshPage();assert.equal(run('retryPending'),false,'Complete speech allows fresh page');
run('queuePencilRestart();');const stuckSpeech=scheduled.get(run('retrySpeechTimer'));assert.equal(stuckSpeech.ms,10000);stuckSpeech.fn();fireFreshPage();assert.equal(run('retryPending'),false,'Missing speech callback has bounded fallback');
run('queuePencilRestart();');const oldFreshSpeech=spoken.at(-1);run("current='C';render();");oldFreshSpeech.onend();assert.equal(run('retryPending'),false,'Old voice callback cannot restart another letter');
run("practice={'upper:A':{traces:3,dots:0}};current='A';prepareReward('A');");
assert.equal(get('reward-prize').textContent,'⭐ A');assert.match(get('reward-earned').textContent,/Three letters practiced/);
assert.ok(get('garden-rewards').children.every(el=>el.textContent==='🌟'),'Milestone shelf has no unrelated animals');
assert.equal(get('pencil-attempts').hidden,true);assert.equal(get('pencil-attempts').children.length,0);
run('applyHandwritingSettings();');const landscape=get('line-landscape').children;
assert.ok(landscape.some(el=>el.attrs.class==='guide-plane'&&Number(el.attrs['font-size'])>=40));
assert.ok(landscape.some(el=>el.attrs.class==='guide-grass'));assert.ok(landscape.some(el=>el.attrs.class==='guide-worm'));
console.log('PASS: speech-completion gated fresh pages, stalled speech fallback, stale callbacks, letter-aligned star rewards, no attempt previews and larger scenery.');

// New coaching stays presentation-only, and leaves the child's drawing untouched.
run("current='F';letterCase='upper';setGuide('pencil');saved.sound=false;render();");
manualStroke([{x:200,y:100},{x:202,y:160}]);
const buddyInk=run('JSON.stringify(pencilStrokes)');
run('helpCurrentStroke();');assert.equal(run('demoRunning'),true);
assert.equal(get('writing-buddy').attrs.visibility,'visible');
assert.ok(get('writing-buddy').children.length>=8,'Original winged marker is assembled');
anim(0);anim(100000);
const tipEnd=run('paths[pencilTip].getPointAtLength(paths[pencilTip].getTotalLength())');
assert.equal(get('writing-buddy').attrs.transform,`translate(${tipEnd.x} ${tipEnd.y}) scale(.7)`,'Marker nib ends exactly on the demonstrated stroke');
assert.equal(run('JSON.stringify(pencilStrokes)'),buddyInk,'Buddy never draws recognition ink');
run('stopDemo();');assert.equal(get('writing-buddy').attrs.visibility,'hidden');
run('showDemo(false,true);');anim(0);anim(100000);
assert.ok([...scheduled.values()].some(job=>job.ms===200),'Three-try guidance has a shorter stroke transition');
run("stopDemo();saved.sound=true;current='E';render();describe();");
assert.equal(spoken.at(-1).text,'E.');spoken.at(-1).onend();assert.equal(spoken.at(-1).text,'is for elephant.');
const quietCount=spoken.length;spoken.at(-1).onend();assert.equal(spoken.length,quietCount,'Pencil gives child a chance without spoken directions');
run("say('Find the grapes.');");assert.equal(spoken.at(-1).text,'Find the bunch of grapes.');
run("saved.sound=false;current='A';finished=true;startPictureGame();choosePicture(pictureGame.target);solvedRounds=2;finishPictureRound(pictureGame);");
assert.equal(get('silly-break').hidden,false);assert.equal(get('silly-picture').textContent,'🦆');
const playTimer=scheduled.get(run('sillyTimer'));const beforeRound=run('solvedRounds');run('finishPictureRound(pictureGame)');assert.equal(run('solvedRounds'),beforeRound,'Duplicate taps do not count extra rounds');
run("current='B';render();");playTimer.fn();assert.equal(run('current'),'B','Old play break cannot change a new letter');assert.equal(get('silly-break').hidden,true);
run("finished=true;startPictureGame();choosePicture(pictureGame.target);solvedRounds=5;finishPictureRound(pictureGame);");
assert.equal(get('silly-break').hidden,false);get('silly-next').onclick();assert.equal(get('silly-break').hidden,true,'Child can skip a play break');
console.log('PASS: winged marker path alignment, ink isolation, cancellation, quicker demo, quiet Pencil intro, isolated E, contextual grapes, optional play break and stale/duplicate guards.');

run("current='C';letterCase='upper';setGuide('trail');saved.sound=false;render();helpCurrentStroke();");
assert.equal(run('demoRunning'),true);assert.equal(get('writing-buddy').attrs.visibility,'visible');
assert.equal(run('progress'),0,'Crayon Help cannot earn tracing progress');run('stopDemo();');
console.log('PASS: Crayon Help uses the same character without awarding progress.');

// iPad regressions: interrupted audio, stuck speech status, and Practice transitions.
run("stopDemo();saved.sound=true;saved.music=true;started=true;finished=false;");
let resumedAudio=0,musicNotes=0,cancels=0;
const previousCancel=context.window.speechSynthesis.cancel;
context.window.speechSynthesis.cancel=()=>cancels++;
context.testAudio={state:'interrupted',currentTime:0,resume(){resumedAudio++;this.state='running';return Promise.resolve();},createOscillator(){return {frequency:{},connect(){},disconnect(){},start(){musicNotes++;},stop(){}};},createGain(){return {gain:{setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},disconnect(){}};}};
run('audio=testAudio;unlockAudio();');assert.equal(resumedAudio,1,'Interrupted iPad audio resumes on interaction');
run("say('Test prompt.');cancelVoices();cancelVoices();cancelVoices();");assert.equal(cancels,1,'Repeated render cleanup does not repeatedly cancel native speech');
run("say('Stalled prompt.');");const watchdog=scheduled.get(run('speechWatchdog'));assert.ok(watchdog.ms>=7000);watchdog.fn();assert.equal(run('activeSpeech'),null,'Missing speech-end event cannot mute music forever');
context.window.speechSynthesis.speaking=true;
run('demoRunning=false;finished=false;musicTick();');assert.equal(musicNotes,1,'Stale native speaking flag does not suppress music');
run("say('Talking.');musicTick();");assert.equal(musicNotes,1,'Music stays quiet during active narration');spoken.at(-1).onend();run('musicTick();');assert.equal(musicNotes,2);
run("current='C';startTargetPractice('C');");assert.equal(run('saved.sound'),true);assert.equal(run('saved.music'),true);assert.equal(spoken.at(-1).text,'See is for cat.');
run('practiceAfterTrace();');assert.equal(run('guideMode'),'pencil');assert.equal(spoken.at(-1).text,'See is for cat.');
run('saved.sound=false;startTargetPractice();');assert.equal(run('saved.sound'),false,'Practice respects deliberate mute');
run("saved.sound=true;finished=true;startPictureGame();choosePicture(pictureGame.target);");assert.equal(scheduled.get(run('pictureNextTimer')).ms,2200,'Missing quiz speech callback has short fallback');spoken.at(-1).onend();assert.equal(scheduled.get(run('pictureNextTimer')).ms,350,'Quiz proceeds promptly after short praise');
context.window.speechSynthesis.cancel=previousCancel;
console.log('PASS: interrupted audio recovery, bounded speech, single cancellation, music ducking, Practice audio preferences and faster quiz transitions.');

// Screen-transition timing budgets and tablet interruptions.
run("stopTargetPractice();stopDemo();current='L';letterCase='upper';setGuide('trail');saved.sound=false;render();");
for(const pts of run('samples'))traceStroke(pts);
let revealJob=scheduled.get(run('celebrationTimer'));assert.equal(revealJob.ms,650);
run('activePointer=44;');revealJob.fn();assert.equal(get('celebrate').hidden,true,'No overlay beneath a held finger');
run('activePointer=null;');context.document.hidden=true;scheduled.get(run('celebrationTimer')).fn();assert.equal(get('celebrate').hidden,true,'Background tab does not advance');
context.document.hidden=false;scheduled.get(run('celebrationTimer')).fn();assert.equal(get('celebrate').hidden,false);
assert.equal(scheduled.get(run('rewardQuizTimer')).ms,500,'Reward-to-quiz budget is half a second');
context.document.hidden=true;scheduled.get(run('rewardQuizTimer')).fn();assert.equal(run('pictureGame'),null,'Quiz waits while iPad tab is hidden');
context.document.hidden=false;scheduled.get(run('rewardQuizTimer')).fn();assert.ok(run('pictureGame'));
run('choosePicture(pictureGame.target);');assert.equal(scheduled.get(run('pictureNextTimer')).ms,500,'Muted quiz has no speech delay');
run('solvedRounds=2;finishPictureRound(pictureGame);');assert.equal(scheduled.get(run('sillyTimer')).ms,3000,'Muted silly break is three seconds and skippable');
run("render();saved.sound=true;finished=true;startPictureGame();choosePicture(pictureGame.target);solvedRounds=5;finishPictureRound(pictureGame);");
assert.equal(scheduled.get(run('sillyTimer')).ms,6500);spoken.at(-1).onend();assert.equal(scheduled.get(run('sillyTimer')).ms,1500,'Spoken play break leaves time to imitate after the cue');
const lateBreak=spoken.at(-1);run("current='C';render();");lateBreak.onend();assert.equal(run('sillyTimer'),null,'Old narration cannot revive a break');
run("setGuide('pencil');saved.sound=false;queuePencilRestart();");assert.equal(scheduled.get(run('retryTimer')).ms,900,'Muted fresh-page delay is under one second');
run('clearPencilRetries();');
console.log('PASS: transition budgets, held touch/background guards, muted/spoken breaks, stale callbacks and fresh-page timing.');
{
 vm.runInContext(fs.readFileSync(path.join(root,'words.js'),'utf8'),context);
 run("drawing=false;current='C';saved.sound=false;saved.adaptive=false;saved.completed=[];saved.difficulty='gentle';document.hidden=false;started=true;");
 get('words-open').onclick();
 const pad=get('words-pad'),slider=get('words-slide');
 for(let i=0;i<12;i++){
   slider.value=98;slider.oninput();
   assert.equal(get('words-status').textContent,'🗣️ Your turn');
   const w=pad.attrs['aria-label'],pic=get('words-art').textContent;
   advanceTask(2400);
   assert.equal(get('words').open,false);
   for(const letter of w){
     assert.equal(run('current'),letter.toUpperCase());
     assert.equal(run('letterCase'),'lower');
     assert.equal(get('lesson-word').children.find(el=>el.className==='now').textContent,letter);
     const lines=run('samples.map(line=>line.slice())');
     for(const line of lines)traceStroke(line);
     assert.equal(run('guideMode'),'pencil');
     get('check-pencil').onclick();
     assert.ok(run('finished'),w+' '+letter);
     scheduled.get(run('celebrationTimer')).fn();
   }
   assert.equal(get('words').open,true);
   function advanceTask(ms){
     const job=[...scheduled.entries()].reverse().find(([,v])=>v.ms===ms);
     assert.ok(job);scheduled.delete(job[0]);job[1].fn();
   }
   const shared=get('shared-line'),cloud=get('picture-cloud');
   const focus=shared.children.filter(b=>b.className==='my-word');
   assert.equal(focus.length,1);
   assert.equal(focus[0].textContent.replace(/[^a-z]/g,''),w);
   assert.equal(cloud.hidden,false);
   assert.equal(get('scene-word-picture').textContent,pic);
   assert.equal(get('word-tiles').children.length,0);
   if(i%3===0)advanceTask(1400);
   if(i%3===1)cloud.onclick();
   if(i%3===2){
     cloud.onpointerdown({pointerId:1,clientX:10,clientY:10});
     cloud.onpointermove({pointerId:1,clientX:57,clientY:10});
   }
   assert.equal(cloud.hidden,true);
   if(i===0){focus[0].onclick();advanceTask(4400);}else advanceTask(2100);
   if(i%3===2){
     const answer=[pic,w[0],w[1]][Math.floor(i/3)%3];
     const buttons=get('word-tiles').children;
     assert.equal(buttons.length,3);
     const right=buttons.find(b=>b.textContent===answer);
     assert.ok(right,w);
     if(i===2){
       const wrong=buttons.find(b=>b!==right);
       wrong.onclick();assert.equal(wrong.disabled,true);
     }
     right.onclick();right.onclick();advanceTask(550);
   }
   assert.equal(get('words-slide').hidden,false);
   assert.equal(JSON.parse(storage.get('alphabet-reading-v1')).length,i+1+Math.floor((i+1)/3));
 }
 get('words').close();get('words').onclose();run('window.beginReadingLesson()');
 assert.equal(pad.attrs['aria-label'],'cat');
 console.log('PASS: shared sentences, touch reveal, automatic reveal and next lesson.');
 console.log('PASS: 12 integrated lessons, full-size letters, wrong answers, duplicate taps and separate scores.');
}
