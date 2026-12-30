// Short cues accompany the moving demonstration, one action group at a time.
const WATCH_SCRIPTS={"A": {"upper": ["Down this way.", "Down the other way.", "Across the middle."], "lower": ["Round we go.", "Down we go."]}, "B": {"upper": ["Down to the grass.", "A bump at the top.", "A bump at the bottom."], "lower": ["Down to the grass.", "Now a round belly."]}, "C": {"upper": ["Make a big curve."], "lower": ["Make a little curve."]}, "D": {"upper": ["Down to the grass.", "A big round belly."], "lower": ["Round we go.", "A tall line down."]}, "E": {"upper": ["Down, then across.", "Across the top.", "Across the middle."], "lower": ["Across, then round."]}, "F": {"upper": ["Down to the grass.", "Across the top.", "Across the middle."], "lower": ["Curve over, then down.", "Across the middle."]}, "G": {"upper": ["Round, then in."], "lower": ["Round we go.", "Down, then curl."]}, "H": {"upper": ["One tall line down.", "Another tall line down.", "Join them across."], "lower": ["A tall line down.", "Up, over, and down."]}, "I": {"upper": ["Across the sky.", "Down to the grass.", "Across the grass."], "lower": ["A little line down.", "Tap a dot."]}, "J": {"upper": ["Across the sky.", "Down, then curl."], "lower": ["Down, then curl.", "Tap a dot."]}, "K": {"upper": ["A tall line down.", "Slide into the middle.", "Slide out and down."], "lower": ["A tall line down.", "Slide into the middle.", "Slide out and down."]}, "L": {"upper": ["Down, then across."], "lower": ["Down to the grass."]}, "M": {"upper": ["A tall line down.", "Down, then up.", "A tall line down."], "lower": ["A little line down.", "Make one hump.", "Make another hump."]}, "N": {"upper": ["A tall line down.", "Slide down this way.", "A tall line down."], "lower": ["A little line down.", "Up, over, and down."]}, "O": {"upper": ["Round and back home."], "lower": ["Round and back home."]}, "P": {"upper": ["A tall line down.", "A round bump on top."], "lower": ["Down to the worm.", "Now a round belly."]}, "Q": {"upper": ["Round and back home.", "Add a little tail."], "lower": ["Round we go.", "Down to the worm."]}, "R": {"upper": ["A tall line down.", "A round bump on top.", "Slide out and down."], "lower": ["A little line down.", "Up and over."]}, "S": {"upper": ["Curve this way, then back."], "lower": ["Curve this way, then back."]}, "T": {"upper": ["Across the sky.", "Down to the grass."], "lower": ["Down, then curl.", "Across the middle."]}, "U": {"upper": ["Down, round, and up."], "lower": ["Down, round, and up.", "A little line down."]}, "V": {"upper": ["Down, then up."], "lower": ["Down, then up."]}, "W": {"upper": ["Down, up, down, up."], "lower": ["Down, up, down, up."]}, "X": {"upper": ["Slide down this way.", "Cross the other way."], "lower": ["Slide down this way.", "Cross the other way."]}, "Y": {"upper": ["Down, then up.", "Down to the grass."], "lower": ["Slide down this way.", "Down, then curl."]}, "Z": {"upper": ["Across, slide down, across."], "lower": ["Across, slide down, across."]}};
let demoSpeechTimer=null,demoSpeaking=false;
// Advance only after both movement and narration finish. A watchdog keeps a
// browser speech error or missing onend event from trapping the child in Watch.
function narrateDemo(text,token,done){let settled=false;const finish=()=>{if(settled||token!==demoToken)return;settled=true;clearTimeout(demoSpeechTimer);done();};$('watch-caption').textContent=text;$('watch-caption').hidden=false;if(!saved.sound||!started||!window.speechSynthesis){finish();return;}let utterance;demoSpeaking=true;try{utterance=say(text,finish,finish);}finally{demoSpeaking=false;}if(!utterance){finish();return;}demoSpeechTimer=setTimeout(()=>{if(token!==demoToken)return;cancelVoices();finish();},Math.max(8000,text.split(/\s+/).length*900+3000));}
// Display-only SVG: never inserted into ink arrays or recognition templates.
let watchGuidePaths=[];
function clearWatchGuide(){
 $('watch-guide').setAttribute('visibility','visible');if(typeof setPencilModelHidden==='function')setPencilModelHidden(false);
 watchGuidePaths=[];
 $('watch-guide').replaceChildren();
}
function prepareWatchGuide(){
 clearWatchGuide();
 if(guideMode!=='pencil')return;
 watchGuidePaths=paths.map(path=>{
  const length=path.getTotalLength();
  return svg('path',{d:path.getAttribute('d'),class:'watch-guide-line',
   'stroke-dasharray':length+' '+length,'stroke-dashoffset':length,visibility:'hidden'},$('watch-guide'));
 });
}
function revealWatchGuide(index,fraction){
 const guide=watchGuidePaths[index];if(!guide)return;
 guide.setAttribute('visibility','visible');
 guide.setAttribute('stroke-dashoffset',paths[index].getTotalLength()*(1-fraction));
}
function showDemo(onlyCurrent=false,quick=false){learningLab.endGesture('watch');pausePencilRecognition();cancelPencilPause();clearPencilCue();if(finished&&guideMode!=='pencil')render();stopDemo();prepareWatchGuide();if(finished)$('celebrate').hidden=true;pauseObservation();document.body.classList.toggle('is-tracing',false);activePointer=null;drawing=false;lastPoint=null;demoRunning=true;if(typeof initPencilFeedback==='function')$('stop-pencil-watch').hidden=guideMode!=='pencil';$('demo').disabled=true;$('start-marker').setAttribute('visibility','hidden');const token=demoToken,dot=$('demo-dot');const first=onlyCurrent?(guideMode==='pencil'?Math.min(pencilTip,paths.length-1):stroke):0,end=onlyCurrent?first+1:paths.length;const scripts=WATCH_SCRIPTS[current][letterCase];
 function startStroke(i){if(token!==demoToken)return;if(i>=end){stopDemo();markStart();if(guideMode==='pencil')drawPencilDirections(pencilTip);$('instruction').textContent='Your turn!';say('Your turn!');schedulePencilPause();if(finished)$('celebrate').hidden=false;return;}let speechDone=false,movementDone=false,advanced=false,startTime=null;const path=paths[i],len=path.getTotalLength(),text=quick?scripts[i]:demoInstruction(i);const voiced=saved.sound&&!!window.speechSynthesis;const duration=Math.max(len<5?650:(quick?1000:1800),len*(quick?4:7),voiced?text.split(/\s+/).length*430:0);const next=()=>{if(token===demoToken&&speechDone&&movementDone&&!advanced){advanced=true;demoSpeechTimer=setTimeout(()=>startStroke(i+1),quick?200:250);}};if(guideMode==='pencil')drawPencilDirections(i);const p=path.getPointAtLength(0);dot.setAttribute('cx',p.x);dot.setAttribute('cy',p.y);moveWritingBuddy(p.x,p.y);dot.setAttribute('visibility','visible');paths.forEach((p,n)=>p.classList.toggle('active-track',n===i));narrateDemo(text,token,()=>{speechDone=true;next();});
 function frame(t){if(token!==demoToken)return;if(startTime===null)startTime=t;const fraction=Math.min(1,(t-startTime)/duration),p=path.getPointAtLength(len*fraction);revealWatchGuide(i,fraction);dot.setAttribute('cx',p.x);dot.setAttribute('cy',p.y);moveWritingBuddy(p.x,p.y);if(fraction===1){movementDone=true;next();}else demoFrame=requestAnimationFrame(frame);}demoFrame=requestAnimationFrame(frame);}
 narrateDemo(quick?'Watch me!':`Watch how to write ${letterCase==='lower'?'little':'capital'} ${spokenLetter(current)}.`,token,()=>startStroke(first));}



