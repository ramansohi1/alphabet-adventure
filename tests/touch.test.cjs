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
console.log('PASS: touch offset, release, coalesced samples, sparse movement, resume, excursion recovery and shortcut/tap rejection.');
`;
require('node:vm').runInThisContext('(function(require,__dirname){'+setup+cases+'})')(require,__dirname);
