// Speak letter names explicitly so engines do not treat A as an article or I as a word.
const LETTER_NAMES={A:'A',B:'Bee',C:'See',D:'Dee',E:'Ee',F:'Eff',G:'Jee',H:'Aitch',I:'Eye',J:'Jay',K:'Kay',L:'Ell',M:'Em',N:'En',O:'Oh',P:'Pee',Q:'Cue',R:'Ar',S:'Ess',T:'Tee',U:'You',V:'Vee',W:'Double you',X:'Ex',Y:'Why',Z:'Zee'};
function spokenLetter(letter){return LETTER_NAMES[letter]||letter;}
function englishVoices(){try{return window.speechSynthesis?.getVoices?.().filter(v=>/^en([-_]|$)/i.test(v.lang))||[];}catch{return [];}}
const unavailableVoices=new Set();
function voiceKey(v){return v.voiceURI||`${v.name}|${v.lang}`;}
function selectedVoice(){const voices=englishVoices().filter(v=>!unavailableVoices.has(voiceKey(v)));const us=v=>/^en[-_]US$/i.test(v.lang);return voices.find(v=>/google US English|jenny|aria|ava/i.test(v.name)&&us(v))||voices.find(v=>/samantha/i.test(v.name)&&us(v))||voices.find(v=>us(v)&&v.localService)||voices.find(us)||voices.find(v=>v.localService)||voices.find(v=>v.default)||voices[0];}
function fillVoices(){if(!window.speechSynthesis){$('voice-note').textContent='This browser does not support spoken prompts. Watch still shows the instructions and animation.';return;}const voice=selectedVoice();$('voice-note').textContent=voice?`Gentle voice: ${voice.name} (${voice.lang}). A natural English voice with a gentle delivery. Available voices vary by device; this is not a prerecorded character voice.`:'Gentle voice: requesting the device’s English speech voice. Available voices can take a moment to load.';}
function applyHandwritingSettings(){const left=false;document.body.classList.toggle('left-hand',false);document.body.classList.toggle('hide-writing-lines',saved.lines===false);$('writing-lines').checked=saved.lines!==false;const group=$('writing-guides');group.replaceChildren();drawLineLandscape();const guides=[['sky','☀','Sky',80],['plane','✈','Plane',180],['grass','🌱','Grass',360],['worm','〰','Worm',425]];for(const [kind,icon,label,y]of guides){svg('path',{d:`M${paperBounds.left+12} ${y} L${paperBounds.right-12} ${y}`,class:`writing-line ${kind}`,'data-line':kind},group);const t=svg('text',{x:left?paperBounds.right-12:paperBounds.left+12,y:y-9,'text-anchor':left?'end':'start',class:`line-name ${kind}`},group);t.textContent=guideMode==='pencil'?`${icon} ${label}`:icon;t.setAttribute('data-line',kind);t.setAttribute('role','button');t.setAttribute('tabindex','0');t.setAttribute('aria-label',`Hear about the ${label} line`);const explain=()=>{unlockAudio();say(lineExplanations[kind]);};t.addEventListener('pointerdown',e=>e.stopPropagation());t.addEventListener('click',explain);t.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();explain();}});}}
function initAccessibility(){applyHandwritingSettings();fillVoices();if(window.speechSynthesis?.addEventListener)window.speechSynthesis.addEventListener('voiceschanged',fillVoices);$('writing-lines').onchange=e=>{saved.lines=e.target.checked;applyHandwritingSettings();save();};saved.accent='en-US';saved.voice='auto';$('test-voice').onclick=()=>{saved.sound=true;unlockAudio();soundUI();save();say('A.',()=>say(`is for apple. ${spokenLetter('C')} is for cat. ${spokenLetter('Z')} is for zebra.`));};}

function drawLineLandscape(){
 const host=$('line-landscape');if(!host)return;host.replaceChildren();
 const left=paperBounds.left,right=paperBounds.right,width=right-left;
 svg('rect',{x:left,y:38,width,height:42,fill:'#bbe4ff'},host);
 for(const x of [left+35,right-100]){
  const cloud=svg('g',{class:'guide-cloud',fill:'#fff'},host);
  svg('ellipse',{cx:x+25,cy:61,rx:43,ry:12},cloud);svg('circle',{cx:x+13,cy:55,r:17},cloud);svg('circle',{cx:x+33,cy:54,r:19},cloud);
 }
 const plane=svg('text',{x:right-62,y:176,'font-size':40,fill:'#23739a',class:'guide-plane'},host);plane.textContent='✈';
 svg('rect',{x:left,y:362,width,height:33,fill:'#c6ebce'},host);
 for(let x=left+8;x<right;x+=24)svg('path',{d:`M${x-7} 367 L${x} 389 L${x+7} 364`,class:'guide-grass',stroke:'#59a96b','stroke-width':3,fill:'none'},host);
 const worm=svg('g',{class:'guide-worm'},host);
 let d=`M${left+20} 437`;for(let x=left+20;x<right-30;x+=36)d+=` C${x+6} 429 ${x+12} 429 ${x+18} 437 C${x+24} 445 ${x+30} 445 ${x+36} 437`;
 svg('path',{d,fill:'none',stroke:'#c66c98','stroke-width':11,'stroke-linecap':'round'},worm);
 svg('circle',{cx:left+20,cy:437,r:10,fill:'#c66c98'},worm);svg('circle',{cx:left+18,cy:434,r:2,fill:'#55354e'},worm);
}
