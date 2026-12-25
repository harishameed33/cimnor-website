/* CiMNor floating platform motion: page code. Needs three.js r128, floating-solver.js and floating-bodies.js. */
{
const $=i=>document.getElementById('fp-'+i),RAO=[[4.99, 0.145, 0.117, 0.038, 0.03, 0.015, 0.008], [5.98, 0.211, 0.221, 0.08, 0.046, 0.13, 0.072], [6.98, 0.164, 0.166, 0.067, 0.053, 0.272, 0.194], [7.95, 0.158, 0.176, 0.09, 0.08, 0.366, 0.287], [8.98, 0.249, 0.28, 0.162, 0.153, 0.406, 0.346], [9.97, 0.357, 0.392, 0.228, 0.214, 0.402, 0.362], [11.02, 0.459, 0.495, 0.277, 0.255, 0.372, 0.346], [12.08, 0.547, 0.581, 0.3, 0.27, 0.328, 0.31], [13.09, 0.616, 0.649, 0.291, 0.25, 0.28, 0.267], [13.96, 0.668, 0.699, 0.25, 0.19, 0.237, 0.226], [14.96, 0.719, 0.75, 0.182, 0.026, 0.187, 0.177], [16.11, 0.769, 0.801, 0.543, 0.546, 0.14, 0.118], [16.98, 0.805, 0.838, 1.224, 1.146, 0.178, 0.073], [17.45, 0.814, 0.857, 1.553, 1.314, 0.206, 0.051], [17.95, 0.83, 0.877, 1.741, 1.393, 0.195, 0.039], [19.04, 0.878, 0.923, 1.591, 1.369, 0.111, 0.087], [20.27, 0.932, 0.979, 1.333, 1.262, 0.167, 0.196], [20.94, 0.991, 1.015, 1.252, 1.214, 0.24, 0.279], [21.67, 1.02, 1.058, 1.194, 1.174, 0.334, 0.396], [24.17, 1.227, 1.314, 1.084, 1.094, 1.24, 1.554], [26.18, 0.825, 0.858, 1.078, 1.063, 2.465, 2.298], [28.56, 0.958, 1.011, 1.044, 1.042, 1.038, 1.029], [29.92, 1.042, 1.112, 1.036, 1.035, 0.828, 0.783]];
const LIM={oc4:{H:[0,12,.5,6],T:[5,25,.5,10],D:24,depth:200,dt:.2},cube:{H:[0,4,.1,2.5],T:[4,14,.5,7],D:8,depth:40,dt:.05}};
let sim,wav,hist=[],run=true,acc=0,last=0,kind='oc4',z0=0,cam={a:-.9,e:.24,d:1};
// ---- scene
const R=new THREE.WebGLRenderer({antialias:true});R.setPixelRatio(Math.min(2,devicePixelRatio||1));$('v').prepend(R.domElement);
const S=new THREE.Scene(),C=new THREE.PerspectiveCamera(38,1,1,6000);C.up.set(0,0,1);S.fog=new THREE.Fog('#c3dbe8',300,1500);S.background=new THREE.Color('#c3dbe8');
S.add(new THREE.HemisphereLight('#ffffff','#3c6f8c',.85));const sun=new THREE.DirectionalLight('#fff1da',.8);sun.position.set(-.5,-.8,.7);S.add(sun);
const NW=110,wg=new THREE.PlaneGeometry(1,1,NW,NW),wm=new THREE.Mesh(wg,new THREE.MeshPhongMaterial({color:'#14698f',specular:'#9fc7da',shininess:70,transparent:true,opacity:.8,side:THREE.DoubleSide}));wm.frustumCulled=false;S.add(wm);
let grp=null,ropes=null;const mat=(c,o)=>new THREE.MeshPhongMaterial({color:c,shininess:25,...o});
const cyl=(a,b,r0,r1,m)=>{const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),g=new THREE.Mesh(new THREE.CylinderGeometry(r1,r0,A.distanceTo(B),28),m);g.position.copy(A).add(B).multiplyScalar(.5);g.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),B.sub(A).normalize());return g};
const tex=new THREE.TextureLoader();
function draw3d(def){ // body in its own axes, origin at the still water level
 if(grp)S.remove(grp);if(ropes)S.remove(ropes);grp=new THREE.Group();grp.matrixAutoUpdate=false;
 if(kind=='oc4'){const y=mat('#f0b429'),w=mat('#f4f6f7'),b=mat('#d9951a');for(const m of def.members)grp.add(cyl(m.a,m.b,m.d/2,m.d/2,m.kind=='brace'?b:y));
  grp.add(cyl([0,0,10],[0,0,87.6],3.25,1.94,w));const n=new THREE.Mesh(new THREE.BoxGeometry(14,5,5),w);n.position.set(1.5,0,89.8);grp.add(n);
  const h=new THREE.Mesh(new THREE.SphereGeometry(2.2,20,14),w);h.position.set(-6,0,90);grp.add(h);
  for(let i=0;i<3;i++){const a=i*2*Math.PI/3,s=new THREE.Shape();s.moveTo(-1.3,1);s.lineTo(-2.4,13);s.lineTo(-.5,61.5);s.lineTo(.5,61.5);s.lineTo(1.6,13);s.lineTo(1.3,1);const g=new THREE.Mesh(new THREE.ExtrudeGeometry(s,{depth:.6,bevelEnabled:false}),w);g.matrixAutoUpdate=false;
   g.matrix.makeRotationX(a).premultiply(new THREE.Matrix4().makeTranslation(-6.3,0,90)).multiply(new THREE.Matrix4().set(0,0,1,0,1,0,0,0,0,1,0,0,0,0,0,1));grp.add(g)}}
 else{const b=def.boxes[0],L=b.size[0],t=tex.load('/assets/floating-cube-logo.png',()=>{if(sim)show()}),o=mat('#d8522a'),e=mat('#f3f1ea');const lo=new THREE.Mesh(new THREE.BoxGeometry(L,L,L*.52),o);lo.position.set(0,0,b.c[2]-L*.24);grp.add(lo);
  const up=new THREE.Mesh(new THREE.BoxGeometry(L*.999,L*.999,L*.48),e);up.position.set(0,0,b.c[2]+L*.26);grp.add(up);
  for(let i=0;i<4;i++){const p=new THREE.Mesh(new THREE.PlaneGeometry(L*.62,L*.381),new THREE.MeshPhongMaterial({map:t}));p.rotation.order='ZXY';p.rotation.set(Math.PI/2,0,i*Math.PI/2);p.position.set(Math.sin(i*Math.PI/2)*L*.503,-Math.cos(i*Math.PI/2)*L*.503,b.c[2]+L*.26);grp.add(p)}}
 S.add(grp);const nl=def.lines.length;ropes=nl?new THREE.InstancedMesh(new THREE.CylinderGeometry(1,1,1,8),mat('#3a4a55'),nl*30):null;if(ropes){ropes.frustumCulled=false;S.add(ropes)}}
