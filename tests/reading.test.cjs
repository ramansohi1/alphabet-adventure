// Exercise reading audio without requesting a microphone or using any child data.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const load=name=>fs.readFileSync(path.join(__dirname,'..',name+'.js'),'utf8');
async function test(supported,childFirst=false){
 const elements={},events={},heard=[],played=[],timers=new Map();
 let active,requests=0,stopped=0;
 function element(){
   return {style:{setProperty(){}},children:[],setAttribute(k,v){this[k]=v},getAttribute(k){return this[k]},
     addEventListener(){},replaceChildren(){this.children=[]},append(e){this.children.push(e)},getTotalLength(){return 100},
     getPointAtLength(){return {x:0,y:0}},showModal(){this.open=true}};
 }
 const get=id=>elements[id]??=element();
 class Speech{
   constructor(){this.processLocally=false}
   static async available(o){assert.equal(o.processLocally,true);return supported?'available':'unavailable'}
   start(){assert.equal(this.processLocally,true);active=this;}
   abort(){this.aborted=true}
 }
 const document={getElementById:get,createElementNS:element,createElement:element,addEventListener(k,f){events[k]=f}};
 const context=vm.createContext({$,document,window:{SpeechRecognition:Speech,MediaRecorder:class{},navigator:null},
   saved:{sound:true,childFirst},current:'C',drawing:false,LETTERS:new Proxy({},{get:()=>({lower:['M0 0 L1 1']})}),
   atob,console,localStorage:{getItem:key=>key==='alphabet-reading-v1'&&childFirst?JSON.stringify([{word:'cat',skill:'trace',first:true}]):null},cancelVoices(){},pauseForDialog(){},unlockAudio(){},
   say:s=>heard.push(s),setTimeout(fn,ms){if(ms===115)queueMicrotask(fn);else timers.set(fn,ms);return fn;},clearTimeout:f=>timers.delete(f),
   audio:{decodeAudioData(b,done){done(Buffer.from(b).toString('base64'))},createBufferSource(){return {connect(){},start(){played.push(this.buffer);queueMicrotask(this.onended)}}}}
 });
 function $(id){return get(id)}
 context.window.navigator=context.navigator={mediaDevices:{getUserMedia:async()=>{requests++;return {getTracks:()=>[{stop(){stopped++}}]}}}};
 vm.runInContext(load('learner'),context);vm.runInContext(load('sounds'),context);
 const clips=vm.runInContext('letterSounds',context);
 assert.equal(Object.keys(clips).length,26);
 vm.runInContext(load('words'),context);
 const settle=()=>new Promise(resolve=>setImmediate(resolve));
 await settle();get('words-open').onclick();
 const slider=get('words-slide');slider.value=99;slider.oninput();await settle();
 if(childFirst){
   assert.equal(played.length,0);assert.equal(get('words-art').textContent,'📖');
   const model=[...timers].find(([,ms])=>ms===3000);
   model[0]();await settle();assert.deepEqual(played,[clips.c,clips.a,clips.t]);
   assert.equal(get('words-art').textContent,'🐱');
   get('words').open=false;context.personal=s=>s;
   context.window.beginReadingLesson();
   assert.equal(get('words-pad').getAttribute('aria-label'),'sun');
   return;
 }
 assert.deepEqual(played,[clips.c,clips.a,clips.t]);assert.match(heard.at(-1),/^cat\./);
 const mic=get('read-mic'),note=get('mic-note');
 assert.equal(requests,0);mic.onclick();
 if(supported){
   active.onresult({results:[[{transcript:'Cat.'}]]});assert.match(note.textContent,/⭐/);
   mic.onclick();active.onresult({results:[[{transcript:'hat'}]]});assert.match(note.textContent,/Try again/);
   mic.onclick();active.onerror({error:'not-allowed'});assert.match(note.textContent,/permission/);
   mic.onclick();document.hidden=true;events.visibilitychange();assert.ok(active.aborted);
   active.onresult({results:[[{transcript:'cat'}]]});assert.equal(note.hidden,true);
   document.hidden=false;mic.onclick();get('words-repeat').onclick();assert.ok(active.aborted);assert.equal(requests,0);
 }else{
   get('words-repeat').onclick();await settle();assert.equal(requests,1);assert.equal(stopped,1);assert.equal(active,undefined);
 }
}
test(true).then(()=>test(false)).then(()=>test(true,true)).then(()=>console.log('PASS: sound sequence, local matching, permission denial, hidden page and delayed microphone cancellation.'));
