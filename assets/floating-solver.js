/* CiMNor floating body tool, step 1.
 * One rigid body with six degrees of freedom in waves:
 *   - buoyancy and incident-wave pressure, integrated over the volume that is
 *     under the instantaneous wave surface
 *   - Morison added mass and quadratic drag on slender members, heave plates
 *     and boxes
 *   - catenary mooring lines with stretch and seabed contact (quasi-static)
 *   - optional damping from the waves the body makes, at one chosen period
 * Not included: diffraction by large bodies, second-order drift, line dynamics, slamming, wind.
 * SI units. z is up, z = 0 is the still water level. Angles in radians.
 * Runs unchanged in the browser and in Node. */
(function (root) {
'use strict';
const G = 9.80665;
const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const dot = (a, b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const norm = a => Math.hypot(a[0], a[1], a[2]);

/* ---------- waves ---------- */
function wavenumber(w, h) {
  let k = w*w/G;
  if (k*h < 1) k = w/Math.sqrt(G*h);
  for (let i = 0; i < 50; i++) {
    const t = Math.tanh(k*h), f = G*k*t-w*w, d = G*t+G*k*h*(1-t*t), s = f/d;
    k -= s; if (Math.abs(s) < 1e-13*k) break;
  }
  return k;
}
class Waves {
  /* comps: [{a: amplitude, w: rad/s, phase, dir}]; ramp: seconds to full height */
  constructor(comps, depth, ramp = 0) {
    this.h = depth; this.ramp = ramp;
    this.c = comps.map(c => { const k = wavenumber(c.w, depth), d = c.dir || 0;
      return {a: c.a, w: c.w, p: c.phase || 0, k, kx: k*Math.cos(d), ky: k*Math.sin(d), cd: Math.cos(d), sd: Math.sin(d)}; });
  }
  static still(depth) { return new Waves([], depth); }
  static regular(H, T, depth, dir = 0, ramp = 0) { return new Waves([{a: H/2, w: 2*Math.PI/T, dir}], depth, ramp); }
  /* JONSWAP sea with equal-energy components, so no component repeats exactly */
  static jonswap(Hs, Tp, depth, {gamma = 3.3, n = 40, seed = 1, dir = 0, spread = 0, ramp = 0} = {}) {
    const wp = 2*Math.PI/Tp, lo = 0.5*wp, hi = 3.2*wp, m = 4000, cum = [0];
    const S = w => { const s = w <= wp ? .07 : .09;
      return w**-5*Math.exp(-1.25*(wp/w)**4)*gamma**Math.exp(-((w-wp)**2)/(2*s*s*wp*wp)); };
    const dw = (hi-lo)/m;
    for (let i = 0; i < m; i++) cum.push(cum[i]+S(lo+(i+.5)*dw)*dw);
    let sd = seed*7919 % 2147483647; const rnd = () => (sd = sd*16807 % 2147483647)/2147483647;
    for (let i = 0; i < 5; i++) rnd();
    const a = Math.sqrt(2*Hs*Hs/16/n), comps = [];
    for (let j = 0, i = 0; j < n; j++) {
      const q = (j+.5)/n*cum[m]; while (cum[i+1] < q) i++;
      comps.push({a, w: lo+(i+(q-cum[i])/(cum[i+1]-cum[i]))*dw, phase: 2*Math.PI*rnd(), dir: spread ? dir+spread*(rnd()+rnd()+rnd()-1.5)/1.5 : dir}); // spread: largest angle from the main direction
    }
    return new Waves(comps, depth, ramp);
  }
  scale(t) { if (!this.ramp || t >= this.ramp) return 1; if (t <= 0) return 0; return .5-.5*Math.cos(Math.PI*t/this.ramp); }
  eta(x, y, t) { let e = 0; for (const c of this.c) e += c.a*Math.cos(c.kx*x+c.ky*y-c.w*t+c.p); return e*this.scale(t); }
  /* velocity and acceleration at a point under the surface `eta`, with Wheeler stretching */
  kin(x, y, z, t, eta, out) {
    const h = this.h, s = this.scale(t); let zz = (z-eta)*h/(h+eta); if (zz > 0) zz = 0; if (zz < -h) zz = -h;
    let u = 0, v = 0, w = 0, ax = 0, ay = 0, az = 0;
    for (const c of this.c) {
      const th = c.kx*x+c.ky*y-c.w*t+c.p, cs = Math.cos(th), sn = Math.sin(th);
      const e1 = Math.exp(c.k*zz), e2 = Math.exp(-c.k*(zz+2*h)), dn = 1-Math.exp(-2*c.k*h);
      const C = (e1+e2)/dn, S = (e1-e2)/dn, q = c.a*c.w*s, uh = q*C*cs, ah = q*c.w*C*sn;
      u += uh*c.cd; v += uh*c.sd; w += q*S*sn; ax += ah*c.cd; ay += ah*c.sd; az -= q*c.w*S*cs;
    }
    out[0] = u; out[1] = v; out[2] = w; out[3] = ax; out[4] = ay; out[5] = az; return out;
  }
}

/* ---------- one mooring line: elastic catenary, frictionless seabed ---------- */
function catenary(xF, zF, L, w, EA, guess) {
  let H, V;
  if (guess && guess[0] > 0) { H = guess[0]; V = guess[1]; } else {
    const lam = L <= Math.hypot(xF, zF) ? .2 : Math.sqrt(3*((L*L-zF*zF)/(xF*xF)-1));
    H = Math.abs(w*xF/(2*lam)); V = w/2*(zF/Math.tanh(lam)+L);
  }
  const f = (H, V) => {
    const a = V/H, r = Math.sqrt(1+a*a);
    if (V >= w*L) { const b = (V-w*L)/H, q = Math.sqrt(1+b*b);
      return [H/w*(Math.asinh(a)-Math.asinh(b))+H*L/EA, H/w*(r-q)+(V*L-w*L*L/2)/EA]; }
    return [L-V/w+H/w*Math.asinh(a)+H*L/EA, H/w*(r-1)+V*V/(2*EA*w)];
  };
  let e = f(H, V);
  for (let i = 0; i < 100; i++) {
    const r0 = e[0]-xF, r1 = e[1]-zF; if (Math.abs(r0)+Math.abs(r1) < 1e-8*L) break;
    const dH = H*1e-6, dV = Math.max(Math.abs(V), w)*1e-6, eh = f(H+dH, V), ev = f(H, V+dV);
    const a = (eh[0]-e[0])/dH, b = (ev[0]-e[0])/dV, c = (eh[1]-e[1])/dH, d = (ev[1]-e[1])/dV, D = a*d-b*c;
    let sH = (d*r0-b*r1)/D, sV = (a*r1-c*r0)/D, m = 1, n;
    for (let j = 0; j < 40; j++, m /= 2) { // damped step: stay physical and reduce the error
      const Hn = H-m*sH, Vn = V-m*sV; if (Hn <= 0 || Vn <= 0) continue;
      n = f(Hn, Vn); if (Math.hypot(n[0]-xF, n[1]-zF) < Math.hypot(r0, r1)) { H = Hn; V = Vn; break; }
      n = null;
    }
    if (!n) break; e = n;
  }
  return {H, V, err: Math.hypot(e[0]-xF, e[1]-zF)};
}
/* points along the line from anchor (0,0) to fairlead (xF,zF), for drawing */
function catenaryShape(H, V, L, w, EA, n = 40) {
  const p = [], Lb = Math.max(0, L-V/w), Va = V-w*L;
  for (let i = 0; i <= n; i++) { const s = L*i/n;
    if (Va < 0) { if (s <= Lb) p.push([s*(1+H/EA), 0]); else { const q = w*(s-Lb);
        p.push([Lb+H/w*Math.asinh(q/H)+H*s/EA, H/w*(Math.sqrt(1+(q/H)**2)-1)+q*q/(2*EA*w)]); } }
    else { const b = Va/H, a = (Va+w*s)/H;
      p.push([H/w*(Math.asinh(a)-Math.asinh(b))+H*s/EA, H/w*(Math.sqrt(1+a*a)-Math.sqrt(1+b*b))+(Va*s+w*s*s/2)/EA]); } }
  return p;
}

/* ---------- body ----------
 * def = {mass, cg, inertia (3x3 about cg), rho, members, plates, boxes, lines}
 * members: {a, b, d, Cd, Ca, n, ring}   cylinder from a to b, n slices; ring: resolve the waterplane
 * plates:  {p, axis, area, Cd, Va}      drag and added mass (rho*Va) along the axis
 * boxes:   {c, size, n, Cd, Ca}         upright box in body axes
 * lines:   {anchor (earth), fair (body), L, w (N/m in water), EA}
 * Body points are given relative to a reference point at the still water level. */
class Body {
  constructor(def) {
    this.def = def; this.rho = def.rho || 1025; this.m = def.mass; this.cg = def.cg; this.I = def.inertia;
    const rel = p => [p[0]-def.cg[0], p[1]-def.cg[1], p[2]-def.cg[2]];
    this.vol = []; // volume cells: [x,y,z, V, half heights hx,hy,hz, strip index]
    this.strips = []; this.patches = [];
    for (const m of def.members || []) {
      const ax = [m.b[0]-m.a[0], m.b[1]-m.a[1], m.b[2]-m.a[2]], len = norm(ax), t = ax.map(v => v/len);
      const n = m.n || Math.max(1, Math.round(len)), dl = len/n, A = Math.PI*m.d*m.d/4;
      let e1 = cross(t, Math.abs(t[2]) < .9 ? [0, 0, 1] : [1, 0, 0]); const q = norm(e1); e1 = e1.map(v => v/q); const e2 = cross(t, e1);
      for (let i = 0; i < n; i++) {
        const s = (i+.5)*dl, c = rel([m.a[0]+t[0]*s, m.a[1]+t[1]*s, m.a[2]+t[2]*s]), k = this.strips.length;
        this.strips.push({c, t, dl, d: m.d, A, Cd: m.Cd, Ca: m.Ca, wet: 0});
        const half = t.map(v => v*dl/2), r = m.d/2/Math.SQRT2, nr = m.ring || 1; // points at R/sqrt2 give the exact waterplane inertia
        for (let j = 0; j < nr; j++) { const a = 2*Math.PI*(j+.5)/nr, o = nr > 1 ? r : 0;
          this.vol.push({p: [0, 1, 2].map(x => c[x]+o*(Math.cos(a)*e1[x]+Math.sin(a)*e2[x])), V: A*dl/nr, h: [half], extra: nr > 1 ? 0 : m.d/2, t, strip: k, f: 1/nr, Ca: 0}); }
      }
    }
    for (const b of def.boxes || []) {
      const n = b.n || 10, d = b.size.map(v => v/n), V = d[0]*d[1]*d[2], c0 = rel(b.c);
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < n; k++)
        this.vol.push({p: [c0[0]+(i+.5)*d[0]-b.size[0]/2, c0[1]+(j+.5)*d[1]-b.size[1]/2, c0[2]+(k+.5)*d[2]-b.size[2]/2],
          V, h: [[d[0]/2, 0, 0], [0, d[1]/2, 0], [0, 0, d[2]/2]], extra: 0, strip: -1, f: 0, Ca: b.Ca});
      const m = Math.min(n, 6);
      for (let a = 0; a < 3; a++) for (const s of [-1, 1]) for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) {
        const u = (a+1)%3, v = (a+2)%3, p = [0, 0, 0], nn = [0, 0, 0]; nn[a] = s; p[a] = s*b.size[a]/2;
        p[u] = ((i+.5)/m-.5)*b.size[u]; p[v] = ((j+.5)/m-.5)*b.size[v];
        this.patches.push({p: p.map((x, q) => x+c0[q]), n: nn, A: b.size[u]*b.size[v]/m/m, Cd: b.Cd/2, e: Math.min(b.size[u], b.size[v])/m/2});
      }
    }
    this.plates = (def.plates || []).map(p => ({...p, p: rel(p.p)}));
    this.lines = (def.lines || []).map(l => ({...l, fair: rel(l.fair), g: null}));
    this.lineState = this.lines.map(() => ({H: 0, V: 0, T: 0}));
  }
  volume() { return this.vol.reduce((s, c) => s+c.V, 0); }
}

/* rotation matrix (body to earth) from a unit quaternion [w,x,y,z] */
function rot(q) { const [w, x, y, z] = q; return [1-2*(y*y+z*z), 2*(x*y-w*z), 2*(x*z+w*y), 2*(x*y+w*z), 1-2*(x*x+z*z), 2*(y*z-w*x), 2*(x*z-w*y), 2*(y*z+w*x), 1-2*(x*x+y*y)]; }
const mul = (R, p) => [R[0]*p[0]+R[1]*p[1]+R[2]*p[2], R[3]*p[0]+R[4]*p[1]+R[5]*p[2], R[6]*p[0]+R[7]*p[1]+R[8]*p[2]];
/* roll, pitch, yaw (z-y-x order) */
const euler = q => { const R = rot(q); return [Math.atan2(R[7], R[8]), -Math.asin(Math.max(-1, Math.min(1, R[6]))), Math.atan2(R[3], R[0])]; };
const quat = (r, p, y) => { const a = Math.cos(r/2), b = Math.sin(r/2), c = Math.cos(p/2), d = Math.sin(p/2), e = Math.cos(y/2), f = Math.sin(y/2);
  return [a*c*e+b*d*f, b*c*e-a*d*f, a*d*e+b*c*f, a*c*f-b*d*e]; };

function solve6(M, b) { // Gaussian elimination with pivoting, in place
  for (let i = 0; i < 6; i++) {
    let p = i; for (let r = i+1; r < 6; r++) if (Math.abs(M[r*6+i]) > Math.abs(M[p*6+i])) p = r;
    if (p !== i) { for (let c = 0; c < 6; c++) { const t = M[i*6+c]; M[i*6+c] = M[p*6+c]; M[p*6+c] = t; } const t = b[i]; b[i] = b[p]; b[p] = t; }
    for (let r = i+1; r < 6; r++) { const f = M[r*6+i]/M[i*6+i]; if (f) { for (let c = i; c < 6; c++) M[r*6+c] -= f*M[i*6+c]; b[r] -= f*b[i]; } }
  }
  for (let i = 5; i >= 0; i--) { let s = b[i]; for (let c = i+1; c < 6; c++) s -= M[i*6+c]*b[c]; b[i] = s/M[i*6+i]; }
  return b;
}

class Sim {
  /* state: centre of gravity x, quaternion q, velocity v, angular velocity o (earth axes) */
  constructor(body, waves, {dt = .05} = {}) {
    this.b = body; this.w = waves; this.dt = dt; this.t = 0; this.k = new Float64Array(6);
    this.s = new Float64Array(13); this.s.set(body.cg, 0); this.s[3] = 1;
  }
  /* offset of the reference point and roll/pitch/yaw */
  setPose([x, y, z], [r, p, yw]) { const q = quat(r, p, yw), c = mul(rot(q), this.b.cg); this.s.fill(0);
    this.s.set([x+c[0], y+c[1], z+c[2]], 0); this.s.set(q, 3); }
  pose() { const q = Array.from(this.s.subarray(3, 7)), c = mul(rot(q), this.b.cg), e = euler(q);
    return [this.s[0]-c[0], this.s[1]-c[1], this.s[2]-c[2], e[0], e[1], e[2]]; }
  /* total force and moment about the centre of gravity, and added mass matrix A (6x6) */
  loads(s, t, F, A) {
    const b = this.b, W = this.w, rho = b.rho, k = this.k, X = [s[0], s[1], s[2]], R = rot([s[3], s[4], s[5], s[6]]);
    const v = [s[7], s[8], s[9]], o = [s[10], s[11], s[12]];
    F.fill(0); A.fill(0); F[2] = -b.m*G;
    const add = (r, f) => { F[0] += f[0]; F[1] += f[1]; F[2] += f[2]; F[3] += r[1]*f[2]-r[2]*f[1]; F[4] += r[2]*f[0]-r[0]*f[2]; F[5] += r[0]*f[1]-r[1]*f[0]; };
    /* added mass m*P (P symmetric 3x3) at r: body part to A, fluid and centripetal part to F */
    const added = (r, m, P, af) => {
      const ce = cross(o, cross(o, r)), a = [af[0]-ce[0], af[1]-ce[1], af[2]-ce[2]];
      add(r, [0, 1, 2].map(i => m*(P[i*3]*a[0]+P[i*3+1]*a[1]+P[i*3+2]*a[2])));
      const S = [0, r[2], -r[1], -r[2], 0, r[0], r[1], -r[0], 0]; // acceleration of the point = v' + S o'
      for (let j = 0; j < 6; j++) { const g = j < 3 ? [P[j], P[3+j], P[6+j]] : [0, 1, 2].map(i => P[i*3]*S[j-3]+P[i*3+1]*S[3+j-3]+P[i*3+2]*S[6+j-3]);
        const c = cross(r, g); for (let i = 0; i < 3; i++) { A[i*6+j] += m*g[i]; A[(i+3)*6+j] += m*c[i]; } }
    };
    const ID = [1, 0, 0, 0, 1, 0, 0, 0, 1];
    for (const q of b.strips) q.wet = 0;
    for (const c of b.vol) {
      const r = mul(R, c.p), x = X[0]+r[0], y = X[1]+r[1], z = X[2]+r[2];
      const eta = W.eta(x, y, t); let hz = 0; for (const h of c.h) hz += Math.abs(R[6]*h[0]+R[7]*h[1]+R[8]*h[2]);
      if (c.extra) { const tz = R[6]*c.t[0]+R[7]*c.t[1]+R[8]*c.t[2]; hz += c.extra*Math.sqrt(Math.max(0, 1-tz*tz)); }
      const top = z+hz, bot = z-hz; if (bot >= eta) continue;
      const f = top <= eta ? 1 : (eta-bot)/(2*hz), zc = top <= eta ? z : (eta+bot)/2; // wet share and its centre
      W.kin(x, y, zc, t, eta, k); const m = rho*c.V*f;
      const rr = [r[0], r[1], r[2]+zc-z]; add(rr, [m*k[3], m*k[4], m*(G+k[5])]); // minus the pressure gradient, times volume
      if (c.strip >= 0) b.strips[c.strip].wet += f*c.f;
      if (c.Ca) added(rr, m*c.Ca, ID, [k[3], k[4], k[5]]);
    }
    for (const q of b.strips) {
      if (!q.wet || (!q.Cd && !q.Ca)) continue;
      const r = mul(R, q.c), n = mul(R, q.t), x = X[0]+r[0], y = X[1]+r[1], z = X[2]+r[2];
      W.kin(x, y, z, t, W.eta(x, y, t), k); const vb = cross(o, r), u = [k[0]-v[0]-vb[0], k[1]-v[1]-vb[1], k[2]-v[2]-vb[2]], ut = dot(u, n);
      for (let i = 0; i < 3; i++) u[i] -= ut*n[i];
      const c = .5*rho*q.Cd*q.d*q.dl*q.wet*norm(u); add(r, [c*u[0], c*u[1], c*u[2]]);
      if (q.Ca) added(r, rho*q.Ca*q.A*q.dl*q.wet, [1-n[0]*n[0], -n[0]*n[1], -n[0]*n[2], -n[0]*n[1], 1-n[1]*n[1], -n[1]*n[2], -n[0]*n[2], -n[1]*n[2], 1-n[2]*n[2]], [k[3], k[4], k[5]]);
    }
    for (const p of b.plates) {
      const r = mul(R, p.p), n = mul(R, p.axis), x = X[0]+r[0], y = X[1]+r[1], z = X[2]+r[2], eta = W.eta(x, y, t); if (z > eta) continue;
      W.kin(x, y, z, t, eta, k); const vb = cross(o, r), un = (k[0]-v[0]-vb[0])*n[0]+(k[1]-v[1]-vb[1])*n[1]+(k[2]-v[2]-vb[2])*n[2];
      const c = .5*rho*p.Cd*p.area*Math.abs(un)*un; add(r, [c*n[0], c*n[1], c*n[2]]);
      if (p.Va) added(r, rho*p.Va, [n[0]*n[0], n[0]*n[1], n[0]*n[2], n[0]*n[1], n[1]*n[1], n[1]*n[2], n[0]*n[2], n[1]*n[2], n[2]*n[2]], [k[3], k[4], k[5]]);
    }
    for (const p of b.patches) {
      const r = mul(R, p.p), n = mul(R, p.n), x = X[0]+r[0], y = X[1]+r[1], z = X[2]+r[2], eta = W.eta(x, y, t);
      const hz = p.e*Math.sqrt(Math.max(0, 1-n[2]*n[2]))+1e-6, f = Math.min(1, Math.max(0, (eta-z+hz)/(2*hz))); if (!f) continue;
      W.kin(x, y, z, t, eta, k); const vb = cross(o, r), un = (k[0]-v[0]-vb[0])*n[0]+(k[1]-v[1]-vb[1])*n[1]+(k[2]-v[2]-vb[2])*n[2];
      const c = .5*rho*p.Cd*p.A*f*Math.abs(un)*un; add(r, [c*n[0], c*n[1], c*n[2]]);
    }
    if (b.damping) for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) F[i] -= b.damping[i*6+j]*s[7+j];
    b.lines.forEach((l, i) => {
      const r = mul(R, l.fair), dx = l.anchor[0]-X[0]-r[0], dy = l.anchor[1]-X[1]-r[1], xF = Math.max(1e-3, Math.hypot(dx, dy)), zF = X[2]+r[2]-l.anchor[2];
      const c = catenary(xF, zF, l.L, l.w, l.EA, l.g); l.g = c.err < 1e-3 ? [c.H, c.V] : null;
      const q = b.lineState[i]; q.H = c.H; q.V = c.V; q.T = Math.hypot(c.H, c.V);
      add(r, [c.H*dx/xF, c.H*dy/xF, -c.V]);
    });
    return R;
  }
  deriv(s, t, out) {
    const F = this.F || (this.F = new Float64Array(6)), A = this.A || (this.A = new Float64Array(36)), b = this.b;
    const R = this.loads(s, t, F, A), I = b.I, o = [s[10], s[11], s[12]];
    // inertia in earth axes: R I R^T
    const RI = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) RI.push(R[i*3]*I[0][j]+R[i*3+1]*I[1][j]+R[i*3+2]*I[2][j]);
    const J = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) J.push(RI[i*3]*R[j*3]+RI[i*3+1]*R[j*3+1]+RI[i*3+2]*R[j*3+2]);
    const g = cross(o, mul(J, o)); for (let i = 0; i < 3; i++) { F[3+i] -= g[i]; A[i*7] += b.m; for (let j = 0; j < 3; j++) A[(i+3)*6+j+3] += J[i*3+j]; }
    solve6(A, F);
    out[0] = s[7]; out[1] = s[8]; out[2] = s[9];
    out[3] = .5*(-o[0]*s[4]-o[1]*s[5]-o[2]*s[6]); out[4] = .5*(o[0]*s[3]+o[1]*s[6]-o[2]*s[5]);
    out[5] = .5*(o[1]*s[3]+o[2]*s[4]-o[0]*s[6]); out[6] = .5*(o[2]*s[3]+o[0]*s[5]-o[1]*s[4]);
    for (let i = 0; i < 6; i++) out[7+i] = F[i];
  }
  step() { // fourth-order Runge-Kutta
    const n = 13, s = this.s, h = this.dt, t = this.t, K = this.K || (this.K = [0, 1, 2, 3].map(() => new Float64Array(n))), y = this.y || (this.y = new Float64Array(n));
    this.deriv(s, t, K[0]); for (let i = 0; i < n; i++) y[i] = s[i]+h/2*K[0][i];
    this.deriv(y, t+h/2, K[1]); for (let i = 0; i < n; i++) y[i] = s[i]+h/2*K[1][i];
    this.deriv(y, t+h/2, K[2]); for (let i = 0; i < n; i++) y[i] = s[i]+h*K[2][i];
    this.deriv(y, t+h, K[3]); for (let i = 0; i < n; i++) s[i] += h/6*(K[0][i]+2*K[1][i]+2*K[2][i]+K[3][i]);
    const q = Math.hypot(s[3], s[4], s[5], s[6]); for (let i = 3; i < 7; i++) s[i] /= q; this.t += h;
  }
  /* force on the body at rest in pose, moment about the reference point at the still water level */
  staticLoad(pose = [0, 0, 0, 0, 0, 0], t = 0) {
    this.setPose(pose.slice(0, 3), pose.slice(3)); const F = new Float64Array(6), A = new Float64Array(36); this.loads(this.s, t, F, A);
    const r = [this.s[0]-pose[0], this.s[1]-pose[1], this.s[2]-pose[2]], m = cross(r, [F[0], F[1], F[2]]);
    return {F: [F[0], F[1], F[2], F[3]+m[0], F[4]+m[1], F[5]+m[2]], A: Array.from(A)};
  }
}
/* Damping from the waves a moving body sends out, at period T, about the centre of gravity.
 * Haskind relation: B_ij = k/(8 pi rho g Cg) * integral over direction of Re(X_i conj X_j),
 * with X the wave load per metre of amplitude, here from this model's own wave loads.
 * Constant in time, so it is right near one period only. */
