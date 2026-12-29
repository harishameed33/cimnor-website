/* Browser version of the CiMFlow3D wind calculation: mean wind around buildings and trees.
Staggered grid, solids as cells, pressure projection, limited second-order upwind, rough-wall friction: as in CiMFlow3D.
Simplified against it: the eddies are not resolved in time but replaced by a viscosity that depends on the energy of the gusts, so the result is a steady mean wind,
and the cells are larger outside the street. */
(function (g) {
  const KAPPA = 0.41;
  function axis(lo, n, h, before, after, grow) {            // cell edges: n cells of size h from lo, stretched cells around
    const a = [lo]; let s = h;
    for (let i = 0; i < before; i++) { s *= grow; a.unshift(a[0] - s); }
    for (let i = 1; i <= n; i++) a.push(lo + i * h);
    s = h;
    for (let i = 0; i < after; i++) { s *= grow; a.push(a[a.length - 1] + s); }
    return Float64Array.from(a);
  }
  class Wind {
    /* xe, ye, ze: cell edges in m. z0: roughness of the ground, zw: of walls. l0: largest mixing length */
    constructor(xe, ye, ze, o = {}) {
      Object.assign(this, { z0: 0.03, zw: 0.01, l0: 14, cd: 0.2, plim: 3 }, o);
      const ax = e => { const n = e.length - 1, d = new Float32Array(n + 2), c = new Float32Array(n + 2);
        for (let i = 0; i < n; i++) { d[i + 1] = e[i + 1] - e[i]; c[i + 1] = (e[i] + e[i + 1]) / 2; }
        d[0] = d[1]; d[n + 1] = d[n]; c[0] = c[1] - d[1]; c[n + 1] = c[n] + d[n];
        const f = new Float32Array(n + 2); for (let i = 0; i <= n; i++) f[i] = c[i + 1] - c[i]; f[n + 1] = f[n]; return { n, e, d, c, f }; };
      this.X = ax(xe); this.Y = ax(ye); this.Z = ax(ze);
      this.nx = this.X.n; this.ny = this.Y.n; this.nz = this.Z.n;
      this.sx = this.nx + 2; this.sy = this.sx * (this.ny + 2); this.N = this.sy * (this.nz + 2);
      for (const k of ['u', 'v', 'w', 'p', 'nut', 'lad', 'ru', 'rv', 'rw', 'len', 'diag', 'k', 'rk']) this[k] = new Float32Array(this.N);
      this.solid = new Uint8Array(this.N);
    }
    id(i, j, k) { return i + this.sx * j + this.sy * k; }   // 1..n are real cells
    /* solid(x,y,z) and lad(x,y,z) are asked at the cell centres; speed(z) is the wind that comes in; from: direction in degrees (270 = from the west) */
    setup(solid, lad, speed, from, gusts) {
      const { nx, ny, nz, X, Y, Z } = this;
      this.solid.fill(0);
      for (let k = 0; k <= nz + 1; k++) for (let j = 0; j <= ny + 1; j++) for (let i = 0; i <= nx + 1; i++) {
        const q = this.id(i, j, k), real = i > 0 && j > 0 && k > 0 && i <= nx && j <= ny && k <= nz;
        if (k === 0) this.solid[q] = 2;
        else if (real) { this.solid[q] = solid(X.c[i], Y.c[j], Z.c[k]) ? 1 : 0; this.lad[q] = this.solid[q] ? 0 : lad(X.c[i], Y.c[j], Z.c[k]); }
      }
      const t = from * Math.PI / 180; this.ex = -Math.sin(t); this.ey = -Math.cos(t);
      if (Math.abs(this.ex) < 1e-9) this.ex = 0; if (Math.abs(this.ey) < 1e-9) this.ey = 0;
      this.prof = new Float32Array(nz + 2); for (let k = 1; k <= nz + 1; k++) this.prof[k] = speed(Z.c[k]); this.top = this.prof[nz];
      this.kin = new Float32Array(nz + 2); for (let k = 1; k <= nz + 1; k++) this.kin[k] = gusts(Z.c[k]);
      this.lengths(); this.poisson(); this.open();
      return this;
    }
    start() {
      const { nx, ny, nz, sx, sy, u, v, w, solid } = this;
      this.p.fill(0); w.fill(0);
      for (let k = 1; k <= nz; k++) for (let j = 0; j <= ny + 1; j++) for (let i = 0; i <= nx + 1; i++) {
        const q = this.id(i, j, k); u[q] = this.prof[k] * this.ex; v[q] = this.prof[k] * this.ey; this.k[q] = this.kin[k]; this.nut[q] = 0.548 * this.len[q] * Math.sqrt(this.kin[k]); }
      this.mask(); this.bounds(); return this;
    }
    lengths() {                                              // distance to the nearest surface -> mixing length
      const { nx, ny, nz, sx, sy, X, Y, Z, solid, len } = this, d = new Float32Array(this.N).fill(1e3);
      for (let q = 0; q < this.N; q++) if (solid[q]) d[q] = 0;
      for (let it = 0; it < 2; it++) for (const s of [1, -1]) {
        for (let k = s > 0 ? 1 : nz; k > 0 && k <= nz; k += s) for (let j = s > 0 ? 1 : ny; j > 0 && j <= ny; j += s) for (let i = s > 0 ? 1 : nx; i > 0 && i <= nx; i += s) {
          const q = this.id(i, j, k); if (solid[q]) continue;
          const f = (o, h) => solid[o] ? h / 2 : d[o] + h;
          d[q] = Math.min(d[q], f(q - s, X.d[i]), f(q - s * sx, Y.d[j]), f(q - s * sy, Z.d[k]), f(q + s, X.d[i]), f(q + s * sx, Y.d[j]), f(q + s * sy, Z.d[k]));
        }
      }
      for (let q = 0; q < this.N; q++) len[q] = KAPPA * d[q] / (1 + KAPPA * d[q] / this.l0);
      this.dist = d;
    }
    open() {                                                 // which sides let the wind in
      this.inW = this.ex > 0; this.inE = this.ex < 0; this.inS = this.ey > 0; this.inN = this.ey < 0;
    }
    mask() {
      const { N, sx, sy, u, v, w, solid } = this;
      for (let q = 0; q < N - sy; q++) { if (solid[q] | solid[q + 1]) u[q] = 0; if (solid[q] | solid[q + sx]) v[q] = 0; if (solid[q] | solid[q + sy]) w[q] = 0; }
    }
    bounds() {
      const { nx, ny, nz, sx, sy, u, v, w, prof, ex, ey } = this;
      const free = (a, b) => a;
      for (let k = 1; k <= nz; k++) {
        const U = prof[k] * ex, V = prof[k] * ey;
        for (let j = 0; j <= ny + 1; j++) {
          let q = this.id(0, j, k), e = this.id(nx, j, k);
          if (ex > 0) { u[q] = U; v[q] = V; w[q] = 0; } else if (ex < 0) { v[q] = v[q + 1]; w[q] = w[q + 1]; } else { u[q] = 0; v[q] = v[q + 1]; w[q] = w[q + 1]; }
          if (ex < 0) { u[e] = U; v[e + 1] = V; w[e + 1] = 0; } else { if (ex === 0) u[e] = 0; v[e + 1] = v[e]; w[e + 1] = w[e]; }
          u[e + 1] = u[e];
        }
        for (let i = 0; i <= nx + 1; i++) {
          let q = this.id(i, 0, k), e = this.id(i, ny, k);
          if (ey > 0) { v[q] = V; u[q] = U; w[q] = 0; } else { if (ey === 0) v[q] = 0; u[q] = u[q + sx]; w[q] = w[q + sx]; }
          if (ey < 0) { v[e] = V; u[e + sx] = U; w[e + sx] = 0; } else { if (ey === 0) v[e] = 0; u[e + sx] = u[e]; w[e + sx] = w[e]; }
          v[e + sx] = v[e];
        }
      }
      for (let j = 0; j <= ny + 1; j++) for (let i = 0; i <= nx + 1; i++) { const q = this.id(i, j, nz); w[q] = 0; w[q + sy] = 0; u[q + sy] = u[q]; v[q + sy] = v[q]; const b = i + sx * j; w[b] = 0; u[b] = 0; v[b] = 0; }
    }
    poisson() {
      const { nx, ny, nz, sx, sy, X, Y, Z, solid } = this;
      const A = this.A = ['W', 'E', 'S', 'N', 'B', 'T'].reduce((o, k) => (o[k] = new Float32Array(this.N), o), {});
      const c = (q, r, d, f, side) => solid[r] ? 0 : 1 / (d * f);
      const inW = this.ex > 0 || this.ex === 0, inE = this.ex < 0 || this.ex === 0, inS = this.ey > 0 || this.ey === 0, inN = this.ey < 0 || this.ey === 0;
      this.fl = [];
      for (let k = 1; k <= nz; k++) for (let j = 1; j <= ny; j++) for (let i = 1; i <= nx; i++) {
        const q = this.id(i, j, k); if (solid[q]) { this.diag[q] = 0; continue; }
        A.W[q] = i === 1 && inW ? 0 : c(q, q - 1, X.d[i], X.f[i - 1]); A.E[q] = i === nx && inE ? 0 : c(q, q + 1, X.d[i], X.f[i]);
        A.S[q] = j === 1 && inS ? 0 : c(q, q - sx, Y.d[j], Y.f[j - 1]); A.N[q] = j === ny && inN ? 0 : c(q, q + sx, Y.d[j], Y.f[j]);
        A.B[q] = k === 1 ? 0 : c(q, q - sy, Z.d[k], Z.f[k - 1]); A.T[q] = k === nz ? 0 : c(q, q + sy, Z.d[k], Z.f[k]);
        const s = A.W[q] + A.E[q] + A.S[q] + A.N[q] + A.B[q] + A.T[q]; this.diag[q] = s > 0 ? 1 / s : 0;
      }
    }
    /* eddy viscosity from the energy k of the gusts (Prandtl's one-equation model): carried along, made by shear, lost over the length len */
    viscosity(dt) {
      const { nx, ny, nz, sx, sy, X, Y, Z, u, v, w, nut, len, solid, k: K } = this, r = this.rk;
      const CM = 0.548, CD = 0.164;
      const g = (f, s, o, h) => { const a = f[o + this._q] + f[o + this._q - s], b = f[this._q - o] + f[this._q - o - s];
        if (solid[this._q + o] | solid[this._q - o]) { const m = f[this._q] + f[this._q - s]; return solid[this._q + o] ? (solid[this._q - o] ? 0 : 0.5 * (m - b) * h) : 0.5 * (a - m) * h; } return 0.25 * (a - b) * h; };
      const fx = (V, l, h, n, d) => (V >= 0 ? V * l : V * h) - n * (h - l) / d;
      for (let k = 1; k <= nz; k++) for (let j = 1; j <= ny; j++) for (let i = 1; i <= nx; i++) {
        const q = i + sx * j + sy * k; if (solid[q]) continue; this._q = q;
        const hx = 1 / X.d[i], hy = 1 / Y.d[j], hz = 1 / Z.d[k];
        const xx = (u[q] - u[q - 1]) * hx, yy = (v[q] - v[q - sx]) * hy, zz = (w[q] - w[q - sy]) * hz;
        const xy = g(u, 1, sx, hy) + g(v, sx, 1, hx), xz = g(u, 1, sy, hz) + g(w, sy, 1, hx), yz = g(v, sx, sy, hz) + g(w, sy, sx, hy);
        const S2 = 2 * (xx * xx + yy * yy + zz * zz) + xy * xy + xz * xz + yz * yz, kq = K[q], n0 = nut[q], sq = Math.sqrt(kq);
        let R = 0;
        if (!solid[q - 1]) R += fx(u[q - 1], K[q - 1], kq, 0.5 * (n0 + nut[q - 1]), X.f[i - 1]) * hx; if (!solid[q + 1]) R -= fx(u[q], kq, K[q + 1], 0.5 * (n0 + nut[q + 1]), X.f[i]) * hx;
        if (!solid[q - sx]) R += fx(v[q - sx], K[q - sx], kq, 0.5 * (n0 + nut[q - sx]), Y.f[j - 1]) * hy; if (!solid[q + sx]) R -= fx(v[q], kq, K[q + sx], 0.5 * (n0 + nut[q + sx]), Y.f[j]) * hy;
        if (!solid[q - sy]) R += fx(w[q - sy], K[q - sy], kq, 0.5 * (n0 + nut[q - sy]), Z.f[k - 1]) * hz; if (!solid[q + sy]) R -= fx(w[q], kq, K[q + sy], 0.5 * (n0 + nut[q + sy]), Z.f[k]) * hz;
        const loss = CD * sq / len[q], P = Math.min(n0 * S2, this.plim * loss * kq + 1e-9 + 0.29 * Math.sqrt(S2) * kq);
        r[q] = Math.max(1e-6, (kq + dt * (R + P)) / (1 + dt * loss));
      }
      for (let k = 1; k <= nz; k++) for (let j = 1; j <= ny; j++) for (let i = 1; i <= nx; i++) { const q = i + sx * j + sy * k; if (solid[q]) { nut[q] = 0; K[q] = 0; continue; } K[q] = r[q]; nut[q] = CM * len[q] * Math.sqrt(r[q]); }
      this.edges();
    }
    edges() {                                               // gusts and viscosity in the ghost cells
      const { nx, ny, nz, sx, sy, nut, k: K, kin, X, Y, Z } = this, CM = 0.548;
      const put = (a, b, k, inn) => { K[a] = inn ? kin[k] : K[b]; nut[a] = nut[b]; };
      for (let k = 1; k <= nz + 1; k++) {
        for (let j = 0; j <= ny + 1; j++) { const a = this.id(0, j, k), b = a + nx + 1; put(a, a + 1, k, this.ex > 0); put(b, b - 1, k, this.ex < 0); }
        for (let i = 0; i <= nx + 1; i++) { const a = this.id(i, 0, k), b = a + sx * (ny + 1); put(a, a + sx, k, this.ey > 0); put(b, b - sx, k, this.ey < 0); }
      }
      for (let q = 0; q < sy; q++) { nut[q + sy * (nz + 1)] = nut[q + sy * nz]; K[q + sy * (nz + 1)] = K[q + sy * nz]; }
    }
    /* mean of the changing speed at a point: the mean wind and its gusts together, what a person or a hot-wire feels */
    gust(x, y, z) { const V = this.at(x, y, z), q = this.id(this.near(this.X, x), this.near(this.Y, y), this.near(this.Z, z)); return Math.sqrt(V[0] ** 2 + V[1] ** 2 + V[2] ** 2 + 1.7 * this.k[q]); }
    near(A, x) { let i = 1; while (i < A.n && A.e[i] <= x) i++; return i; }
    /* one component c (0,1,2): advection + viscosity + friction + leaves -> r */
    comp(c, r) {
      r.fill(0); for (let d = 0; d < 3; d++) d === c ? this.along(c, r) : this.across(c, d, r); this.drag(c, r);
    }
    along(c, r) {                                           // faces that look the way the component points: they sit at the cell centres
      const { nx, ny, nz, sx, sy, solid, nut } = this, f = [this.u, this.v, this.w][c], sc = c === 0 ? 1 : c === 1 ? sx : sy, D = [this.X, this.Y, this.Z][c], d = D.d, h = D.f, m = D.n;
      for (let k = 1; k <= nz; k++) for (let j = 1; j <= ny; j++) for (let i = 1, q = 1 + sx * j + sy * k; i <= nx; i++, q++) {
        if (solid[q]) continue; const n = c === 0 ? i : c === 1 ? j : k, l = f[q - sc], e = f[q], V = 0.5 * (l + e); let val;
        if (V >= 0) { if (n === 1) val = l; else { const x = e - l, y = l - f[q - 2 * sc]; val = x * y > 0 ? l + x * y / (x + y) : l; } }
        else if (n === m) val = e; else { const x = e - l, y = f[q + sc] - e; val = x * y > 0 ? e - x * y / (x + y) : e; }
        const F = 2 * nut[q] * (e - l) / d[n];
        r[q] += (V * (val - e) - F) / h[n]; if (n > 1) r[q - sc] -= (V * (val - l) - F) / h[n - 1];
      }
    }
    across(c, d, r) {
      const { nx, ny, nz, sx, sy, solid, nut } = this, vel = [this.u, this.v, this.w], st = [1, sx, sy], f = vel[c], a = vel[d], sc = st[c], sd = st[d], D = [this.X, this.Y, this.Z][d], w = D.d, h = D.f, m = D.n;
      const ni = nx + (d === 0 ? 1 : 0), nj = ny + (d === 1 ? 1 : 0), nk = nz + (d === 2 ? 1 : 0);
      for (let k = 1; k <= nk; k++) for (let j = 1; j <= nj; j++) for (let i = 1, q = 1 + sx * j + sy * k; i <= ni; i++, q++) {
        const o = q - sd; if ((solid[q] && solid[q + sc]) || (solid[o] && solid[o + sc])) continue;      // a surface: friction, in drag()
        const n = d === 0 ? i : d === 1 ? j : k, l = f[o], e = f[q], V = 0.5 * (a[o] + a[o + sc]); let val;
        if (V >= 0) { if (n === 1) val = l; else { const x = e - l, y = l - f[o - sd]; val = x * y > 0 ? l + x * y / (x + y) : l; } }
        else if (n === m + 1) val = e; else { const x = e - l, y = f[q + sd] - e; val = x * y > 0 ? e - x * y / (x + y) : e; }
        const F = 0.25 * (nut[q] + nut[q + sc] + nut[o] + nut[o + sc]) * (e - l) / h[n - 1];
        if (n <= m) r[q] += (V * (val - e) - F) / w[n]; if (n > 1) r[o] -= (V * (val - l) - F) / w[n - 1];
      }
    }
    drag(c, r) {
      const { nx, ny, nz, sx, sy, solid, lad, cd } = this, vel = [this.u, this.v, this.w], st = [1, sx, sy], f = vel[c], sc = st[c], D = [this.X, this.Y, this.Z], m = [nx, ny, nz][c];
      const d1 = c === 0 ? 1 : 0, d2 = c === 2 ? 1 : 2, g1 = vel[d1], g2 = vel[d2], s1 = st[d1], s2 = st[d2], w1 = D[d1].d, w2 = D[d2].d;
      const fw = (d, h) => (KAPPA / Math.log(Math.max(2, h / 2 / (d === 2 ? this.z0 : this.zw)))) ** 2, F1 = w1.map(h => fw(d1, h) / h), F2 = w2.map(h => fw(d2, h) / h);
      for (let k = 1; k <= nz; k++) for (let j = 1; j <= ny; j++) for (let i = 1, q = 1 + sx * j + sy * k; i <= nx; i++, q++) {
        if (solid[q] | solid[q + sc] || (c === 0 ? i : c === 1 ? j : k) === m) { r[q] = 0; continue; }
        let R = 0; const n1 = d1 === 0 ? i : j, n2 = d2 === 1 ? j : k;
        if (solid[q + s1] && solid[q + s1 + sc]) R += F1[n1]; if (solid[q - s1] && solid[q - s1 + sc]) R += F1[n1];
        if (solid[q + s2] && solid[q + s2 + sc]) R += F2[n2]; if (solid[q - s2] && solid[q - s2 + sc]) R += F2[n2];
        const L = 0.5 * (lad[q] + lad[q + sc]); R += cd * L; if (R === 0) continue;
        const a = 0.25 * (g1[q] + g1[q - s1] + g1[q + sc] + g1[q + sc - s1]), b = 0.25 * (g2[q] + g2[q - s2] + g2[q + sc] + g2[q + sc - s2]), f0 = f[q];
        r[q] -= R * Math.sqrt(a * a + b * b + f0 * f0) * f0;
      }
    }
    step(sweeps = 10) {
      const { N, nx, ny, nz, sx, sy, X, Y, Z, u, v, w, p, ru, rv, rw, solid, diag, A } = this;
      let c = 1e-6;
      for (let k = 1; k <= nz; k++) for (let j = 1; j <= ny; j++) for (let i = 1; i <= nx; i++) { const q = i + sx * j + sy * k; if (solid[q]) continue; const n = nut4(this.nut[q], X.d[i], Y.d[j], Z.d[k]);
        const a = Math.abs(u[q]) / X.d[i] + Math.abs(v[q]) / Y.d[j] + Math.abs(w[q]) / Z.d[k] + n; if (a > c) c = a; }
      const dt = this.dt = 0.7 / c;
      this.viscosity(dt);
      this.comp(0, ru); this.comp(1, rv); this.comp(2, rw);
      let change = 0;
      const ix = this.ex >= 0 ? nx : 0, Ue = this.top;
      for (let k = 1; k <= nz; k++) for (let j = 1; j <= ny; j++) for (let i = 1; i <= nx; i++) {
        const q = i + sx * j + sy * k; if (solid[q]) continue;
        u[q] += dt * (ru[q] - (p[q + 1] - p[q]) / X.f[i] * (solid[q + 1] || (i === nx && A.E[q] === 0) ? 0 : 1));
        v[q] += dt * (rv[q] - (p[q + sx] - p[q]) / Y.f[j] * (solid[q + sx] || (j === ny && A.N[q] === 0) ? 0 : 1));
        w[q] += dt * (rw[q] - (p[q + sy] - p[q]) / Z.f[k] * (solid[q + sy] || k === nz ? 0 : 1));
      }
      // low sides that let the wind out
      if (this.ex < 0) for (let k = 1; k <= nz; k++) for (let j = 1; j <= ny; j++) { const q = this.id(0, j, k); u[q] = u[q + 1]; }
      if (this.ey < 0) for (let k = 1; k <= nz; k++) for (let i = 1; i <= nx; i++) { const q = this.id(i, 0, k); v[q] = v[q + sx]; }
      if (this.ex > 0) for (let k = 1; k <= nz; k++) for (let j = 1; j <= ny; j++) { const q = this.id(nx, j, k); u[q] = u[q - 1]; }
      if (this.ey > 0) for (let k = 1; k <= nz; k++) for (let i = 1; i <= nx; i++) { const q = this.id(i, ny, k); v[q] = v[q - sx]; }
      this.mask(); this.bounds();
      // pressure change that makes the flow free of sources (red-black over-relaxation)
      const b = this.rhs || (this.rhs = new Float32Array(N)), e = this.e || (this.e = new Float32Array(N));
      e.fill(0);
      for (let k = 1; k <= nz; k++) for (let j = 1; j <= ny; j++) for (let i = 1; i <= nx; i++) { const q = i + sx * j + sy * k; if (!solid[q]) b[q] = ((u[q] - u[q - 1]) / X.d[i] + (v[q] - v[q - sx]) / Y.d[j] + (w[q] - w[q - sy]) / Z.d[k]) / dt; }
      const om = 1.75, { W, E, S, N: No, B, T } = A;
      for (let it = 0; it < sweeps; it++) for (let col = 0; col < 2; col++) for (let k = 1; k <= nz; k++) for (let j = 1; j <= ny; j++) for (let i = 1 + ((j + k + col) & 1), q = i + sx * j + sy * k; i <= nx; i += 2, q += 2) {
        const d = diag[q]; if (d === 0) continue;
        e[q] += om * ((W[q] * e[q - 1] + E[q] * e[q + 1] + S[q] * e[q - sx] + No[q] * e[q + sx] + B[q] * e[q - sy] + T[q] * e[q + sy] - b[q]) * d - e[q]);
      }
      for (let k = 1; k <= nz; k++) for (let j = 1; j <= ny; j++) for (let i = 1; i <= nx; i++) {
        const q = i + sx * j + sy * k; if (solid[q]) continue;
        p[q] += e[q];
        if (E[q]) u[q] -= dt * (e[q + 1] - e[q]) / X.f[i]; if (No[q]) v[q] -= dt * (e[q + sx] - e[q]) / Y.f[j]; if (T[q]) w[q] -= dt * (e[q + sy] - e[q]) / Z.f[k];
        if (i === 1 && W[q]) u[q - 1] -= dt * (e[q] - e[q - 1]) / X.f[0]; if (j === 1 && S[q]) v[q - sx] -= dt * (e[q] - e[q - sx]) / Y.f[0];
      }
      this.bounds();
      return dt;
    }
    centre(q) { const { sx, sy, u, v, w } = this; return [0.5 * (u[q] + u[q - 1]), 0.5 * (v[q] + v[q - sx]), 0.5 * (w[q] + w[q - sy])]; }
    find(A, x) { let i = 1; while (i < A.n && A.c[i + 1] <= x) i++; return i; }
    /* speed (and direction) at a point; below the first cell centre the log law over rough ground */
    at(x, y, z) {
      const { X, Y, Z } = this, i = Math.max(1, Math.min(X.n - 1, this.find(X, x))), j = Math.max(1, Math.min(Y.n - 1, this.find(Y, y)));
      let f = 1; if (z < Z.c[1]) { f = Math.log(z / this.z0) / Math.log(Z.c[1] / this.z0); z = Z.c[1]; }
      const k = Math.max(1, Math.min(Z.n - 1, this.find(Z, z))), cl = t => Math.max(0, Math.min(1, t));
      const a = cl((x - X.c[i]) / X.f[i]), b = cl((y - Y.c[j]) / Y.f[j]), c = cl((z - Z.c[k]) / Z.f[k]), o = [0, 0, 0]; let W = 0;
      for (let n = 0; n < 8; n++) { const I = n & 1, J = n >> 1 & 1, K = n >> 2, q = this.id(i + I, j + J, k + K); if (this.solid[q]) continue;
        const wt = (I ? a : 1 - a) * (J ? b : 1 - b) * (K ? c : 1 - c); if (wt <= 0) continue; const V = this.centre(q); W += wt; for (let d = 0; d < 3; d++) o[d] += wt * V[d]; }
      if (W > 0) for (let d = 0; d < 3; d++) o[d] *= f / W; return o;
    }
  }
  const nut4 = (n, a, b, c) => 4 * n * (1 / (a * a) + 1 / (b * b) + 1 / (c * c)) * 0.6;
  g.Wind = Wind; g.windAxis = axis;
})(typeof self !== 'undefined' ? self : globalThis);
