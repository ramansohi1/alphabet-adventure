// Local geometric comparison, not OCR: compare actual ink with the requested
// letter after translation and uniform scaling. Allow modest tilt, never mirror letters.
// Raw strokes live only until this page is reset; only summary scores are saved.
let pencilEpoch=0,pencilChecking=false;
let pencilPauseTimer=null,pencilRevision=0,pencilCheckedRevision=-1,lastPencilCue=0;
let pencilDecision=null,pencilLocked=false,pencilGestures=[],pencilGestureStart=0;
let pencilStrokes=[],pencilLive=null,pencilMatch=null,pencilBest=0;
function resetPencilShape(){if(typeof resetPencilRepair==='function')resetPencilRepair();pausePencilRecognition();pencilTip=0;pencilShownTip=0;pencilGuideDone=[];pencilDecision=null;pencilLocked=false;pencilGestures=[];cancelPencilPause();pencilRevision=0;pencilCheckedRevision=-1;clearPencilCue();pencilStrokes=[];pencilLive=null;pencilMatch=null;pencilBest=0;}
function beginPencilShape(p){if(typeof clearPencilRepair==='function')clearPencilRepair();pausePencilRecognition();pencilGestureStart=pencilStrokes.length;cancelPencilPause();clearPencilCue();pencilLive=[{...p}];}
function recordPencilShape(p){
 if(!pencilLive)return;
 const previous=pencilLive.at(-1),d=distance(previous,p);
 if(d<1)return;if(!$('coach-bubble').hidden)clearPencilCue();pencilRevision++;schedulePencilPause();
 // Missing input frames must not turn a jump into an invented line.
 if(d>100){if(pencilLive.length>1)pencilStrokes.push(pencilLive);pencilLive=[{...p}];pencilPath=null;return;}
 const n=Math.ceil(d/4);
 for(let i=1;i<=n;i++)pencilLive.push({x:previous.x+(p.x-previous.x)*i/n,y:previous.y+(p.y-previous.y)*i/n});
}
function shapeBounds(points){
 let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
 for(const p of points){left=Math.min(left,p.x);right=Math.max(right,p.x);top=Math.min(top,p.y);bottom=Math.max(bottom,p.y);}
 return {x:(left+right)/2,y:(top+bottom)/2,width:right-left,height:bottom-top,size:Math.max(right-left,bottom-top)};
}
function shapeLength(strokes){return strokes.reduce((sum,points)=>sum+points.slice(1).reduce((n,p,i)=>n+distance(p,points[i]),0),0);}
// Ignore only tiny, distant accidental marks; preserve nearby dots and all substantial ink.
function cleanPencilInk(strokes){
 const main=strokes.filter(s=>shapeLength([s])>=8).flat();if(!main.length)return strokes;
 const box=shapeBounds(main),reach=Math.max(25,box.size*.18);
 return strokes.filter(s=>shapeLength([s])>=8||s.some(p=>(Math.abs(p.x-box.x)<=box.width/2+box.size*.15&&p.y<box.y&&p.y>=box.y-box.height/2-box.size*.6)||main.some(q=>distance(p,q)<=reach)));
}
function resampleShape(strokes,spacing=5){
 return strokes.filter(s=>s.length).map(points=>{
  const out=[points[0]];let carry=0;
  for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i],d=distance(a,b);if(!d)continue;
   for(let step=spacing-carry;step<=d;step+=spacing)out.push({x:a.x+(b.x-a.x)*step/d,y:a.y+(b.y-a.y)*step/d});
   carry=(carry+d)%spacing;
  }
  if(distance(out.at(-1),points.at(-1))>.5)out.push(points.at(-1));
  return out;
 });
}
function matchPencilShape(drawn,template,level='gentle'){
 const empty={pass:false,coverage:0,precision:0,score:0,parts:[],deviation:0};
 drawn=cleanPencilInk(drawn);
 const ink=resampleShape(drawn),target=resampleShape(template);
 const raw=ink.flat(),goal=target.flat();
 if(raw.length<3||!goal.length)return empty;
 const ib=shapeBounds(raw),tb=shapeBounds(goal),travel=shapeLength(drawn),expected=shapeLength(template);
 if(ib.size<Math.max(24,tb.size*.22)||ib.size>tb.size*2.8||travel<20)return empty;
 const scale=tb.size/ib.size;
 const normalized=ink.map(s=>s.map(p=>({x:(p.x-ib.x)*scale+tb.x,y:(p.y-ib.y)*scale+tb.y}))).flat();
 const margin=level==='focused'?13:23;
 const nearest=(p,cloud)=>{let best=Infinity;for(const q of cloud)best=Math.min(best,distance(p,q));return best;};
 const parts=target.map(s=>s.filter(p=>nearest(p,normalized)<=margin).length/s.length);
 const coverage=goal.filter(p=>nearest(p,normalized)<=margin).length/goal.length;
 const distances=normalized.map(p=>nearest(p,goal));
 const precision=distances.filter(d=>d<=margin).length/distances.length;
 const ratio=travel*scale/expected;
 const score=Math.max(0,Math.min(coverage,precision));
 // Per-part coverage matters: an i without its dot or a Q without its tail fails.
 const dotsPresent=target.filter(s=>shapeLength([s])<8).every(dot=>ink.some(s=>shapeLength([s])*scale<35&&s.some(p=>distance({x:(p.x-ib.x)*scale+tb.x,y:(p.y-ib.y)*scale+tb.y},dot[0])<=15)));
 const required=level==='focused'?.93:.90;const pass=dotsPresent&&coverage>=required&&precision>=required&&parts.every(p=>p>=(level==='focused'?.88:.84))&&ratio>=.72;
 return {pass,coverage,precision,score,parts,alignment:{scale,ink:ib,target:tb},deviation:distances.reduce((a,b)=>a+b,0)/distances.length};
}
function finishPencilShape(type){
 if(pencilLive?.length){pencilStrokes.push(pencilLive);pencilRevision++;}
 pencilLive=null;
 if(type==='pointercancel'||type==='lostpointercapture'){cancelPencilPause();updatePencilFeedback();return;}
 if(pencilStrokes.length>pencilGestureStart)pencilGestures.push(pencilGestureStart);
 if(!finished)schedulePencilPause();updatePencilFeedback();
}
function assessPencilShape(showHint=false,explicit=true){
 if(guideMode!=='pencil'||finished||demoRunning||retryPending||drawing)return;
 const ink=pencilLive?.length>1?[...pencilStrokes,pencilLive]:pencilStrokes;
 const checkStart=Date.now();const epoch=++pencilEpoch,revision=pencilRevision,letter=current,kind=letterCase,level=saved.difficulty;
 pencilCheckedRevision=revision;pencilChecking=true;updatePencilFeedback();
 if(explicit)showPencilMessage('Looking at your letter…');
 recognizePencilInk(ink,letter,kind,level,decision=>{
  if(epoch!==pencilEpoch||revision!==pencilRevision||letter!==current||kind!==letterCase||guideMode!=='pencil'||finished||drawing)return;
  pencilChecking=false;pencilDecision=decision;pencilMatch=decision.match;
  const checkId=learningLab.event('recognition',{revision,trigger:explicit?'check':'idle',state:decision.state,recognized:decision.recognized??null,
    ranking:decision.ranked??null,shape:Math.round(pencilMatch.score*100),coverage:Math.round(pencilMatch.coverage*100),
    precision:Math.round(pencilMatch.precision*100),parts:pencilMatch.parts?.map(p=>Math.round(p*100))??[],
    durationMs:Math.max(0,Date.now()-checkStart),strokes:ink.length});
  if(attempt){attempt.shapeMatch=Math.round(pencilMatch.score*100);attempt.shapeCoverage=Math.round(pencilMatch.coverage*100);attempt.shapePrecision=Math.round(pencilMatch.precision*100);attempt.version=4;attempt.recognition=decision.state;attempt.recognized=decision.recognized;}
  if(typeof notePencilCheck==='function')notePencilCheck(decision,ink,revision,checkId);
  updatePencilFeedback();
  notePencilDifficulty(decision,revision);if(retryPending)return;
  if(explicit&&['different','uncertain'].includes(decision.state)&&shapeLength(ink)>Math.max(35,paths.reduce((n,p)=>n+p.getTotalLength(),0)*.65)){queuePencilRestart();return;}
  if(decision.state==='correct'){cancelPencilPause();clearPencilCue();stroke=paths.length;completeLetter();}
  else if(showHint&&explicit)showPencilCue();else {clearPencilCue();showPencilMessage('Take your time. Tap Check when done.');}
 });
}

