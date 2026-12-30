// Reading choices and completed handwriting are tracked separately.
(()=>{
 const deck=[['cat','🐱'],['sun','☀️'],['dog','🐶'],['hat','🎩'],['map','🗺️'],['cup','☕'],['bed','🛏️'],['fox','🦊'],['bus','🚌'],['hen','🐔'],['rat','🐀'],['pot','🍲']];
 const dialog=$('words'),pad=$('words-pad'),slider=$('words-slide'),status=$('words-status');
 const colors=['#7252c0','#bc317c','#007969'];
 let index=0,parts=[],phase;
 const word=()=>deck[index][0];
 function node(name,attrs){
   const el=document.createElementNS('http://www.w3.org/2000/svg',name);
   for(const [key,value] of Object.entries(attrs))el.setAttribute(key,value);
   pad.append(el);return el;
 }
 const stories=[
   ['A cat sits.','It sits on a mat.','What sits on the mat?'],
   ['The sun is up.','It feels hot.','What feels hot?'],
   ['A dog runs.','It gets a ball.','Who gets the ball?'],
   ['The wind blows.','My hat flies off!','What flies off?'],
   ['We got lost.','A map helps us.','What helps us?'],
   ['I pour milk.','It fills my cup.','What holds the milk?'],
   ['I am sleepy.','I hop into bed.','Where do I sleep?'],
   ['A fox digs.','It makes a den.','Who digs a den?'],
   ['A bus stops.','We hop on.','What do we ride?'],
   ['A hen sits.','An egg cracks!','Who sits on the egg?'],
   ['A rat runs.','It hides in a box.','Who hides in the box?'],
   ['Soup is hot.','It is in a pot.','What holds the soup?']
 ];
 const anchors=['cap','sock','duck','hill','moon','can','bat','fish','bee','hug','rug','pig'];
 const task=$('word-task'),tiles=$('word-tiles'),clue=$('word-clue'),art=$('words-art');
 const key='alphabet-reading-v1';
 let cursor=0,turn=0,history=[],timer=null,cue='',mistake=false,round=0;
 try{
   const rows=JSON.parse(learnerStore.getItem(key));
   if(Array.isArray(rows))history=rows.filter(r=>r&&deck.some(d=>d[0]===r.word)&&['trace','build','sound','story'].includes(r.skill)&&typeof r.first==='boolean').slice(-240);
 }catch{}
 function report(){
   const box=$('reading-report');box.replaceChildren();
   const line=text=>{const el=document.createElement('p');el.textContent=text;box.append(el);};
   line('📖 Word practice · last 240 completed activities');
   line('Words written: '+history.filter(r=>r.skill==='trace').length);
   for(const [skill,label] of [['build','Missing vowel'],['sound','First sound'],['story','Story picture']]){
     const rows=history.filter(r=>r.skill===skill), hits=rows.filter(r=>r.first).length;
     line(label+' · '+hits+' / '+rows.length+' on first choice');
     if(rows.length){const bar=document.createElement('progress');bar.max=rows.length;bar.value=hits;bar.setAttribute('aria-label',label);box.append(bar);}
   }
   const learned=new Set(history.filter(r=>r.skill==='trace').map(r=>r.word));
   line('Words to read together · '+learned.size+' of '+deck.length);
   if(learned.size)line([...learned].join(' · '));
   line('Read the sentence together. Pause at the purple word for your child. Tap it to hear the sounds or tap the speaker for the full sentence.');
   const review=deck.filter(([w])=>needs(w)).map(d=>d[0]);
   line(review.length?'Revisit: '+review.join(', '):'No words flagged for review.');
   line('First choices can include listening help. These activities do not score pronunciation or independent reading. Slide together and say each sound, then blend the word.');
 }
 function needs(w){
   return ['build','sound','story'].some(skill=>history.filter(r=>r.word===w&&r.skill===skill).at(-1)?.first===false);
 }
 function record(skill){
   if(skill!=='trace')learningLab.event('choice',{word:word(),activity:skill,skill:'word:'+word(),success:!mistake});
   history.push({word:word(),skill,first:!mistake});history=history.slice(-240);
   try{learnerStore.setItem(key,JSON.stringify(history));}catch{}
   report();
 }
 report();
 $('clear-reading').addEventListener('click',()=>{
   if(confirm('Clear word practice results?')){history=[];try{learnerStore.setItem(key,'[]');}catch{}report();}
 });
 function route(n){
   $('word-route').textContent=['📖','✏️','🌟'].map((icon,i)=>i<n?'⭐':icon).join('   ');
 }
 function speak(text){
   cue=text;unlockAudio();
   if(phase!=='sound'||!saved.sound||!audio||typeof letterSounds==='undefined'){say(text);return;}
   silence();cancelVoices();
   const run=voiceRun;
   clip(word()[0]).then(buf=>playBuffer(buf,run)).catch(()=>{}).then(()=>{
     if(run===voiceRun&&phase==='sound')say(text);
   });
 }
 function later(fn,ms){
   clearTimeout(timer);
   const token=round;
   timer=setTimeout(()=>{if(token!==round||!dialog.open)return;if(document.hidden||$('settings-dialog').open){later(fn,500);return;}timer=null;fn();},ms);
 }
 function tile(text,label,click,parent=tiles){
   const b=document.createElement('button');b.textContent=text;b.setAttribute('aria-label',label);b.onclick=click;parent.append(b);return b;
 }
 function screen(name,n){
   clearPage();scene.hidden=name!=='reward';
   $('words-next').setAttribute('aria-label','Next word');$('words-next').textContent='➜';
   quiet();mic.hidden=true;phase=name;route(n);mistake=false;task.hidden=false;pad.hidden=true;slider.hidden=true;
   pad.style.display='none';tiles.replaceChildren();clue.replaceChildren();status.textContent='';
 }
 function ask(skill,options,answer,prompt,next){
   const token=round;
   let solved=false;
   for(let i=options.length-1;i>0;i--){
     const j=Math.floor(Math.random()*(i+1));[options[i],options[j]]=[options[j],options[i]];
   }
   for(const [value,label] of options){
     const b=tile(value,label,()=>{
       if(token!==round||phase!==skill||solved||b.disabled)return;
       unlockAudio();learningLab.event('answer_attempt',{activity:skill,skill:'word:'+word(),word:word(),choice:label,target:options.find(([v])=>v===answer)?.[1]??null,correct:value===answer});
       if(value!==answer){
         mistake=true;b.disabled=true;status.textContent='👂';
         if(skill==='sound')clue.textContent=word();
         if(Array.from(tiles.children).filter(t=>!t.disabled).length===1){
           for(const t of tiles.children)if(!t.disabled)t.className='word-hit';
         }
         speak(prompt);return;
       }
       solved=true;record(skill);b.className='word-hit';status.textContent='⭐';chime();later(next,550);
     });
   }
   speak(prompt);
 }
 function build(){
   screen('build',2);art.textContent=deck[index][1];clue.textContent=word()[0]+'＿'+word()[2];
   const vowel=word()[1],others=[...'aeiou'].filter(v=>v!==vowel);
   ask('build',[vowel,others[index%4],others[(index+1)%4]].map(v=>[v,v]),vowel,'Fill the gap. '+word()+'.',advanceWord);
 }
 function sound(){
   screen('sound',3);art.textContent='👂';
   const initial=word()[0],alternatives=[...'mfsbp'].filter(l=>l!==initial);
   clue.textContent=saved.sound?deck[index][1]:word();
   ask('sound',[initial,alternatives[0],alternatives[1]].map(l=>[l,l]),initial,
     anchors[index]+'. '+word()+'. Which letter starts '+word()+'?',advanceWord);
 }
 function story(){
   screen('story',4);art.textContent='📚';
   const [a,b,q]=stories[index];
   for(const sentence of [a,b]){
     const row=document.createElement('div');clue.append(row);
     for(const w of sentence.split(' '))tile(w,w,()=>{unlockAudio();say(w);},row);
   }
   const options=[index,(index+1)%deck.length,(index+5)%deck.length].map(i=>[deck[i][1],deck[i][0]]);
   ask('story',options,deck[index][1],a+' '+b+' '+q,advanceWord);
 }
 // Only completed words count. Skipping or restarting never triggers a quiz.
 let completedWords=0;
 const scenes=[
   ['pounce','The cat jumps!'],['rise','The sun comes up.'],['pounce','The dog runs.'],
   ['float','The hat flies!'],['float','A map shows the way.'],['rock','My cup is warm.'],
   ['rock','I hop into bed.'],['pounce','The fox jumps!'],['drive','The bus rolls by.'],
   ['pounce','The hen hops.'],['drive','The rat runs.'],['rock','The pot bubbles.']
 ];
 // A shared sentence reuses the writing reward. No extra question or required tap.
 const cover=$('picture-cloud'),sentence=$('shared-line'),scene=$('word-scene');
 let afterPage=null,swipe=null;
 function clearPage(){
   swipe=null;afterPage=null;cover.hidden=true;sentence.hidden=true;scene.className='';
 }
 function revealPage(source='automatic'){
   if(phase!=='reward'||!afterPage||cover.hidden)return;
   learningLab.event('reveal',{source:typeof source==='string'?source:'tap'});cover.hidden=true;swipe=null;
   scene.className=scenes[index][0];
   later(afterPage,2100);
 }
 cover.onclick=revealPage;
 cover.onpointerdown=e=>{
   if(e.isPrimary===false||swipe)return;
   swipe={id:e.pointerId,x:e.clientX,y:e.clientY};
   cover.setPointerCapture?.(e.pointerId);
 };
 cover.onpointermove=e=>{
   if(swipe?.id===e.pointerId&&Math.hypot(e.clientX-swipe.x,e.clientY-swipe.y)>22)revealPage('swipe');
 };
 cover.onpointerup=cover.onpointercancel=cover.onlostpointercapture=()=>{swipe=null;};
 function revisitPage(){
   if(phase!=='reward'||!afterPage)return;
   revealPage();later(afterPage,4400);
 }
 function sharePage(line,next){
   afterPage=next;
   scene.className='waiting';
   sentence.replaceChildren();sentence.hidden=false;cover.hidden=false;
   const token=round;
   for(const part of line.split(' ')){
     const clean=part.toLowerCase().replace(/[^a-z]/g,'');
     const focus=clean===word();
     const button=tile(part,focus?'Sound out '+clean:'Hear '+clean,()=>{
       if(token!==round||phase!=='reward')return;
       revisitPage();quiet();unlockAudio();
       if(focus){crossed=0;blend(3,true);}
       else say(part);
     },sentence);
     if(focus)button.className='my-word';
   }
   later(revealPage,1400);
 }
 function reward(){
   completedWords++;
   screen('reward',3);art.textContent='⭐';clue.textContent='';status.textContent='🌟';
   const line=scenes[index][1];
   $('scene-word-picture').textContent=deck[index][1];
   chime('letter');speak(line);
   let next=advanceWord;
   if(completedWords%3===0){
     const skills=['story','sound','build'];
     const skill=skills.find(k=>history.filter(r=>r.word===word()&&r.skill===k).at(-1)?.first===false)
       ||skills[(completedWords/3-1)%skills.length];
     next={story,sound,build}[skill];
   }
   sharePage(line,next);
 }
 function advanceWord(){
   const upcoming=deck.map((_,i)=>(cursor+i+1)%deck.length);
   const review=upcoming.find(i=>i!==index&&needs(deck[i][0]));
   turn++;
   const next=saved.adaptive&&turn%3===0?learningLab.recommend(deck.map(d=>d[0]),word()):null;
   if(next)index=deck.findIndex(d=>d[0]===next);
   else if(saved.adaptive&&review!==undefined&&turn%3===0)index=review;
   else {cursor=upcoming.find(i=>i!==index);index=cursor;}
   reset();
 }
 // Queue each newly crossed sound once, even on a fast swipe.
 const mic=$('read-mic'),note=$('mic-note'),pack=$('speech-pack');
 const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
 const localOptions={langs:['en-US'],processLocally:true};
 let local=false,session=0,listener=null,stream=null,recorder=null,cutoff=null;
 let playing=null,voiceRun=0,chain=Promise.resolve(),crossed=0;
 const decoded=new Map();
 function decode(bytes){
   return new Promise((resolve,reject)=>audio.decodeAudioData(bytes,resolve,reject));
 }
 function clip(letter){
   if(!decoded.has(letter)){
     const bytes=Uint8Array.from(atob(letterSounds[letter]),c=>c.charCodeAt(0));
     decoded.set(letter,decode(bytes.buffer).catch(()=>{decoded.delete(letter);return null;}));
   }
   return decoded.get(letter);
 }
 function playBuffer(buffer,run){
   if(!buffer||run!==voiceRun||!saved.sound)return Promise.resolve();
   return new Promise(resolve=>{
     const src=audio.createBufferSource();src.buffer=buffer;src.connect(audio.destination);
     playing=src;src.onended=()=>{if(playing===src)playing=null;resolve();};src.start();
   });
 }
 function silence(){
   voiceRun++;chain=Promise.resolve();
   if(playing){try{playing.stop();}catch{}playing=null;}

 }
 function blend(to,finish=false){
   if(!saved.sound)return;
   unlockAudio();cancelVoices();
   const run=voiceRun,w=word();
   while(crossed<to){
     const i=crossed++;
     chain=chain.then(async()=>{
       if(run!==voiceRun||!audio||typeof letterSounds==='undefined')return;
       const buffer=await clip(w[i]);
       if(run!==voiceRun)return;
       for(const part of parts)part.guide.setAttribute('stroke',part.i===i?colors[i]:'#a399bc');
       await playBuffer(buffer,run);
       await new Promise(resolve=>setTimeout(resolve,115));
     }).catch(()=>{});
   }
   if(finish)chain=chain.then(()=>{
     if(run!==voiceRun)return;
     for(const part of parts)part.guide.setAttribute('stroke',colors[part.i]);
     if(phase==='repeat'&&independent){art.textContent=deck[index][1];say(w+'.');later(beginWriting,2100);}else if(phase==='repeat')yourTurn();else say(w+'.');
   });
 }
 function labelMic(){
   mic.textContent=local?'🎤':'🗣️';
   mic.setAttribute('aria-label',local?'Check my spoken word':'Record and replay my word on this device');
   mic.setAttribute('aria-pressed','false');
 }
 async function support(){
   let state='unavailable';
   try{
     if(Recognition&&'processLocally' in new Recognition()&&Recognition.available)
       state=await Recognition.available(localOptions);
   }catch{}
   local=state==='available';labelMic();
   pack.hidden=!(state==='downloadable'&&Recognition.install);
   $('speech-support').textContent=local?'On-device word checks are ready.':'Automatic checking unavailable. Use listen-back with a grown-up.';
 }
 pack.onclick=async()=>{
   pack.disabled=true;
   try{await Recognition.install(localOptions);}catch{}
   pack.disabled=false;await support();
 };
 support();
 function stopListening(){
   session++;clearTimeout(cutoff);
   if(listener){try{listener.abort();}catch{}listener=null;}
   if(recorder?.state==='recording')recorder.stop();
   recorder=null;
   if(stream)stream.getTracks().forEach(t=>t.stop());
   stream=null;labelMic();note.hidden=true;
 }
 function quiet(){stopListening();silence();cancelVoices();}
 function message(text){note.hidden=false;note.textContent=text;}
 function feedback(id,text,spoken){
   if(session!==id)return;
   stopListening();message(text);if(spoken)say(spoken);
   if(phase==='repeat')later(beginWriting,text.includes('⭐')?1700:4500);
 }
 function check(id,w){
   try{
     const r=listener=new Recognition();
     if(!('processLocally' in r))throw Error();
     r.processLocally=true;if(r.processLocally!==true)throw Error();
     r.lang='en-US';r.continuous=false;r.interimResults=false;r.maxAlternatives=1;
     r.onresult=e=>{
       const heard=(e.results[0]?.[0]?.transcript||'').toLowerCase().replace(/[^a-z ]/g,'').trim();
       if(id!==session)return;
       learningLab.event('speech',{word:w,matched:heard===w});
       if(heard===w)feedback(id,'⭐ '+w+'!','Yes! '+w+'!');
       else feedback(id,'👂 '+w+' · Try again','Listen. '+w+'. Your turn.');
     };
     r.onerror=e=>{
       if(id!==session)return;
       if(e.error==='not-allowed')feedback(id,'Microphone permission needed.');
       else if(e.error==='no-speech')feedback(id,'👂 Try again','Your turn. '+w+'.');
       else {local=false;feedback(id,'Tap 🗣️ for listen-back.');}
     };
     r.onend=()=>feedback(id,'👂 Try again');
     r.start();
     cutoff=setTimeout(()=>feedback(id,'👂 Try again'),6500);
   }catch{local=false;feedback(id,'Tap 🗣️ for listen-back.');}
 }
 async function replay(id){
   try{
     const input=await navigator.mediaDevices.getUserMedia({audio:true});
     if(id!==session){input.getTracks().forEach(t=>t.stop());return;}
     stream=input;
     const rec=recorder=new MediaRecorder(input),chunks=[];
     rec.ondataavailable=e=>{if(id===session&&e.data.size)chunks.push(e.data);};
     rec.onerror=()=>feedback(id,'Try again with a grown-up.');
     rec.onstop=async()=>{
       input.getTracks().forEach(t=>t.stop());
       if(id!==session)return;
       try{
         const buf=await decode(await new Blob(chunks,{type:rec.mimeType}).arrayBuffer());
         if(id!==session)return;
         unlockAudio();message('👂 Listen back');await playBuffer(buf,voiceRun);
         feedback(id,'Listen together · '+word(),word()+'.');
       }catch{feedback(id,'Playback unavailable on this device.');}
     };
     rec.start();message('🔴 Say it!');cutoff=setTimeout(()=>{if(rec.state==='recording')rec.stop();},3200);
   }catch{feedback(id,'Check microphone permission with a grown-up.');}
 }
 mic.onclick=()=>{
   const busy=mic.getAttribute('aria-pressed')==='true';
   clearTimeout(timer);quiet();if(busy){if(phase==='repeat')later(beginWriting,1800);return;}
   if(!saved.sound){message('Turn sound on first.');return;}
   unlockAudio();mic.setAttribute('aria-pressed','true');mic.textContent='⏹️';
   if(local){message('🎤 Say it!');check(session,word());}
   else if(window.MediaRecorder&&window.navigator?.mediaDevices?.getUserMedia)replay(session);
   else feedback(session,'Read aloud with a grown-up.');
 };
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&dialog.open){quiet();if(phase==='repeat')clearTimeout(timer);}else if(dialog.open&&phase==='repeat')yourTurn();});

 let independent=false;
 $('child-first').checked=!!saved.childFirst;
 $('child-first').onchange=e=>{saved.childFirst=e.target.checked;save();};
 let sliderBand=-1;
 function reset(greet=false){sliderBand=-1;
   independent=!!saved.childFirst&&history.some(r=>r.skill==='trace'&&r.word===word());
   clearPage();scene.hidden=true;
   quiet();crossed=0;mic.hidden=true;
   $('words-next').setAttribute('aria-label','Next word');$('words-next').textContent='➜';
   clearTimeout(timer);round++;route(0);mistake=false;task.hidden=true;pad.hidden=false;pad.style.display='block';slider.hidden=false;
   phase='read';learningLab.event('lesson',{word:word()});parts=[];pad.replaceChildren();
   slider.disabled=false;slider.value=0;slider.style.setProperty('--fill','0%');
   art.textContent='📖';status.textContent='☝️ Slide →';
   pad.setAttribute('aria-label',word());
   node('path',{d:'M20 360 L940 360',stroke:'#98d6bb','stroke-width':5});
   [...word()].forEach((letter,i)=>{
     const shift=320*i-140;
     for(const d of LETTERS[letter.toUpperCase()].lower){
       const attrs={d,transform:'translate('+shift+' 0)',fill:'none','stroke-linecap':'round','stroke-linejoin':'round'};
       const guide=node('path',{...attrs,stroke:'#a399bc','stroke-width':31});
       parts.push({guide,i});
     }
   });

   cue=word()+'.';unlockAudio();if(greet===true)say(personal('Are you ready to have fun?')+' Slide and say the sounds.');else if(turn===0)say('Slide and say the sounds.');
 }
 slider.oninput=()=>{
   if(phase!=='read')return;
   const v=Number(slider.value);const band=Math.min(4,Math.floor(v/25));if(band!==sliderBand){sliderBand=band;learningLab.event('slider',{action:'read-progress',band});}slider.style.setProperty('--fill',v+'%');
   for(const p of parts)p.guide.setAttribute('stroke',v>p.i*32?colors[p.i]:'#a399bc');
   if(mic.getAttribute('aria-pressed')==='true')quiet();
   const count=v>=94?3:v>64?3:v>32?2:v>0?1:0;
   if(count<crossed){silence();crossed=Math.max(0,count-1);}
   if(v<94){if(!independent&&count>crossed)blend(count);return;}
   learningLab.event('blend',{word:word()});phase='repeat';slider.hidden=true;mic.hidden=!saved.sound;
   $('words-next').setAttribute('aria-label','Start writing');$('words-next').textContent='✍️';
   art.textContent=deck[index][1];status.textContent='🗣️ Your turn';
   if(saved.sound&&independent){
     quiet();art.textContent='📖';say('Your turn!');
     later(()=>{art.textContent=deck[index][1];crossed=0;later(beginWriting,11000);blend(3,true);},3000);
   }else if(saved.sound){later(beginWriting,11000);blend(3,true);}else later(beginWriting,2400);
 };
 // The reading card and the main writing board share one lesson.
 let position=0,previous=null;
 const ribbon=$('lesson-word');
 function restore(){
   if(!previous)return;
   document.body.classList.toggle('writing-word',false);
   current=previous.current;letterCase=previous.letterCase;
   setGuide(previous.guideMode);previous=null;render();fitPaper();
 }
 function writeLetter(){
   
   current=word()[position].toUpperCase();letterCase='lower';
   setGuide('pencil');
   ribbon.replaceChildren();
   [...word()].forEach((letter,i)=>{
     const span=document.createElement('span');span.textContent=letter;
     span.className=i===position?'now':i<position?'made':'';
     ribbon.append(span);
   });
   $('lesson-picture').textContent=deck[index][1];
   render();fitPaper();
   silence();
   const id=voiceRun, prompt=position===0?'Write '+word()+'.':'';
   if(!saved.sound||!audio||typeof letterSounds==='undefined'){if(prompt)say(prompt);return;}
   clip(word()[position]).then(buffer=>playBuffer(buffer,id)).catch(()=>{}).then(()=>{
     if(prompt&&id===voiceRun&&phase==='writing'&&!drawing&&!demoRunning&&!finished)say(prompt);
   });
 }
 function beginWriting(){
   if(phase!=='repeat'||!dialog.open||document.hidden||$('settings-dialog').open)return;
   clearTimeout(timer);quiet();phase='writing';position=0;learningLab.event('navigation',{action:'begin-writing',word:word()});
   previous={current,letterCase,guideMode};
   stopTargetPractice();adventure=null;refreshAdventure();randomMode=false;updateRandomUI();
   document.body.classList.toggle('writing-word',true);
   dialog.close();writeLetter();
 }
 function leaveBoard(){
   learningLab.event('navigation',{action:'lesson-exit',word:word(),position});phase='idle';silence();clearTimeout(celebrationTimer);pauseForDialog();restore();
 }
 $('lesson-exit').onclick=leaveBoard;
 $('lesson-listen').onclick=()=>{unlockAudio();say(word()+'. '+spokenLetter(current)+'.');};
 window.wordWriting={
   active(){return phase==='writing';},
   context(){return {phase:phase||'idle',word:phase&&phase!=='idle'?word():null};},
   pauseForParent(){if(dialog.open)quiet();else if(phase==='writing')silence();},
   resumeFromParent(){if(dialog.open&&phase==='repeat'&&!timer)later(beginWriting,3200);},
   finished(){
     if(phase!=='writing')return false;
     if(position<word().length-1){position++;chime();writeLetter();}
     else{
       phase='done';restore();dialog.showModal();mistake=false;record('trace');reward();
     }
     return true;
   },
   assist(){
     if(phase!=='writing')return false;
     openNextPencilAttempt();return true;
   }
 };
 function yourTurn(){
   if(phase!=='repeat'||!dialog.open)return;
   const token=round;
   const wait=()=>{if(token===round&&phase==='repeat'&&mic.getAttribute('aria-pressed')!=='true')later(beginWriting,3200);};
   if(!say(word()+'. Your turn!',wait,wait))wait();
 }
 function openLesson(greet=false){
   if(drawing||dialog.open)return;
   pauseForDialog();
   const match=deck.findIndex(([w])=>w.startsWith(current.toLowerCase()));
   if(greet===true){
     // Resume at a new word, then revisit the least recently practiced one.
     const last=deck.map(([w])=>history.map(r=>r.skill==='trace'?r.word:'').lastIndexOf(w));
     index=last.indexOf(Math.min(...last));
   }else if(match>=0)index=match;
   cursor=index;turn=0;dialog.showModal();reset(greet);
 }
 $('words-open').onclick=openLesson;
 window.beginReadingLesson=()=>openLesson(true);
 $('words-close').onclick=()=>dialog.close();
 dialog.onclose=()=>{
   if(phase==='writing'||dialog.open)return;
   clearPage();
   phase='idle';quiet();clearTimeout(timer);round++;
 };
 $('words-hear').onclick=()=>{
   if(phase==='repeat')later(beginWriting,11000);quiet();unlockAudio();
   if(phase==='reward'){revisitPage();speak(scenes[index][1]);return;}
   if(phase==='read'||phase==='repeat'){crossed=0;blend(3,true);}
   else speak(cue);
 };
 $('words-repeat').onclick=reset;
 $('words-next').onclick=()=>phase==='repeat'?beginWriting():advanceWord();
})();