const M4=new THREE.Matrix4(),V=()=>new THREE.Vector3(),va=V(),vb=V(),vd=V(),Y=new THREE.Vector3(0,1,0),Q=new THREE.Quaternion();
function pose(){const s=sim.s,q=[s[3],s[4],s[5],s[6]],r=Float.rot(q),c=Float.mul(r,sim.b.cg),o=[s[0]-c[0],s[1]-c[1],s[2]-c[2]];
 grp.matrix.set(r[0],r[1],r[2],o[0],r[3],r[4],r[5],o[1],r[6],r[7],r[8],o[2],0,0,0,1);grp.matrixWorldNeedsUpdate=true;
 if(ropes){let n=0;const w=kind=='oc4'?.5:.14;sim.b.lines.forEach((l,i)=>{const f=Float.mul(r,l.fair),p=[s[0]+f[0],s[1]+f[1],s[2]+f[2]],st=sim.b.lineState[i],dx=p[0]-l.anchor[0],dy=p[1]-l.anchor[1],h=Math.hypot(dx,dy),z=Float.catenaryShape(st.H||1,st.V||1,l.L,l.w,l.EA,30);
  for(let j=0;j<30;j++){va.set(l.anchor[0]+dx/h*z[j][0],l.anchor[1]+dy/h*z[j][0],l.anchor[2]+z[j][1]);vb.set(l.anchor[0]+dx/h*z[j+1][0],l.anchor[1]+dy/h*z[j+1][0],l.anchor[2]+z[j+1][1]);vd.copy(vb).sub(va);const e=vd.length();Q.setFromUnitVectors(Y,vd.normalize());M4.compose(va.add(vb).multiplyScalar(.5),Q,vd.set(w,e,w));ropes.setMatrixAt(n++,M4)}});ropes.instanceMatrix.needsUpdate=true}}
function water(){const L=kind=='oc4'?900:150,p=wg.attributes.position,t=sim.t,cx=wav.c,k=wav.scale(t),W=NW+1;const u=new Float64Array(W);for(let i=0;i<W;i++){const x=2*i/NW-1;u[i]=L*x*(.35+.65*x*x)}
 const z=new Float64Array(W*W);for(const c of cx){const a=u.map(x=>Math.cos(c.kx*x-c.w*t+c.p)),b=u.map(x=>Math.sin(c.kx*x-c.w*t+c.p));for(let j=0;j<W;j++){const cy=Math.cos(c.ky*u[j])*c.a*k,sy=Math.sin(c.ky*u[j])*c.a*k;for(let i=0;i<W;i++)z[j*W+i]+=a[i]*cy-b[i]*sy}}
 for(let j=0,n=0;j<W;j++)for(let i=0;i<W;i++,n++)p.setXYZ(n,u[i],u[j],z[n]);p.needsUpdate=true;wg.computeVertexNormals()}
