const source = require('node:fs').readFileSync(__dirname+'/tracing.test.cjs','utf8');
const setup = source.slice(0,source.indexOf("for(const difficulty of"));
const cases = `
function resetC(){run("guideMode='trail';current='C';letterCase='upper';saved.difficulty='gentle';render();");return run('samples[0]');}
let points=resetC();
// A small natural offset should not require scrubbing the exact endpoint.
traceStroke(points.map(p=>({x:p.x-9,y:p.y-9})));
assert.ok(run('finished'),'offset C completes in one pass');
points=resetC();event('pointerdown',points[0]);
for(const p of points.slice(1,-5))event('pointermove',p);
event('pointerup',points.at(-1));
assert.ok(run('finished'),'release contributes final movement');
points=resetC();event('pointerdown',points[0]);
get('board').listeners.pointermove({pointerId:1,preventDefault(){},clientX:points.at(-1).x,clientY:points.at(-1).y,getCoalescedEvents(){return points.slice(1).map(p=>({clientX:p.x,clientY:p.y}));}});
event('pointerup',points.at(-1));
assert.ok(run('finished'),'batched touch samples preserve the curve');
points=resetC();traceStroke(points.filter((_,i)=>i%12===0).concat(points.at(-1)));
assert.ok(run('finished'),'sparse curve samples complete');
points=resetC();const mid=Math.floor(points.length/2);traceStroke(points.slice(0,mid));traceStroke(points.slice(mid-3));
assert.ok(run('finished'),'lifting and resuming with overlap preserves progress');
points=resetC();event('pointerdown',points[0]);event('pointermove',{x:590,y:450});
for(const p of points)event('pointermove',p);event('pointerup',points.at(-1));
assert.ok(run('finished'),'temporary excursion does not disable the stroke');
points=resetC();traceStroke([points[0],points.at(-1)]);assert.ok(!run('finished'),'shortcut does not pass');
points=resetC();for(const p of points){event('pointerdown',p);event('pointerup',p);}assert.ok(!run('finished'),'taps cannot trace a letter');
// Native tablet Touch Events: keep a resting contact first, and trace using
// the non-primary contact. Lifting a different finger cannot end the stroke.
function finger(identifier,p){return {identifier,clientX:p.x,clientY:p.y};}
function touches(type,changed,all){get('board').listeners[type]({type,changedTouches:changed,touches:all,preventDefault(){}});}
points=resetC();
let rest=finger(1,{x:40,y:40}),pen=finger(2,points[0]);
touches('touchstart',[rest],[rest]);touches('touchstart',[pen],[rest,pen]);
assert.equal(run('activePointer'),null,'Stationary touch writes nothing');
for(const p of points.slice(1,35)){pen=finger(2,p);touches('touchmove',[pen],[rest,pen]);}
assert.equal(run('activePointer'),-3,'Second moving contact owns stroke');
touches('touchend',[rest],[pen]);
assert.equal(run('activePointer'),-3,'Resting finger lift does not release writing finger');
for(const p of points.slice(35)){pen=finger(2,p);touches('touchmove',[pen],[pen]);}
touches('touchend',[pen],[]);assert.ok(run('finished'),'Non-primary touch completes C');
points=resetC();rest=finger(1,{x:40,y:40});pen=finger(2,points[0]);
touches('touchstart',[rest,pen],[rest,pen]);pen=finger(2,points[10]);touches('touchmove',[pen],[rest,pen]);touches('touchcancel',[pen],[rest]);assert.equal(run('activePointer'),null,'Cancellation releases writing contact');
touches('touchend',[rest],[]);assert.equal(run('touchCandidates.size'),0,'All contacts removed');
run("guideMode='pencil';current='I';letterCase='lower';render();");points=run('samples[0]');pen=finger(4,points[0]);touches('touchstart',[pen],[pen]);for(const p of points.slice(1)){pen=finger(4,p);touches('touchmove',[pen],[pen]);}touches('touchend',[pen],[]);
let dot=finger(5,run('samples[1][0]'));touches('touchstart',[dot],[dot]);touches('touchend',[dot],[]);assert.equal(run('pencilStrokes.length'),2,'A deliberate isolated tap preserves the i dot');
// Parent access remains inside the lesson, and moving data controls does
// not recreate the controls or reset the current ink.
const savedInk=run('JSON.stringify(pencilStrokes)');
get('start').onclick();
assert.ok(get('parent-lab-host').children.includes(get('lab-controls')));
context.window.wordWriting={active:()=>true,pauseForParent(){},resumeFromParent(){}};
get('lesson-parent').onclick();assert.ok(get('settings-dialog').open);
assert.equal(run('JSON.stringify(pencilStrokes)'),savedInk);
assert.ok(get('practice-appearance').disabled);
get('settings-dialog').close();get('words-parent').onclick();
assert.ok(get('settings-dialog').open);
assert.equal(run('JSON.stringify(pencilStrokes)'),savedInk);
console.log('PASS: touch offset, release, coalesced samples, sparse movement, resume, excursion recovery and shortcut/tap rejection.');
`;
require('node:vm').runInThisContext('(function(require,__dirname){'+setup+cases+'})')(require,__dirname);
