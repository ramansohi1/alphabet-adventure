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
 const empty=()=>({schema:1,events:[],examples:[],serial:0});
 let data=empty(),enabled=false,capture=false,blocked=false,visit=0;
 try{
   const prior=JSON.parse(learnerStore.getItem(key));
   if(prior?.schema===1&&Array.isArray(prior.events)&&Array.isArray(prior.examples))data=prior;
 }catch{blocked=true;}
 function saveData(){
   if(blocked)return false;
   try{learnerStore.setItem(key,JSON.stringify(data));return true;}
   catch{blocked=true;enabled=capture=false;by('lab-warning').textContent='Storage unavailable. New collection stopped.';return false;}
 }
 // Replay a bounded event window. Each skill has a Beta(1,1) prior and
 // exponentially discounted observations. Incomplete work is not a failure.
 function scores(){
   const skills=new Map();
   for(const e of data.events){
     if(!e.skill)continue;
     // Revisit repeated low-shape uncertainty gently, without calling it a
     // wrong letter. High-shape recognition disagreement is a system issue.
     const uncertain=e.type==='writing'&&!e.completed&&e.outcome==='uncertain'&&Number.isFinite(e.shape)&&e.shape<90;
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
   data.events.push({id:++data.serial,visit,type,...fields});
   data.events=data.events.slice(-400);saveData();
 }
 function writingFields(a,completed){
   const checks=a.checks||[];
   const struggled=checks.some(c=>['uncertain','different'].includes(c.state));
   // A recognition miss is a reason to revisit, never a verified wrong letter.
   const success=completed?!struggled&&!a.helps:undefined;
   return {skill:a.key,mode:a.mode,completed,success,checks:a.checkCount||0,
     outcome:a.recognition||null,helps:a.helps,activeMs:Math.round(a.activeMs),samples:a.samples,
     distance:Math.round(a.travel||0),shape:a.shapeMatch??null,placement:a.placement?.band??null,
     coverage:a.shapeCoverage??null,precision:a.shapePrecision??null,tryNumber:a.tryNumber??null,
     ranking:checks.at(-1)?.ranking??null};
 }
 function writing(a,completed){
   if(!enabled||!a||(!a.samples&&!a.starts&&!a.checkCount))return;
   event('writing',writingFields(a,completed));
 }
 function stroke(points,kind){
   if(!enabled||!points.length)return;
   const length=shapeLength([points]),box=shapeBounds(points);
   event('stroke',{skill:kind,travel:Math.round(length),width:Math.round(box.width),height:Math.round(box.height)});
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
 function sample(ink,target,decision){
   if(!enabled||!capture)return;
   const strokes=simplifiedInk(ink);if(!strokes)return;
   data.examples.push({id:++data.serial,visit,target,state:decision.state,modelGuess:decision.recognized||null,label:null,ranking:decision.ranked??null,strokes});
   data.examples=data.examples.slice(-40);saveData();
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
   opt.onchange=()=>{enabled=opt.checked&&!blocked;draw.disabled=!enabled;if(!enabled)draw.checked=capture=false;else visit=data.serial+1;
     if(blocked){opt.checked=false;by('lab-warning').textContent='Storage unavailable. Collection is off.';}};
   draw.onchange=()=>{capture=enabled&&draw.checked;};
   by('lab-stop').onclick=()=>{opt.checked=false;opt.onchange();panel();by('lab-warning').textContent='Collection stopped.';};
   by('lab-download').onclick=()=>{
     // Include the current page without ending or duplicating the attempt.
     const payload={...data,appVersion:50};
     if(enabled&&typeof attempt!=='undefined'&&attempt&&(attempt.samples||attempt.starts||attempt.checkCount)){
       payload.inProgress={visit,...writingFields(attempt,false)};
       if(capture&&attempt.mode==='pencil'&&typeof pencilStrokes!=='undefined'){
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
     try{learnerStore.removeItem(key);data=empty();blocked=false;panel();by('lab-warning').textContent='Optional data cleared.';}
     catch{by('lab-warning').textContent='Could not clear local storage.';}
   };
   by('lab-switch').onclick=()=>window.location.reload();
   document.addEventListener('click',e=>{
     if(!enabled)return;
     const id=e.target.closest?.('button')?.id;
     if(['demo','help','retry','undo-pencil','check-pencil','words-hear','words-next','words-repeat','lesson-listen','lesson-exit'].includes(id))event('tap',{action:id});
   });
   window.addEventListener?.('storage',e=>{
     if(e.key===null||e.key===(learnerSlot===1?key:'learner-'+learnerSlot+'-'+key)){
       enabled=capture=false;opt.checked=draw.checked=false;draw.disabled=true;blocked=true;
       data=empty();panel();by('lab-warning').textContent='Data changed in another tab. Reload to continue.';
     }
   });
   panel();
 }
 init();
 return {event,stroke,writing,sample,recommend,panel,scores};
})();
