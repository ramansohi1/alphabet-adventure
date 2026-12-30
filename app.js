'use strict';
const $ = id => document.getElementById(id);
const NS = 'http://www.w3.org/2000/svg';
const KEY = 'alphabet-adventure-v1';
let saved = { completed:[], sound:true, music:true, animations:!matchMedia('(prefers-reduced-motion: reduce)').matches, difficulty:'gentle', hand:'right',lines:true,accent:'en-US',voice:'' };
let storageOK = true;
try { const previous=JSON.parse(learnerStore.getItem(KEY)); if(previous && typeof previous==='object') {
 saved.completed=Array.isArray(previous.completed)?previous.completed.filter(x=>/^(upper|lower):[A-Z]$/.test(x)):[];
 for(const k of ['sound','animations','music','adaptive','childFirst','pencilDirections','autoPencil']) if(typeof previous[k]==='boolean') saved[k]=previous[k];
 if(['left','right'].includes(previous.hand))saved.hand=previous.hand;
 if(typeof previous.lines==='boolean')saved.lines=previous.lines;
 if(['en-US','en-GB'].includes(previous.accent))saved.accent=previous.accent;
 if(typeof previous.voice==='string')saved.voice=previous.voice;
 if(['gentle','focused'].includes(previous.difficulty)) saved.difficulty=previous.difficulty;
}} catch { storageOK=false; }
function cleanPlayerName(value){return String(value||'').normalize('NFC').replace(/[\p{Cc}\p{Cf}<>]/gu,'').trim().replace(/\s+/g,' ').slice(0,32);}
let playerName='';
try{playerName=cleanPlayerName(learnerStore.getItem('alphabet-player-name'));}catch{}
function personal(message){return playerName?message.replace(/([.!?])$/,mark=>', '+playerName+mark):message;}
let current='A', letterCase='upper', stroke=0, progress=0, paths=[], samples=[], inks=[], activePointer=null, lastPoint=null, drawing=false, finished=false, demoRunning=false, demoFrame=0, demoToken=0, audio=null, started=false;
let lastHint=0, celebrationTimer, movementCredit=0, strokeTravel=0;
const rewards=['Lovely line! ✨','You’re growing! 🌱','Great tracing! ⭐','Look at you go! 🦋'];
const coords = e => { const matrix=$('board').getScreenCTM(); if(!matrix)return null;const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());return {x:p.x,y:p.y}; };
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function svg(tag,attrs,parent){const el=document.createElementNS(NS,tag);for(const [k,v]of Object.entries(attrs))el.setAttribute(k,v);if(parent)parent.append(el);return el;}
function save(){try{learnerStore.setItem(KEY,JSON.stringify(saved));storageOK=true;}catch{storageOK=false;} $('storage-status').textContent=storageOK?'Progress saves automatically on this device.':'Browser storage is unavailable. You can still play, but progress may not be saved.';}
function soundUI(){ $('sound').innerHTML=saved.sound?'♫ <span>Sound on</span>':'♩ <span>Sound off</span>'; $('sound').setAttribute('aria-label',saved.sound?'Mute sounds':'Enable sounds');$('sound').setAttribute('aria-pressed',String(!saved.sound));}
function unlockAudio(){try{if(!audio||audio.state==='closed')audio=new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended'||audio.state==='interrupted')audio.resume().catch(()=>{});window.speechSynthesis?.resume?.();}catch{} }
function chime(kind='stroke'){if(!saved.sound||!started||!audio)return;const notes=kind==='letter'?[523,659,784,1047]:[659,880];try{notes.forEach((f,i)=>{const osc=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime+i*.13;osc.type='sine';osc.frequency.value=f;gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(.1,t+.02);gain.gain.exponentialRampToValueAtTime(.001,t+.3);osc.connect(gain);gain.connect(audio.destination);osc.start(t);osc.stop(t+.32);});}catch{}}
function say(text, after, failed){
 if(demoRunning&&!demoSpeaking){stopDemo();markStart();}
 if(!saved.sound||!started||!window.speechSynthesis||typeof SpeechSynthesisUtterance==='undefined')return;
 cancelVoices();const generation=speechGeneration;
 function speakAttempt(retried=false){
  if(generation!==speechGeneration)return;
  const spokenText=text.replace(/Find the grapes\./g,'Find the bunch of grapes.').replace(/is for grapes\./g,'is for a bunch of grapes.');
  const u=new SpeechSynthesisUtterance(spokenText),voice=selectedVoice();let settled=false;
  if(voice)u.voice=voice;u.lang=voice?.lang||'en-US';u.rate=.80;u.pitch=1;fillVoices();
  const release=()=>{if(activeSpeech===u){activeSpeech=null;clearTimeout(speechWatchdog);speechWatchdog=null;}};
  u.onend=()=>{if(!settled&&generation===speechGeneration){settled=true;release();if(after)after();}};
  u.onerror=e=>{
   if(settled||generation!==speechGeneration)return;settled=true;release();
   const recoverable=['voice-unavailable','language-unavailable','synthesis-unavailable','synthesis-failed','network','audio-busy'].includes(e?.error);
   if(voice&&recoverable){unavailableVoices.add(voiceKey(voice));fillVoices();}
   if(recoverable&&!retried){window.speechSynthesis.cancel();speakAttempt(true);return;}
   learningLab.event('speech_status',{action:'speech-failed',reason:recoverable?'unavailable':e?.error==='not-allowed'?'permission':'other'});
   if(e?.error==='not-allowed')$('voice-note').textContent='Tap Hear voice or a letter picture to enable speech on this browser.';
   if(failed)failed();
  };
  activeSpeech=u;
  speechWatchdog=setTimeout(()=>{if(activeSpeech!==u||generation!==speechGeneration)return;settled=true;release();window.speechSynthesis.cancel();window.speechSynthesis.resume?.();if(failed)failed();else if(after)after();},Math.max(7000,text.split(/\s+/).length*700+2500));
  try{window.speechSynthesis.resume?.();window.speechSynthesis.speak(u);}catch{u.onerror({error:'synthesis-failed'});}
  return u;
 }
 return speakAttempt();
}
function describe(introduction=""){
 announcedExamples[current]=LETTERS[current].word;
 const guide=()=>{
  if(drawing||finished||demoRunning)return;
  if(guideMode!=='pencil')say('Start at the glowing dot.');
 };
 // Isolate A from the sentence so voices pronounce the letter, not the article.
 if(current==='A'||current==='E'){
  say(introduction+current+'.',()=>{
   if(drawing||finished||demoRunning)return;
   say('is for '+LETTERS[current].word+'.',guide);
  });
 }else say(introduction+spokenLetter(current)+' is for '+LETTERS[current].word+'.',guide);
}

let alphabetPage=0;
function updateAlphabet(page=Math.floor(Object.keys(LETTERS).indexOf(current)/6)){alphabetPage=page; $('alphabet').replaceChildren();for(const l of Object.keys(LETTERS)){const b=document.createElement('button');const glyph=document.createElement('span');glyph.textContent=letterCase==='upper'?l:l.toLowerCase();const picture=document.createElement('span');picture.className='letter-picture';setPicture(picture,LETTERS[l]);picture.setAttribute('aria-hidden','true');b.append(glyph,picture);b.className=(l===current?'active ':'')+(saved.completed.includes(`${letterCase}:${l}`)?'done':'');b.setAttribute('aria-label',`${letterCase==='upper'?'Uppercase':'Lowercase'} ${l}${saved.completed.includes(`${letterCase}:${l}`)?', completed':''}`);b.setAttribute('aria-pressed',String(l===current));b.onclick=()=>{if(trayMoved)return;if(typeof stopTargetPractice==='function')stopTargetPractice();unlockAudio();adventure=null;refreshAdventure();randomMode=false;updateRandomUI();current=l;render();describe();};$('alphabet').append(b);}
$('letters-prev').disabled=page===0;$('letters-next').disabled=page===4;$('letters-page').textContent=Array.from({length:5},(_,i)=>i===page?'●':'○').join(' ');const count=new Set(saved.completed).size;$('sticker-count').textContent=count;const mastered=new Set(saved.completed.filter(x=>x.startsWith(letterCase+':'))).size;$('mastered').textContent=`${mastered} of 26 letters`;$('garden').value=mastered;revealCurrentLetter();}
function updateSteps(){ $('steps').replaceChildren();paths.forEach((_,i)=>{const s=document.createElement('span');s.textContent=i<stroke?'✓':i+1;s.className=i<stroke?'complete':i===stroke?'current':'';$('steps').append(s);});$('steps').setAttribute('aria-label',`${Math.min(stroke,paths.length)} of ${paths.length} strokes completed`);}
function render(){learningLab.endGesture('page-change');syncPencilAttempts();if(typeof syncPracticePlan==='function')syncPracticePlan();clearWatchGuide();resetPictureGame();$('help').disabled=false;$('touch-feedback').setAttribute('visibility','hidden');clearPencilRetries();endAttempt();resetPencilShape();resetLearningView();cancelVoices();updateScene();$('screen-effects').replaceChildren();stopDemo();clearTimeout(celebrationTimer);clearTouchCandidates();activePointer=null;drawing=false;lastPoint=null;stroke=0;progress=0;movementCredit=0;strokeTravel=0;finished=false;$('celebrate').hidden=true;$('next').textContent='Next adventure →';$('particles').replaceChildren();$('letter-paths').replaceChildren();$('direction').replaceChildren();$('start-marker').replaceChildren();paths=[];samples=[];inks=[];pencilPath=null;document.body.classList.toggle('hint-active',false);
 const data=LETTERS[current];const letter=letterCase==='upper'?current:current.toLowerCase();$('letter-title').textContent=letter;$('word-title').textContent=`is for ${data.word}`;setPicture($('word-emoji'),data);$('friend').textContent=data.friend;$('friend-heading').textContent='Hi, little explorer!';$('friend-saying').textContent='Every letter starts with one little line. You’ve got this!';$('instruction').textContent=letterCase==='upper'?'Start near the sky. Finish on the grass.':'Small letters sit on grass; tall letters reach sky.';$('hint').textContent='Touch the dot and follow the trail';$('stroke-label').textContent='One little stroke at a time';$('board').setAttribute('aria-label',`Trace ${letterCase==='upper'?'uppercase':'lowercase'} ${current}. Start at the numbered dot and follow the arrows.`);
 for(const d of data[letterCase]){const group=svg('g',{},$('letter-paths'));const path=svg('path',{d,class:'track'},group);svg('path',{d,class:'centerline'},group);const length=path.getTotalLength();const ink=svg('path',{d,class:'ink','stroke-dasharray':`${length} ${length}`,'stroke-dashoffset':length,visibility:'hidden'},group);const n=Math.max(1,Math.ceil(length/3));samples.push(Array.from({length:n+1},(_,i)=>{const p=path.getPointAtLength(length*i/n);return {x:p.x,y:p.y};}));paths.push(path);inks.push(ink);}
 updateStarRewards();updateExamples();updateSteps();updateAlphabet();markStart();updatePencilFeedback();$('upper').classList.toggle('selected',letterCase==='upper');$('lower').classList.toggle('selected',letterCase==='lower');$('upper').setAttribute('aria-pressed',String(letterCase==='upper'));$('lower').setAttribute('aria-pressed',String(letterCase==='lower'));learningLab.page(practiceKey(),guideMode);}
function markStart(){ lineCue();$('start-marker').replaceChildren();$('direction').replaceChildren();paths.forEach((p,i)=>p.classList.toggle('active-track',i===stroke));if(stroke>=paths.length)return;const points=samples[stroke];const p=points[progress];const g=$('start-marker');svg('circle',{cx:p.x,cy:p.y,r:31,class:'marker-pulse'},g);svg('circle',{cx:p.x,cy:p.y,r:19,class:'marker-dot'},g);const t=svg('text',{x:p.x,y:p.y,class:'marker-number'},g);t.textContent=stroke+1;
 const len=paths[stroke].getTotalLength();if(len>60){const along=Math.min(len-10,(progress/(points.length-1))*len+55);const p1=paths[stroke].getPointAtLength(along),p2=paths[stroke].getPointAtLength(Math.max(0,along-8));const a=Math.atan2(p1.y-p2.y,p1.x-p2.x);const x1=p1.x-19*Math.cos(a-.65),y1=p1.y-19*Math.sin(a-.65),x2=p1.x-19*Math.cos(a+.65),y2=p1.y-19*Math.sin(a+.65);svg('path',{d:`M${x1} ${y1} L${p1.x} ${p1.y} L${x2} ${y2}`,class:'arrow'},$('direction'));}}
function tolerance(){return saved.difficulty==='gentle'?44:30;}
function giveHint(text){const now=Date.now();if(now-lastHint>700){$('hint').textContent=text;lastHint=now;}}
// Only continuous movement can earn progress. Touching a marker earns nothing.
// Choose the nearest forward checkpoint within the distance actually traveled.
function advance(p,from){const pts=samples[stroke];if(!pts||!from)return false;const moved=distance(p,from);if(moved<.01)return false;const limit=tolerance();if(distance(from,pts[progress])>limit+8){movementCredit=0;giveHint('Slide along the letter toward the purple dot.');return false;}
 const length=paths[stroke].getTotalLength(),step=length/(pts.length-1);movementCredit=Math.min(60,movementCredit+moved*1.5);let best=progress,near=distance(p,pts[progress]);const end=Math.min(pts.length-1,progress+Math.floor((movementCredit+.001)/step));for(let i=progress+1;i<=end;i++){const d=distance(p,pts[i]);if(d<near){near=d;best=i;}}
 if(near>limit){movementCredit=0;return false;}strokeTravel+=moved;movementCredit=Math.max(0,movementCredit-(best-progress)*step);progress=best;
 inks[stroke].setAttribute('visibility','visible');inks[stroke].setAttribute('stroke-dashoffset',length*(1-progress/(pts.length-1)));
 if((pts.length-1-progress)*step<=Math.min(18,length*.08)&&strokeTravel>=length*.65&&distance(p,pts.at(-1))<=Math.min(24,limit)){completeStroke();return true;}markStart();return false;}
function completeStroke(){$('touch-feedback').setAttribute('visibility','hidden');document.body.classList.toggle('hint-active',false);document.body.classList.toggle('is-tracing',false);inks[stroke].setAttribute('stroke-dashoffset',0);stroke++;progress=0;movementCredit=0;strokeTravel=0;drawing=false;lastPoint=null;updateSteps();if(stroke!==paths.length)chime('stroke');if(stroke===paths.length){completeLetter();return;}markStart();$('instruction').textContent=`Lovely! Lift your finger, then start stroke ${stroke+1}`;$('hint').textContent='Lift your finger. Find the next glowing dot.';$('stroke-label').textContent=`${stroke} of ${paths.length} strokes complete`;$('friend-heading').textContent='Look at you grow!';$('friend-saying').textContent='That was a lovely line. Now find the next dot.';tinyReward();}
function tinyReward(){if(!saved.animations)return;const el=document.createElement('div');el.className='tiny-reward';el.textContent=['⭐','🌟','✨','💜'][Math.floor(Math.random()*4)];$('particles').append(el);setTimeout(()=>el.remove(),1350);}
function completeLetter(){if(finished)return;tinyReward();$('pencil-directions').replaceChildren();cancelPencilPause();drawing=false;document.body.classList.toggle('is-tracing',false);endAttempt(true);recordPractice();finished=true;updatePencilFeedback();$('help').disabled=true;$('again').textContent=guideMode==='pencil'?'↻ Draw it again':'↻ Trace it again';$('start-marker').replaceChildren();$('direction').replaceChildren();$('instruction').textContent='You did it! Every stroke is complete.';$('hint').textContent='';const key=`${letterCase}:${current}`;const isNew=!saved.completed.includes(key);if(isNew)saved.completed.push(key);save();updateAlphabet();const letter=letterCase==='upper'?current:current.toLowerCase();setPicture($('reward-animal'),currentExample());$('reward-title').textContent=`You made ${letter}!`;$('reward-text').textContent=isNew?'A new letter star for your collection.':'Your letter is growing stronger. Lovely practice!';$('friend-heading').textContent='A little alphabet star!';$('friend-saying').textContent='You followed every trail. I’m so happy to learn with you.';$('stroke-label').textContent='All strokes complete';adventureReward();prepareReward(letter);const completed=current;
 const completedCase=letterCase;const reveal=()=>{if(!finished||current!==completed||letterCase!==completedCase)return;if(activePointer!==null||document.hidden||document.querySelector?.('dialog[open]')){celebrationTimer=setTimeout(reveal,200);return;}if(window.wordWriting?.finished())return;if(typeof practiceAfterTrace==='function'&&practiceAfterTrace())return;$('celebrate').hidden=false;confetti();if(sessionLetters%2)chime('letter');showRewardThenQuiz();};celebrationTimer=setTimeout(reveal,650);}
function confetti(){screenConfetti();celebrationStars();}

const board=$('board');
// Touch Events retain each finger's identifier even when Safari changes or
// cancels its primary pointer. Mouse and stylus keep the Pointer Events path.
const nativeTouch='ontouchstart' in window||!!window.navigator?.maxTouchPoints;
const touchCandidates=new Map();
function clearTouchCandidates(){touchCandidates.clear();}
function fingerEvent(t,type){return {type,pointerType:'touch',pointerId:-(t.identifier+1),clientX:t.clientX,clientY:t.clientY,button:0,preventDefault(){}};}
function fingerPoint(t){return {x:t.clientX,y:t.clientY};}
function boardAvailable(){return started&&!finished&&!demoRunning&&!retryPending&&!(guideMode==='pencil'&&pencilLocked)&&!document.querySelector?.('dialog[open]');}

for(const host of [board,$('drawing-area')]){
 for(const eventName of ['contextmenu','selectstart','dragstart'])host.addEventListener(eventName,e=>e.preventDefault());
}

function beginStroke(e){if(e.button>0)return;if(!boardAvailable()||activePointer!==null){learningLab.event('input_blocked',{reason:activePointer!==null?'active-contact':finished?'finished':demoRunning?'watch':retryPending?'transition':'unavailable'});return;}e.preventDefault();unlockAudio();const p=coords(e);if(!p)return;learningLab.startGesture(p,e.pointerType,touchCandidates.size||1);if(guideMode!=='pencil')beginObservation();movementCredit=0;startPencilTry(p);activePointer=e.pointerId;if(e.pointerId>=0){try{board.setPointerCapture(e.pointerId);}catch{}}if(guideMode!=='pencil'&&Math.min(...samples[stroke].map(q=>distance(p,q)))>tolerance()+12){drawing=false;learningLab.event('input_blocked',{reason:'outside-guide'});observeError('starts');offerHelp();giveHint('Find the glowing dot to begin.');return;}pauseObservation();pencilPath=null;if(guideMode==='pencil'){document.body.classList.toggle('hint-active',false);beginPencilShape(p);pencilPoint(p);}drawing=true;touchFeedback(p);cancelVoices();document.body.classList.toggle('is-tracing',true);lastPoint=p;if(guideMode==='pencil')return;$('hint').textContent='Lovely and slow. Follow the trail.';$('instruction').textContent=`Follow the trail · stroke ${stroke+1} of ${paths.length}`;advance(p);}
board.addEventListener('pointerdown',e=>{if(nativeTouch&&e.pointerType==='touch')return;beginStroke(e);});
// Process every delivered sample, including batches from tablet browsers.
// A stray jump is ignored, but does not lock the rest of the gesture.
function traceTouchPoint(p){
 const previous=lastPoint;lastPoint=p;touchFeedback(p);
 if(!previous)return;
 const moved=distance(previous,p);
 if(moved>100){movementCredit=0;observeError('jumps');return;}
 if(moved>.01)observeTouch(p);
 const n=Math.max(1,Math.ceil(moved/5));
 for(let i=1;i<=n&&drawing&&!finished;i++){
  const q={x:previous.x+(p.x-previous.x)*i/n,y:previous.y+(p.y-previous.y)*i/n};
  const from={x:previous.x+(p.x-previous.x)*(i-1)/n,y:previous.y+(p.y-previous.y)*(i-1)/n};
  advance(q,from);
 }
}
function moveStroke(e){
 if(e.pointerId!==activePointer||!drawing||finished||demoRunning)return;
 e.preventDefault();
 if(guideMode!=='pencil'){
  for(const sample of [...(e.getCoalescedEvents?.()||[]),e]){
   if(!drawing||finished)break;
   const p=coords(sample);if(p){learningLab.pointGesture(p);traceTouchPoint(p);}
  }
  return;
 }
 const p=coords(e);if(!p)return;const previous=lastPoint;touchFeedback(p);
 if(pencilTravel(p))return;
 for(const sample of e.getCoalescedEvents?.()||[]){const q=coords(sample);if(q){learningLab.pointGesture(q);recordPencilShape(q);pencilPoint(q);}}
 learningLab.pointGesture(p);recordPencilShape(p);pencilPoint(p);
 if(previous&&distance(p,previous)>.01)observeTouch(p);lastPoint=p;
}
board.addEventListener('pointermove',e=>{if(nativeTouch&&e.pointerType==='touch')return;moveStroke(e);});
function release(e){if(e.pointerId!==activePointer)return;
 if(e.type==='pointerup'&&Number.isFinite(e.clientX)&&Number.isFinite(e.clientY)){const point=coords(e);if(point)learningLab.pointGesture(point);}
 learningLab.endGesture(e.type==='pointercancel'?'cancel':e.type==='lostpointercapture'?'lost-capture':'up');if(guideMode!=='pencil'&&e.type==='pointerup'&&drawing&&!finished){const p=coords(e);if(p)traceTouchPoint(p);}if(guideMode==='pencil'&&e.type==='pointerup'&&pencilLive&&drawing){const p=coords(e);if(p&&lastPoint&&distance(p,lastPoint)<=100){recordPencilShape(p);pencilPoint(p);}}$('touch-feedback').setAttribute('visibility','hidden');if(guideMode==='pencil')finishPencilShape(e.type);finishPencilTry(e.type);pauseObservation();pencilPath=null;activePointer=null;drawing=false;lastPoint=null;document.body.classList.toggle('is-tracing',false);if(retryPending)return;if(!finished&&!demoRunning){if(guideMode==='pencil'){if(e.type==='pointerup')advancePencilCoaching(!window.wordWriting?.active());updatePencilFeedback();schedulePencilPause();return;}markStart();$('instruction').textContent=progress?'Keep going from the glowing dot':`Start at the glowing dot · stroke ${stroke+1}`;}}
for(const type of ['pointerup','pointercancel','lostpointercapture'])board.addEventListener(type,e=>{if(nativeTouch&&e.pointerType==='touch')return;release(e);});
// A resting finger is not ink. The first contact that actually moves owns
// the stroke until it lifts. Never join coordinates from different fingers.
board.addEventListener('touchstart',e=>{
 if(e.target?.closest?.('.line-name'))return;
 const changed=Array.from(e.changedTouches||[]);
 if(changed.length&&changed.every(t=>t.touchType==='stylus'))return;
 e.preventDefault();
 if(!changed.length)return;
 if(!boardAvailable()){learningLab.event('input_blocked',{reason:finished?'finished':demoRunning?'watch':retryPending?'transition':pencilLocked?'locked':'unavailable'});return;}
 const multi=e.touches.length>1;
 if(multi){learningLab.contacts(e.touches.length);for(const c of touchCandidates.values())c.multi=true;learningLab.event('touch',{skill:practiceKey(),action:'overlap',contacts:e.touches.length});}
 for(const t of changed)if(t.touchType!=='stylus')touchCandidates.set(t.identifier,{start:t,point:fingerPoint(t),multi,at:Date.now(),claimed:false});
},{passive:false});
board.addEventListener('touchmove',e=>{
 if(!touchCandidates.size)return;
 e.preventDefault();
 for(const t of Array.from(e.changedTouches||[])){
  const c=touchCandidates.get(t.identifier);if(!c)continue;
  const move=fingerEvent(t,'pointermove');
  if(activePointer===move.pointerId){c.claimed=true;moveStroke(move);continue;}
  if(activePointer!==null){c.start=t;c.point=fingerPoint(t);c.multi=true;continue;}
  if(!boardAvailable()||distance(c.point,fingerPoint(t))<3)continue;
  // In trace mode only a contact near the active guide can claim the
  // stroke. A resting hand drifting away from the guide cannot block it.
  if(guideMode!=='pencil'){
   const p=coords(c.start);
   if(!p||!samples[stroke]||Math.min(...samples[stroke].map(q=>distance(p,q)))>tolerance()+12){c.start=t;c.point=fingerPoint(t);continue;}
  }
  beginStroke(fingerEvent(c.start,'pointerdown'));c.claimed=activePointer===move.pointerId;moveStroke(move);
 }
},{passive:false});
function finishFinger(e){
 if(!touchCandidates.size)return;
 e.preventDefault();
 for(const t of Array.from(e.changedTouches||[])){
  const c=touchCandidates.get(t.identifier);if(!c)continue;
  touchCandidates.delete(t.identifier);
  const type=e.type==='touchcancel'?'pointercancel':'pointerup',end=fingerEvent(t,type);
  if(activePointer===end.pointerId){if(type==='pointercancel')learningLab.event('touch',{skill:practiceKey(),action:'cancel'});release(end);}
  else if(type==='pointerup'&&activePointer===null&&!c.multi&&boardAvailable()&&guideMode==='pencil'&&['I','J'].includes(current)&&letterCase==='lower'&&Date.now()-c.at<300){
   // A deliberate isolated tap can be the dot of i or j.
   beginStroke(fingerEvent(c.start,'pointerdown'));release(end);
  }else if(!c.claimed){learningLab.event('touch',{action:'ignored',reason:type==='pointercancel'?'cancel':c.multi?'overlap':'stationary',durationMs:Math.max(0,Date.now()-c.at)});}

 }
}
board.addEventListener('touchend',finishFinger,{passive:false});
board.addEventListener('touchcancel',finishFinger,{passive:false});
function stopDemo(){hideWritingBuddy();if(typeof cancelPencilAuto==='function'){cancelPencilAuto();$('stop-pencil-watch').hidden=true;}clearTimeout(demoSpeechTimer);cancelVoices();$('watch-caption').hidden=true;$('start-marker').setAttribute('visibility','visible');demoToken++;cancelAnimationFrame(demoFrame);demoRunning=false;$('demo-dot').setAttribute('visibility','hidden');$('demo').disabled=false;}
$('letters-prev').onclick=()=>updateAlphabet(Math.max(0,alphabetPage-1));$('letters-next').onclick=()=>updateAlphabet(Math.min(4,alphabetPage+1));
$('demo').onclick=()=>{unlockAudio();showDemo();};$('retry').onclick=()=>{unlockAudio();if(guideMode==='pencil'&&pencilStrokes.length){openNextPencilAttempt();return;}render();say(guideMode==='pencil'?'Let’s draw '+spokenLetter(current)+'.':'Let’s try again. Start at the glowing dot.');};$('again').onclick=()=>{render();describe();};$('next').onclick=nextAdventureLetter;$('reward-animal').onclick=()=>{unlockAudio();nextAdventureLetter();};
for(const c of ['upper','lower'])$(c).onclick=()=>{adventure=null;refreshAdventure();letterCase=c;render();describe();};
$('sound').onclick=()=>{if(demoRunning){stopDemo();markStart();schedulePencilPause();}saved.sound=!saved.sound;unlockAudio();if(!saved.sound)cancelVoices();save();soundUI();if(saved.sound)describe();};$('word-emoji').onclick=$('hear').onclick=()=>{unlockAudio();if(!saved.sound){saved.sound=true;save();soundUI();}describe();};
function pauseForDialog(){learningLab.endGesture(document.hidden?'background':'dialog');clearTouchCandidates();pausePencilRecognition();cancelPencilPause();if(activePointer!==null&&activePointer>=0){try{board.releasePointerCapture?.(activePointer);}catch{}}if(guideMode==='pencil'&&pencilLive){finishPencilShape('pointerup');pencilTry=null;cancelPencilPause();}$('touch-feedback').setAttribute('visibility','hidden');pauseObservation();document.body.classList.toggle('is-tracing',false);cancelVoices();stopDemo();activePointer=null;drawing=false;lastPoint=null;$('start-marker').setAttribute('visibility','visible');if('speechSynthesis'in window)window.speechSynthesis.cancel();}
$('stickers').onclick=()=>{pauseForDialog();$('sticker-grid').replaceChildren();for(const [letter,d]of Object.entries(LETTERS)){const unlocked=saved.completed.some(x=>x.endsWith(':'+letter));const el=document.createElement('div');el.className='sticker'+(unlocked?'':' locked');const icon=document.createElement('span');icon.textContent=unlocked?letter:'☆';const caption=document.createElement('b');const cases=[saved.completed.includes('upper:'+letter)?letter:'',saved.completed.includes('lower:'+letter)?letter.toLowerCase():''].filter(Boolean).join(' · ');caption.textContent=unlocked?cases:letter;el.setAttribute('aria-label',unlocked?`${letter}, sticker earned for ${cases}`:`${letter}, not yet earned`);el.append(icon,caption);$('sticker-grid').append(el);}$('sticker-dialog').showModal();};
function openParentMode(){
 const settings=$('settings-dialog');if(settings.open)return;learningLab.event('navigation',{action:'parent-open'});
 window.wordWriting?.pauseForParent?.();
 pauseForDialog();learningLab.panel();showLearningSummary();showProgress();
 $('practice-appearance').value=guideMode;
 const inLesson=window.wordWriting?.active()||$('words').open;
 $('practice-appearance').disabled=!!inLesson;$('review-practice').disabled=!!inLesson;
 fillVoices();$('difficulty').value=saved.difficulty;$('animations').checked=saved.animations;save();settings.showModal();
}
$('parent').onclick=$('lesson-parent').onclick=$('words-parent').onclick=openParentMode;
$('settings-dialog').addEventListener('close',()=>{learningLab.event('navigation',{action:'parent-close'});window.wordWriting?.resumeFromParent?.();});
for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>{$(b.dataset.close).close();schedulePencilPause();};
$('difficulty').onchange=e=>{saved.difficulty=e.target.value;save();};$('animations').onchange=e=>{saved.animations=e.target.checked;document.body.classList.toggle('no-motion',!saved.animations);save();};
$('reset').onclick=()=>{if(confirm('Reset all earned stickers on this device? This cannot be undone.')){saved.completed=[];practice={};attempt=null;observations=[];persistObservations();try{learnerStore.setItem(PRACTICE_KEY,'{}');}catch{}save();render();$('settings-dialog').close();}};
$('practice-appearance').onchange=e=>{setGuide(e.target.value);render();};$('help').onclick=helpCurrentStroke;
$('suggested').onclick=startSuggested;
$('guide-trail').onclick=()=>setGuide('trail');$('guide-dots').onclick=()=>setGuide('dots');
$('practice-dots').onclick=()=>{render();setGuide('dots');say('Try following the dots. You can ask for help anytime.');};
$('break-button').onclick=takeBreak;
$('adventure-start').onclick=()=>{unlockAudio();startAdventure();};
$('animal-sound').hidden=true;
$('player-name').value=playerName;
$('player-name').addEventListener('keydown',e=>{if(e.key==='Enter')$('start').onclick();});
$('start').onclick=()=>{playerName=cleanPlayerName($('player-name').value);try{learnerStore.setItem('alphabet-player-name',playerName);}catch{}started=true;document.body.classList.toggle('playing',true);unlockAudio();$('parent-lab-host').append($('lab-controls'));$('lab-controls').open=true;$('welcome').close();if(window.beginReadingLesson)window.beginReadingLesson();else describe(personal('Are you ready to have fun?')+' ');};$('welcome').addEventListener('cancel',e=>e.preventDefault());
document.addEventListener('visibilitychange',()=>{if(document.hidden){pauseForDialog();if(audio?.state==='running')audio.suspend().catch(()=>{});}else {if(started&&saved.sound)unlockAudio();schedulePencilPause();}});
document.body.classList.toggle('no-motion',!saved.animations);soundUI();initAccessibility();initPlayTools();initProgress();initStudio();initRewardPlay();render();$('welcome').showModal();

function touchFeedback(p){const dot=$('touch-feedback');dot.setAttribute('cx',p.x);dot.setAttribute('cy',p.y);dot.setAttribute('visibility','visible');}

$('word-emoji').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('hear').onclick();}});

