fetch('/assets/sepsis-alarms/model.json').then(r=>r.json()).then(M=>{

const $=i=>document.getElementById(i);
const V=[['Age','Age','years',0],['WBC','White blood cells','× 10⁹/L',1],['hgb','Haemoglobin','g/dL',1],['PLT','Platelets','× 10⁹/L',0],['RBC','Red blood cells','× 10¹²/L',1],['MCV','Red cell size (MCV)','fL',0],['CRP','CRP','mg/L',0]];
let st={v:{...M.sep,sx:1},t:0,s:80};
const mod=()=>M.models[st.t?'crp':'cbc'];
function score(m,v){let z=m.base;const x=m.f.map(k=>k=='lcrp'?Math.log1p(v.CRP):v[k]);for(const t of m.trees){let n=t[0];while(n.length>1)n=t[x[n[0]]<=n[1]?n[2]:n[3]];z+=n[0]}return z}
function rate(m,z){const a=m.cz,b=m.cr;if(z<=a[0])return b[0];for(let i=1;i<a.length;i++)if(z<=a[i])return b[i-1]+(b[i]-b[i-1])*(z-a[i-1])/(a[i]-a[i-1]);return b[b.length-1]}
self.SEP={M,score};
$('f').innerHTML=V.map(([k,n,u,d])=>`<div id="w-${k}"><label for="i-${k}">${n}<span id="o-${k}"></span></label><input type="range" id="i-${k}" min="${k=='CRP'?3:Math.ceil(M.rng[k][0]*(d?10:1))/(d?10:1)}" max="${Math.floor(M.rng[k][1])}" step="${d?.1:1}"></div>`).join('')+`<div><b>Sex</b><div class="bs"><button id="x0">Female</button><button id="x1">Male</button></div></div>`;
const N=1000,ns=Math.round(N*M.sepsis/M.n);
// fixed shuffled order, so dots keep their place
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647,ord=[...Array(N).keys()];for(let i=N-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[ord[i],ord[j]]=[ord[j],ord[i]]}
function calc(){const m=mod(),i=st.s-50,c=Math.round(ns*m.tpr[i]);return{c,m:ns-c,a:Math.round((N-ns)*m.fpr[i]),th:m.th[i]}}
function dots(r){const c=$('dots'),W=c.clientWidth;if(!W)return;const col=W<500?25:40,s=W/col,H=s*N/col,p=devicePixelRatio||1;c.style.height=H+'px';c.width=W*p;c.height=H*p;const g=c.getContext('2d');g.scale(p,p);
ord.forEach((o,i)=>{const x=(o%col+.5)*s,y=(Math.floor(o/col)+.5)*s,R=s*.36;g.beginPath();if(i<ns&&i>=r.c){g.arc(x,y,R-1.2,0,7);g.lineWidth=2.4;g.strokeStyle='#c4261d';g.stroke();return}g.arc(x,y,R,0,7);g.fillStyle=i<ns?'#c4261d':i<ns+r.a?'#f0a030':'#dbe3ea';g.fill()})}
function draw(){const r=calc(),m=mod(),v=st.v;$('c').textContent=r.c;$('m').textContent=r.m;$('a').textContent=r.a;$('sv').textContent=st.s;$('sens').value=st.s;
$('t0').setAttribute('aria-pressed',!st.t);$('t1').setAttribute('aria-pressed',!!st.t);
const o=Math.round((N-ns)*M.models.cbc.fpr[st.s-50]),q=Math.round((N-ns)*M.models.crp.fpr[st.s-50]);
$('gain').textContent=st.t?`Adding CRP takes false alarms from ${o} to ${q} while catching the same share of sepsis patients.`:`Now add the CRP test: false alarms would fall from ${o} to ${q}.`;
$('dots').setAttribute('aria-label',`Of 1,000 hospital patients, ${r.c} with sepsis raise an alarm, ${r.m} with sepsis are missed and ${r.a} without sepsis raise a false alarm`);dots(r);
for(const[k,,u,d]of V){$('i-'+k).value=v[k];$('o-'+k).textContent=(+v[k]).toFixed(d)+' '+u}
$('w-CRP').style.opacity=st.t?1:.45;$('i-CRP').disabled=!st.t;
$('x0').setAttribute('aria-pressed',!v.sx);$('x1').setAttribute('aria-pressed',!!v.sx);
const z=score(m,v),p=rate(m,z)*100;$('risk').textContent=p<1?'under 1':p.toFixed(0);
const al=z>=r.th;$('say').textContent=al?'Alarm raised at the level set above':'No alarm at the level set above';$('say').style.color=al?'var(--red)':'var(--blue)';
const D=V.filter(([k])=>k!='CRP'||st.t).map(([k,n])=>[n,z-score(m,{...v,[k]:M.ref[k]})]).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1]));
$('d').innerHTML=D.map(([n,x])=>{const w=Math.min(50,Math.abs(x)/2.5*50);return`<div class="d"><span>${n.replace(' (MCV)','')}</span><i><u style="width:${w}%;left:${x>0?50:50-w}%;background:${x>0?'var(--red)':'var(--blue)'}"></u></i></div>`}).join('');
for(const b of $('ex').children)b.setAttribute('aria-pressed',V.every(([k])=>v[k]==M[b.dataset.e][k])&&v.sx==1)}
const fa=k=>{const m=M.models[k];return m.fpr[30]*(M.n-M.sepsis)/(m.tpr[30]*M.sepsis)};
$('bars').innerHTML=[['Blood count only','cbc'],['Blood count and CRP','crp']].map(([n,k])=>`<div class="b"><span>${n}</span><i style="width:${fa(k)/fa('cbc')*100}%"></i><b>${fa(k).toFixed(1)}</b></div>`).join('');
$('sens').oninput=e=>{st.s=+e.target.value;draw()};$('t0').onclick=()=>{st.t=0;draw()};$('t1').onclick=()=>{st.t=1;draw()};
$('x0').onclick=()=>{st.v.sx=0;draw()};$('x1').onclick=()=>{st.v.sx=1;draw()};
for(const[k]of V)$('i-'+k).oninput=e=>{st.v[k]=+e.target.value;draw()};
for(const b of $('ex').children)b.onclick=()=>{st.v={...M[b.dataset.e],sx:1};draw()};
draw();new ResizeObserver(()=>dots(calc())).observe($('dots').parentNode);
}).catch(()=>{document.getElementById('gain').textContent='The model could not be loaded. Please reload the page.'});