function view(){const o=kind=='oc4',d=(o?285:36)*cam.d,t=o?[0,0,42]:[0,0,0];C.position.set(t[0]+d*Math.cos(cam.e)*Math.cos(cam.a),t[1]+d*Math.cos(cam.e)*Math.sin(cam.a),t[2]+d*Math.sin(cam.e));C.lookAt(...t);S.fog.near=o?300:60;S.fog.far=o?1100:190}
// ---- simulation
function start(){const L=LIM[kind],H=+$('H').value,T=+$('T').value,mo=$('mo').checked,def=kind=='oc4'?Bodies.oc4({mooring:mo}):Bodies.cube({lines:mo?4:0,n:6}),b=new Float.Body(def);
 if(kind=='cube')b.damping=Float.radiationDamping(b,Math.max(4,T),L.depth,12);
 wav=H?($('sea').value=='reg'?Float.Waves.regular(H,T,L.depth,0,2*T):Float.Waves.jonswap(H,T,L.depth,{n:18,seed:11,spread:kind=='cube'?.6:.3,ramp:2*T})):Float.Waves.still(L.depth);
 sim=new Float.Sim(b,wav,{dt:L.dt});const kz=kind=='oc4'?3.85e6:1025*9.8*64;z0=0;for(let i=0;i<25;i++)z0+=sim.staticLoad([0,0,z0,0,0,0]).F[2]/kz;sim.setPose([0,0,z0],[0,0,0]);hist=[];acc=0;draw3d(def);
 for(let i=0,n=Math.round(6*T/L.dt);i<n;i++){sim.step();rec()} // open with waves already running
 warn();show();live()}
function rec(){const n=sim.n=(sim.n||0)+1;if(n%(kind=='oc4'?2:4))return;const p=sim.pose(),R=Float.rot([sim.s[3],sim.s[4],sim.s[5],sim.s[6]]);hist.push([sim.t,wav.eta(p[0],p[1],sim.t),p[2]-z0,p[0],p[4]*57.2958,Math.acos(Math.min(1,R[8]))*57.2958]);const w=kind=='oc4'?240:80;while(hist[0][0]<sim.t-w)hist.shift()}
function warn(){const T=+$('T').value,L=LIM[kind],lam=2*Math.PI/Float.wavenumber(2*Math.PI/T,L.depth),H=+$('H').value;let m='';if(L.D/lam>.2)m=`Waves this short are only ${lam.toFixed(0)} m long. The simple wave forces are not reliable here.`;else if(H/lam>.1)m='Waves this steep would break. The tool does not include breaking.';else if(!$('mo').checked)m='Without mooring lines nothing holds the body in place, so it can drift away.';$('w').textContent=m}
const f1=(v,d=1)=>{const s=Math.abs(v).toFixed(d);return(v<0&&+s?'−':'')+s};
function show(){const h=hist[hist.length-1];if(!h)return;$('o1').textContent=f1(h[2])+' m';$('o2').textContent=f1(h[3])+' m';$('o3').textContent=f1(h[5])+'°';const l=sim.b.lineState;$('o4').textContent=l.length?Math.round(Math.max(...l.map(q=>q.T))/1e3)+' kN':'none';$('o5').textContent=Math.floor(sim.t/60)+':'+String(Math.floor(sim.t%60)).padStart(2,'0');pose();water();view();R.render(S,C)}
$('live').innerHTML=[['Wave and up and down motion','m'],['Sideways motion along the waves','m'],['Pitch','degrees']].map((x,i)=>`<div><h4>${x[0]} (${x[1]})</h4><svg id="fp-l${i}" height="170" role="img" aria-label="${x[0]} over time"></svg></div>`).join('');
const nice=m=>[.5,1,2,3,5,10,15,20,30,50,100].find(v=>v>=m)||Math.ceil(m/100)*100;
function live(){if(!hist.length)return;[[1,2],[3],[4]].forEach((ks,i)=>{const s=$('l'+i),w=s.clientWidth,h=170,t0=hist[0][0],t1=Math.max(t0+1,hist[hist.length-1][0]);let mx=.3;for(const r of hist)for(const k of ks)mx=Math.max(mx,Math.abs(r[k]));mx=nice(mx);const X=t=>34+(t-t0)/(t1-t0)*(w-36),Yy=v=>78-v/mx*66;
 let g=[-mx,0,mx].map(v=>`<path d="M34 ${Yy(v)}H${w}" stroke="#d5e1e9"/><text x="28" y="${Yy(v)+5}" text-anchor="end">${f1(v,mx<1?1:0)}</text>`).join('');const st=Math.max(1,Math.floor(hist.length/300));
 ks.forEach((k,j)=>{let p='';for(let n=0;n<hist.length;n+=st)p+=(p?'L':'M')+X(hist[n][0]).toFixed(1)+' '+Yy(hist[n][k]).toFixed(1);g+=`<path d="${p}" fill="none" stroke="${ks.length>1&&!j?'#5a6f80':'#1a6fa8'}" stroke-width="${ks.length>1&&!j?1.3:2.4}"/>`});
 g+=ks.length>1?`<text x="34" y="164">thin: wave, thick: body</text><text x="${w}" y="164" text-anchor="end">last ${Math.round(t1-t0)} s</text>`:`<text x="${w}" y="164" text-anchor="end">last ${Math.round(t1-t0)} s</text>`;s.innerHTML=g})}
