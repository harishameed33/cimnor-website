const wakeVideo=document.querySelector('.wake video');
if(wakeVideo && wakeVideo.canPlayType('video/mp4')){
 const toggle=document.createElement('button');
 toggle.textContent='Play';
 wakeVideo.controls=false;
 wakeVideo.nextElementSibling.append(toggle);
 toggle.onclick=()=>wakeVideo.paused?wakeVideo.play().catch(()=>{wakeVideo.controls=true;toggle.remove()}):wakeVideo.pause();
 wakeVideo.onplay=()=>toggle.textContent='Pause';
 wakeVideo.onpause=()=>toggle.textContent='Play';
}
