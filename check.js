const v=document.querySelector('video');
if(v.readyState>=1)v.currentTime=4.8;else v.addEventListener("loadedmetadata",()=>{v.currentTime=4.8},{once:true});
v.loop=true;
setInterval(()=>{document.querySelector('#status').textContent=(v.paused?'Paused':'Playing')+' · '+v.currentTime.toFixed(1)+' s'},150)
fetch("sample.webm").then(r=>r.blob()).then(blob=>{v.src=URL.createObjectURL(blob)})
