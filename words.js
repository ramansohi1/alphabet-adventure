// A separate guided game. Word practice never changes handwriting scores.
(()=>{
 const deck=[['cat','🐱'],['sun','☀️'],['dog','🐶'],['hat','🎩'],['map','🗺️'],['cup','☕'],['bed','🛏️'],['fox','🦊'],['bus','🚌'],['hen','🐔'],['rat','🐀'],['pot','🍲']];
 const dialog=$('words'),pad=$('words-pad'),slider=$('words-slide'),status=$('words-status');
 const colors=['#7252c0','#bc317c','#007969'];
 let index=0,parts=[],step=0,offset=0,owner=null,marker,phase;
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
   const rows=JSON.parse(localStorage.getItem(key));
   if(Array.isArray(rows))history=rows.filter(r=>r&&deck.some(d=>d[0]===r.word)&&['trace','build','sound','story'].includes(r.skill)&&typeof r.first==='boolean').slice(-240);
 }catch{}
 function report(){
   const box=$('reading-report');box.replaceChildren();
   const line=text=>{const el=document.createElement('p');el.textContent=text;box.append(el);};
   line('📖 Word practice · last 240 completed activities');
   line('Guided words traced: '+history.filter(r=>r.skill==='trace').length);
   for(const [skill,label] of [['build','Missing vowel'],['sound','First sound'],['story','Story picture']]){
     const rows=history.filter(r=>r.skill===skill), hits=rows.filter(r=>r.first).length;
     line(label+' · '+hits+' / '+rows.length+' on first choice');
     if(rows.length){const bar=document.createElement('progress');bar.max=rows.length;bar.value=hits;bar.setAttribute('aria-label',label);box.append(bar);}
   }
   const review=deck.filter(([w])=>needs(w)).map(d=>d[0]);
   line(review.length?'Revisit: '+review.join(', '):'No words flagged for review.');
   line('First choices can include listening help. These activities do not score pronunciation or independent reading. Slide together and say each sound, then blend the word.');
 }
 function needs(w){
   return ['build','sound','story'].some(skill=>history.filter(r=>r.word===w&&r.skill===skill).at(-1)?.first===false);
 }
 function record(skill){
   history.push({word:word(),skill,first:!mistake});history=history.slice(-240);
   try{localStorage.setItem(key,JSON.stringify(history));}catch{}
   report();
 }
 report();
 $('clear-reading').addEventListener('click',()=>{
   if(confirm('Clear word practice results?')){history=[];try{localStorage.setItem(key,'[]');}catch{}report();}
 });
 function route(n){
   $('word-route').textContent=['📖','✏️','🧩','👂','📚'].map((icon,i)=>i<n?'⭐':icon).join('   ');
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
   timer=setTimeout(()=>{if(token===round&&dialog.open)fn();},ms);
 }
 function tile(text,label,click,parent=tiles){
   const b=document.createElement('button');b.textContent=text;b.setAttribute('aria-label',label);b.onclick=click;parent.append(b);return b;
 }
 function screen(name,n){
   quiet();mic.hidden=name!=="reward";phase=name;route(n);owner=null;mistake=false;task.hidden=false;pad.hidden=true;slider.hidden=true;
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
       unlockAudio();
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
   ask('build',[vowel,others[index%4],others[(index+1)%4]].map(v=>[v,v]),vowel,'Fill the gap. '+word()+'.',sound);
 }
 function sound(){
   screen('sound',3);art.textContent='👂';
   const initial=word()[0],alternatives=[...'mfsbp'].filter(l=>l!==initial);
   clue.textContent=saved.sound?deck[index][1]:word();
   ask('sound',[initial,alternatives[0],alternatives[1]].map(l=>[l,l]),initial,
     anchors[index]+'. '+word()+'. Which letter starts '+word()+'?',story);
 }
 function story(){
   screen('story',4);art.textContent='📚';
   const [a,b,q]=stories[index];
   for(const sentence of [a,b]){
     const row=document.createElement('div');clue.append(row);
     for(const w of sentence.split(' '))tile(w,w,()=>{unlockAudio();say(w);},row);
   }
   const options=[index,(index+1)%deck.length,(index+5)%deck.length].map(i=>[deck[i][1],deck[i][0]]);
   ask('story',options,deck[index][1],a+' '+b+' '+q,reward);
 }
 function reward(){
   screen('reward',5);art.textContent=deck[index][1];clue.textContent=word();status.textContent='🌟';
   tile('✏️','Write the middle letter in Pencil mode',()=>{
     dialog.close();stopTargetPractice();adventure=null;refreshAdventure();randomMode=false;updateRandomUI();
     letterCase='lower';current=word()[1].toUpperCase();setGuide('pencil');render();describe();
   });
   
   speak('You made '+word()+'!');chime('letter');
 }
 function advanceWord(){
   const upcoming=deck.map((_,i)=>(cursor+i+1)%deck.length);
   const review=upcoming.find(i=>i!==index&&needs(deck[i][0]));
   turn++;
   if(saved.adaptive&&review!==undefined&&turn%3===0)index=review;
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
   if(phase==='trace')for(const part of parts)part.guide.setAttribute('stroke','#ded9f2');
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
       for(const part of parts)part.guide.setAttribute('stroke',part.i===i?colors[i]:phase==='trace'?'#ded9f2':'#a399bc');
       await playBuffer(buffer,run);
       await new Promise(resolve=>setTimeout(resolve,115));
     }).catch(()=>{});
   }
   if(finish)chain=chain.then(()=>{
     if(run!==voiceRun)return;
     for(const part of parts)part.guide.setAttribute('stroke',phase==='trace'?'#ded9f2':colors[part.i]);
     say(w+'.'+(phase==='trace'?' Follow the gold dot.':''));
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
 }
 function check(id,w){
   try{
     const r=listener=new Recognition();
     if(!('processLocally' in r))throw Error();
     r.processLocally=true;if(r.processLocally!==true)throw Error();
     r.lang='en-US';r.continuous=false;r.interimResults=false;r.maxAlternatives=1;
     r.onresult=e=>{
       const heard=(e.results[0]?.[0]?.transcript||'').toLowerCase().replace(/[^a-z ]/g,'').trim();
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
   quiet();if(busy)return;
   if(!saved.sound){message('Turn sound on first.');return;}
   unlockAudio();mic.setAttribute('aria-pressed','true');mic.textContent='⏹️';
   if(local){message('🎤 Say it!');check(session,word());}
   else if(window.MediaRecorder&&window.navigator?.mediaDevices?.getUserMedia)replay(session);
   else feedback(session,'Read aloud with a grown-up.');
 };
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&dialog.open)quiet();});

 function reset(){
   quiet();crossed=0;mic.hidden=false;
   clearTimeout(timer);round++;route(0);mistake=false;task.hidden=true;pad.hidden=false;pad.style.display='block';slider.hidden=false;
   phase='read';owner=null;parts=[];pad.replaceChildren();
   slider.disabled=false;slider.value=0;slider.style.setProperty('--fill','0%');
   art.textContent='📖';status.textContent='☝️ Slide →';
   pad.setAttribute('aria-label',word());
   node('path',{d:'M20 360 L940 360',stroke:'#98d6bb','stroke-width':5});
   [...word()].forEach((letter,i)=>{
     const shift=320*i-140;
     for(const d of LETTERS[letter.toUpperCase()].lower){
       const attrs={d,transform:'translate('+shift+' 0)',fill:'none','stroke-linecap':'round','stroke-linejoin':'round'};
       const guide=node('path',{...attrs,stroke:'#a399bc','stroke-width':31});
       const length=guide.getTotalLength();
       const ink=node('path',{...attrs,stroke:colors[i],'stroke-width':32,'stroke-dasharray':length,'stroke-dashoffset':length});
       parts.push({guide,ink,length,shift,i});
     }
   });
   marker=node('circle',{r:31,fill:'#ffbb34',stroke:'#532976','stroke-width':8,visibility:'hidden'});
   cue=word()+'.';unlockAudio();say('Slide and say the sounds.');
 }
 function point(part,n){
   const p=part.guide.getPointAtLength(n);return {x:p.x+part.shift,y:p.y};
 }
 function mark(){
   const p=point(parts[step],offset);
   marker.setAttribute('cx',p.x);marker.setAttribute('cy',p.y);marker.setAttribute('visibility','visible');
 }
 slider.oninput=()=>{
   if(phase!=='read')return;
   const v=Number(slider.value);slider.style.setProperty('--fill',v+'%');
   for(const p of parts)p.guide.setAttribute('stroke',v>p.i*32?colors[p.i]:'#a399bc');
   if(mic.getAttribute('aria-pressed')==='true')quiet();
   const count=v>=94?3:v>64?3:v>32?2:v>0?1:0;
   if(count<crossed){silence();crossed=Math.max(0,count-1);}
   if(v<94){if(count>crossed)blend(count);return;}
   phase='trace';slider.value=100;slider.disabled=true;slider.style.setProperty('--fill','100%');
   for(const p of parts){p.guide.setAttribute('stroke','#ded9f2');p.guide.setAttribute('stroke-width',45);}
   route(1);art.textContent=deck[index][1];step=offset=0;mark();status.textContent='✏️ Trace';cue=word()+'. Follow the gold dot.';blend(3,true);
 };
 function move(e){
   if(phase!=='trace'||e.pointerId!==owner)return;
   const pt=new DOMPoint(e.clientX,e.clientY);
   const pos=pt.matrixTransform(pad.getScreenCTM().inverse()),part=parts[step];
   const dist=n=>{const p=point(part,n);return Math.hypot(pos.x-p.x,pos.y-p.y);};
   let best=offset,error=dist(offset);
   if(error>135)return;
   for(let n=offset+3;n<=Math.min(offset+108,part.length);n+=3){
     const d=dist(n);if(d<error){best=n;error=d;}
   }
   if(error>57||best===offset)return;
   offset=best;part.ink.setAttribute('stroke-dashoffset',part.length-offset);
   if(offset+16<part.length){mark();return;}
   part.ink.setAttribute('stroke-dashoffset',0);step++;offset=0;owner=null;
   if(step===parts.length){
     quiet();mic.hidden=true;phase='done';record('trace');later(build,950);marker.setAttribute('visibility','hidden');status.textContent='⭐ '+word()+' ⭐';say(word()+'!');chime('letter');
     if(saved.animations&&$('words-art').animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
       $('words-art').animate([{transform:'scale(1)'},{transform:'scale(1.3) rotate(10deg)'},{transform:'scale(1)'}],450);
   }else{mark();if(parts[step].i!==part.i)chime();}
 }
 pad.onpointerdown=e=>{
   if(phase!=='trace'||owner!==null||e.button!==0)return;
   const pos=new DOMPoint(e.clientX,e.clientY).matrixTransform(pad.getScreenCTM().inverse());
   const target=point(parts[step],offset);
   if(Math.hypot(pos.x-target.x,pos.y-target.y)>78)return;
   if(mic.getAttribute('aria-pressed')==='true')quiet();
   owner=e.pointerId;pad.setPointerCapture(owner);
 };
 pad.onpointermove=move;
 pad.onpointerup=e=>{move(e);if(owner===e.pointerId)owner=null;};
 pad.onpointercancel=pad.onlostpointercapture=e=>{if(owner===e.pointerId)owner=null;};
 $('words-open').onclick=()=>{
   if(drawing)return;
   pauseForDialog();const match=deck.findIndex(([w])=>w.startsWith(current.toLowerCase()));
   if(match>=0)index=match;
   cursor=index;turn=0;dialog.showModal();reset();
 };
 $('words-close').onclick=()=>dialog.close();
 dialog.onclose=()=>{quiet();clearTimeout(timer);round++;owner=null;cancelVoices();};
 $('words-hear').onclick=()=>{
   quiet();unlockAudio();
   if(phase==='read'||phase==='trace'||phase==='reward'){crossed=0;blend(3,true);}
   else speak(cue);
 };
 $('words-repeat').onclick=reset;
 $('words-next').onclick=advanceWord;
})();
