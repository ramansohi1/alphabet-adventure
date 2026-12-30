// Names and account identifiers are never part of the practice dataset.
// Profile 1 keeps the existing browser keys. Other profiles have their own namespace.
const learnerSlot=Number(/^#learner-([1-8])$/.exec(window.location?.hash||'')?.[1]||1);
const learnerStore=(()=>{
 const key=k=>learnerSlot===1?k:'learner-'+learnerSlot+'-'+k;
 return {getItem:k=>localStorage.getItem(key(k)),setItem:(k,v)=>localStorage.setItem(key(k),v),removeItem:k=>localStorage.removeItem(key(k))};
})();
const learningLab=(()=>{
 const by=id=>document.getElementById(id), key='alphabet-lab-v1';
 const icons=['🐻','🐼','🐯','🐸','🐨','🐰','🦁','🐧'];
 const APP_VERSION=51, MAX_EVENTS=2400, MAX_EXAMPLES=100, MAX_CHARS=350000;
 const empty=()=>({schema:2,events:[],examples:[],serial:0,retention:{eventsDropped:0,examplesDropped:0}});
 let data=empty(),enabled=false,capture=false,blocked=false,visit=0,startedAt=0,pageId=null,lastGesture=null,saveTimer=null,captureReady=false;
 const clock=()=>typeof performance!=='undefined'?performance.now():Date.now();
 const elapsed=()=>Math.max(0,Math.round((clock()-startedAt)/10)*10);
 const num=(n)=>Number.isFinite(n)?Math.round(n):null;
 const discard=(key,n)=>{if(!n)return;data[key].splice(0,n);data.retention[key==='events'?'eventsDropped':'examplesDropped']+=n;};
 function trim(){
   discard('events',Math.max(0,data.events.length-MAX_EVENTS));
   discard('examples',Math.max(0,data.examples.length-MAX_EXAMPLES));
   let json=JSON.stringify(data);
   while(json.length>MAX_CHARS&&(data.events.length||data.examples.length)){
     // Drop oldest history, not the latest session's evidence. Count every
     // evicted row; never silently pretend an export is a complete history.
     const event=data.events[0],example=data.examples[0];
     if(event&&(!example||event.id<example.id))discard('events',Math.min(50,data.events.length));
     else discard('examples',Math.min(3,data.examples.length));
     json=JSON.stringify(data);
   }
   return json;
 }
 try{
   const prior=JSON.parse(learnerStore.getItem(key));
   if([1,2].includes(prior?.schema)&&Array.isArray(prior.events)&&Array.isArray(prior.examples)){
     data={...empty(),events:prior.events,examples:prior.examples,serial:Math.max(0,Number(prior.serial)||0),
       retention:{...empty().retention,...(prior.retention||{})}};
   }
 }catch{blocked=true;}
 function saveData(){
   clearTimeout(saveTimer);saveTimer=null;if(blocked)return false;
   try{learnerStore.setItem(key,trim());return true;}
   catch{blocked=true;enabled=capture=false;lastGesture=null;by('lab-warning').textContent='Storage unavailable. New collection stopped. Export the data still in memory.';return false;}
 }
 function queueSave(){
   if(saveTimer!==null)return;
   saveTimer=setTimeout(saveData,400);
 }
 function context(){
   // Explicit, bounded app context only. Never inspect arbitrary text, inputs,
   // names, URLs, microphone content, device identifiers, or screen coordinates.
   const w=window.wordWriting?.context?.();
   const screen=by('settings-dialog').open?'parent':by('welcome').open?'welcome':
     by('words').open?'reading':w?.phase==='writing'?'word-writing':'alphabet';
   const skill=typeof current!=='undefined'&&typeof letterCase!=='undefined'?letterCase+':'+current:null;
   return {screen,pageId:screen==='reading'?null:pageId,skill:screen==='reading'?null:skill,
     mode:typeof guideMode!=='undefined'&&screen!=='reading'?guideMode:null,
     word:w?.word||null,phase:w?.phase||null,
     support:typeof saved!=='undefined'?saved.difficulty:null};
 }
 function page(skill,mode){
   endGesture('page-change');if(!enabled){pageId=null;return;}
   pageId=data.serial+1;captureReady=capture;event('page',{pageId,skill,mode});
 }
 // Replay a bounded event window. Each skill has a Beta(1,1) prior and
 // exponentially discounted observations. Incomplete work is not a failure.
 function scores(){
   const skills=new Map();
   const interrupted=new Set(data.events.filter(e=>e.pageId!=null&&((e.type==='stroke'&&['cancel','lost-capture','background'].includes(e.reason))||(e.type==='touch'&&e.action==='cancel'))).map(e=>e.pageId));
   for(const e of data.events){
     if(!e.skill)continue;
     // Revisit repeated low-shape uncertainty gently, without calling it a
     // wrong letter. High-shape recognition disagreement is a system issue.
     const uncertain=e.type==='writing'&&!e.completed&&e.outcome==='uncertain'&&Number.isFinite(e.shape)&&e.shape<90&&!interrupted.has(e.pageId);
     if(typeof e.success!=='boolean'&&!uncertain)continue;
     const row=skills.get(e.skill)||{yes:0,no:0};
     row.yes=row.yes*.8+Number(e.success===true);row.no=row.no*.8+(uncertain ? .35 : Number(e.success===false));
     skills.set(e.skill,row);
   }
   return [...skills].map(([skill,{yes,no}])=>({skill,review:(no+1)/(2+yes+no)})).sort((a,b)=>b.review-a.review);
 }
 function recommend(words,current){
   if(!enabled)return null;
   const rows=scores().filter(r=>r.review>.53);
   const recent=data.events.filter(e=>e.type==='lesson').slice(-2).map(e=>e.word);
   const candidates=words.filter(w=>w!==current&&!recent.includes(w));
   const priority=w=>rows.reduce((sum,r)=>sum+((r.skill==='word:'+w||[...w].some(l=>r.skill==='lower:'+l.toUpperCase()))?r.review-.5:0),0);
   const next=candidates.sort((a,b)=>priority(b)-priority(a))[0];
   return next&&priority(next)>0?next:null;
 }
 function event(type,fields={}){
   if(!enabled)return;
   const row={id:++data.serial,visit,type,tMs:elapsed(),version:APP_VERSION,...context(),...fields};
   data.events.push(row);
   if(data.events.length>MAX_EVENTS)discard('events',data.events.length-MAX_EVENTS);
   queueSave();return row.id;
 }
 function writingFields(a,completed){
   const checks=a.checks||[];
   const struggled=checks.some(c=>c.state==='different'||(c.state==='uncertain'&&Number.isFinite(c.shape)&&c.shape<90));
   // A recognition miss is a reason to revisit, never a verified wrong letter.
   const success=completed?!struggled&&!a.helps:undefined;
   return {skill:a.key,mode:a.mode,pageId:a.labPage??pageId,completed,success,checks:a.checkCount||0,
     outcome:a.recognition||null,helps:a.helps,activeMs:num(a.activeMs),samples:a.samples??0,
     distance:Math.round(a.travel||0),shape:a.shapeMatch??null,placement:a.placement?.band??null,
     coverage:a.shapeCoverage??null,precision:a.shapePrecision??null,tryNumber:a.tryNumber??null,
     ranking:checks.at(-1)?.ranking??null,starts:a.starts??0,jumps:a.jumps??0,offTrail:a.offTrail??0,restarts:a.restarts??0};
 }
 function writing(a,completed){
   if(!enabled||!a||a.labPage===null||(!a.samples&&!a.starts&&!a.checkCount))return;
   event('writing',writingFields(a,completed));
 }
 function stroke(points,kind){
   if(!enabled||!points.length)return;
   const length=shapeLength([points]),box=shapeBounds(points);
   event('stroke',{skill:kind,travel:Math.round(length),width:Math.round(box.width),height:Math.round(box.height)});
 }
 function startGesture(p,input='unknown',contacts=1){
   if(!enabled||!p)return;
   if(!pageId){const ready=captureReady;page(context().skill,context().mode);captureReady=ready;}
   endGesture('superseded');
   lastGesture={...context(),start:clock(),input:['touch','pen','mouse'].includes(input)?input:'unknown',
     contacts:Math.max(1,Math.min(10,contacts||1)),count:0,travel:0,jumps:0,gapMs:0,lastAt:clock(),
     left:p.x,right:p.x,top:p.y,bottom:p.y,prev:null,path:[],stride:1};
   pointGesture(p);
 }
 function pointGesture(p){
   const g=lastGesture;if(!enabled||!g||!p||!Number.isFinite(p.x)||!Number.isFinite(p.y))return;
   const now=clock(),step=g.prev?Math.hypot(p.x-g.prev.x,p.y-g.prev.y):0;
   if(g.prev&&step<.01)return;
   g.gapMs=Math.max(g.gapMs,now-g.lastAt);g.lastAt=now;g.count++;
   if(step>100)g.jumps++;else g.travel+=step;
   g.prev={x:p.x,y:p.y};g.left=Math.min(g.left,p.x);g.right=Math.max(g.right,p.x);g.top=Math.min(g.top,p.y);g.bottom=Math.max(g.bottom,p.y);
   if(capture&&g.count%g.stride===0){
     g.path.push({...g.prev});
     if(g.path.length>96){g.path=g.path.filter((_,i)=>i%2===0);g.stride*=2;}
   }
 }
 function contacts(n){if(lastGesture)lastGesture.contacts=Math.max(lastGesture.contacts,Math.min(10,n||1));}
 function endGesture(reason='up'){
   const g=lastGesture;lastGesture=null;if(!enabled||!g)return;
   // Board-relative path, quantized only if the parent opted in. No timing
   // or screen position is attached to individual handwriting points.
   const svg=by('board'),view=svg.viewBox?.baseVal;
   const width=view?.width||600,height=view?.height||460,x=view?.x||0,y=view?.y||0;
   const q=(p,origin,size)=>Math.max(0,Math.min(63,Math.round((p-origin)*63/size)));
   const points=capture&&g.path.length?[...g.path,g.prev].filter(Boolean).map(p=>[q(p.x,x,width),q(p.y,y,height)]):undefined;
   event('stroke',{screen:g.screen,pageId:g.pageId,skill:g.skill,mode:g.mode,word:g.word,input:g.input,
     reason,contacts:g.contacts,durationMs:num(clock()-g.start),samples:g.count,travel:num(g.travel),jumps:g.jumps,
     maxGapMs:num(g.gapMs),width:num(g.right-g.left),height:num(g.bottom-g.top),points});
 }
 function simplifiedInk(ink){
   if(!ink.length)return;
   const points=ink.flat();if(points.length<3)return;
   const box=shapeBounds(points);if(box.size<24)return;
   // Quantize to a relative 64x64 square. No screen coordinates, pressure or timing.
   const coord=(v,c)=>Math.min(63,Math.max(0,Math.round(31.5+60*(v-c)/box.size)));
   return ink.slice(0,16).map(s=>{
     const count=Math.min(64,s.length);
     return Array.from({length:count},(_,i)=>{
       const p=s[Math.round(i*(s.length-1)/Math.max(1,count-1))];
       return [coord(p.x,box.x),coord(p.y,box.y)];
     });
   });
 }
 function sample(ink,target,decision,meta={}){
   if(!enabled||!capture||!captureReady)return;
   const strokes=simplifiedInk(ink);if(!strokes)return;
   data.examples.push({id:++data.serial,visit,tMs:elapsed(),pageId,checkId:meta.checkId??null,revision:meta.revision??null,target,state:decision.state,modelGuess:decision.recognized||null,label:null,ranking:decision.ranked??null,strokes});
   if(data.examples.length>MAX_EXAMPLES)discard('examples',data.examples.length-MAX_EXAMPLES);
   queueSave();
 }
 function diagnostics(){
   const events=data.events,checks=events.filter(e=>e.type==='recognition');
   const strokes=events.filter(e=>e.type==='stroke');
   const taps=events.filter(e=>e.type==='tap'&&e.source!=='programmatic');
   const rapidRepeats=taps.filter((e,i)=>i>0&&e.visit===taps[i-1].visit&&e.action===taps[i-1].action&&e.index===taps[i-1].index&&Number.isFinite(e.tMs)&&e.tMs-taps[i-1].tMs<=700).length;
   const uncertain=checks.filter(e=>e.state!=='correct'&&e.shape>=90);
   const labeled=data.examples.filter(e=>typeof e.label==='string'&&/^[a-zA-Z]$/.test(e.label));
   const matches=e=>e.label===(e.target?.startsWith('lower:')?e.target.slice(-1).toLowerCase():e.target?.slice(-1));
   return {highShapeDisagreements:uncertain.length,interruptedStrokes:strokes.filter(e=>['cancel','lost-capture','page-change','dialog','background'].includes(e.reason)).length,
     overlapEvents:events.filter(e=>e.type==='touch'&&e.action==='overlap').length,
     ignoredContacts:events.filter(e=>e.type==='touch'&&e.action==='ignored').length,
     rapidRepeats,blockedBoardInputs:events.filter(e=>e.type==='input_blocked').length,blockedControls:events.filter(e=>e.type==='blocked_control').length,
     slowChecks:checks.filter(e=>e.durationMs>=1500).length,
     checks:checks.length,parentLabeled:labeled.length,confirmedRejected:labeled.filter(e=>matches(e)&&e.state!=='correct').length,confirmedWrongAccept:labeled.filter(e=>!matches(e)&&e.state==='correct').length,retention:{...data.retention}};
 }
 function panel(){
   const box=by('lab-report');box.replaceChildren();
   const info=document.createElement('p');
   info.textContent=icons[learnerSlot-1]+' Learner '+learnerSlot+' · '+data.events.length+' events · '+data.examples.length+' drawings'+(blocked?' · Storage unavailable':'');
   box.append(info);
   const title=document.createElement('p');
   const list=scores().filter(r=>r.review>.53).slice(0,4);
   title.textContent=list.length?'Worth revisiting · '+list.map(r=>r.skill.replace('word:','').replace(/^lower:(.)$/,(_,l)=>l.toLowerCase())).join(', '):'No extra review suggested yet.';
   box.append(title);
   const summary=document.createElement('p');
   const marks=data.events.filter(e=>e.type==='writing'),answers=data.events.filter(e=>e.type==='choice');
   summary.textContent=marks.filter(e=>e.completed).length+' completed letters · '+answers.filter(e=>e.success).length+' of '+answers.length+' questions right first time · '+data.examples.filter(e=>e.label).length+' labeled drawings';
   box.append(summary);
   const d=diagnostics(),system=document.createElement('p');
   system.textContent='App diagnostics · '+d.overlapEvents+' overlapping touches · '+d.interruptedStrokes+' interrupted strokes · '+d.highShapeDisagreements+' high-shape checks not accepted · '+d.blockedControls+' blocked controls · '+d.blockedBoardInputs+' blocked board touches · '+d.rapidRepeats+' rapid repeat taps · '+d.slowChecks+' slow checks';
   box.append(system);
   if(d.retention.eventsDropped||d.retention.examplesDropped){const note=document.createElement('p');note.textContent='Storage limit: '+d.retention.eventsDropped+' older events and '+d.retention.examplesDropped+' older drawings removed. Export regularly.';box.append(note);}
   const sample=data.examples.find(r=>r.label===null);
   if(!sample)return;
   const canvas=document.createElement('canvas');canvas.width=canvas.height=192;
   const ctx=canvas.getContext('2d');ctx.strokeStyle='#533994';ctx.lineWidth=5;ctx.lineCap='round';ctx.lineJoin='round';
   for(const line of sample.strokes){
     ctx.beginPath();for(const [x,y] of line)ctx.lineTo(3*x,3*y);
     if(line.length===1)ctx.lineTo(3*line[0][0]+1,3*line[0][1]);ctx.stroke();
   }
   const prompt=document.createElement('p');prompt.textContent='Which letter do you see? Leave unclear drawings out.';
   const choices=document.createElement('select');choices.setAttribute('aria-label','Actual letter drawn');
   choices.add(new Option('Choose a letter',''));
   for(const l of 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ')choices.add(new Option(l,l));
   const button=(text,action)=>{const b=document.createElement('button');b.textContent=text;b.className='secondary';b.onclick=action;return b;};
   box.append(prompt,canvas,choices,button('Confirm letter',()=>{if(!choices.value)return;sample.label=choices.value;saveData();panel();}),
     button('Discard',()=>{data.examples=data.examples.filter(r=>r!==sample);saveData();panel();}));
 }
 function init(){
   const picker=by('learner-slot');
   icons.forEach((icon,i)=>{const opt=document.createElement('option');opt.value=String(i+1);opt.textContent=icon+' Learner '+(i+1);picker.append(opt);});
   picker.value=String(learnerSlot);
   picker.onchange=()=>{window.location.replace(window.location.pathname+window.location.search+'#learner-'+picker.value);window.location.reload();};
   const opt=by('lab-opt'),draw=by('lab-draw');
   opt.checked=draw.checked=false;draw.disabled=true;
   opt.onchange=()=>{
     if(enabled&&!opt.checked){endGesture('collection-stop');event('session',{action:'stop'});saveData();}
     const was=enabled;enabled=opt.checked&&!blocked;draw.disabled=!enabled;
     if(!enabled){draw.checked=capture=captureReady=false;lastGesture=null;pageId=null;}
     else if(!was){visit=data.serial+1;startedAt=clock();pageId=null;
       const nav=window.navigator;const touch=!!nav?.maxTouchPoints;
       const platform=/iPad|iPhone|iPod/.test(nav?.userAgent||'')||(nav?.platform==='MacIntel'&&touch)?'ios':/Android/.test(nav?.userAgent||'')?'android':'other';
       event('session',{action:'start',device:platform,touch});
     }
     if(blocked){opt.checked=false;by('lab-warning').textContent='Storage unavailable. Collection is off.';}};
   draw.onchange=()=>{
     capture=enabled&&draw.checked;
     // Do not retroactively save an existing page from before the separate sketch opt-in.
     captureReady=capture&&!(typeof pencilStrokes!=='undefined'&&(pencilStrokes.length||pencilLive?.length));
     if(!capture&&lastGesture)lastGesture.path=[];
     event('consent',{drawings:capture,wholePageFromNext:capture&&!captureReady});
     if(capture&&!captureReady)by('lab-warning').textContent='New stroke paths will be saved now. Whole-letter sketches begin on the next fresh page.';
   };
   by('lab-stop').onclick=()=>{opt.checked=false;opt.onchange();panel();by('lab-warning').textContent='Collection stopped.';};
   by('lab-download').onclick=()=>{
     // Include the current page without ending or duplicating the attempt.
     if(data.events.length||data.examples.length)saveData();const payload={...data,appVersion:APP_VERSION,diagnostics:diagnostics()};
     if(enabled&&typeof attempt!=='undefined'&&attempt&&attempt.labPage!==null&&(attempt.samples||attempt.starts||attempt.checkCount)){
       payload.inProgress={visit,...writingFields(attempt,false)};
       if(capture&&captureReady&&attempt.mode==='pencil'&&typeof pencilStrokes!=='undefined'){
         const ink=[...pencilStrokes,...(pencilLive?.length?[pencilLive]:[])];
         const strokes=simplifiedInk(ink);if(strokes)payload.inProgress.strokes=strokes;
       }
     }
     const blob=new Blob([JSON.stringify(payload)],{type:'application/json'});
     const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download='practice-data.json';
     const host=by('lab-download').closest?.('dialog');host?.append(link);link.click();link.remove?.();
     setTimeout(()=>URL.revokeObjectURL(link.href),30000);
     by('lab-warning').textContent='Export requested. Your practice is still open.';
   };
   by('lab-clear').onclick=()=>{
     if(!confirm('Delete this learner’s optional events, drawings and review model? Regular progress stays.'))return;
     opt.checked=false;opt.onchange();
     try{clearTimeout(saveTimer);saveTimer=null;learnerStore.removeItem(key);data=empty();blocked=false;pageId=null;panel();by('lab-warning').textContent='Optional data cleared.';}
     catch{by('lab-warning').textContent='Could not clear local storage.';}
   };
   by('lab-switch').onclick=()=>{if(enabled){endGesture('session-exit');event('session',{action:'exit'});saveData();}window.location.reload();};
   // Semantic click intent, before handlers change the screen. Log only
   // known controls or positions in known, program-authored button groups.
   const controls=new Set('start upper lower trace-mode pencil-mode sound stickers parent lesson-parent words-parent lesson-exit lesson-listen words-open words-close words-hear words-next words-repeat read-mic picture-cloud suggested adventure-start letters-prev letters-next target-practice exit-practice random-letter hear word-emoji line-coach guide-trail guide-dots reward-animal picture-game-hear picture-game-next silly-next practice-dots break-button again next undo-pencil stop-pencil-watch hide-pencil-guide demo help check-pencil retry review-practice test-voice lab-download lab-stop lab-switch practice-done-close'.split(' '));
   const groups=['alphabet','picture-examples','picture-game-choices','word-tiles','word-clue','shared-line','scene-toys','reward-pop-stars'];
   function control(target){
     const b=target?.closest?.('button,[role="button"]');if(!b)return null;
     if(controls.has(b.id))return {action:b.id};
     const line=b.getAttribute?.('data-line');if(['sky','plane','grass','worm'].includes(line))return {action:'writing-guide',line};
     if(b.dataset?.close)return {action:'close-dialog',dialog: ['settings-dialog','sticker-dialog','break-dialog','practice-done'].includes(b.dataset.close)?b.dataset.close:'other'};
     if(b.classList?.contains?.('pop-star'))return {action:'reward-star'};
     for(const id of groups){const group=b.closest?.('#'+id);if(!group)continue;
       const index=Array.from(group.querySelectorAll?.('button,[role="button"]')||[]).indexOf(b);
       if(index>=0&&index<100)return {action:id,index};
     }return null;
   }
   document.addEventListener('click',e=>{
     if(!enabled)return;const action=control(e.target);if(action)event('tap',{...action,source:e.isTrusted===false?'programmatic':e.detail===0?'keyboard':'pointer'});
   },true);
   document.addEventListener('pointerdown',e=>{
     if(!enabled)return;const b=e.target?.closest?.('button,[role="button"]');const action=control(e.target);
     if(action&&b?.disabled)event('blocked_control',{...action,reason:'disabled'});
   },true);
   const settings=new Set('difficulty practice-appearance writing-lines auto-pencil-choice pencil-directions-choice child-first adaptive-practice music-choice animations chart-mode chart-level'.split(' '));
   document.addEventListener('change',e=>{
     const el=e.target;if(!enabled||!settings.has(el?.id))return;
     const value=el.type==='checkbox'?!!el.checked:['trail','dots','pencil','gentle','focused'].includes(el.value)?el.value:null;
     event('setting',{action:el.id,value});
   },true);
   window.addEventListener?.('pagehide',()=>{if(enabled||saveTimer!==null){endGesture('background');saveData();}});
   document.addEventListener('visibilitychange',()=>{if(enabled){event('visibility',{state:document.hidden?'hidden':'visible'});if(document.hidden)saveData();}});
   window.addEventListener?.('error',e=>{if(enabled)event('app_error',{kind:e?.error?'script':'resource'});},true);
   window.addEventListener?.('unhandledrejection',()=>{if(enabled)event('app_error',{kind:'promise'});});
   window.addEventListener?.('storage',e=>{
     if(e.key===null||e.key===(learnerSlot===1?key:'learner-'+learnerSlot+'-'+key)){
       clearTimeout(saveTimer);saveTimer=null;lastGesture=null;enabled=capture=false;opt.checked=draw.checked=false;draw.disabled=true;blocked=true;
       data=empty();panel();by('lab-warning').textContent='Data changed in another tab. Reload to continue.';
     }
   });
   panel();
 }
 init();
 return {event,stroke,writing,sample,recommend,panel,scores,page,currentPage:()=>enabled?pageId:null,startGesture,pointGesture,endGesture,contacts,diagnostics,flush:saveData,active:()=>enabled};
})();