// ---- comparison
$('rao').innerHTML=['Along the waves (m per m)','Up and down (m per m)','Pitch (degrees per m)'].map((x,i)=>`<div><h4>${x}</h4><svg id="fp-r${i}" height="220" role="img" aria-label="${x}, tool and reference, by wave period"></svg></div>`).join('');
function rao(){[[1,1.5],[3,2],[5,3]].forEach(([k,mx],i)=>{const s=$('r'+i),w=s.clientWidth,X=t=>30+(t-5)/25*(w-40),Yy=v=>180-v/mx*168;let g=[0,mx/2,mx].map(v=>`<path d="M30 ${Yy(v)}H${w}" stroke="#d5e1e9"/><text x="24" y="${Yy(v)+5}" text-anchor="end">${v}</text>`).join('')+[5,10,15,20,25,30].map(t=>`<text x="${X(t)}" y="200" text-anchor="middle">${t}</text>`).join('')+`<text x="${w}" y="218" text-anchor="end">wave period (s)</text>`;
 g+=`<path d="${RAO.map((r,j)=>(j?'L':'M')+X(r[0]).toFixed(1)+' '+Yy(r[k]).toFixed(1)).join('')}" fill="none" stroke="#1a6fa8" stroke-width="3"/>`+RAO.map(r=>`<circle cx="${X(r[0]).toFixed(1)}" cy="${Yy(r[k+1]).toFixed(1)}" r="4" fill="#b8162c"/>`).join('');s.innerHTML=g})}
// ---- controls
const labels=()=>{$('Ho').textContent=(+$('H').value).toFixed(1)+' m';$('To').textContent=(+$('T').value).toFixed(1)+' s'};
function limits(){for(const k of ['H','T']){const l=LIM[kind][k],e=$(k);[e.min,e.max,e.step]=l;e.value=l[3]}labels()}
const go=()=>{labels();start()};
$('body').onchange=()=>{kind=$('body').value;cam.d=1;limits();start()};$('sea').onchange=$('mo').onchange=$('H').onchange=$('T').onchange=$('rs').onclick=go;$('H').oninput=$('T').oninput=()=>{labels();warn()};
$('pp').onclick=()=>{run=!run;$('pp').textContent=run?'Pause':'Continue'};$('zi').onclick=()=>{cam.d=Math.max(.45,cam.d*.82);show()};$('zo').onclick=()=>{cam.d=Math.min(2.2,cam.d*1.22);show()};
let dr=null;const el=R.domElement;el.onpointerdown=e=>{dr=[e.clientX,e.clientY];el.setPointerCapture(e.pointerId)};el.onpointermove=e=>{if(!dr)return;cam.a-=(e.clientX-dr[0])*.006;cam.e=Math.max(-.5,Math.min(1.3,cam.e+(e.clientY-dr[1])*.005));dr=[e.clientX,e.clientY];if(!run)show()};el.onpointerup=el.onpointercancel=()=>dr=null;
const size=()=>{const w=$('v').clientWidth,h=$('v').clientHeight;R.setSize(w,h,false);C.aspect=w/h;C.fov=w<600?52:38;C.updateProjectionMatrix();if(sim)show()};
let tick=0,seen=true;const io=new IntersectionObserver(e=>seen=e[e.length-1].isIntersecting);io.observe($('tool'));function frame(now){requestAnimationFrame(frame);const d=Math.min(.1,(now-last)/1e3);last=now;if(!run||!seen||document.hidden)return;acc=Math.min(acc+d*+$('sp').value,2);const b=performance.now();while(acc>=sim.dt&&performance.now()-b<24){sim.step();rec();acc-=sim.dt}show();if(++tick%8==0)live()}
if(matchMedia('(prefers-reduced-motion:reduce)').matches){run=false;$('pp').textContent='Continue'}
limits();size();start();rao();const ro=new ResizeObserver(()=>{size();rao();live()});ro.observe($('v'));requestAnimationFrame(frame);
}
