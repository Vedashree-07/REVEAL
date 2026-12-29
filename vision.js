import {FilesetResolver,ImageSegmenter} from './vision_bundle.mjs';
let active=false;
async function boot(port){
 const send=(message,transfer=[])=>port.postMessage(message,transfer);
 try{
  const files=await FilesetResolver.forVisionTasks(new URL('mediapipe/wasm',location.href).href);
  let model, label;
  const raw=document.createElement('canvas'),rawCtx=raw.getContext('2d');
  const canvas=document.createElement('canvas'), g=canvas.getContext('2d');
  canvas.width=320;canvas.height=180;
  function mask(){
   const result=model.segment(canvas);
   try{
    const layers=result.confidenceMasks;
    if(!layers?.length)throw Error('No confidence mask');
    const m=layers[0], scores=m.getAsFloat32Array(),data=new Uint8Array(scores.length);
    if(!scores.length||!Number.isFinite(scores[0]))throw Error('Invalid model output');
    for(let i=0;i<data.length;i++)data[i]=Math.round(255*(layers.length===1?scores[i]:1-scores[i]));
    return {data,w:m.width,h:m.height};
   }finally{result.close()}
  }
  const failures=[];
  for(const name of ['selfie_multiclass_256x256','selfie_segmenter_landscape']){
   try{
    const res=await fetch(new URL('mediapipe/models/'+name+'.tflite',location.href));
    if(!res.ok)throw Error('Model HTTP '+res.status);
    const bytes=new Uint8Array(await res.arrayBuffer());
    model=await ImageSegmenter.createFromOptions(files,{baseOptions:{modelAssetBuffer:bytes,delegate:'CPU'},runningMode:'IMAGE',outputConfidenceMasks:true,outputCategoryMask:false});
    mask();label=name;break;
   }catch(e){failures.push(String(e));model?.close();model=null}
  }
  if(!label)throw Error(failures.join(' / '));
  port.onmessage=({data:f})=>{
   try{
    if(canvas.width!==256||canvas.height!==256){canvas.width=256;canvas.height=256}
    raw.width=f.width;raw.height=f.height;rawCtx.putImageData(f,0,0);g.drawImage(raw,0,0,256,256);
    const output=mask();send(output,[output.data.buffer])
   }catch(e){send({error:String(e)})}
  };
  send({ready:label});
 }catch(e){send({error:String(e)})}
}
window.addEventListener('message',e=>{
 if(active||e.source!==parent||parent===window||!(e.origin==='https://www.youtube.com'||e.origin===location.origin)||e.data!=='REVEAL_INIT'||!e.ports[0])return;
 active=true;boot(e.ports[0]);
});
