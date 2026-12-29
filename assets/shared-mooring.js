/* CiMFlow3D floating farm: page code. Needs three.js r128, floating-solver.js and shared-mooring-farm.js. */
{
const $=i=>document.getElementById(i),N=10,DEG=180/Math.PI,V3=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
let sim,hist=[],run=true,acc=0,last=0,sel=null,tcut=null,lastU=0,cam={a:-2.05,e:.62,d:9200,t:V3(0,0,-150)},goal=null;
const ST=()=>+$('R').value/100,drift=()=>{const p=sim.offsets();return p.map(o=>Math.hypot(o[0],o[1]))};
// ---- colours: calm blue, amber, red
const RAMP=[[0,[38,112,168]],[.4,[38,112,168]],[.62,[240,170,40]],[.85,[214,60,40]],[1,[184,22,44]]],ramp=u=>{u=Math.max(0,Math.min(1,u));let i=1;while(RAMP[i][0]<u)i++;const [a,p]=RAMP[i-1],[b,q]=RAMP[i],f=(u-a)/(b-a||1);return p.map((v,k)=>v+(q[k]-v)*f)};
const css=c=>`rgb(${c.map(Math.round).join(',')})`;
// ---- scene
const R=new THREE.WebGLRenderer({antialias:true});R.setPixelRatio(Math.min(2,devicePixelRatio||1));$('v').prepend(R.domElement);
const S=new THREE.Scene(),C=new THREE.PerspectiveCamera(36,1,60,40000);C.up.set(0,0,1);S.background=new THREE.Color('#bfdcea');S.fog=new THREE.Fog('#bfdcea',24000,40000);
S.add(new THREE.HemisphereLight('#ffffff','#5d8ba3',.95));const sun=new THREE.DirectionalLight('#fff4e0',.6);sun.position.set(-.5,-.7,.8);S.add(sun);
const bed=new THREE.Mesh(new THREE.PlaneGeometry(60000,60000),new THREE.MeshBasicMaterial({color:'#8fb9cb'}));bed.position.z=-606;S.add(bed);
const sea=new THREE.Mesh(new THREE.PlaneGeometry(60000,60000),new THREE.MeshBasicMaterial({color:'#4f9dbd',transparent:true,opacity:.24,depthWrite:false}));sea.renderOrder=2;S.add(sea);
const mat=c=>new THREE.MeshPhongMaterial({color:c,shininess:20}),white=mat('#ffffff'),yel=mat('#f0b429');
const cyl=(r0,r1,h,m,z)=>{const g=new THREE.Mesh(new THREE.CylinderGeometry(r1,r0,h,18),m);g.rotation.x=Math.PI/2;g.position.z=z+h/2;return g},Z=3;
const tur=Array.from({length:N},()=>{const g=new THREE.Group(),r=new THREE.Group();g.add(cyl(7*Z,7*Z,132,yel,-120),cyl(4.2*Z,2.8*Z,107*Z,white,12));const n=new THREE.Mesh(new THREE.BoxGeometry(16*Z,6*Z,6*Z),white);n.position.set(3*Z,0,119*Z);g.add(n);
 r.position.set(-7*Z,0,119*Z);for(let i=0;i<3;i++){const s=new THREE.Shape();s.moveTo(-2*Z,2*Z);s.lineTo(-3.4*Z,20*Z);s.lineTo(-.6*Z,89*Z);s.lineTo(.6*Z,89*Z);s.lineTo(2.4*Z,20*Z);s.lineTo(2*Z,2*Z);const b=new THREE.Mesh(new THREE.ShapeGeometry(s),new THREE.MeshPhongMaterial({color:'#ffffff',side:THREE.DoubleSide}));const h=new THREE.Group();b.matrixAutoUpdate=false;b.matrix.set(0,0,1,0,1,0,0,0,0,1,0,0,0,0,0,1);h.add(b);h.rotation.x=i*2*Math.PI/3;r.add(h)}
 g.add(r);g.rot=r;S.add(g);return g});
const ring=Array.from({length:N},()=>{const m=new THREE.Mesh(new THREE.RingGeometry(52,66,40),new THREE.MeshBasicMaterial({color:'#0a3154',side:THREE.DoubleSide}));m.position.z=3;S.add(m);return m});
const arrow=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({color:'#b8162c',side:THREE.DoubleSide}));arrow.position.z=5;S.add(arrow);
const NS=22,rope=new THREE.InstancedMesh(new THREE.CylinderGeometry(1,1,1,6),new THREE.MeshBasicMaterial({color:'#ffffff'}),40*(NS+6)),cl=new THREE.InstancedMesh(new THREE.SphereGeometry(1,12,8),mat('#40505c'),20),an=new THREE.InstancedMesh(new THREE.CylinderGeometry(26,26,60,14),mat('#51402a'),32);
for(const m of [rope,cl,an]){m.frustumCulled=false;S.add(m)}rope.setColorAt(0,new THREE.Color('#fff'));
const M=new THREE.Matrix4(),q0=new THREE.Quaternion(),qx=new THREE.Quaternion().setFromAxisAngle(V3(1,0,0),Math.PI/2),Y=V3(0,1,0),Q=new THREE.Quaternion(),va=V3(),vb=V3(),vd=V3(),col=new THREE.Color();
$('labels').innerHTML=Array.from({length:N},()=>'<span></span>').join('');const lab=[...$('labels').children];
let pts=[]; // line points of the last picture, for tapping
function draw(){
 const A=sim.A,B=sim.points(sim.s.map(s=>s.s)),d=drift(),w=cam.d*.00165,use=sim.use();let n=0,c=0,a=0;pts=[];
 A.lines.forEach((l,k)=>{if(!l.shared){M.compose(vd.set(...l.anchor).setZ(-585),qx,vb.set(1,1,1));an.setMatrixAt(a++,M)}
  if(sim.broken.has(k)){pts.push(null);return}
  const P=Farm.shape(l,sim.fair(B[l.p],l.fa).p,l.shared?sim.fair(B[l.q],l.fb).p:l.anchor,sim.st[k],NS);pts.push(P);const cc=ramp(use[k]),r=sel===k?w*2.1:w;col.setRGB(cc[0]/255,cc[1]/255,cc[2]/255);
  for(let i=0;i+1<P.length;i++){va.set(...P[i]);vb.set(...P[i+1]);vd.copy(vb).sub(va);const L=vd.length()||1;Q.setFromUnitVectors(Y,vd.multiplyScalar(1/L));M.compose(va.add(vb).multiplyScalar(.5),Q,vd.set(r,L*1.01,r));rope.setMatrixAt(n,M);rope.setColorAt(n++,col)}
  if(l.shared){const g=sim.st[k].c.segs,A0=P[0],B0=P[P.length-1],h=Math.hypot(B0[0]-A0[0],B0[1]-A0[1]);for(const s of [g[1],g[2]]){const f=s[0]/h;M.compose(vd.set(A0[0]+(B0[0]-A0[0])*f,A0[1]+(B0[1]-A0[1])*f,A0[2]+s[1]),q0,vb.setScalar(w*2.4));cl.setMatrixAt(c++,M)}}});
 rope.count=n;cl.count=c;an.count=a;for(const m of [rope,cl,an])m.instanceMatrix.needsUpdate=true;rope.instanceColor.needsUpdate=true;
 const W=R.domElement.clientWidth,H=R.domElement.clientHeight,yaw=sim.wdir/DEG;view();const far=d.indexOf(Math.max(...d));
 tur.forEach((g,i)=>{const s=sim.s[i],p=s.pose();g.position.set(p[0],p[1],p[2]);g.quaternion.set(s.s[4],s.s[5],s.s[6],s.s[3]).multiply(Q.setFromAxisAngle(vd.set(0,0,1),yaw-p[5]));ring[i].position.x=sim.home[i][0];ring[i].position.y=sim.home[i][1];ring[i].visible=d[i]>75;
  vd.set(p[0],p[1],-110).project(C);const e=lab[i],on=vd.z<1&&Math.abs(vd.x)<1&&Math.abs(vd.y)<1;e.style.display=on?'':'none';if(on){const x=(vd.x+1)*W/2,y=(1-vd.y)*H/2;e.textContent=d[i]>150?`${i+1}: ${big(d[i])} m`:i+1;e.className=d[i]>150?'far':'';e.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,4px)`}});
 const p=sim.s[far].pose(),o=sim.home[far];arrow.visible=d[far]>75;if(arrow.visible){arrow.position.set((p[0]+o[0])/2,(p[1]+o[1])/2,5);arrow.scale.set(d[far],w*4,1);arrow.rotation.z=Math.atan2(p[1]-o[1],p[0]-o[0])}
 R.render(S,C);
 $('o1').textContent=big(d[far])+' m';const mu=Math.max(...use.map(u=>u||0));$('o2').textContent=Math.round(mu*100)+'% of strength';$('o3').textContent=tcut===null?'no break':clock(sim.t-tcut);
 va.copy(cam.t).project(C);vb.set(cam.t.x+300*Math.cos(yaw),cam.t.y+300*Math.sin(yaw),cam.t.z).project(C);wa.setAttribute('transform',`rotate(${Math.atan2((va.y-vb.y)*H,(vb.x-va.x)*W)*DEG+90})`)}
const wa=$('wa'),clock=t=>Math.floor(t/60)+' min '+String(Math.floor(t%60)).padStart(2,'0')+' s';
function view(){if(goal){cam.t.lerp(goal.t,.07);cam.d+=(goal.d-cam.d)*.07;if(Math.abs(goal.d-cam.d)<20&&cam.t.distanceTo(goal.t)<20)goal=null}
 const d=cam.d;C.position.set(cam.t.x+d*Math.cos(cam.e)*Math.cos(cam.a),cam.t.y+d*Math.cos(cam.e)*Math.sin(cam.a),cam.t.z+d*Math.sin(cam.e));C.lookAt(cam.t);C.updateMatrixWorld()}
const wide=()=>R.domElement.clientWidth/R.domElement.clientHeight;
const farmView=()=>({t:V3(0,0,-150),d:wide()>1?Math.min(15500,18500/Math.sqrt(wide())):21000}),near=i=>({t:V3(sim.home[i][0]+350,sim.home[i][1],-120),d:wide()>1.2?4700:6600});
// ---- run
const word=k=>{const l=sim.A.lines[k];return l.shared?`Line between turbines ${l.p+1} and ${l.q+1}`:`Anchor line of turbine ${l.p+1}`};
const waves=()=>{const h=+$('H').value;return h?Float.Waves.jonswap(h,Math.max(6,4.5*Math.sqrt(h)),600,{n:10,seed:5,dir:+$('D').value/DEG}):Float.Waves.still(600)};
/* the anchor line of turbine 3 that faces the wind best */
const upwind=A=>{const D=+$('D').value;let b=-2,w=0;A.lines.forEach((l,k)=>{if(l.shared||l.p!==2)return;const c=Math.cos((l.head-D-180)/DEG);if(c>b){b=c;w=k}});return w};
function start(first){const A=Farm.layout($('lay').value);sim=new Farm.FarmSim(A,{U:+$('U').value,wdir:+$('D').value,waves:waves(),dt:.5,strength:ST()});hist=[];acc=0;tcut=null;sel=null;$('pick').hidden=true;rec();
 cut(first??upwind(A));stops();say();draw();charts()}
function cut(k){sim.cut(k);if(tcut===null)tcut=sim.t;sel=null;$('pick').hidden=true;const l=sim.A.lines[k];goal=near(l.p);say()}
let who=null;
function stops(){const v=$('stop').value;if(v!=='one')who=null;else if(who===null)who=sim.log.length?target():0;sim.want=sim.want.map((_,i)=>v==='all'||v==='one'&&i===who?0:1)}
/* the turbine that will drift: the one whose remaining lines balance farthest from home */
function target(){const s=Farm.statics(sim.A,sim.load(),sim.broken),d=s.X.map((p,i)=>Math.hypot(p[0]-sim.home[i][0],p[1]-sim.home[i][1]));return d.indexOf(Math.max(...d))}
function say(){const L=sim.log,m=$('msg');if(!L.length){m.textContent='All lines hold.';m.className='';return}
 const auto=L.filter(x=>x.auto),f=L.find(x=>!x.auto)||L[0];const hand=L.filter(x=>!x.auto),low=k=>word(k).replace(/^./,c=>c.toLowerCase());let t=hand.length>1?`${hand.length} lines were cut, the last one: ${low(hand[hand.length-1].k)}.`:`${word(f.k)} was cut.`;
 if(auto.length)t+=` ${auto.length===1?'Then one more line broke by itself':`Then ${auto.length} more lines broke by themselves`}: ${auto.slice(0,3).map(x=>low(x.k)+' after '+clock(x.t-f.t)).join(', ')}${auto.length>3?' and others':''}.`;
 else t+=sim.t-f.t>900?' The other lines held.':' The other lines hold so far.';m.textContent=t;m.className=auto.length?'bad':''}
let nlog=0;
function rec(){const d=drift(),u=Math.max(...sim.use().map(x=>x||0));lastU=u;hist.push([sim.t,u*100,...d]);if(hist.length>900)hist=hist.filter((_,i)=>i%2===0)}
function charts(){const t1=Math.max(600,sim.t);const box=(id,ymax,rows,fmt)=>{const s=$(id),w=s.clientWidth,X=t=>44+t/t1*(w-50),Yy=v=>176-Math.min(v,ymax)/ymax*160;let g=[0,.5,1].map(f=>`<path d="M44 ${Yy(f*ymax)}H${w}" stroke="#d5e1e9"/><text x="38" y="${Yy(f*ymax)+5}" text-anchor="end">${fmt(f*ymax)}</text>`).join('');const st=t1>3600?1200:t1>1500?600:300;for(let t=0;t<=t1;t+=st)g+=`<text x="${X(t)}" y="198" text-anchor="${t?'middle':'start'}">${t/60}${t+st>t1?' min':''}</text>`;
  for(const [k,c,sw] of rows)g+=`<path d="${hist.map((h,i)=>(i?'L':'M')+X(h[0]).toFixed(1)+' '+Yy(h[k]).toFixed(1)).join('')}" fill="none" stroke="${c}" stroke-width="${sw}"/>`;s.innerHTML=g+(rows.end?rows.end(X,Yy):'')};
 const h=hist[hist.length-1],f=h.slice(2).indexOf(Math.max(...h.slice(2))),mx=Math.max(200,...hist.map(r=>Math.max(...r.slice(2))))*1.08,top=[100,200,300,400,600,800,1000,1500,2000,3000,4000,6000,8000,12000].find(v=>v>=mx)||Math.ceil(mx/5000)*5000;
 const rows=[...Array(N).keys()].filter(i=>i!==f).map(i=>[i+2,'#8fb1c6',1.5]);rows.push([f+2,'#b8162c',3]);rows.end=(X,Yy)=>{const x=X(h[0]),e=x>X(t1)*.6;return `<text x="${e?x-4:x+8}" y="${Math.max(12,Yy(h[f+2])-9)}" text-anchor="${e?'end':'start'}" style="fill:#b8162c;font-weight:700">Turbine ${f+1}</text>`};box('c1',top,rows,big);
 box('c2',100,[[1,'#075da1',3]],v=>v+'%')}
// ---- every line, every direction
let job=0;const away=(A,e)=>Math.max(...e.X.map((p,j)=>Math.hypot(p[0]-A.pos[j][0],p[1]-A.pos[j][1]))),big=v=>Math.round(v).toLocaleString('en-GB');
function testAll(){const id=++job,U=+$('U').value,st=ST(),T=Farm.thrust(U,0,1)+Farm.tower(U),D=24,res=['shared','single'].map(k=>{const A=Farm.layout(k);return {A,k,max:null,ch:A.lines.map(()=>0),need:0,far:0,n:0,c:0,b:0}});
 let i=0;$('ts').textContent='Testing…';
 const go=()=>{if(id!==job)return;const t0=performance.now();while(i<2*D&&performance.now()-t0<30){const r=res[i%2],a=Math.floor(i/2)*360/D,l=Farm.dir(a).map(v=>v*T),b=Farm.statics(r.A,l);r.A.lines.forEach((L,k)=>{const s=Farm.statics(r.A,l,new Set([k]),b);let u=0;s.T.forEach((t,j)=>u=Math.max(u,t/r.A.lines[j].MBL));r.need=Math.max(r.need,u);let e=s;r.n++;if(u>st){e=Farm.chain(r.A,l,k,b,st);r.ch[k]++;r.c++;r.b=Math.max(r.b,e.order.length)}r.far=Math.max(r.far,away(r.A,e))});i++}
  if(i<2*D){$('ts').textContent=`Testing breaks: ${res[0].n+res[1].n} of ${D*(res[0].A.lines.length+res[1].A.lines.length)}`;setTimeout(go,0);return}
  const l=Farm.dir(+$('D').value).map(v=>v*T);for(const r of res){const b=Farm.statics(r.A,l);r.max=r.A.lines.map((_,k)=>away(r.A,Farm.chain(r.A,l,k,b,st)))}
  const [s,o]=res,pc=v=>Math.ceil(v*100)+'%';$('th').textContent=s.c?`At ${Math.round(st*100)}% rope strength, one break can bring down more lines`:s.far<o.far?'Sharing lines cuts the drift, but the other ropes work harder':'Every line, every wind direction';
  $('ts').textContent=`${big(s.n+o.n)} breaks tested at ${U} m/s wind and ${Math.round(st*100)}% rope strength, in ${D} wind directions.`;
  $('maps').innerHTML=res.map(r=>`<div><h3>${r.k==='shared'?'Shared lines':'Three own lines each'}</h3>${map(r)}<div class="fig"><b>${big(r.far)} m</b><span>farthest any turbine drifts</span><b>${pc(r.need)}</b><span>of new rope strength needed so that no second line breaks</span><b>${r.c}</b><span>of ${r.n} breaks start a chain reaction${r.c?`, up to ${r.b} lines in all`:''}</span></div></div>`).join('')};go()}
function map(r){const X=x=>250+x/5700*245,Yy=y=>220-y/5000*212;let g='';r.A.lines.forEach((l,k)=>{const a=r.A.pos[l.p],b=l.shared?r.A.pos[l.q]:l.anchor,c=['#7fc0ea','#f6b73c','#ff6b57','#ff6b57'][r.max[k]<250?0:r.max[k]<800?1:2];g+=`<path d="M${X(a[0]).toFixed(1)} ${Yy(a[1]).toFixed(1)}L${X(b[0]).toFixed(1)} ${Yy(b[1]).toFixed(1)}" stroke="${c}" stroke-width="${r.max[k]<250?3:5}" stroke-linecap="round"/>`});r.A.lines.forEach(l=>{if(!l.shared)g+=`<rect x="${X(l.anchor[0])-3.5}" y="${Yy(l.anchor[1])-3.5}" width="7" height="7" fill="#c3d9e8"/>`});
 r.A.pos.forEach((p,i)=>g+=`<circle cx="${X(p[0])}" cy="${Yy(p[1])}" r="12" fill="#fff"/><text x="${X(p[0])}" y="${Yy(p[1])+5}" text-anchor="middle" style="fill:#0a3154;font-weight:700">${i+1}</text>`);
 g+=[['#7fc0ea','under 250 m'],['#f6b73c','250 to 800 m'],['#ff6b57','over 800 m']].map(([c,t],i)=>`<path d="M330 ${380+i*22}h26" stroke="${c}" stroke-width="5" stroke-linecap="round"/><text x="366" y="${385+i*22}">${t}</text>`).join('');g+=`<g transform="translate(70 60) rotate(${-+$('D').value})"><path d="M-34 -5H12V-14L34 0 12 14V5H-34Z" fill="#fff"/></g><text x="70" y="112" text-anchor="middle">wind</text>`;return `<svg viewBox="0 0 500 440" role="img" aria-label="Map of ten turbines and their lines, coloured by drift after a break">${g}</svg>`}
// ---- fixed facts: from our test runs
const BAR=[['Shared lines',[['All keep running',605],['Drifting turbine stopped',403],['All ten stopped',252]]],['Three own lines each',[['All keep running',1360],['Drifting turbine stopped',1066],['All ten stopped',1066]]]];
$('bars').innerHTML=BAR.map(([h,r],j)=>`<h3>${h}</h3>`+r.map(([t,v])=>`<div class="bar"><span>${t}</span><div><i style="width:${v/1360*82}%;background:${j?'#8fb1c6':'#075da1'}"></i><b>${big(v)} m</b></div></div>`).join('')).join('');
$('chk').innerHTML=[['Drift after an upwind line breaks, shared lines','585 m','580 m'],['The same, three own lines','1,340 m','1,370 m'],['Line pulls in the broken farms','same to 0.1 kN','MoorPy'],['Heaviest line, two-turbine farm','3,048 to 3,065 kN','3,053 to 3,097 kN']].map(r=>`<tr>${r.map((c,i)=>`<td${i?'':' class="name"'}>${c}</td>`).join('')}</tr>`).join('');
// ---- controls
const out=()=>{$('Uo').textContent=$('U').value+' m/s';$('Do').textContent=$('D').value+'°';$('Ho').textContent=+$('H').value?$('H').value+' m':'calm';$('Ro').textContent=$('R').value+'%';$('wt').textContent=$('U').value+' m/s'};
for(const i of ['U','D','H','R'])$(i).oninput=out;
$('lay').onchange=$('H').onchange=()=>start();$('D').onchange=$('U').onchange=$('R').onchange=()=>{start();testAll()};$('rs').onclick=()=>start();$('stop').onchange=()=>stops();
$('pp').onclick=()=>{run=!run;$('pp').textContent=run?'Pause':'Continue'};
const zoom=f=>{goal=null;cam.d=Math.max(1500,Math.min(26000,cam.d*f));draw()};$('zi').onclick=()=>zoom(.8);$('zo').onclick=()=>zoom(1.25);$('zf').onclick=()=>{goal=farmView();if(!run){cam.t.copy(goal.t);cam.d=goal.d;goal=null;draw()}};
$('px').onclick=()=>{sel=null;$('pick').hidden=true;draw()};$('pc').onclick=()=>{if(sel!==null)cut(sel);if(!run)$('pp').click()};
const el=R.domElement;let dr=null,mv=0;
el.onpointerdown=e=>{dr=[e.clientX,e.clientY];mv=0;el.setPointerCapture(e.pointerId)};
el.onpointermove=e=>{if(!dr)return;const x=e.clientX-dr[0],y=e.clientY-dr[1];mv+=Math.abs(x)+Math.abs(y);cam.a-=x*.005;cam.e=Math.max(.06,Math.min(1.5,cam.e+y*.004));dr=[e.clientX,e.clientY];if(!run)draw()};
el.onpointercancel=()=>dr=null;el.onpointerup=e=>{if(!dr)return;dr=null;if(mv<8){const b=el.getBoundingClientRect();tap(e.clientX-b.left,e.clientY-b.top)}};
function tap(x,y){const W=el.clientWidth,H=el.clientHeight;let best=26,k=null;pts.forEach((P,i)=>{if(!P)return;let a=null;for(const p of P){vd.set(...p).project(C);const q=vd.z<1?[(vd.x+1)*W/2,(1-vd.y)*H/2]:null;if(a&&q){const dx=q[0]-a[0],dy=q[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1))),d=Math.hypot(a[0]+t*dx-x,a[1]+t*dy-y);if(d<best){best=d;k=i}}a=q}});sel=k;$('pick').hidden=k===null;pick();if(!run)draw()}
function pick(){if(sel===null)return;if(sim.broken.has(sel)){sel=null;$('pick').hidden=true;return}$('pt').textContent=`${word(sel)}. Pull ${(sim.st[sel].T/1e6).toFixed(1)} MN, ${Math.round(sim.use()[sel]*100)}% of its strength.`}
const size=()=>{const w=$('v').clientWidth,h=$('v').clientHeight;R.setSize(w,h,false);C.aspect=w/h;C.updateProjectionMatrix()};
let tick=0,seen=true,nr=0;const io=new IntersectionObserver(e=>seen=e[e.length-1].isIntersecting);io.observe($('tool'));
function frame(now){requestAnimationFrame(frame);const d=Math.min(.1,(now-last)/1e3);last=now;if(!run||!seen||document.hidden)return;acc=Math.min(acc+d*+$('S').value,8);const b=performance.now();while(acc>=sim.dt&&performance.now()-b<22){sim.step();acc-=sim.dt;if(++nr%10===0)rec();if(sim.log.length!==nlog){nlog=sim.log.length;say()}}
 draw();if(++tick%12===0){charts();pick()}if(tick%60===0)say()}
if(matchMedia('(prefers-reduced-motion:reduce)').matches){run=false;$('pp').textContent='Continue'}
out();size();start();{const g=farmView();cam.t.copy(g.t);cam.d=g.d*.8}draw();testAll();const ro=new ResizeObserver(()=>{size();draw();charts()});ro.observe($('v'));requestAnimationFrame(frame);
}