function updatePencilFeedback(){
 $('pencil-coach').hidden=guideMode!=='pencil';$('retry').setAttribute('aria-label',guideMode==='pencil'?'New try: save this attempt and clear the paper':'Clear the paper and try again');const retryText=$('retry').querySelector?.('span:last-child');if(retryText)retryText.textContent=guideMode==='pencil'?'New try':'New page';
 if(typeof clearPencilRepair==='function'){for(const id of ['undo-pencil','hide-pencil-guide'])$(id).hidden=guideMode!=='pencil';$('undo-pencil').disabled=finished||drawing||!pencilStrokes.length;}
 $('check-pencil').hidden=guideMode!=='pencil';$('help').setAttribute('aria-label',guideMode==='pencil'?'Help: hear this drawing step':'Help: show the part to try');
 drawPencilDirections();
 if(guideMode!=='pencil')return;
 $('steps').replaceChildren();
 const status=document.createElement('span');status.textContent=finished?'★':'✏️';$('steps').append(status);
 $('steps').setAttribute('aria-label',finished?'Letter complete':pencilLocked?'Start a new page':'Draw, then tap Check when done');
 $('check-pencil').hidden=guideMode!=='pencil';$('check-pencil').disabled=finished||pencilChecking||(!pencilStrokes.length&&!pencilLive?.length);

 $('instruction').textContent='Draw the whole letter anywhere on the paper.';
 $('hint').textContent='Take your time. Tap Check when done.';
 $('stroke-label').textContent='Match the letter’s shape';
 $('board').setAttribute('aria-label','Draw '+(letterCase==='upper'?current:current.toLowerCase())+' anywhere on the paper. Stroke order is up to you.');
}

