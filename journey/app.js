'use strict';
const app=document.querySelector('#app'), soundButton=document.querySelector('#sound');
const key='harbor-journal-v1';
const fresh=()=>({queue:cards.map((_,i)=>i),pos:0,review:false,needs:[],first:[],picked:[],assisted:false,checked:false,order:[],sound:false,started:false});
let s=fresh(), screen='home', context;
try {
  const old=JSON.parse(localStorage.getItem(key));
  if(old && ['queue','needs','first','picked','order'].every(k=>Array.isArray(old[k])) && old.queue.every(i=>Number.isInteger(i)&&cards[i]) && Number.isInteger(old.pos)&&old.pos>=0&&old.pos<=old.queue.length) s={...s,...old};
} catch {}
function save(){try{localStorage.setItem(key,JSON.stringify(s))}catch{}}
function shuffle(values){const a=[...values];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function stopSpeech(){window.speechSynthesis?.cancel()}
function speak(line){if(!s.sound||!window.speechSynthesis)return;stopSpeech();const u=new SpeechSynthesisUtterance(line);u.lang='en-US';u.rate=.88;window.speechSynthesis.speak(u)}
function tone(kind){
 if(!s.sound)return;
 try{const AC=window.AudioContext||window.webkitAudioContext;context ||= new AC();context.resume().catch(()=>{});
 const notes=kind==='rattle'?[170,220,160,230]:kind==='bell'?[680,510]:[440,554,660];
 notes.forEach((freq,i)=>{const o=context.createOscillator(),g=context.createGain(),t=context.currentTime+i*(kind==='rattle'?.065:.13);
 o.type=kind==='rattle'?'triangle':'sine';o.frequency.value=freq;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.10,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+(kind==='rattle'?.045:.26));o.connect(g);g.connect(context.destination);o.start(t);o.stop(t+.3)})}catch{}
}
function soundLabel(){soundButton.textContent=s.sound?'♪ Sound on':'♪ Sound off';soundButton.setAttribute('aria-pressed',s.sound)}
soundButton.onclick=()=>{s.sound=!s.sound;s.sound?tone('bell'):stopSpeech();save();soundLabel()};
function btn(id,label,cls=''){return '<button id="'+id+'" class="'+cls+'">'+label+'</button>'}
function on(id,fn){document.getElementById(id)?.addEventListener('click',fn)}
function focusTitle(){const el=app.querySelector('h1,h2');el?.setAttribute('tabindex','-1');el?.focus({preventScroll:true});window.scrollTo(0,0)}
function home(){
 screen='home';stopSpeech();
 app.innerHTML='<section class="hero"><div><div class="eyebrow">Explorer field journal · 1609–1647</div><h1>Journey Through New Netherland</h1><p>Step ashore on Manhattan. Follow a beaver fur, listen for the night watch, and figure out what a historian can prove.</p>'+'<p><a class="advanced" href="historian.html">Level 2 · Historian challenge →</a></p>'+btn('start',s.started?(s.pos===s.queue.length?'Open my results':'Continue my journey'):'Start my journey →','primary')+'</div><figure><img src="harbor.jpg" alt="An engraving shows sailing ships on the water facing the waterfront buildings of New Amsterdam."><figcaption>New Amsterdam about 1650. Detail from a 1906 engraving. <a href="https://www.loc.gov/resource/pga.12825/">Library of Congress</a></figcaption></figure></section><h2>Your five stops</h2><p class="muted">18 challenges. Take a break after any stop.</p><div class="route">'+stops.map(([name,icon,topic],i)=>'<div class="stop"><span aria-hidden="true">'+icon+'</span><small>Stop '+(i+1)+'</small><b>'+name+'</b><small>'+topic+'</small></div>').join('')+'</div>';
 on('start',()=>{s.started=true;save();play();focusTitle()})
}
const scenes=[
 ['🏘️ ⊂ 🗺️','Picture a town inside a colony.'],
 ['🦫 → ⛵ → 🎩','Fur travels across the ocean to hat makers.'],
 ['📜 🔍','Inspect the record. Who wrote it?'],
 ['🪣 → 🔥','Full buckets go toward the fire. Empty ones come back.'],
 ['👀 → 🤝 → 🌱','Watch someone plant, then help with the next row.']
];
function play(){
 if(s.pos>=s.queue.length){results();return}
 screen='play';const id=s.queue[s.pos],c=cards[id],st=stops[c.stop],title=s.review?c.revisit:c.prompt;
 if(!s.order.length){s.order=shuffle(c.answers.map((_,i)=>i));save()}
 const correct=s.picked.length===c.count&&s.picked.every((v,i)=>c.order?v===i:v<c.count);
 const hint=s.assisted&&!s.checked?'<p class="feedback">Clue · '+c.hint+'</p>':'';
 const mode=c.order?'Tap each step in order. Tap a chosen step to remove it.':c.count>1?'Choose '+c.count+' answers.':'Choose one answer.';
 const [pic,caption]=scenes[c.stop];
 const feedback=s.checked?'<section class="feedback" tabindex="-1" id="feedback"><b>'+(correct?'You’ve got it!':'Here’s how it worked')+'</b><p>'+c.lesson+'</p>'+(!correct?'<p><strong>Answer</strong> · '+c.answers.slice(0,c.count).join(c.order?' → ':' · ')+'</p>':'')+'<p><strong>Say it from memory</strong><br>'+c.recall+'</p></section><details><summary>Picture this stop</summary><span class="picture" aria-hidden="true">'+pic+'</span><p>'+caption+'</p></details>':'';
 app.innerHTML='<div class="top">'+btn('home','← Journal')+'<b>'+(s.review?'Memory replay':'Your journey')+' · '+(s.pos+1)+' / '+s.queue.length+'</b></div><progress aria-label="Questions finished" value="'+s.pos+'" max="'+s.queue.length+'"></progress><section class="panel"><div class="eyebrow">'+st[1]+' &nbsp;Stop '+(c.stop+1)+' · '+st[0]+'</div><h2>'+title+'</h2><p class="muted">'+mode+'</p><div class="choices">'+s.order.map(v=>{const n=s.picked.indexOf(v);return '<button class="choice" data-answer="'+v+'" aria-pressed="'+(n>=0)+'" '+(s.checked?'disabled':'')+'>'+(n>=0?(c.order?(n+1)+'. ':'✓ '):'')+c.answers[v]+'</button>'}).join('')+'</div>'+hint+feedback+'<div class="actions">'+(s.checked?btn('next',s.pos+1===s.queue.length?'See results →':'Next challenge →','primary'):btn('check','Check answer','primary')+btn('hint','Give me a clue'))+(window.speechSynthesis?btn('read','Read aloud'):'')+(s.checked&&(id===13||id===11)?btn('effect',id===13?'Hear the rattle':'Hear the bell'):'')+'</div></section>';
 const check=document.getElementById('check');if(check)check.disabled=s.picked.length!==c.count;
 app.querySelectorAll('.choice').forEach(b=>b.onclick=()=>{const v=Number(b.dataset.answer);if(c.count===1)s.picked=[v];else if(s.picked.includes(v))s.picked=s.picked.filter(i=>i!==v);else if(s.picked.length<c.count)s.picked.push(v);save();play();app.querySelector('[data-answer="'+v+'"]').focus({preventScroll:true})});
 on('home',()=>{home();focusTitle()});on('hint',()=>{s.assisted=true;save();play();speak(c.hint)});
 on('read',()=>{s.sound=true;save();soundLabel();speak(s.checked?c.lesson+' '+c.recall:title+' '+mode+' '+s.order.map(i=>c.answers[i]).join('. ')+(s.assisted?'. '+c.hint:''))});
 on('effect',()=>{s.sound=true;save();soundLabel();stopSpeech();tone(id===13?'rattle':'bell')});
 on('check',()=>{stopSpeech();s.checked=true;if(!s.review&&correct&&!s.assisted)s.first.push(id);
 if(correct&&!s.assisted)s.needs=s.needs.filter(i=>i!==id);else if(!s.needs.includes(id))s.needs.push(id);
 save();if(correct)tone('success');play();document.querySelector('#feedback').focus()});
 on('next',()=>{stopSpeech();s.pos++;resetCard();save();play();focusTitle()})
}
function resetCard(){s.checked=false;s.assisted=false;s.picked=[];s.order=[]}
function results(){
 screen='results';app.innerHTML='<div class="top">'+btn('home','← Journal')+'</div><section class="panel"><div class="eyebrow">Explorer’s log</div><h1>Journey complete</h1><p>You answered <b>'+s.first.length+' of '+cards.length+'</b> on your first try without a clue.</p><p>'+(s.needs.length?s.needs.length+' challenges are ready for another try. You’ll meet the same ideas in different words.':'You’ve recalled every challenge without a clue. Try telling someone how a fur from North America could become a hat in Europe.')+'</p><div class="actions">'+(s.needs.length?btn('review','Practice missed facts','primary'):'')+btn('restart','Start a fresh journey')+'<a class="advanced" href="historian.html">Try the historian challenge →</a>'+'</div></section><h2>Your first journey</h2><div class="route">'+stops.map(([name,icon],i)=>'<div class="stop"><span>'+icon+'</span><b>'+name+'</b>'+s.first.filter(id=>cards[id].stop===i).length+' / '+cards.filter(c=>c.stop===i).length+' unaided</div>').join('')+'</div>';
 on('home',()=>{home();focusTitle()});on('review',()=>{s.queue=shuffle(s.needs);s.pos=0;s.review=true;resetCard();save();play();focusTitle()});on('restart',()=>{s={...fresh(),sound:s.sound,started:true};save();play();focusTitle()})
}
soundLabel();home();
