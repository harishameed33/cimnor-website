(()=>{
 const el=id=>document.getElementById(id), canvas=document.querySelector('.field canvas'), ctx=canvas.getContext('2d'), n=canvas.width, pixels=ctx.createImageData(n,n);
 const sine=Array.from({length:n},(_,i)=>Math.sin((i+.5)*2*Math.PI/n));
 function draw(){
 const nu=+el('nu').value,t=+el('time').value,a=Math.exp(-2*nu*t);
 el('nv').value=nu.toFixed(2);el('tv').value=t.toFixed(1);
 el('energy').textContent=(100*a*a).toFixed(2)+'%';
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
 const z=-a*sine[x]*sine[y],v=Math.abs(z),i=4*(y*n+x),d=pixels.data;
 d[i]=12+v*(z>0?243:70);d[i+1]=33+v*(z>0?118:184);d[i+2]=51+v*(z>0?26:204);d[i+3]=255;
 }
 ctx.putImageData(pixels,0,0);
 }
 for(const id of ['nu','time'])el(id).oninput=draw;
 el('reset').onclick=()=>{el('nu').value=.05;el('time').value=3;draw()};
 el('download').onclick=()=>{
 const nu=+el('nu').value,t=+el('time').value,a=Math.exp(-2*nu*t),rows=['nu,t,x,y,u,v,omega'];
 for(let j=0;j<128;j++)for(let i=0;i<128;i++){
 const x=i*Math.PI/64,y=j*Math.PI/64;
 rows.push([nu,t,x,y,a*Math.sin(x)*Math.cos(y),-a*Math.cos(x)*Math.sin(y),2*a*Math.sin(x)*Math.sin(y)].join(','));
 }
 const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([rows.join('\n')],{type:'text/csv'}));link.download='Taylor-Green-nu'+nu+'-t'+t+'.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000);
 };
 draw();
})();