// One idle assessment per revision of real ink, even with a finger held still.
function cancelPencilPause(){clearTimeout(pencilPauseTimer);pencilPauseTimer=null;}
function schedulePencilPause(){
 cancelPencilPause();
 if(guideMode!=='pencil'||drawing||document.hidden||document.querySelector?.('dialog[open]')||!pencilRevision||pencilCheckedRevision===pencilRevision||finished||demoRunning||retryPending)return;
 const revision=pencilRevision;
 pencilPauseTimer=setTimeout(()=>{
  pencilPauseTimer=null;
  if(revision!==pencilRevision||drawing||document.hidden||finished||demoRunning||retryPending)return;
  pencilCheckedRevision=revision;assessPencilShape(true,false);
 },3000);
}
function clearPencilCue(){$('demo').classList.toggle('help-needed',false);$('pencil-cue').replaceChildren();$('coach-bubble').hidden=true;$('pencil-coach').textContent='';}

function showPencilCue(){
 if(typeof coachPencilRepair==='function'){coachPencilRepair();return;}
 const decision=pencilDecision;
 $('pencil-cue').replaceChildren();
 $('coach-bubble').hidden=false;
 $('coach-face').textContent=decision?.state==='different'?(letterCase==='lower'?decision.recognized.toLowerCase():decision.recognized):'🐻';
 let text=decision?.state==='different'?'Let’s make '+(letterCase==='lower'?current.toLowerCase():current):decision?.state==='incomplete'?'Keep drawing when you’re ready':'Watch with me';
 $('coach-message').textContent=text;
 $('demo').classList.toggle('help-needed',decision?.state==='uncertain');
 if(Date.now()-lastPencilCue>20000){
  lastPencilCue=Date.now();
  say(decision?.state==='different'? 'Let’s make '+spokenLetter(current)+'. Watch with me.':decision?.state==='incomplete'?personal('Keep drawing when you’re ready.'):'Watch with me.');
 }
}