function radiationDamping(body, T, depth, nd = 24) {
  const w = 2*Math.PI/T, k = wavenumber(w, depth), Cg = w/k/2*(1+2*k*depth/Math.sinh(Math.min(300, 2*k*depth)));
  const B = new Float64Array(36), a = .02, keep = body.damping, lines = body.lines; body.damping = null; body.lines = [];
  const F = t => { const s = new Sim(body, t.w), f = new Float64Array(6); s.loads(s.s, t.t, f, new Float64Array(36)); return f; };
  const f0 = F({w: Waves.still(depth), t: 0});
  for (let d = 0; d < nd; d++) { const W = Waves.regular(2*a, T, depth, 2*Math.PI*d/nd), re = F({w: W, t: 0}), im = F({w: W, t: T/4});
    for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) B[i*6+j] += ((re[i]-f0[i])*(re[j]-f0[j])+(im[i]-f0[i])*(im[j]-f0[j]))/a/a; }
  const c = k/(8*Math.PI*body.rho*G*Cg)*2*Math.PI/nd; body.damping = keep; body.lines = lines; return B.map(v => v*c);
}
const api = {G, radiationDamping, Waves, Body, Sim, catenary, catenaryShape, wavenumber, rot, mul, euler, quat};
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Float = api;
})(typeof self !== 'undefined' ? self : this);
