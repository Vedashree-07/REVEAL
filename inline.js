(()=>{
'use strict';
const el=(tag,css)=>{const n=document.createElement(tag);n.style.cssText=css;return n};
const clamp=(v,max)=>Math.min(max,Math.max(0,v));
const diff=(a,b,k)=>Math.max(Math.abs(a[k]-b[k]),Math.abs(a[k+1]-b[k+1]),Math.abs(a[k+2]-b[k+2]));
function attach(root,v){
 const events=new AbortController(),listen=(target,key,fn,opts={})=>target.addEventListener(key,fn,{...opts,signal:events.signal});
 const button=el('button','align-self:center;display:inline-flex;align-items:center;justify-content:center;border:none;border-radius:15px;background:#13232cda;color:#a3ffe6;font:600 13px Arial;padding:0 11px;height:30px;cursor:pointer;margin:0 5px;pointer-events:auto;z-index:68;');
 button.id='reveal-inline';button.type='button';
 const overlay=el('canvas','position:absolute;pointer-events:none;z-index:25;display:none;');
 const note=el('div','position:absolute;top:8%;left:50%;transform:translateX(-50%);background:#101921ee;color:white;font:14px/1.45 Arial;max-width:80%;border-radius:8px;padding:9px 15px;z-index:61;pointer-events:none;display:none;');
 root.append(overlay,note);
 const paint=overlay.getContext('2d'), grab=document.createElement('canvas'),g=grab.getContext('2d',{willReadFrequently:true});
 let enabled=false,ready=false,preview=false,shown,drag,lens,W,H,history=[],original,result,job;
 function place(){
   const slot=root.querySelector('.ytp-right-controls .ytp-right-controls-left')||root.querySelector('.ytp-right-controls');
   if(slot){if(button.parentElement!==slot)slot.prepend(button);button.style.position='relative';button.style.top='auto';button.style.right='auto'}
   else {if(button.parentElement!==root)root.append(button);button.style.position='absolute';button.style.top='12px';button.style.right='12px'}
 }
 function notify(msg,ms=3500){clearTimeout(shown);note.textContent=msg;note.style.display=msg?'block':'none';if(ms)shown=setTimeout(()=>note.style.display='none',ms)}
 function label(){
  button.textContent=enabled?'Reveal · Resume':'Reveal';
  button.style.background=enabled?'#72edca':'#13232cda';button.style.color=enabled?'#0b2520':'#a3ffe6';
  button.setAttribute('aria-pressed',String(enabled));
  button.title=enabled?'Resume at the paused frame':'Pause and check nearby frames for a clearer board'
 }
 function align(){
  if(!enabled)return;
  const b=v.getBoundingClientRect(),r=root.getBoundingClientRect();
  if(!b.width||!b.height||!r.width||!r.height)return;
  const s=Math.min(b.width/v.videoWidth,b.height/v.videoHeight),w=s*v.videoWidth,h=s*v.videoHeight;
  Object.assign(overlay.style,{left:(b.x-r.x+(b.width-w)/2)*root.offsetWidth/r.width+'px',top:(b.y-r.y+(b.height-h)/2)*root.offsetHeight/r.height+'px',width:w*root.offsetWidth/r.width+'px',height:h*root.offsetHeight/r.height+'px'});
 }
 function draw(){
  if(!enabled||!original)return;
  paint.putImageData(preview||!result?original:result,0,0);
  if(preview||!(drag||lens))return;
  const {x,y,w,h}=drag||lens;
  if(!drag)paint.putImageData(lens.frame.img,0,0,x,y,w,h);
  paint.strokeStyle='#6affdf';paint.lineWidth=3;paint.strokeRect(x,y,w,h);
  if(!drag){paint.fillStyle='#10212c';paint.fillRect(x,y,112,24);paint.fillStyle='white';paint.font='16px monospace';paint.fillText(lens.frame.time.toFixed(1)+'s',x+5,y+18)}
 }
 function same(j){return job===j&&v.currentSrc===j.src&&!root.classList.contains('ad-showing')}
 function stop(msg='',resume=false,restore=true){
  const j=job;
  if(j){
   if(j.opacity!==undefined)v.style.opacity=j.opacity;const valid=same(j);job=null;j.abort.abort();j.port?.close();j.frame?.remove();
   if(valid&&restore&&Math.abs(v.currentTime-j.time)>.01)try{v.currentTime=j.time}catch{}
   if(valid&&resume)v.play().catch(()=>notify('Press Play to resume.'));
  }
  enabled=ready=preview=false;original=result=drag=lens=null;history=[];
  overlay.style.display='none';overlay.width=grab.width=0;label();notify(msg);
  delete button.dataset.state;delete button.dataset.recovered
 }
 function snapshot(){g.drawImage(v,0,0,W,H);return {time:v.currentTime,img:g.getImageData(0,0,W,H)}}
 function seek(j,t){
  return new Promise((ok,fail)=>{
   if(!same(j))return fail(Error('Video changed'));
   if(Math.abs(v.currentTime-t)<.01&&!v.seeking&&v.readyState>=2)return ok();
   const end=err=>{clearTimeout(timer);v.removeEventListener('seeked',done);j.abort.signal.removeEventListener('abort',cancel);err?fail(err):ok()};
   const done=()=>{if(!v.seeking)end(Math.abs(v.currentTime-t)>.25?Error('Seek interrupted'):null)};
   const cancel=()=>end(Error('Cancelled'));
   const timer=setTimeout(()=>end(Error('Video seek timed out')),2500);
   v.addEventListener('seeked',done);j.abort.signal.addEventListener('abort',cancel,{once:true});
   try{v.currentTime=t}catch(e){end(e)}
  })
 }
 async function collect(j,now){
  const frames=[now],ranges=v.buffered;
  let a=j.time,b=j.time;
  for(let i=0;i<ranges.length;i++)if(ranges.start(i)<=a&&ranges.end(i)>=b){a=ranges.start(i)+.08;b=ranges.end(i)-.08;break}
  try{
   for(const dt of [-3,3,-6,6,-9,9,-12,12,-14,14]){
    const t=dt<0?Math.max(a,j.time+dt):Math.min(b,j.time+dt);
    if(frames.some(f=>Math.abs(f.time-t)<.55))continue;
    await seek(j,t);if(!same(j))throw Error('Video changed');
    frames.push(snapshot());
   }
  }finally{if(same(j))await seek(j,j.time)}
  return frames
 }

 let engine;
 function dispose(){
  if(!engine)return;
  engine.abort.abort();engine.frame.remove();engine.port.close();engine=null
 }
 function warm(){
  if(engine)return engine.model;
  const j=engine={abort:new AbortController()};
  j.model=vision(j);
  return j.model
 }
 listen(v,'playing',warm,{once:true});
 if(!v.paused)warm();
 function vision(j){
  const frame=j.frame=el('iframe','display:none!important'),ch=new MessageChannel();
  frame.src=chrome.runtime.getURL('vision.html');j.port=ch.port1;
  function request(send,limit){
   return new Promise((ok,fail)=>{
    if(engine!==j)return fail(Error('Cancelled'));
    const cancel=()=>done(null,Error('Cancelled'));
    const timer=setTimeout(()=>done(null,Error('Model timeout')),limit);
    function done(m,err){clearTimeout(timer);j.abort.signal.removeEventListener('abort',cancel);if(err)fail(err);else ok(m)}
    j.abort.signal.addEventListener('abort',cancel,{once:true});
    j.port.onmessage=e=>done(e.data,e.data.error?Error(e.data.error):null);
    send()
   })
  }
  return request(()=>{frame.onload=()=>frame.contentWindow.postMessage('REVEAL_INIT',new URL(frame.src).origin,[ch.port2]);document.body.append(frame)},12000)
   .then(()=>{
    let queue=Promise.resolve();
    return img=>{
     const next=queue.then(()=>request(()=>j.port.postMessage(img),7000));
     queue=next.catch(()=>{if(engine===j)dispose()});
     return next
    }
   })
   .catch(()=>{if(engine===j)dispose();return null})
 }
 function mask(m){
  const bits=new Uint8Array(W*H);if(!m)return bits;
  let n=0;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
   if(m.data[Math.floor(y*m.h/H)*m.w+Math.floor(x*m.w/W)]>65){bits[y*W+x]=1;n++}
  }
  if(n<bits.length*.003)bits.fill(0);
  return bits
 }

 // Fit a translation to strong board edges, excluding both presenters.
 function register(a,b){
  const A=a.img.data,B=b.img.data,points=[];
  const step=Math.max(3,Math.round(W/160));
  for(let y=3;y<H*.9;y+=step)for(let x=3;x<W-3;x+=step){
   let i=y*W+x,k=i*4+1;
   if(!a.mask[i]&&Math.max(Math.abs(A[k-8]-A[k+8]),Math.abs(A[k-8*W]-A[k+8*W]))>38)points.push(i)
  }
  if(points.length<35)return false;
  function score(dx,dy){
   let sum=0,n=0;
   for(const i of points){
    const j=i+dx+dy*W;
    if(i%W+dx<0||i%W+dx>=W||j<0||j>=W*H||b.mask[j])continue;
    n++;sum+=Math.min(75,Math.abs(A[4*i+1]-B[4*j+1]))
   }
   return n<points.length*.55?100:sum/n
  }
  let best=score(0,0),X=0,Y=0;
  if(best>10){
   const tryAt=(x,y)=>{let v=score(x,y);if(v<best){best=v;X=x;Y=y}};
   for(let x=-Math.floor(W*.09);x<=W*.09;x+=2)for(let y=-6;y<=6;y+=2)tryAt(x,y);
   const u=X,v=Y;
   for(let x=u-3;x<=u+3;x++)for(let y=v-3;y<=v+3;y++)tryAt(x,y)
  }
  if(best>26)return false;
  b.dx=X;b.dy=Y;return true
 }
 function expand(bits,r){
  const tmp=new Uint8Array(bits.length),out=new Uint8Array(bits.length);
  for(let y=0;y<H;y++)for(let x=-r,n=0;x<W;x++){
   if(x+r<W)n+=bits[y*W+x+r];
   if(x>r)n-=bits[y*W+x-r-1];
   if(x>=0)tmp[y*W+x]=+(n>0)
  }
  for(let x=0;x<W;x++)for(let y=-r,n=0;y<H;y++){
   if(y+r<H)n+=tmp[(y+r)*W+x];
   if(y>r)n-=tmp[(y-r-1)*W+x];
   if(y>=0)out[y*W+x]=+(n>0)
  }
  return out
 }
 function replacePerson(now,others){
  const r=Math.max(5,Math.round(H*.022)),area=expand(now.mask,r);
  let needed=0,filled=0,different=0;
  const img=new ImageData(original.data.slice(),W,H);
  for(const f of others)f.exclude??=expand(f.mask,r);
  for(let i=0;i<area.length;i++){
   if(!area[i])continue;
   needed++;
   for(const f of others){
    let j=i+f.dx+W*f.dy;
    if(i%W+f.dx<0||i%W+f.dx>=W||j<0||j>=area.length||f.exclude[j])continue;
    const B=f.img.data;
    if(now.mask[i]&&Math.abs(img.data[4*i+1]-B[4*j+1])>25)different++;
    for(let c=0;c<3;c++)img.data[4*i+c]=B[4*j+c];
    filled++;break
   }
  }
  if(filled<needed*.96||different<needed*.15)return null;
  return img
 }
 function reconstruct(now,others){
  result=new ImageData(original.data.slice(),W,H);
  const target=result.data,cur=now.img.data,step=12;
  let filled=0;
  // Compare small patches. A person needs a clear observation. For other
  // objects require dense differences and matching views on both sides.
  for(let y=0;y<H;y+=step)for(let x=0;x<W;x+=step){
   const x2=Math.min(W,x+step),y2=Math.min(H,y+step);
   let body=0,area=0;const ids=[];
   for(let r=y;r<y2;r++)for(let c=x;c<x2;c++){let i=r*W+c;ids.push(i);body+=now.mask[i];area++}
   const clear=others.filter(f=>!ids.some(i=>f.mask[i]));
   if(!clear.length)continue;
   let donor=clear[0];
   if(!body){
    const changed=clear.filter(f=>ids.reduce((a,i)=>a+(diff(cur,f.img.data,i*4)>35),0)>area*.075);
    donor=changed.find(f=>f.time<now.time&&changed.some(b=>b.time>now.time&&ids.filter(i=>diff(f.img.data,b.img.data,4*i)>32).length<area*.14));
    if(!donor)continue;
   }else{
    const past=clear.find(f=>f.time<now.time),future=clear.find(f=>f.time>now.time);
    if(past&&future&&ids.filter(i=>diff(past.img.data,future.img.data,4*i)>40).length>area*.12)continue;
   }
   for(let r=y;r<y2;r++){
    let k=(r*W+x)*4;target.set(donor.img.data.subarray(k,k+4*(x2-x)),k);filled+=x2-x
   }
  }
  return filled
 }
 async function start(){
  if(!v.videoWidth||v.readyState<2||!Number.isFinite(v.duration)||v.seeking||root.classList.contains('ad-showing'))return notify('Wait for a recorded lecture to load.');
  v.pause();
  const j=job={src:v.currentSrc,time:v.currentTime,abort:new AbortController()};
  enabled=true;label();button.dataset.state='scanning';
  try{
   const s=Math.min(1,1280/v.videoWidth,800/v.videoHeight);
   W=overlay.width=grab.width=Math.round(v.videoWidth*s);H=overlay.height=grab.height=Math.round(v.videoHeight*s);
   const now=snapshot();original=now.img;align();draw();overlay.style.display='block';j.opacity=v.style.opacity;v.style.opacity='0';
   notify('Paused · Checking nearby frames…',0);
   const model=warm();
   const first=model.then(infer=>same(j)&&infer?infer(now.img):null).catch(()=>null);
   const samples=await collect(j,now);
   if(!same(j))return;
   j.restored=true;
   if(samples.length===1)throw Error('No nearby buffered frames. Play a few more seconds.');
   const infer=await model,initial=await first;
   if(!same(j))return;
   if(!initial)throw Error('Model unavailable.');
   now.mask=mask(initial);
   const count=now.mask.reduce((a,b)=>a+b,0),others=[],donors=[];
   let n=0,message='No clear view found · Original shown';
   const frames=samples.slice(1);
   // Prioritize frames where the person moved away from the covered area.
   // Keep lower-ranked candidates for difficult scenes.
   if(count){
    const empty=new Uint8Array(W*H);
    for(const f of frames){
     f.mask=empty;f.rank=-1;
     if(!register(now,f))continue;
     let changed=0;
     for(let i=0;i<empty.length;i+=9)if(now.mask[i]){
      const k=i+f.dy*W+f.dx;
      if(k>=0&&k<empty.length&&Math.abs(original.data[4*i+1]-f.img.data[4*k+1])>30)changed++
     }
     f.rank=changed/(1+.012*Math.abs(f.time-now.time))
    }
    frames.sort((a,b)=>b.rank-a.rank)
   }
   for(const f of frames){
    if(!same(j))return;
    const m=await infer(f.img);
    if(!same(j))return;
    f.mask=mask(m);
    if(!register(now,f))continue;
    others.push(f);
    if(!count||!f.mask.some(Boolean))continue;
    donors.push(f);
    const candidate=replacePerson(now,donors);
    if(!candidate)continue;
    const check=await infer(candidate);
    if(!same(j))return;
    if(mask(check).reduce((a,b)=>a+b,0)<count*.1){
     result=candidate;n=count;message='Board from nearby frames · Hold R for original';break
    }
   }
   history=[now,...others].sort((a,b)=>a.time-b.time);
   if(!count&&!others.some(f=>f.mask.some(Boolean))){
    n=reconstruct(now,others.filter(f=>!f.dx&&!f.dy));
    if(n<W*H*.04){n=0;result=null}else message='Motion comparison only · Hold R for original'
   }
   ready=true;draw();
   button.dataset.state='paused';button.dataset.recovered=n;notify(message,4500)
  }catch(e){
   if(job!==j)return;
   if(!same(j)){stop();return}
   button.dataset.state='unavailable';j.restored=true;
   notify(e.name==='SecurityError'?'Video pixels unavailable. Click Reveal to resume.':e.message+' Click Reveal to resume.',6500)
  }
 }
 listen(button,'click',e=>{e.preventDefault();e.stopPropagation();if(enabled)stop('',true);else start()});
 listen(v,'play',()=>{if(enabled&&!v.paused)stop()});
 listen(v,'emptied',()=>stop('',false,false));
 listen(v,'seeking',()=>{if(job?.restored&&Math.abs(v.currentTime-job.time)>.05)stop('',false,false)});
 const observer=new ResizeObserver(align);observer.observe(root);observer.observe(v);
 listen(window,'blur',()=>{preview=false;draw()});
 const point=e=>{let b=overlay.getBoundingClientRect();return [Math.round((e.clientX-b.x)*W/b.width),Math.round((e.clientY-b.y)*H/b.height)]};
 const inside=(x,y,a)=>a&&x>=a.x&&x<=a.x+a.w&&y>=a.y&&y<=a.y+a.h;
 const consume=e=>{e.preventDefault();e.stopImmediatePropagation()};
 let anchor;
 listen(root,'pointerdown',e=>{
  if(!enabled||!e.shiftKey||e.button!==0||!ready)return;
  const [x,y]=point(e);if(!inside(x,y,{x:0,y:0,w:W,h:H}))return;
  consume(e);anchor=[x,y];drag={x,y,w:0,h:0};root.setPointerCapture(e.pointerId)
 },true);
 listen(root,'pointermove',e=>{
  if(!drag)return;consume(e);const [x,y]=point(e).map((v,i)=>clamp(v,i?H:W));const [a,b]=anchor;
  drag={x:Math.min(x,a),y:Math.min(y,b),w:Math.abs(x-a),h:Math.abs(y-b)};draw()
 },true);
 listen(root,'pointercancel',()=>{drag=null;draw()});
 listen(root,'pointerup',e=>{
  if(!drag)return;consume(e);const r=drag;drag=null;
  if(!history.some(f=>f.time<job.time)||r.w<8||r.h<8||history.length<2){notify('Play a few seconds, then Shift-drag a larger area.');draw();return}
  let score=Infinity;
  for(const frame of history.filter(f=>f.time<job.time).reverse()){
   let blocked=0;
   for(let y=r.y;y<r.y+r.h;y+=4)for(let x=r.x;x<r.x+r.w;x+=4)blocked+=Number(frame.mask[y*W+x]>0);
   if(blocked<score){score=blocked;lens={...r,frame}}
  }
  draw();notify('Scroll inside the lens to change time. Esc clears it.')
 },true);
 listen(root,'click',e=>{if(enabled&&e.shiftKey)consume(e)},true);
 listen(root,'wheel',e=>{
  if(!enabled||!lens||!inside(...point(e),lens)||!history.length)return;
  consume(e);let i=history.indexOf(lens.frame);lens.frame=history[clamp(i-Math.sign(e.deltaY),history.length-1)];draw()
 },{capture:true,passive:false});
 listen(window,'keydown',e=>{
  if(!enabled||e.target?.closest?.('input,textarea,[contenteditable=true]')||e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.key==='Escape'&&lens){consume(e);lens=null;draw()}
  if(e.code==='KeyR'){consume(e);preview=true;draw()}
 },true);
 listen(window,'keyup',e=>{if(e.code==='KeyR'&&preview){preview=false;draw()}},true);
 label();place();
 return {root,v,place,close(){dispose();observer.disconnect();stop();events.abort();for(const n of [button,overlay,note])n.remove()}}
}
let active;
function check(){
 const root=document.querySelector('#movie_player'),v=root?.querySelector('video.html5-main-video, video');
 if(active&&(active.root!==root||active.v!==v)){active.close();active=null}
 if(!active&&v)active=attach(root,v);
 active?.place()
}
setInterval(check,750);check();
document.addEventListener('yt-navigate-start',()=>{active?.close();active=null})
})();
