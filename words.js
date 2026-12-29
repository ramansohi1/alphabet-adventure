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
 function reset(){
   phase='read';owner=null;parts=[];pad.replaceChildren();
   slider.disabled=false;slider.value=0;slider.style.setProperty('--fill','0%');
   $('words-art').textContent=deck[index][1];status.textContent='☝️ Slide →';
   pad.setAttribute('aria-label',word());
   node('path',{d:'M20 360 L940',stroke:'#98d6bb','stroke-width':5});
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
   unlockAudio();say('Slide to read. '+word()+'.');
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
   if(v<94)return;
   phase='trace';slider.value=100;slider.disabled=true;slider.style.setProperty('--fill','100%');
   for(const p of parts){p.guide.setAttribute('stroke','#ded9f2');p.guide.setAttribute('stroke-width',45);}
   step=offset=0;mark();status.textContent='✏️ Trace';unlockAudio();say(word()+'. Follow the gold dot.');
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
     phase='done';marker.setAttribute('visibility','hidden');status.textContent='⭐ '+word()+' ⭐';say(word()+'!');chime('letter');
     if(saved.animations&&$('words-art').animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
       $('words-art').animate([{transform:'scale(1)'},{transform:'scale(1.3) rotate(10deg)'},{transform:'scale(1)'}],450);
   }else{mark();if(parts[step].i!==part.i)chime();}
 }
 pad.onpointerdown=e=>{
   if(phase!=='trace'||owner!==null||e.button!==0)return;
   const pos=new DOMPoint(e.clientX,e.clientY).matrixTransform(pad.getScreenCTM().inverse());
   const target=point(parts[step],offset);
   if(Math.hypot(pos.x-target.x,pos.y-target.y)>78)return;
   owner=e.pointerId;pad.setPointerCapture(owner);
 };
 pad.onpointermove=move;
 pad.onpointerup=e=>{move(e);if(owner===e.pointerId)owner=null;};
 pad.onpointercancel=pad.onlostpointercapture=e=>{if(owner===e.pointerId)owner=null;};
 $('words-open').onclick=()=>{
   if(drawing)return;
   pauseForDialog();const match=deck.findIndex(([w])=>w.startsWith(current.toLowerCase()));
   if(match>=0)index=match;
   dialog.showModal();reset();
 };
 $('words-close').onclick=()=>dialog.close();
 dialog.onclose=()=>{owner=null;cancelVoices();};
 $('words-hear').onclick=()=>{unlockAudio();say(word()+'.');};
 $('words-repeat').onclick=reset;
 $('words-next').onclick=()=>{index=(index+1)%deck.length;reset();};
})();
