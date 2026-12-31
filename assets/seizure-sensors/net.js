/* The seizure network in plain JavaScript: same numbers as the trained PyTorch model.
   A window is 4 s of 18 sensor links at 64 samples per second. */
function seizureNet(w){
  const elu=v=>v>0?v:Math.exp(v)-1, C=18,T=256, z=new Float32Array(T), out=new Float32Array(16*64), dw=new Float32Array(16*64), feat=new Float32Array(128);
  return function(x,off,stride,mask,gain){          // x[ch*stride+off+t]
    for(let k=0;k<16;k++){
      const f=k>>1; let bias=0; z.fill(0);
      for(let c=0;c<C;c++){ const a=w.s[k*C+c]; bias+=a; if(!mask[c]) continue; const g=a*gain,o=c*stride+off; for(let t=0;t<T;t++) z[t]+=g*x[o+t]; }
      const A=w.b1[0][f], B=w.b1[1][f]*bias;
      for(let p=0;p<64;p++){ let m=0; for(let t=p*4;t<p*4+4;t++){ let s=0; const lo=Math.max(0,16-t),hi=Math.min(33,T+16-t); for(let j=lo;j<hi;j++) s+=w.t[f*33+j]*z[t+j-16]; m+=elu((s*A+B)*w.b2[0][k]+w.b2[1][k]); } out[k*64+p]=m/4; }
      for(let p=0;p<64;p++){ let s=0; const lo=Math.max(0,8-p),hi=Math.min(17,72-p); for(let j=lo;j<hi;j++) s+=w.d[k*17+j]*out[k*64+p+j-8]; dw[k*64+p]=s; }
    }
    let y=w.b;
    for(let q=0;q<16;q++) for(let p=0;p<8;p++){ let m=0; for(let t=p*8;t<p*8+8;t++){ let s=0; for(let k=0;k<16;k++) s+=w.p[q*16+k]*dw[k*64+t]; m+=elu(s*w.b3[0][q]+w.b3[1][q]); } y+=w.w[q*8+p]*m/8; }
    return 1/(1+Math.exp(-y));
  };
}
if(typeof module!=='undefined') module.exports=seizureNet;
