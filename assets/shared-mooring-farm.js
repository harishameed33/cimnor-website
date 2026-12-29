/* CiMFlow3D floating farm: several floating wind turbines held by anchor lines and by lines shared between platforms.
 * Uses the floating body solver (float.js) for every platform and couples all platforms through the lines.
 *   - anchored lines: elastic catenary with seabed contact (float.js), or hanging slack when the platform is close
 *   - shared lines: elastic catenary between two moving platforms, with clump weights (no seabed)
 *   - wind: rotor thrust from a thrust curve, using the wind speed relative to the moving rotor, plus tower drag
 *   - lines can be cut, or part when their pull passes their strength
 * Quasi-static lines (no line dynamics, so no snap loads), no wakes between turbines, no diffraction. SI units. */
(function (root) {
'use strict';
const F = typeof module !== 'undefined' && module.exports ? require('./float.js') : root.Float, G = F.G, RHO = 1025;

/* Suspended line hanging between two ends at horizontal distance x; the far end is dz higher than the near end.
 * segs: [{L, w, EA, clump}], clump = weight (N) at the far end of that segment. Returns the horizontal pull H and
 * the downward pull at each end. */
function suspended(x, dz, segs, g) {
  let W = 0, L = 0; for (const s of segs) { W += s.w*s.L+(s.clump || 0); L += s.L; }
  const run = (H, V, out) => { let X = 0, Z = 0, v = V;
    for (const s of segs) { const a = v, b = v-s.w*s.L, Ta = Math.hypot(H, a), Tb = Math.hypot(H, b);
      if (out) out.push([X, Z, H, a, s]);
      X += H/s.w*(Math.asinh(a/H)-Math.asinh(b/H))+H*s.L/s.EA; Z -= (Ta-Tb)/s.w+(a+b)/2*s.L/s.EA; v = b-(s.clump || 0); }
    return [X, Z, v]; };
  let H = g ? g[0] : Math.max(W*.3, x > L ? (x/L-1)*segs[0].EA : 0), V = g ? g[1] : W/2, e = run(H, V), err = Math.hypot(e[0]-x, e[1]-dz);
  for (let i = 0; i < 80 && err > 1e-6; i++) {
    const dH = H*1e-6, dV = W*1e-6, p = run(H+dH, V), q = run(H, V+dV);
    const a = (p[0]-e[0])/dH, b = (q[0]-e[0])/dV, c = (p[1]-e[1])/dH, d = (q[1]-e[1])/dV, D = a*d-b*c, r = e[0]-x, s = e[1]-dz;
    const sH = (d*r-b*s)/D, sV = (a*s-c*r)/D; let m = 1, ok = false;
    for (let j = 0; j < 40; j++, m /= 2) { const h = H-m*sH; if (h <= 0) continue;
      const n = run(h, V-m*sV), ne = Math.hypot(n[0]-x, n[1]-dz); if (ne < err) { H = h; V -= m*sV; e = n; err = ne; ok = true; break; } }
    if (!ok) break;
  }
  const o = []; run(H, V, o); return {H, Va: V, Vb: -e[2], Ta: Math.hypot(H, V), Tb: Math.hypot(H, e[2]), err, segs: o};
}
/* anchored line; xF, zF from anchor to fairlead */
function anchored(xF, zF, l, g) {
  if (l.L >= zF && xF < (l.L-zF*(1+l.w*zF/2/l.EA))*.9995) { const V = l.w*zF; return {H: 0, V, slack: true}; } // hangs straight down, rest on the seabed
  const c = F.catenary(xF, zF, l.L, l.w, l.EA, g); return c;
}
/* one line between point A (platform fairlead) and point B (fairlead or anchor): forces on both ends, earth axes */
function pull(l, A, B, st) {
  const dx = B[0]-A[0], dy = B[1]-A[1], h = Math.max(.01, Math.hypot(dx, dy)), ux = dx/h, uy = dy/h;
  if (l.shared) { const c = suspended(h, B[2]-A[2], l.segs, st.g); st.g = c.err < .01 ? [c.H, c.Va] : null; st.c = c;
    st.T = Math.max(c.Ta, c.Tb); st.H = c.H; return [[c.H*ux, c.H*uy, -c.Va], [-c.H*ux, -c.H*uy, -c.Vb]]; }
  const c = anchored(h, A[2]-B[2], l, st.g); st.g = !c.slack && c.err < 1e-3 ? [c.H, c.V] : null; st.c = c; st.T = Math.hypot(c.H, c.V); st.H = c.H;
  return [[c.H*ux, c.H*uy, -c.V], null];
}
/* points along a line for drawing, from A to B */
function shape(l, A, B, st, n = 20) {
  const dx = B[0]-A[0], dy = B[1]-A[1], h = Math.max(.01, Math.hypot(dx, dy)), ux = dx/h, uy = dy/h, P = [];
  if (l.shared) { for (const [X, Z, H, a, s] of st.c.segs) { const m = Math.max(2, Math.round(n*s.L/l.L)); for (let i = P.length ? 1 : 0; i <= m; i++) { const q = s.L*i/m, b = a-s.w*q;
      const x = X+H/s.w*(Math.asinh(a/H)-Math.asinh(b/H))+H*q/s.EA, z = Z-(Math.hypot(H, a)-Math.hypot(H, b))/s.w-(a+b)/2*q/s.EA; P.push([A[0]+ux*x, A[1]+uy*x, A[2]+z]); } } return P; }
  const zF = A[2]-B[2], c = st.c; if (c.slack) { for (let i = 0; i <= n; i++) { const t = i/n; P.push(t < .7 ? [A[0], A[1], A[2]-zF*t/.7] : [A[0]+dx*(t-.7)/.3, A[1]+dy*(t-.7)/.3, B[2]]); } return P; }
  const q = F.catenaryShape(c.H, c.V, l.L, l.w, l.EA, n); for (let i = n; i >= 0; i--) P.push([B[0]-ux*q[i][0], B[1]-uy*q[i][0], B[2]+q[i][1]]); return P;
}

/* ---------- wind ---------- */
const CT = [.923, .919, .904, .858, .814, .814, .814, .814, .577, .419, .323, .259, .211, .175, .148, .126, .109, .095, .084, .074, .066, .059]; // DTU 10 MW, 4 to 25 m/s
const AR = Math.PI*178.3**2/4, HUB = 119, ct = U => { if (U <= 4) return CT[0]; if (U >= 25) return CT[21]; const i = Math.floor(U-4), f = U-4-i; return CT[i]*(1-f)+CT[i+1]*f; };
/* U: mean wind, v: rotor speed along the wind, on: 1 running to 0 stopped. Running above 25 m/s is not possible. */
function thrust(U, v, on) { const run = U < 4 || U > 25 ? 0 : on, r = U-v; return .5*1.225*AR*(run*ct(U)+(1-run)*.02)*r*Math.abs(r); }

/* ---------- the platform: a plain spar for a 10 MW turbine, our own stand-in (the paper gives no platform data) ---------- */
function spar() {
  const D = 14, draft = 120, m = RHO*Math.PI*D*D/4*draft*.985, turb = [[628e3, 55, 628e3*115**2/12], [676e3, 119, 1.6e8]], mt = 1304e3, mp = m-mt, zp = -84;
  const zg = (mp*zp+turb.reduce((s, t) => s+t[0]*t[1], 0))/m, I = mp*34**2+mp*(zp-zg)**2+turb.reduce((s, t) => s+t[2]+t[0]*(t[1]-zg)**2, 0);
  return {rho: RHO, mass: m, cg: [0, 0, zg], inertia: [[I, 0, 0], [0, I, 0], [0, 0, 6e8]],
    members: [{a: [0, 0, -draft], b: [0, 0, 12], d: D, Cd: .8, Ca: .97, n: 22}], plates: [{p: [0, 0, -draft], axis: [0, 0, 1], area: Math.PI*D*D/4, Cd: 2, Va: Math.PI*D**3/12}], lines: [], D, draft};
}

/* ---------- layouts: Hall et al. (2022), ten turbines, 600 m of water, refined designs of Table 2 ---------- */
const poly = d => ({d, w: (797.8-RHO*Math.PI/4*.86**2)*d*d*G, EA: 1.09e9*d*d, MBL: 170.466e6*d*d}); // polyester rope as in MoorPy 1.0.1
const POS = [[-4000, -3200], [-2400, -3200], [-2400, -1600], [-800, -1600], [-800, 0], [800, 0], [800, 1600], [2400, 1600], [2400, 3200], [4000, 3200]];
const R0 = 10.6, ZF = -21, DEPTH = 600, dir = a => [Math.cos(a*Math.PI/180), Math.sin(a*Math.PI/180)];
const fl = a => [...dir(a).map(v => v*R0), ZF];
function anchorLine(i, a, L, d, r) { const u = dir(a); return {...poly(d), L, p: i, fa: fl(a), anchor: [POS[i][0]+u[0]*r, POS[i][1]+u[1]*r, -DEPTH], head: a}; }
function layout(kind) {
  const lines = [];
  if (kind === 'shared') {
    for (let i = 0; i < 9; i++) { const a = i%2 ? 90 : 0, q = poly(.163), L = 1514.6, s = l => ({L: l, w: q.w, EA: q.EA});
      lines.push({...q, shared: true, L, p: i, q: i+1, fa: fl(a), fb: fl(a+180), head: a, segs: [{...s(100), clump: 80e3*G}, {...s(L-200), clump: 80e3*G}, s(100)]}); }
    const used = POS.map((_, i) => new Set([...(i < 9 ? [i%2 ? 90 : 0] : []), ...(i ? [(i-1)%2 ? 270 : 180] : [])]));
    POS.forEach((_, i) => [0, 90, 180, 270].forEach(a => { if (!used[i].has(a)) lines.push(anchorLine(i, a, 1632.1, .209, 1600)); }));
  } else POS.forEach((_, i) => [180, 60, 300].forEach(a => lines.push(anchorLine(i, a, 1373.5, .175, 1300))));
  return {kind, pos: POS.map(p => p.slice()), lines, depth: DEPTH};
}

/* ---------- statics in the horizontal plane (platforms upright at their draft) ---------- */
/* load: fn(i) -> [fx, fy] or array. Returns positions and line pulls. broken: Set of line numbers. */
function statics(A, load, broken, start, opt = {}) {
  const n = A.pos.length, X = start ? start.X.map(p => p.slice()) : A.pos.map(p => p.slice()), st = A.lines.map((_, k) => start && start.st[k].g ? {g: start.st[k].g.slice()} : {});
  const fz = opt.zf ?? 0, P = Array.isArray(load[0]) ? load : A.pos.map(() => load);
  const end = (i, f) => [X[i][0]+f[0], X[i][1]+f[1], f[2]+fz], res = () => { const R = P.map(p => [p[0], p[1]]); A.lines.forEach((l, k) => { if (broken && broken.has(k)) { st[k].T = 0; st[k].H = 0; return; }
      const f = pull(l, end(l.p, l.fa), l.shared ? end(l.q, l.fb) : l.anchor, st[k]); R[l.p][0] += f[0][0]; R[l.p][1] += f[0][1]; if (l.shared) { R[l.q][0] += f[1][0]; R[l.q][1] += f[1][1]; } }); return R; };
  const size = R => Math.max(...R.map(r => Math.hypot(r[0], r[1])));
  let R = res(), e = size(R), lam = 2e3, it = 0;
  for (; it < 400 && e > 20; it++) {
    const N = 2*n, K = new Float64Array(N*N), b = new Float64Array(N);
    A.lines.forEach((l, k) => { if (broken && broken.has(k)) return; const a = end(l.p, l.fa), c = l.shared ? end(l.q, l.fb) : l.anchor, dx = c[0]-a[0], dy = c[1]-a[1], h = Math.max(.01, Math.hypot(dx, dy)), ux = dx/h, uy = dy/h;
      const H = st[k].H, d = .05, s2 = {g: st[k].g && st[k].g.slice()}; const a2 = [c[0]-ux*(h+d), c[1]-uy*(h+d), a[2]]; pull(l, a2, c, s2); const kt = Math.max(0, (s2.H-H)/d), kn = H/h;
      const m = [kt*ux*ux+kn*uy*uy, (kt-kn)*ux*uy, (kt-kn)*ux*uy, kt*uy*uy+kn*ux*ux];
      const add = (i, j, s) => { for (let r = 0; r < 2; r++) for (let q = 0; q < 2; q++) K[(2*i+r)*N+2*j+q] += s*m[r*2+q]; }; add(l.p, l.p, 1); if (l.shared) { add(l.q, l.q, 1); add(l.p, l.q, -1); add(l.q, l.p, -1); } });
    for (let i = 0; i < N; i++) { K[i*N+i] += lam; b[i] = R[i>>1][i&1]; }
    for (let i = 0; i < N; i++) { const pv = K[i*N+i]; for (let r = i+1; r < N; r++) { const f = K[r*N+i]/pv; if (f) { for (let c = i; c < N; c++) K[r*N+c] -= f*K[i*N+c]; b[r] -= f*b[i]; } } }
    for (let i = N-1; i >= 0; i--) { for (let c = i+1; c < N; c++) b[i] -= K[i*N+c]*b[c]; b[i] /= K[i*N+i]; }
    let mx = 0; for (let i = 0; i < N; i += 2) mx = Math.max(mx, Math.hypot(b[i], b[i+1])); const s = Math.min(1, 80/mx), keep = X.map(p => p.slice());
    X.forEach((p, i) => { p[0] += s*b[2*i]; p[1] += s*b[2*i+1]; }); const R2 = res(), e2 = size(R2);
    if (e2 < e) { lam = Math.max(1, lam/3); R = R2; e = e2; } else if (lam < 3e5 && e2 > 1.5*e) { X.forEach((p, i) => { p[0] = keep[i][0]; p[1] = keep[i][1]; }); lam *= 4; R = res(); } else { R = R2; e = e2; lam *= 1.5; }
  }
  return {X, st, T: st.map(s => s.T), err: e, it};
}
/* cut a line, let every overloaded line part as well, repeat until nothing more breaks. strength: share of new strength left */
function chain(A, load, first, base, strength = 1) {
  const br = new Set([first]), order = [first]; let s = base;
  for (let k = 0; k < 40; k++) { s = statics(A, load, br, s); let w = -1, u = 1; s.T.forEach((T, i) => { const r = T/(A.lines[i].MBL*strength); if (r > u) { u = r; w = i; } }); if (w < 0) break; br.add(w); order.push(w); }
  return {...s, broken: br, order};
}

/* ---------- motion in time: every platform in six motions, all coupled by the lines ---------- */
class FarmSim {
  constructor(A, {U = 11, wdir = 0, waves = F.Waves.still(DEPTH), dt = .25, strength = 1, snap = true} = {}) {
    Object.assign(this, {A, U, wdir, waves, dt, strength, snap}); this.t = 0; this.def = spar(); this.broken = new Set(); this.log = [];
    this.on = A.pos.map(() => 1); this.want = A.pos.map(() => 1); this.st = A.lines.map(() => ({}));
    const K = [2e4, 2e4, 1e5, 2e9, 2e9, 4e7]; // small constant damping (skin, waves made by the platform); yaw has no other damping
    this.s = A.pos.map(() => { const b = new F.Body(this.def); b.damping = new Float64Array(36); K.forEach((v, i) => b.damping[i*7] = v); return new F.Sim(b, waves, {dt}); });
    this.home = A.pos.map(p => p.slice());
    this.settle();
  }
  load(i = 0, on = 1) { const T = thrust(this.U, 0, on)+tower(this.U), u = dir(this.wdir); return [T*u[0], T*u[1]]; }
  settle() { // start from rest at the balance point under wind: planar statics first, then the full model relaxes
    const e = statics(this.A, this.load(0, 1), this.broken); this.s.forEach((s, i) => s.setPose([e.X[i][0], e.X[i][1], 0], [0, 0, 0])); this.st = e.st;
    const w = this.waves, sn = this.snap; this.waves = F.Waves.still(DEPTH); this.snap = false; this.s.forEach(s => s.w = this.waves);
    const h = this.dt; this.dt = .5; for (let k = 0; k < 500; k++) { this.step(); if (k < 440) for (const s of this.s) for (let j = 7; j < 13; j++) s.s[j] *= .93; }
    this.dt = h; this.waves = w; this.snap = sn; this.s.forEach(s => s.w = w); this.t = 0; }
  points(S) { return S.map(s => { const R = F.rot([s[3], s[4], s[5], s[6]]); return {R, X: [s[0], s[1], s[2]]}; }); }
  fair(B, f) { const cg = this.def.cg, r = F.mul(B.R, [f[0]-cg[0], f[1]-cg[1], f[2]-cg[2]]); return {r, p: [B.X[0]+r[0], B.X[1]+r[1], B.X[2]+r[2]]}; }
  /* outside forces on every platform: lines and wind */
  forces(S) {
    const B = this.points(S), E = S.map(() => new Float64Array(6)), u = dir(this.wdir), add = (E, r, f) => { E[0] += f[0]; E[1] += f[1]; E[2] += f[2]; E[3] += r[1]*f[2]-r[2]*f[1]; E[4] += r[2]*f[0]-r[0]*f[2]; E[5] += r[0]*f[1]-r[1]*f[0]; };
    this.A.lines.forEach((l, k) => { if (this.broken.has(k)) { this.st[k].T = 0; return; } const a = this.fair(B[l.p], l.fa), b = l.shared ? this.fair(B[l.q], l.fb) : null, f = pull(l, a.p, b ? b.p : l.anchor, this.st[k]); add(E[l.p], a.r, f[0]); if (b) add(E[l.q], b.r, f[1]); });
    S.forEach((s, i) => { const h = this.fair(B[i], [0, 0, HUB]).r, v = (s[7]+s[11]*h[2]-s[12]*h[1])*u[0]+(s[8]+s[12]*h[0]-s[10]*h[2])*u[1], T = thrust(this.U, v, this.on[i]); add(E[i], h, [T*u[0], T*u[1], 0]);
      const c = this.fair(B[i], [0, 0, 60]).r, D = tower(this.U); add(E[i], c, [D*u[0], D*u[1], 0]); });
    return E;
  }
  step() {
    const h = this.dt, n = this.s.length, K = this.K || (this.K = this.s.map(() => [0, 1, 2, 3].map(() => new Float64Array(13)))), Y = this.Y || (this.Y = this.s.map(() => new Float64Array(13)));
    this.on.forEach((v, i) => { const d = this.want[i]-v, m = h/20; this.on[i] += Math.max(-m, Math.min(m, d)); }); // 20 s to stop or start
    const S0 = this.s.map(s => s.s), stage = (S, t, k) => { const E = this.forces(S); if (!k) this.E0 = E; for (let i = 0; i < n; i++) { this.s[i].ext = E[i]; deriv(this.s[i], S[i], t, K[i][k]); } };
    stage(S0, this.t, 0);
    if (this.snap) this.A.lines.forEach((l, k) => { if (!this.broken.has(k) && this.st[k].T > l.MBL*this.strength) this.cut(k, true); });
    for (let j = 1; j < 4; j++) { const c = j < 3 ? h/2 : h; for (let i = 0; i < n; i++) for (let q = 0; q < 13; q++) Y[i][q] = S0[i][q]+c*K[i][j-1][q]; stage(Y, this.t+c, j); }
    for (let i = 0; i < n; i++) { const s = S0[i], k = K[i]; for (let q = 0; q < 13; q++) s[q] += h/6*(k[0][q]+2*k[1][q]+2*k[2][q]+k[3][q]); const m = Math.hypot(s[3], s[4], s[5], s[6]); for (let q = 3; q < 7; q++) s[q] /= m; }
    this.t += h; this.s.forEach(s => s.t = this.t);
  }
  cut(k, auto) { if (this.broken.has(k)) return; this.log.push({t: this.t, k, auto: !!auto, T: this.st[k].T}); this.broken.add(k); }
  offsets() { return this.s.map((s, i) => { const p = s.pose(); return [p[0]-this.home[i][0], p[1]-this.home[i][1], p[2], p[3], p[4], p[5]]; }); }
  use() { return this.A.lines.map((l, k) => this.broken.has(k) ? null : this.st[k].T/(l.MBL*this.strength)); }
}
const tower = U => .5*1.225*.6*7*115*U*U;
/* float.js equations of motion with the outside force added: its load routine is wrapped, not changed */
function deriv(sim, s, t, out) { if (!sim.wrapped) { const f = sim.loads.bind(sim); sim.loads = (s, t, Fv, Av) => { const R = f(s, t, Fv, Av); for (let i = 0; i < 6; i++) Fv[i] += sim.ext[i]; return R; }; sim.wrapped = true; } sim.deriv(s, t, out); }

const api = {suspended, anchored, pull, shape, thrust, tower, ct, spar, poly, layout, statics, chain, FarmSim, POS, DEPTH, dir, HUB};
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Farm = api;
})(typeof self !== 'undefined' ? self : this);
