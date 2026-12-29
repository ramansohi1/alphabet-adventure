const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const {classifyPencil,RECOGNITION_POINTS}=Function('distance',['pencil-shape','recognition-data','recognition'].map(n=>fs.readFileSync(path.join(__dirname,'..',n+'.js'),'utf8')).join('\n')+';return {classifyPencil,RECOGNITION_POINTS}')((p,q)=>Math.hypot(p.x-q.x,p.y-q.y));
for(const variant of ['offset','wavy','gaps','small']){
 let missed=[],wrong=[];
 for(const kind of ['lower','upper'])for(const [letter,s] of Object.entries(RECOGNITION_POINTS[kind])){
 const wave=variant==='wavy'?10:variant==='offset'?0:5;
 const size=variant==='small'?.55:1;
 const ink=s.map((line,i)=>line.map(([x,y],j)=>({
 x:90+size*(x-300+wave*Math.sin(y/32+i)),
 y:270+size*(y-220+wave*Math.cos(x/37+i))
 })).slice(variant==='gaps'&&line.length>10?2:0)).reverse();
 const r=classifyPencil(ink,letter,kind);
 if(r.state!=='correct')missed.push(kind[0]+letter);
 if(r.state==='different')wrong.push(letter+'->'+r.recognized);
 }
 assert.equal(wrong.length,0);assert.ok(missed.length<=({offset:0,wavy:3,gaps:1,small:1})[variant]);
 console.log(variant,52-missed.length,missed.join(','),wrong);
}
// Deliberately hand-authored angular, disconnected and misplaced marks.
const trials=[
 ['C',[[[201,124],[164,107],[113,113],[87,147],[85,204],[111,246],[152,252],[189,226]]]],
 ['T',[[[360,120],[458,117],[534,124]],[[449,139],[452,210],[449,271],[454,349]]]],
 ['F',[[[65,90],[61,173],[70,252],[72,355]],[[78,99],[138,90],[211,93]],[[80,210],[124,214],[191,219]]]],
 ['E',[[[65,90],[61,173],[70,252],[72,355]],[[78,99],[138,90],[211,93]],[[80,210],[124,214],[191,219]],[[77,349],[155,344],[217,355]]]]
];
for(const [letter,lines] of trials){
 const ink=lines.map(l=>l.map(([x,y])=>({x,y})));
 const r=classifyPencil(ink,letter,'upper');
 assert.equal(r.state,"correct",letter);
 console.log('hand-authored',letter,r.state,r.ranked[0]);
 if(letter==='E'||letter==='F')assert.notEqual(classifyPencil(ink,letter==='E'?'F':'E','upper').state,'correct');
}