$('check-pencil').onclick=()=>{if(guideMode!=='pencil'||drawing||finished)return;unlockAudio();cancelPencilPause();stopDemo();assessPencilShape(true);};

$('pencil-directions-choice').checked=saved.pencilDirections!==false;
$('pencil-directions-choice').onchange=e=>{saved.pencilDirections=e.target.checked;save();advancePencilCoaching(false);drawPencilDirections(pencilTip);};

// Keep browser gestures from stealing child input; OS/browser chrome remains outside our control.
function childPlayTarget(target){return started&&!target?.closest?.('dialog,input,textarea,select,[contenteditable="true"]');}
let multiTouchUntil=0;
for(const name of ['touchstart','touchmove','gesturestart','gesturechange','gestureend']){
 document.addEventListener(name,e=>{if(childPlayTarget(e.target)&&(name.startsWith('gesture')||e.touches?.length>1)){multiTouchUntil=Date.now()+350;if(name.startsWith('gesture')||!e.target?.closest?.('#board,#parent,#lesson-parent,#words-parent'))e.preventDefault();}},{passive:false,capture:true});
}
for(const name of ['contextmenu','selectstart','dragstart'])document.addEventListener(name,e=>{if(childPlayTarget(e.target))e.preventDefault();},{capture:true});
// Do not let a second finger activate a letter/settings button during a stroke.
document.addEventListener('pointerdown',e=>{if(childPlayTarget(e.target)&&!e.target?.closest?.('#board,#parent,#lesson-parent,#words-parent')&&(e.isPrimary===false||(activePointer!==null&&e.pointerId!==activePointer))){learningLab.event('blocked_control',{reason:'overlapping-pointer'});e.preventDefault();e.stopImmediatePropagation();}},{capture:true});

document.addEventListener('click',e=>{if(childPlayTarget(e.target)&&!e.target?.closest?.('#parent,#lesson-parent,#words-parent')&&Date.now()<multiTouchUntil){learningLab.event('blocked_control',{reason:'gesture-cooldown'});e.preventDefault();e.stopImmediatePropagation();}},{capture:true});

for(const dialog of document.querySelectorAll('dialog'))dialog.addEventListener('close',()=>schedulePencilPause());


initPencilFeedback();

initPracticePlan();

