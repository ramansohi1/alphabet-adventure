let pencilTry=null,pencilMisses=0,pencilTotalMisses=0,pencilDistance=0,retryPending=false,retryTimer=null;
function clearPencilRetries(){clearTimeout(retryTimer);restartGeneration++;lastMissRevision=-1;pencilTry=null;pencilMisses=0;pencilTotalMisses=0;pencilDistance=0;retryPending=false;$('retry-notice').hidden=true;}
function startPencilTry(p){if(guideMode!=='pencil')return;pencilTry={stroke,progress,point:p,distance:0,shapeScore:pencilBest};}
// A short, announced transition gives the child a clean copy of the same letter.
let restartGeneration=0,lastMissRevision=-1;
function notePencilDifficulty(decision,revision){
 if(revision===lastMissRevision||retryPending)return;
 lastMissRevision=revision;
 if(!['different','uncertain'].includes(decision.state)){pencilMisses=0;return;}
 pencilMisses++;
 if(pencilMisses>=3)queuePencilRestart();
}
function queuePencilRestart(){
 if(finished||guideMode!=='pencil'||retryPending)return;
 stopDemo();pausePencilRecognition();cancelPencilPause();
 if(pencilLive?.length>1){pencilStrokes.push(pencilLive);pencilGestures.push(pencilGestureStart);}
 pencilLive=null;pencilLocked=true;drawing=false;pencilTry=null;retryPending=true;
 pauseObservation();document.body.classList.toggle('is-tracing',false);
 $('touch-feedback').setAttribute('visibility','hidden');
 $('retry-notice').textContent='🌱 Fresh paper! Let’s try together.';$('retry-notice').hidden=false;
 say(personal('Fresh paper. Let’s try together!'));
 const generation=++restartGeneration,letter=current,kind=letterCase;
 const restart=()=>{
  if(generation!==restartGeneration||!retryPending)return;
  if(current!==letter||letterCase!==kind||guideMode!=='pencil'||finished){clearPencilRetries();return;}
  // Never erase underneath a held finger or while a grown-up dialog is open.
  if(activePointer!==null||document.hidden||document.querySelector?.('dialog[open]')){retryTimer=setTimeout(restart,400);return;}
  if(attempt)attempt.restarts=(attempt.restarts||0)+1;
  render();drawPencilDirections(0);showPencilMessage('Your turn! Follow the dots.');
 };
 retryTimer=setTimeout(restart,1500);
}
function pencilTravel(p){
 if(!pencilTry||guideMode!=='pencil')return false;
 const length=distance(p,pencilTry.point);pencilTry.distance+=length;pencilDistance+=length;pencilTry.point=p;
 const budget=Math.max(1200,paths.reduce((n,path)=>n+path.getTotalLength(),0)*5);
 if(pencilDistance>budget){queuePencilRestart();return true;}return false;
}
function finishPencilTry(type){
 pencilTry=null;
 // Finger lifts are not failed attempts. Bound meaningful gestures instead.
 if(type!=='pointercancel'&&type!=='lostpointercapture'&&pencilGestures.length>=16)queuePencilRestart();
}

function prepareReward(letter){updateStarRewards(true);$('reward-letter').textContent=letter;for(const b of document.querySelectorAll('.pop-star')){b.disabled=false;b.textContent='⭐';} $('reward-animal').setAttribute('aria-label',`You made ${letter}! Tap the ${currentExample().word} picture for the next letter`);}
function initRewardPlay(){for(const button of document.querySelectorAll('.pop-star'))button.onclick=()=>{if(button.disabled)return;button.disabled=true;button.textContent='✨';unlockAudio();chime('stroke');tinyReward();};}

// Completed practice earns stars. Mistakes never remove them.
const GARDEN_REWARDS=['🌸','🦋','🐢','🌈','🐳','🦄'];
function starRewardState(){
 const total=Object.values(practice).reduce((sum,row)=>sum+(row.traces||0),0);
 return {total,filled:total?((total-1)%3)+1:0,badges:Math.floor(total/3)};
}
function updateStarRewards(celebrating=false){
 if(!$('reward-track')||!$('reward-earned')||!$('garden-rewards'))return;
 const {total,filled,badges}=starRewardState();
 const host=$('reward-track');host.replaceChildren();
 for(let i=0;i<3;i++){const star=document.createElement('span');star.className=i<filled?'earned-star':'waiting-star';star.textContent=i<filled?'⭐':'☆';star.setAttribute('aria-hidden','true');host.append(star);}
 const badge=document.createElement('span');badge.className='garden-badge';badge.textContent=badges?GARDEN_REWARDS[(badges-1)%GARDEN_REWARDS.length]:'🌱';badge.setAttribute('aria-hidden','true');host.append(badge);
 host.setAttribute('aria-label',`${total} practice stars. ${badges} garden rewards. One reward every three completed letters.`);
 const earned=$('reward-earned');earned.textContent=celebrating&&total%3===0?`${badge.textContent} A new garden friend!`:'⭐ You earned a star!';
 const shelf=$('garden-rewards');shelf.replaceChildren();
 for(let i=0;i<Math.min(badges,GARDEN_REWARDS.length);i++){const item=document.createElement('span');item.textContent=GARDEN_REWARDS[i];shelf.append(item);}
 shelf.setAttribute('aria-label',`${badges} garden rewards earned`);
}
