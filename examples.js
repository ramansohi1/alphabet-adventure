// Reviewed vocabulary is bundled; no live image search or child data upload.
const MORE_EXAMPLES={A:[['ant','🐜'],['airplane','✈️']],B:[['ball','⚽'],['butterfly','🦋']],C:[['car','🚗'],['cake','🎂']],D:[['duck','🦆'],['dinosaur','🦕']],E:[['egg','🥚'],['eagle','🦅']],F:[['fish','🐟'],['flower','🌼']],G:[['grapes','🍇'],['guitar','🎸']],H:[['hat','🎩'],['house','🏠']],I:[['ice cream','🍦'],['insect','🐞']],J:[['juice','🧃'],['jeans','👖']],K:[['key','🔑'],['kite','🪁']],L:[['leaf','🍃'],['lemon','🍋']],M:[['moon','🌙'],['mouse','🐭']],N:[['noodles','🍜'],['nose','👃']],O:[['orange','🍊'],['octopus','🐙']],P:[['pear','🍐'],['pizza','🍕']],Q:[['question','❓'],['quilt','🟪']],R:[['rainbow','🌈'],['rocket','🚀']],S:[['star','⭐'],['snake','🐍']],T:[['tree','🌳'],['train','🚂']],U:[['unicorn','🦄'],['up','⬆️']],V:[['violin','🎻'],['volcano','🌋']],W:[['watermelon','🍉'],['watch','⌚']],X:[['x-ray','🩻'],['X marks the spot','❌']],Y:[['yo-yo','🪀'],['yellow','🟨']],Z:[['zipper','🤐'],['zero','0️⃣']]};
const exampleChoices={},announcedExamples={};
function letterExamples(letter=current){const base=LETTERS[letter];return [{word:base.word,emoji:base.emoji},...MORE_EXAMPLES[letter].map(([word,emoji])=>({word,emoji}))].filter((a,i,all)=>all.findIndex(b=>a.word===b.word)===i);}
function currentExample(){return letterExamples()[exampleChoices[current]||0];}
function updateExamples(){
 const example=currentExample();$('word-title').textContent='is for '+example.word;setPicture($('word-emoji'),example);
 $('word-emoji').setAttribute('aria-label','Hear '+current+' is for '+example.word);
 $('picture-examples').replaceChildren();
 for(const [i,item] of letterExamples().entries()){
  const b=document.createElement('button');setPicture(b,item);b.setAttribute('aria-label',current+' is for '+item.word);b.setAttribute('aria-pressed',String(i===(exampleChoices[current]||0)));
  b.onclick=()=>{if(demoRunning||finished)return;unlockAudio();exampleChoices[current]=i;announcedExamples[current]=item.word;updateExamples();say(spokenLetter(current)+' is for '+item.word+'.');};$('picture-examples').append(b);
 }
}

// Original bundled artwork avoids misleading emoji substitutes and external calls.
function setPicture(host,item){
 host.replaceChildren();
 if(['igloo','xylophone','zipper','quilt'].includes(item.word)){
  const picture=document.createElement('img');picture.src='pictures/'+item.word+'.svg';picture.alt='';picture.setAttribute('aria-hidden','true');picture.className='word-picture';picture.draggable=false;host.append(picture);
 }else host.textContent=item.emoji;
}

let pictureGame=null,pictureNextTimer=null,rewardQuizTimer=null;
function cancelPictureNext(){clearTimeout(pictureNextTimer);pictureNextTimer=null;}
function queuePictureNext(game,delay=350){cancelPictureNext();pictureNextTimer=setTimeout(()=>{pictureNextTimer=null;if(pictureGame!==game||!game.solved||!finished||game.key!==letterCase+':'+current)return;if(document.hidden||document.querySelector?.('dialog[open]')){queuePictureNext(game,1000);return;}finishPictureRound(game);},delay);}
const pictureTurns={};
function resetPictureGame(){clearTimeout(sillyTimer);sillyTimer=null;$('silly-break').hidden=true;clearTimeout(rewardQuizTimer);rewardQuizTimer=null;cancelPictureNext();pictureGame=null;$('picture-game').hidden=true;$('celebrate').classList.toggle('picture-game-active',false);}
function startPictureGame(){
 cancelPictureNext();
 const key=letterCase+':'+current,items=letterExamples();
 const eligible=items.map((_,i)=>i).filter(i=>items[i].word!==(announcedExamples[current]||LETTERS[current].word));
 const target=eligible[(pictureTurns[key]||0)%eligible.length];pictureTurns[key]=(pictureTurns[key]||0)+1;
 pictureGame={key,letter:current,items,target,solved:false,errors:0};
 $('celebrate').classList.toggle('picture-game-active',true);$('picture-game').hidden=false;
 $('picture-game-choices').replaceChildren();
 const order=items.map((_,i)=>i);for(let i=order.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[order[i],order[j]]=[order[j],order[i]];}
 pictureGame.buttons=[];
 order.forEach(index=>{const item=items[index];
  const button=document.createElement('button');button.type='button';setPicture(button,item);
  button.setAttribute('aria-label',item.word);
  button.onclick=()=>choosePicture(index);pictureGame.buttons[index]=button;
  $('picture-game-choices').append(button);
 });
 $('picture-game-prompt').textContent='Find the '+items[target].word+'.';
 $('picture-game-hear').onclick=()=>{unlockAudio();say($('picture-game-prompt').textContent);};
 $('picture-game-next').onclick=()=>{unlockAudio();if(pictureGame?.solved)finishPictureRound(pictureGame);else nextAdventureLetter();};
 say($('picture-game-prompt').textContent);
 $('picture-game-hear').focus({preventScroll:true});
}
function choosePicture(index){
 const game=pictureGame;
 if(!game||!finished||game.key!==letterCase+':'+current||game.solved)return;
 const item=game.items[index];if(!item)return;
 unlockAudio();learningLab.event('answer_attempt',{activity:'letter-picture',skill:game.key,correct:index===game.target,choice:index,target:game.target});
 const buttons=game.buttons;
 if(index===game.target){
  game.solved=true;recordPictureResult(game);
  buttons[index].classList.toggle('picture-found',true);
  $('picture-game-prompt').textContent=item.word+'! '+game.letter+' is for '+item.word+'.';
  const speech=say('Yes! '+item.word+'.',()=>{if(pictureGame===game)queuePictureNext(game);});
  queuePictureNext(game,speech?2200:500);
 }else{
  game.errors++;say('Find the '+game.items[game.target].word+'.');
  buttons[game.target].classList.toggle('picture-hint',true);
 }
}


