'use strict';
const field = document.getElementById('field');
const trail = 'https://www.nps.gov/afbg/planyourvisit/african-american-freedom-trail.htm';
const places = [
  {name:'Bowling Green', address:'Bowling Green, Manhattan', source:'https://www.nps.gov/places/bowling-green.htm', story:'Stand at the foot of Broadway. Today you see a park. In Dutch times, the open space here hosted meetings and a cattle market. Imagine a farmer leading a cow here to trade. The road leading north gave people a way to bring goods to market.'},
  {name:'One Bowling Green', address:'1 Bowling Green, Manhattan', source:trail, story:'Look across to the National Museum of the American Indian. Fort Amsterdam once stood on this site. Enslaved Africans helped build the fort. They were forced to work. Remembering who did the building tells us more than remembering only the governor’s name.'},
  {name:'Broadway', address:'Broadway and Bowling Green, Manhattan', source:trail, story:'Follow Broadway north in your imagination. Before there was a Dutch town, Native people used a trail here. Under Dutch rule, enslaved African workers widened the route. One road holds the histories of several communities.'},
  {name:'Wall Street', address:'Wall Street and Broadway, Manhattan', source:trail, story:'At the corner of Broadway and Wall Street, picture a wooden wall crossing Manhattan. Enslaved Africans built it in 1653. It stretched between the Hudson River and the East River. A street name still gives us a clue to the wall’s location.'}
];
// Self-comparison lets a child express an explanation in their own words.
const cases = [
 ['Name the Dutch town on Manhattan AND the larger colony it belonged to.','New Amsterdam was the town. New Netherland was the colony.',['Name the town','Name the larger colony']],
 ['A farmer leads a cow to an open space near the foot of Broadway. Which present-day park is it, and why would the farmer go there?','Bowling Green was a cattle market. The farmer could bring a cow there to buy, sell or trade.',['Bowling Green','Trading cattle']],
 ['You are a Dutch merchant. Why could the price of hats across the ocean affect which goods you wanted here?','Hat makers in Europe wanted beaver fur. A merchant could trade for furs here and sell them across the ocean to earn money.',['Connect hats to beaver fur','Explain how selling fur could earn money']],
 ['A visitor at One Bowling Green wants to know what stood there and who helped build it. Write the two missing pieces of the museum label.','Fort Amsterdam stood there. Enslaved Africans helped build it under forced labor.',['Name Fort Amsterdam','Identify enslaved African workers']],
 ['You hear this signal after sunset. What should the tavern keeper do, and whose town rules explain why?','Close the tavern after the evening bell. Peter Stuyvesant made the rule.',['Close the tavern','Name Stuyvesant'],'bell'],
 ['Tell Broadway’s story in two steps. Who used the route first? Who widened it under Dutch rule?','Native people used the trail first. Enslaved African workers later widened it.',['Native people used the trail','Enslaved Africans widened it']],
 ['Arrange these events from memory and add the year of each: Minuit becomes governor, Hudson explores the river, the company forms.','1609 — Henry Hudson explores the river. 1621 — the Dutch West India Company forms. 1626 — Peter Minuit becomes governor.',['River voyage in 1609','Company in 1621','Minuit in 1626']],
 ['A wooden wall once crossed Manhattan. Which street remembers it, and which two rivers did the wall reach?','Wall Street marks its route. The wall reached from the Hudson River to the East River.',['Wall Street','Hudson River','East River']],
 ['A classmate says the 1626 Dutch record proves everyone understood the Manhattan agreement the same way. What does the record tell us, and what is still unknown?','Dutch records describe goods exchanged for Manhattan. They give the Dutch account. We do not know from that record how Native people understood the agreement.',['Describe the exchange in the Dutch account','Identify the missing Native perspective']],
 ['A night patrol makes this sound and calls “Brand!” What is happening? How is this different from a fire warden’s job?','A rattle watch member is calling for help with a fire. A fire warden checked chimneys and fire rules to help prevent fires.',['Rattle watch raises the alarm','Fire wardens inspect and prevent'],'rattle'],
 ['Imagine a bucket has just been emptied near a fire. Where does it go next? Explain why the neighbors need buckets moving in two directions.','The empty bucket goes back to the water supply. Full buckets move toward the fire while empty ones return to be refilled.',['Empty buckets return for refilling','Full buckets go toward the fire'],'water'],
 ['How could trade connect Native and Dutch communities at first, while expanding Dutch farms later pulled communities apart? Give an example of each.','Native traders exchanged furs for goods such as pots or cloth. As settlers built farms on Native homelands, Native communities lost control over land they used.',['Give a two-sided trade example','Explain loss of control over land']],
 ['Stuyvesant became governor in 1647. The wall went up in 1653. How many years later was that, and whose work should a sign at the wall remember?','Six years later. The sign should remember the enslaved Africans who built the wall.',['Six years','Enslaved African builders']],
 ['You can take a friend to just one stop: Bowling Green, Broadway or Wall Street. Write a two-sentence tour that connects something visible today to two facts about its past.','One possible tour: “This is Wall Street. In 1653 enslaved Africans built a wooden wall here between the Hudson and East rivers.” A different stop can work just as well.',['Name a real place','Give two accurate facts about that place']]
];
const sounds = {
 bell:['Evening signal','Two deep rings fade away.'],
 rattle:['Night signal','A short burst of dry wooden clicks repeats.'],
 water:['Water clue','Water splashes, pauses, then splashes again.']
};
const key='harbor-historian-v1';
const fresh=()=>({phase:'notes',queue:cases.map((_,i)=>i),pos:0,draft:'',revealed:false,miss:[],replay:false});
let state=fresh(), audio;
try {const prev=JSON.parse(localStorage.getItem(key));if(prev && ['notes','quiz','done'].includes(prev.phase)&&Array.isArray(prev.queue)&&prev.queue.every(i=>Number.isInteger(i)&&cases[i])&&Array.isArray(prev.miss)&&Number.isInteger(prev.pos)&&prev.pos>=0&&(prev.phase!=='quiz'||prev.pos<prev.queue.length))state=prev;} catch {}
function save(){try{localStorage.setItem(key,JSON.stringify(state))}catch{}}
function quiet(){window.speechSynthesis?.cancel();if(audio){audio.pause();audio=null}}
function narrate(text){quiet();if(!window.speechSynthesis)return;const line=new SpeechSynthesisUtterance(text);line.lang='en-US';line.rate=.88;window.speechSynthesis.speak(line)}
function by(id){return document.getElementById(id)}
function click(id,fn){by(id)?.addEventListener('click',fn)}
function readButton(){return window.speechSynthesis?'<button id="read">Read aloud</button>':''}
function paint(){quiet();save();if(state.phase==='notes')notes();else if(state.phase==='done')done();else quiz();const title=field.querySelector('h1,h2');title.tabIndex=-1;title.focus({preventScroll:true});window.scrollTo(0,0)}
function notes(){
 field.innerHTML='<div class="top eyebrow">Level 2 · Lower Manhattan</div><h1>Historian challenge</h1><p>Visit four places in your field notes. Then close the notes and solve 14 cases from memory. You can use short phrases.</p>'+places.map((p,i)=>'<article class="panel"><span class="eyebrow">Field stop '+(i+1)+'</span><h2>'+p.name+'</h2><p>'+p.story+'</p><div class="actions">'+(window.speechSynthesis?'<button data-stop="'+i+'">Hear this stop</button>':'')+'<a href="https://maps.apple.com/?q='+encodeURIComponent(p.address)+'" target="_blank" rel="noopener">See on map</a><a href="'+p.source+'" target="_blank" rel="noopener">Park Service history</a></div></article>').join('')+'<button class="primary" id="begin">Close notes &amp; test my memory →</button>';
 field.querySelectorAll('[data-stop]').forEach(b=>b.onclick=()=>narrate(places[b.dataset.stop].story));
 click('begin',()=>{state.phase='quiz';paint()})
}
function quiz(){
 const [prompt,example,ideas,cue]=cases[state.queue[state.pos]];
 const media=cue?'<div class="actions"><button id="listen">♫ Play sound clue</button><button id="stop">Stop sound</button></div><details><summary>Read the sound clue</summary>'+sounds[cue][1]+'</details><span role="status" id="audioStatus"></span>':'';
 field.innerHTML='<div class="top eyebrow">'+(state.replay?'Memory replay':'Closed-note field test')+' · Case '+(state.pos+1)+' of '+state.queue.length+'</div><section class="panel"><h2>'+prompt+'</h2>'+media+(state.revealed?'<p><b>Your answer</b></p><blockquote id="mine"></blockquote><section class="feedback"><b>Historian’s example</b><p>'+example+'</p><strong>Check your ideas</strong><ul>'+ideas.map(t=>'<li>'+t+'</li>').join('')+'</ul></section><p>Different words count. Did you include every idea before you looked?</p><div class="actions"><button class="primary" id="yes">I included every idea</button><button id="again">Practice this again</button>'+readButton()+'</div>':'<label for="answer">Your answer from memory</label><textarea id="answer" maxlength="1200" placeholder="Write what you remember…"></textarea><div class="actions"><button class="primary" id="compare">Compare my answer</button><button id="skip">Teach me this one</button>'+readButton()+'</div>')+'</section>';
 click('read',()=>narrate(state.revealed?example:prompt));click('listen',()=>{quiet();audio=new Audio('sounds/'+cue+'.mp3');audio.play().catch(()=>{by('audioStatus').textContent=sounds[cue][1]})});click('stop',quiet);
 if(state.revealed){by('mine').textContent=state.draft||'I asked to learn this one.';by('yes').disabled=!state.draft.trim();click('yes',()=>advance(true));click('again',()=>advance(false));return}
 const input=by('answer');input.value=state.draft;by('compare').disabled=!input.value.trim();
 input.oninput=()=>{state.draft=input.value;by('compare').disabled=!input.value.trim();save()};
 click('compare',()=>{state.revealed=true;paint()});click('skip',()=>{state.draft='';state.revealed=true;paint()})
}
function advance(recalled){
 const id=state.queue[state.pos];state.miss=state.miss.filter(i=>i!==id);if(!recalled)state.miss.push(id);
 state.pos++;state.draft='';state.revealed=false;if(state.pos===state.queue.length)state.phase='done';paint()
}
function done(){
 field.innerHTML='<section class="panel"><div class="eyebrow">Historian’s notebook</div><h1>Field test complete</h1><p>You marked '+(cases.length-state.miss.length)+' of '+cases.length+' cases as recalled in your own words.</p><div class="actions">'+(state.miss.length?'<button class="primary" id="replay">Retry '+state.miss.length+' memory cases</button>':'')+'<button id="fresh">Return to field notes</button></div></section>';
 click('fresh',()=>{state=fresh();paint()});click('replay',()=>{state.queue=[...state.miss];state.pos=0;state.replay=true;state.phase='quiz';paint()})
}
window.addEventListener('pagehide',quiet);
paint();
