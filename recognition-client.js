let pencilWorker=null,pencilRequest=0,pencilWorkerTimer=null;
function recognizePencilInk(ink,letter,kind,level,done){
 const id=++pencilRequest;
 const fallback=(reason='unavailable')=>{if(typeof reason!=='string')reason='worker-error';if(id===pencilRequest)learningLab.event('recognition_runtime',{action:'fallback',reason});clearTimeout(pencilWorkerTimer);pencilWorker?.terminate();pencilWorker=null;if(id===pencilRequest)done(classifyPencil(ink,letter,kind,level));};
 if(typeof Worker==='undefined'){fallback();return;}
 try{
  // Discard an older in-flight result rather than queueing slow checks.
  pencilWorker?.terminate();clearTimeout(pencilWorkerTimer);
  pencilWorker=new Worker('recognition-worker.js?v=51');
  pencilWorker.onmessage=({data})=>{if(data.id!==id||id!==pencilRequest)return;if(data.error){fallback('worker-error');return;}clearTimeout(pencilWorkerTimer);pencilWorker.terminate();pencilWorker=null;done(data.decision);};
  pencilWorker.onerror=fallback;
  pencilWorkerTimer=setTimeout(()=>fallback('timeout'),10000);
  pencilWorker.postMessage({id,ink,letter,kind,level});
 }catch{fallback('worker-error');}
}
function pausePencilRecognition(){
 if(pencilChecking){learningLab.event('recognition_runtime',{action:'cancelled'});pencilCheckedRevision=-1;}
 pencilEpoch++;pencilChecking=false;pencilRequest++;
 clearTimeout(pencilWorkerTimer);pencilWorker?.terminate();pencilWorker=null;
}