// Only quiz summary counts stay on this device; no names or drawings are uploaded.
function recordPictureResult(game){
 try{
  const key='alphabet-picture-progress-v1',old=JSON.parse(learnerStore.getItem(key)||'{}');
  const rows=old&&typeof old==='object'&&!Array.isArray(old)?old:{};
  const id=game.key+':'+game.items[game.target].word,row=rows[id]||{};
  rows[id]={completed:Math.min(10000,(Number(row.completed)||0)+1),firstTry:Math.min(10000,(Number(row.firstTry)||0)+(game.errors===0?1:0)),errors:Math.min(10000,(Number(row.errors)||0)+game.errors)};
  learnerStore.setItem(key,JSON.stringify(rows));
 }catch{}
}
function showRewardThenQuiz(){
 const key=letterCase+':'+current;
 clearTimeout(rewardQuizTimer);
 const show=()=>{rewardQuizTimer=null;if(!finished||key!==letterCase+':'+current)return;if(document.hidden||document.querySelector?.('dialog[open]')){rewardQuizTimer=setTimeout(show,200);return;}startPictureGame();};rewardQuizTimer=setTimeout(show,500);
}

function drawPictureProgress(){
 try{
  const rows=JSON.parse(learnerStore.getItem('alphabet-picture-progress-v1')||'{}');
  const entries=Object.entries(rows).filter(([,r])=>r&&r.completed>0).slice(-6);if(!entries.length)return;
  const panel=chartPanel('Picture vocabulary · recent examples');
  for(const [key,row]of entries){const name=key.split(':').slice(2).join(':');const pct=Math.round(100*(row.firstTry||0)/row.completed);chartBar(panel,name,pct,100,pct+'% first choice');}
  panel.append(chartNode('p','chart-caption','First-choice matches on this device. Extra guesses are practice, not a handwriting score.'));
  $('progress-dashboard').append(panel);
 }catch{}
}

// A short, optional play break after three solved quizzes; session-only state.
let solvedRounds=0,sillyTimer=null;
const SILLY_BREAKS=[['🦆','Can you quack like a duck?'],['👐','Wiggle your fingers!'],['🦋','Flap your arms like wings!']];
function finishPictureRound(game){
 if(pictureGame!==game||!game.solved||game.departing||!finished)return;
 game.departing=true;cancelPictureNext();solvedRounds++;
 if(solvedRounds%3){nextAdventureLetter();return;}
 const [emoji,cue]=SILLY_BREAKS[(solvedRounds/3-1)%SILLY_BREAKS.length];
 const panel=$('silly-break');panel.hidden=false;$('silly-picture').textContent=emoji;$('silly-cue').textContent=cue;
 const next=()=>{if(pictureGame!==game||!game.departing)return;if(document.hidden||document.querySelector?.('dialog[open]')){sillyTimer=setTimeout(next,1000);return;}clearTimeout(sillyTimer);panel.hidden=true;nextAdventureLetter();};
 $('silly-next').onclick=()=>{unlockAudio();next();};
 // Never record sound or score imitation. The arrow skips immediately.
 sillyTimer=setTimeout(next,saved.sound?6500:3000);
 const finishCue=()=>{if(pictureGame!==game||panel.hidden)return;clearTimeout(sillyTimer);sillyTimer=setTimeout(next,1500);};
 say('Let’s be silly! '+cue,finishCue,finishCue);
}