// Original marker friend. The nib follows the same geometry as Watch, never ink.
function moveWritingBuddy(x,y){
 const host=$('writing-buddy');if(!host)return;
 if(!host.children.length){
  for(const side of [-1,1]){
   const wing=svg('g',{class:'buddy-wing',style:'transform-origin:0px -35px'},host);
   svg('ellipse',{cx:side*23,cy:-39,rx:22,ry:10,fill:'#c8f5fa',stroke:'#318ba2','stroke-width':2,transform:'rotate('+(side*25)+' '+side*23+' -39)'},wing);
  }
  svg('rect',{x:-12,y:-58,width:24,height:47,rx:10,fill:'#b790e8',stroke:'#69449a','stroke-width':2},host);
  svg('path',{d:'M-8 -12 L0 0 L8 -12',fill:'#345a72',stroke:'#345a72','stroke-width':3},host);
  for(const x of [-6,6]){svg('ellipse',{cx:x,cy:-42,rx:7,ry:9,fill:'white'},host);svg('circle',{cx:x+1,cy:-39,r:3,fill:'#25344c'},host);}
  svg('path',{d:'M-5 -26 C-2 -20 2 -20 5 -26',fill:'none',stroke:'#4b3267','stroke-width':2,'stroke-linecap':'round'},host);
 }
 host.setAttribute('transform',`translate(${x} ${y}) scale(.7)`);host.setAttribute('visibility','visible');
}
function hideWritingBuddy(){const host=$('writing-buddy');if(host)host.setAttribute('visibility','hidden');}
