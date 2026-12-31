{
const $=i=>document.getElementById(i), FS=64;
const POS={FP1:[-.31,-.95],FP2:[.31,-.95],F7:[-.81,-.59],F3:[-.42,-.5],FZ:[0,-.47],F4:[.42,-.5],F8:[.81,-.59],T7:[-1,0],C3:[-.5,0],CZ:[0,0],C4:[.5,0],T8:[1,0],P7:[-.81,.59],P3:[-.42,.5],PZ:[0,.47],P4:[.42,.5],P8:[.81,.59],O1:[-.31,.95],O2:[.31,.95]};
const NAMES={'all 18 links':'Full cap','temporal chains (8)':'Both sides of the head','side pairs (4)':'Two each side','headband (2)':'Forehead band','near the ears (2)':'Near both ears','left side only (4)':'Left side only','right side only (4)':'Right side only','top of the head (2)':'Top of the head','one link, left ear':'One, left ear','one link, right ear':'One, right ear'};
const SETS={'all 18 links':null,'temporal chains (8)':'FP1-F7 F7-T7 T7-P7 P7-O1 FP2-F8 F8-T8 T8-P8 P8-O2','side pairs (4)':'F7-T7 T7-P7 F8-T8 T8-P8','headband (2)':'FP1-F7 FP2-F8','near the ears (2)':'T7-P7 T8-P8','left side only (4)':'FP1-F7 F7-T7 T7-P7 P7-O1','right side only (4)':'FP2-F8 F8-T8 T8-P8 P8-O2','top of the head (2)':'FZ-CZ CZ-PZ','one link, left ear':'T7-P7','one link, right ear':'T8-P8'};
const css=n=>getComputedStyle($('eeg')).getPropertyValue(n).trim();
let M,clip,X,N,net,mask=new Uint8Array(18).fill(1),raw=[],score=[],t=60,playing=!matchMedia('(prefers-reduced-motion: reduce)').matches,last=0,drag=false;
const cache={}, fmt=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
const idx=n=>SETS[n]?SETS[n].split(' ').map(c=>M.ch.indexOf(c)):[...Array(18).keys()];
const count=()=>mask.reduce((a,b)=>a+b,0), gain=()=>Math.sqrt(Math.min(18/count(),6));
const layout=()=>Object.keys(SETS).find(n=>{const s=idx(n);return s.length===count()&&s.every(i=>mask[i])});
function thr(){            // tested layouts have their own alarm level; others use the tested one closest in size
  const l=layout(); if(l) return clip.thr[l];
  return clip.thr[Object.keys(SETS).reduce((a,b)=>Math.abs(idx(b).length-count())<Math.abs(idx(a).length-count())?b:a)];
}
function run(){
  raw=[];const g=gain();for(let s=0;s+4<=N;s++) raw.push(net(X,s*FS,N*FS,mask,g));
  score=Array(N+1).fill(0);for(let s=13;s<=N;s++){let m=0;for(let k=s-13;k<s-3;k++)m+=raw[k];score[s]=m/10}
}
const alarms=()=>{const h=thr(),a=[];let l=-99;score.forEach((v,s)=>{if(v>h){if(s-l>60||!a.length)a.push(s);l=s}});return a};
const inS=s=>clip.seizures.find(([a,b])=>s>=a&&s<=b+10), near=s=>clip.seizures.some(([a,b])=>s>=a-30&&s<b+60);
function head(){
  const S=95;let h=`<path d="M-10 -${S+13}L0 -${S+24}L10 -${S+13}" class="skull"/><circle r="${S+14}" class="skull"/>`;
  M.ch.forEach((c,i)=>{const [a,b]=c.split('-').map(e=>POS[e].map(v=>v*S));h+=`<g class="link ${mask[i]?'on':''}" data-i="${i}" tabindex="0" role="checkbox" aria-checked="${!!mask[i]}" aria-label="Sensor link ${c}"><line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" class="hit"/><line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" class="bar"/></g>`});
  const used=new Set(M.ch.filter((c,i)=>mask[i]).flatMap(c=>c.split('-')));
  for(const e in POS){const [x,y]=POS[e].map(v=>v*S);h+=`<circle cx="${x}" cy="${y}" r="8.5" class="el ${used.has(e)?'on':''}"/><text x="${x}" y="${y+2.6}" class="${used.has(e)?'on':''}">${e}</text>`}
  $('head').innerHTML=h;
}
function heat(){            // which links matter now: change of the score when one link is taken away
  const s=Math.max(0,Math.min(N-4,Math.floor(t)-4)), g=gain(), n=count(), base=net(X,s*FS,N*FS,mask,g), lo=p=>Math.log(p/(1-p+1e-9)+1e-9);
  document.querySelectorAll('.link').forEach((l,i)=>{let w=2;if(mask[i]&&n>1){mask[i]=0;w=2+Math.min(9,Math.max(0,(lo(base)-lo(net(X,s*FS,N*FS,mask,g)))*4));mask[i]=1}else if(mask[i])w=5;l.lastChild.style.strokeWidth=w});
}
function size(c){const d=Math.min(2,devicePixelRatio||1),w=c.clientWidth,h=c.clientHeight;if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d)}const g=c.getContext('2d');g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,h);return[g,w,h]}
function traces(){
  const [g,w,h]=size($('eeg')),L=62,span=w<520?10:20,t0=Math.max(0,Math.min(N-span,t-span)),row=(h-22)/18,px=(w-L)/(span*FS);
  g.fillStyle=css('--mark');for(const[a,b]of clip.seizures){const x0=Math.max(L,L+(a-t0)*FS*px),x1=Math.min(w,L+(b-t0)*FS*px);if(x1>x0)g.fillRect(x0,0,x1-x0,h-22)}
  g.strokeStyle=css('--grid');g.fillStyle=css('--mute');g.font='12px '+css('--font');g.textAlign='center';
  for(let s=Math.ceil(t0);s<=t0+span;s++){const x=L+(s-t0)*FS*px;g.globalAlpha=s%5?.5:1;g.beginPath();g.moveTo(x,0);g.lineTo(x,h-22);g.stroke();g.globalAlpha=1;if(s%5===0&&x<w-14&&x>L+10)g.fillText(fmt(s),x,h-6)}
  g.textAlign='left';g.save();
  const i0=Math.floor(t0*FS),i1=Math.min(N*FS-1,Math.floor(Math.min(t,t0+span)*FS)),amp=row/3.2;
  M.ch.forEach((c,k)=>{const y=row*(k+.5);g.fillStyle=mask[k]?css('--ink'):css('--off');g.fillText(c,0,y+4);g.strokeStyle=mask[k]?css('--trace'):css('--off');g.lineWidth=mask[k]?1:.7;g.beginPath();for(let i=i0;i<=i1;i++){const v=Math.max(-2.2,Math.min(2.2,X[k*N*FS+i])),x=L+(i/FS-t0)*FS*px;i===i0?g.moveTo(x,y-v*amp):g.lineTo(x,y-v*amp)}g.stroke()});g.restore();
}
function strip(){
  const [g,w,h]=size($('score')),L=62,b=h-22,top=8,X0=s=>L+(w-L-2)*s/N,Y=v=>b-(b-top)*v,T=thr();
  g.font='12px '+css('--font');g.fillStyle=css('--mark');for(const[a,c]of clip.seizures)g.fillRect(X0(a),top,X0(c)-X0(a),b-top);
  g.strokeStyle=css('--grid');g.beginPath();g.moveTo(L,b);g.lineTo(w,b);g.stroke();
  g.fillStyle=css('--mute');g.textAlign='center';for(let s=60;s<N;s+=60)g.fillText(fmt(s),X0(s),h-6);g.textAlign='left';g.fillText('Alarm',0,Y(T)+4);
  g.strokeStyle=css('--alarm');g.setLineDash([5,4]);g.beginPath();g.moveTo(L,Y(T));g.lineTo(w,Y(T));g.stroke();g.setLineDash([]);
  g.lineWidth=2;for(let s=14;s<=N;s++){g.strokeStyle=score[s]>T?css('--alarm'):css('--trace');g.globalAlpha=s>t?.3:1;g.beginPath();g.moveTo(X0(s-1),Y(score[s-1]));g.lineTo(X0(s),Y(score[s]));g.stroke()}
  g.globalAlpha=1;g.lineWidth=1;g.strokeStyle=css('--ink');g.beginPath();g.moveTo(X0(t),0);g.lineTo(X0(t),b);g.stroke();
}
function verdict(){
  const a=alarms(),hits=clip.seizures.map(([p,q])=>{for(let s=p;s<=Math.min(N,q+10);s++)if(score[s]>thr())return s-p;return null}),fa=a.filter(s=>!near(s)).length;
  const f=hits.filter(x=>x!==null), n=clip.seizures.length;
  $('verdict').className=f.length===n?'ok':'miss';
  $('verdict').textContent=(n>1?`${f.length} of ${n} seizures caught`:f.length?'Seizure caught':'Seizure missed')+(f.length?`, ${f[0]===0?'at the same second as':f[0]+' s after'} the doctors’ mark`:'')+(fa?`. ${fa} false alarm${fa>1?'s':''} in this clip`:'')+'.';
}
function table(){
  const l=layout();$('rows').innerHTML=Object.keys(SETS).sort((a,b)=>M.results[b].found-M.results[a].found).map(n=>{const r=M.results[n],p=100*r.found/r.total;return `<button data-set="${n}" class="row" aria-pressed="${l===n}"><span class="n">${NAMES[n]}<small>${idx(n).length} link${idx(n).length>1?'s':''}</small></span><span class="b"><i style="width:${p}%"></i></span><span class="v">${Math.round(p)} %</span></button>`}).join('');
}
function draw(){traces();strip();$('time').textContent=fmt(t);$('now').textContent=score[Math.floor(t)]>thr()?'Alarm':'No alarm';$('now').className=score[Math.floor(t)]>thr()?'al':''}
function change(){run();head();heat();verdict();table();draw();$('count').textContent=count()+(count()>1?' links on':' link on')+(layout()?'':'. This mix was not tested on its own')}
let ht=0;
function tick(n){if(playing&&!drag&&clip){t+=Math.min(.1,(n-last)/1000)*4;if(t>N)t=14;draw();if(n-ht>700){heat();ht=n}}last=n;requestAnimationFrame(tick)}
async function pick(id){
  const c=M.clips.find(c=>c.id===id);if(!cache[id])cache[id]=await (await fetch(BASE+id+'.json')).json();
  const b=atob(cache[id].data);X=new Float32Array(b.length);for(let i=0;i<b.length;i++)X[i]=((b.charCodeAt(i)<<24)>>24)/20;
  clip=c;N=cache[id].n;net=seizureNet(M.nets[c.net]);t=Math.max(14,c.seizures[0][0]-8);
  document.querySelectorAll('[data-clip]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.clip===id));change();
}
const BASE=document.currentScript?.dataset.base||'';
const toggle=i=>{if(mask[i]&&count()===1)return;mask[i]^=1;change()};
const setP=p=>{playing=p;$('play').textContent=p?'Pause':'Play'};
(async()=>{
  M=await (await fetch(BASE+'model.json')).json();
  $('clips').innerHTML=M.clips.map(c=>`<button data-clip="${c.id}">${c.label}</button>`).join('');
  $('clips').onclick=e=>{const b=e.target.closest('button');if(b)pick(b.dataset.clip)};
  $('rows').onclick=e=>{const b=e.target.closest('button');if(!b)return;mask.fill(0);idx(b.dataset.set).forEach(i=>mask[i]=1);const n=b.dataset.set;change();$('rows').querySelector(`[data-set="${n}"]`).focus({preventScroll:true})};
  $('head').onclick=e=>{const l=e.target.closest('.link');if(l)toggle(+l.dataset.i)};
  $('head').onkeydown=e=>{const l=e.target.closest('.link');if(l&&(e.key===' '||e.key==='Enter')){e.preventDefault();const i=l.dataset.i;toggle(+i);$('head').querySelector(`[data-i="${i}"]`).focus()}};
  $('play').onclick=()=>setP(!playing);setP(playing);
  const s=$('score'),go=e=>{const r=s.getBoundingClientRect();t=Math.max(14,Math.min(N,(e.clientX-r.left-62)/(r.width-64)*N));heat();draw()};
  s.onpointerdown=e=>{drag=true;s.setPointerCapture(e.pointerId);go(e)};s.onpointermove=e=>drag&&go(e);s.onpointerup=s.onpointercancel=()=>drag=false;
  s.onkeydown=e=>{const d={ArrowLeft:-2,ArrowRight:2}[e.key];if(d){e.preventDefault();t=Math.max(14,Math.min(N,t+d));heat();draw()}};
  await pick(M.clips[0].id);new ResizeObserver(draw).observe($('eeg'));requestAnimationFrame(tick);window.ready=true;
})();
}
