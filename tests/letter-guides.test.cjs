// Verify all uppercase/lowercase visual guides and letter announcements.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
const harness=read('tests/tracing.test.cjs');
const geometry=harness.slice(harness.indexOf('function geometry('),harness.indexOf('class Element'));
const app=read('app.js');
const describe=app.slice(app.indexOf('function describe('),app.indexOf('let alphabetPage='));
const source=geometry+read('letters.js')+'\n'+read('narration.js')+'\n'+read('pencil-directions.js')+'\n'+describe;
const result=Function(source+`
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
let paths=[],current='A',letterCase='upper',guideMode='pencil',saved={pencilDirections:true},finished=false,drawing=false;
let nodes=[],spoken=[],after;
const $=()=>({replaceChildren(){nodes=[];}});
const svg=(tag,attrs)=>{const node={tag,...attrs};nodes.push(node);return node;};
const announcedExamples={};const spokenLetter=l=>l;
const say=(t,next)=>{spoken.push(t);after=next;};
let checks=0;
const ok=(value,message)=>{if(!value)throw Error(message);checks++;};
for(const letter of Object.keys(LETTERS))for(const kind of ['upper','lower']){
 current=letter;letterCase=kind;
 paths=LETTERS[letter][kind].map(d=>{const g=geometry(d);return {getTotalLength:()=>g.length,getPointAtLength:n=>g.at(n)};});
 ok(WATCH_SCRIPTS[letter][kind].length===paths.length,'One cue per stroke: '+kind+' '+letter);
 for(let i=0;i<paths.length;i++){
  const length=paths[i].getTotalLength();
  drawPencilDirections(i);
  const dots=nodes.filter(n=>n.class==='pencil-route-dots');
  ok(dots.length===(length>=8?1:0),'Route or single dot: '+kind+' '+letter);
  const circles=nodes.filter(n=>n.tag==='circle');
  ok(circles.length===(length<8?1:2),'Start/finish markers: '+kind+' '+letter);
  ok(nodes.every(n=>!String(n.d).includes('NaN')),'Finite guide geometry');
  if(length>=8){
   const actual=geometry(dots[0].d);
   ok(distance(actual.at(0),paths[i].getPointAtLength(0))<.01,'Dotted route starts on authored path');
   ok(distance(actual.at(actual.length),paths[i].getPointAtLength(length))<.01,'Dotted route ends on authored path');
   ok(Math.abs(actual.length-length)<Math.max(2,length*.005),'Curve follows full route: '+kind+' '+letter+' '+actual.length+' vs '+length);
  }
  ok(pencilDirectionText(i).length>0,'Spoken stroke cue exists');
 }
 spoken=[];describe();ok(spoken[0]===(['A','E'].includes(letter)?letter+'.':letter+' is for '+LETTERS[letter].word+'.'),'Matching letter example');
 drawing=true;const before=spoken.length;after();ok(spoken.length===before,'No follow-up instruction during writing');drawing=false;
}
saved.pencilDirections=false;drawPencilDirections(0);ok(nodes.length===0,'Optional guides can be hidden');
saved.pencilDirections=true;finished=true;drawPencilDirections(0);ok(nodes.length===0,'No guides over completed work');
return checks;`)();
assert.ok(result>700);
console.log('PASS: '+result+' guide geometry, stroke cue and announcement checks across all 52 letter forms.');
