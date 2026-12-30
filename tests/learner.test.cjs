// Fake learners and synthetic marks only.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const database=new Map(),key='alphabet-lab-v1';
let exported;
function start(n){
 const elements={},events={};
 const element=()=>({children:[],append(...kids){this.children.push(...kids)},add(){},setAttribute(){},replaceChildren(){this.children=[]},click(){},getContext(){return {beginPath(){},lineTo(){},stroke(){}}}});
 const get=id=>elements[id]??=element();
 const ctx=vm.createContext({window:{location:{hash:'#learner-'+n},addEventListener:(k,v)=>events[k]=v},
   document:{getElementById:get,createElement:element,addEventListener:(k,v)=>events[k]=v},
   localStorage:{getItem:k=>database.get(k)??null,setItem:(k,v)=>database.set(k,v),removeItem:k=>database.delete(k)},
   confirm:()=>true,Option:function(){},Blob,URL:{createObjectURL:b=>{exported=b;}},setTimeout(){},
   distance:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)});
 const run=s=>vm.runInContext(s,ctx);
 for(const f of ['pencil-shape','learner'])run(fs.readFileSync(path.join(__dirname,'..',f+'.js'),'utf8'));
 return {get,events,run,store:run('learnerStore'),lab:run('learningLab'),enable(id='lab-opt'){get(id).checked=true;get(id).onchange()}};
}
async function test(){
 const a=start(1),b=start(2);
 const ink=[[{x:303,y:103},{x:359,y:161},{x:434,y:183}]];
 a.store.setItem('alphabet-player-name','TestPrivate');
 a.store.setItem('alphabet-adventure-v1','stickers');
 assert.equal(b.store.getItem('alphabet-player-name'),null);
 a.lab.stroke(ink[0],'lower:C');a.lab.event('lesson',{word:'cat'});assert.equal(database.has(key),false);
 a.enable();a.lab.sample(ink,'lower:C',{});a.lab.stroke(ink[0],'lower:C');
 assert.equal(JSON.parse(database.get(key)).examples.length,0);
 a.enable('lab-draw');a.lab.sample(ink,'lower:C',{state:'uncertain'});
 a.events.click({target:{closest:()=>({id:'help'})}});
 a.lab.event('speech',{word:'cat',matched:true});
 a.lab.writing({key:'lower:C',mode:'pencil',samples:3,checks:[],helps:1,travel:13},true);
 assert.equal(a.lab.recommend(['cat','dog','hen'],'hen'),'cat');
 assert.equal(b.lab.recommend(['cat','dog','hen'],'hen'),null);
 a.lab.writing({key:'lower:C',mode:'pencil',samples:4,helps:0,travel:13},true);
 assert.equal(a.lab.recommend(['cat','dog','hen'],'hen'),null);
 a.lab.panel();
 const controls=a.get('lab-report').children;
 controls.at(-3).value='c';controls.at(-2).onclick();
 a.get('lab-download').onclick();
 const raw=await exported.text(),payload=JSON.parse(raw);
 assert.equal(payload.appVersion,50);const persisted=JSON.stringify({schema:payload.schema,events:payload.events,examples:payload.examples,serial:payload.serial});
 assert.equal(payload.examples[0].label,'c');
 assert.ok(payload.examples[0].strokes.flat(2).every(x=>x>=0&&x<=63));
 assert.deepEqual(payload.events.map(e=>e.type),['stroke','tap','speech','writing','writing']);
 assert.doesNotMatch(raw,/TestPrivate|transcript|audio|303|434/);
 a.run("var attempt={key:'lower:C',mode:'pencil',samples:3,activeMs:100,travel:40};pencilLive=null;pencilStrokes=[[{x:10,y:10},{x:50,y:20},{x:60,y:40}]];");
 a.get('lab-download').onclick();const live=JSON.parse(await exported.text());
 assert.equal(live.inProgress.skill,'lower:C');assert.equal(live.inProgress.completed,false);
 assert.equal(live.inProgress.strokes.length,1);assert.equal(live.events.length,payload.events.length);
 assert.equal(database.get(key),persisted,'Export must not finalize or double count current practice');
 a.get('lab-stop').onclick();a.lab.event('lesson',{word:'dog'});assert.equal(database.get(key),persisted);
 const reload=start(1);reload.lab.event('lesson',{word:'hen'});assert.equal(database.get(key),persisted);
 b.enable();b.enable('lab-draw');
 for(let i=0;i<405;i++)b.lab.event('lesson',{word:'dog'});
 for(let i=0;i<45;i++)b.lab.sample(ink,'lower:C',{});
 const other=JSON.parse(b.store.getItem(key));
 assert.equal(other.events.length,400);assert.equal(other.examples.length,40);
 a.get('lab-clear').onclick();assert.equal(database.has(key),false);
 assert.equal(a.store.getItem('alphabet-adventure-v1'),'stickers');assert.ok(b.store.getItem(key));
 console.log('PASS: consent, isolated slots, labels, bounded data, export, adaptive updates, pause, reload and deletion.');
}
test();
