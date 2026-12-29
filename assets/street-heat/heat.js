/* Sun, shade, surface temperatures, radiation on a person and UTCI for a street made of 1 m cells. x east, y north, z up, metres.
Scene: {nx, ny, H: Uint8 building height per m2 (0 = open ground), ground: Uint8 type per m2, light: Uint8 light roof per m2,
sail: Uint8 fabric per m2, trees: [{x, y, r, base, top, lad}]}. */
(function (g) {
  const SB = 5.670374e-8, D2R = Math.PI / 180;
  const ASPHALT = 0, PAVING = 1, GRASS = 2, WATER = 3;
  /* albedo, emissivity, conductivity W/mK, heat capacity J/m3K. Usual handbook values (Oke et al., Urban Climates, 2017), rs: resistance of the leaves s/m */
  const MAT = {
    [ASPHALT]: { al: 0.12, em: 0.95, k: 0.75, c: 1.94e6 }, [PAVING]: { al: 0.27, em: 0.94, k: 1.5, c: 2.1e6 },
    [GRASS]: { al: 0.23, em: 0.97, k: 1.0, c: 2.0e6, rs: 100 }, [WATER]: { al: 0.08, em: 0.96, water: 0.3 },
    wall: { al: 0.35, em: 0.92, k: 0.8, c: 1.5e6, inside: 26 }, roof: { al: 0.2, em: 0.92, k: 0.5, c: 1.4e6, inside: 26 }, light: { al: 0.65, em: 0.9, k: 0.5, c: 1.4e6, inside: 26 },
  };
  const LAYERS = [0.01, 0.02, 0.03, 0.05, 0.08, 0.12, 0.2], WALL = [0.01, 0.02, 0.03, 0.05, 0.08, 0.1];
  const SAIL_Z = 4, SAIL_T = 0.1, SAIL_A = 0.35;             // fabric: height, light let through, light absorbed (the rest is reflected)
  const LEAF_K = 0.5, LEAF_AL = 0.2;
  const es = T => 0.61078 * Math.exp(17.27 * T / (T + 237.3));      // kPa

  function sun(day, hour, lat) {                              // solar time
    const d = 23.45 * Math.sin(2 * Math.PI * (284 + day) / 365) * D2R, h = 15 * (hour - 12) * D2R, p = lat * D2R;
    const e = Math.cos(d) * Math.sin(h) * -1, n = Math.sin(d) * Math.cos(p) - Math.cos(d) * Math.sin(p) * Math.cos(h), z = Math.sin(d) * Math.sin(p) + Math.cos(d) * Math.cos(p) * Math.cos(h);
    const s0 = 1367 * (1 + 0.033 * Math.cos(2 * Math.PI * day / 365)); let dir = 0, dif = 0;
    if (z > 0.01) { const m = 1 / (z + 0.50572 * (Math.asin(z) / D2R + 6.07995) ** -1.6364), t = 0.72 ** m; dir = s0 * t; dif = 0.3 * (1 - t) * s0 * z; }      // Liu & Jordan 1960, Campbell & Norman 1998
    return { x: e, y: n, z, dir, dif };
  }
  /* weather: {day, lat, max, min, ea (kPa), shift: clock minus solar time} */
  function air(w, hour) {                                     // warmest at 15:30 solar time, coolest near sunrise
    let h = ((hour % 24) + 24) % 24; const a = 5, b = 15.5, m = (w.max + w.min) / 2, d = (w.max - w.min) / 2;
    if (h < a) h += 24; return h < b ? m - d * Math.cos(Math.PI * (h - a) / (b - a)) : m + d * Math.cos(Math.PI * (h - b) / (24 - b + a));
  }
  function skyLW(w, T) { const x = 46.5 * w.ea * 10 / (T + 273.15); return (1 - (1 + x) * Math.exp(-Math.sqrt(1.2 + 3 * x))) * SB * (T + 273.15) ** 4; }      // Prata 1996

  class Street {
    constructor(s) {
      Object.assign(this, s); const { nx, ny, H } = this; this.n = nx * ny; this.nz = Math.max(24, ...H) + 1; this.top = this.nz;
      const L = this.lad = new Float32Array(this.n * this.nz); this.leafTop = 0;
      for (const t of this.trees) {                           // crowns are ellipsoids
        const c = (t.base + t.top) / 2, a = (t.top - t.base) / 2; this.leafTop = Math.max(this.leafTop, t.top);
        for (let z = Math.floor(t.base); z < Math.min(this.nz, t.top); z++) for (let y = Math.max(0, Math.floor(t.y - t.r)); y < Math.min(ny, t.y + t.r); y++) for (let x = Math.max(0, Math.floor(t.x - t.r)); x < Math.min(nx, t.x + t.r); x++) {
          const q = ((x + .5 - t.x) / t.r) ** 2 + ((y + .5 - t.y) / t.r) ** 2 + ((z + .5 - c) / a) ** 2, i = x + nx * y;
          if (q < 1 && z >= H[i]) L[i + this.n * z] = Math.max(L[i + this.n * z], t.lad);
        }
      }
      this.maxH = Math.max(1, this.leafTop, SAIL_Z + 1, ...H);
      this.elements(); this.views();
    }
    elements() {
      const { nx, ny, H, n, ground, light } = this, e = { x: [], y: [], z: [], nx: [], ny: [], nz: [], A: [], m: [], col: [] };
      const add = (x, y, z, a, b, c, A, m, col) => { e.x.push(x); e.y.push(y); e.z.push(z); e.nx.push(a); e.ny.push(b); e.nz.push(c); e.A.push(A); e.m.push(m); e.col.push(col); return e.x.length - 1; };
      this.flat = new Int32Array(n);
      for (let i = 0; i < n; i++) { const x = i % nx, y = (i - x) / nx; this.flat[i] = add(x + .5, y + .5, H[i] + 0.02, 0, 0, 1, 1, H[i] ? MAT[light[i] ? 'light' : 'roof'] : MAT[ground[i]], i); }
      this.wall = [0, 1, 2, 3].map(() => new Int32Array(n * (this.nz >> 1 + 0 || 1) + n).fill(-1));      // 0: faces west, 1: east, 2: south, 3: north; two metres high each
      const F = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      for (let i = 0; i < n; i++) if (H[i]) { const x = i % nx, y = (i - x) / nx;
        for (let f = 0; f < 4; f++) { const X = x + F[f][0], Y = y + F[f][1]; if (X < 0 || Y < 0 || X >= nx || Y >= ny) continue; const h = H[X + nx * Y];
          for (let z = h & ~1; z < H[i]; z += 2) { const lo = Math.max(z, h), hi = Math.min(z + 2, H[i]); if (hi > lo) this.wall[f][i + n * (z >> 1)] = add(x + .5 + F[f][0] * .52, y + .5 + F[f][1] * .52, (lo + hi) / 2, F[f][0], F[f][1], 0, hi - lo, MAT.wall, X + nx * Y); } } }
      this.E = e; this.m = e.x.length;
      this.open = []; for (let i = 0; i < n; i++) if (!H[i]) this.open.push(i);
    }
    /* follow a ray. Returns what it meets: element number, -1 sky, -2 ground outside the model, -3 fabric; this.tau = share of light left by the leaves */
    ray(x, y, z, a, b, c) {
      const { nx, ny, H, lad, n, sail, maxH } = this; let i = Math.floor(x), j = Math.floor(y), t = 0, od = 0; this.tau = 1; this.fabric = 1;
      if (i < 0 || j < 0 || i >= nx || j >= ny) return -1;
      const sx = a > 0 ? 1 : -1, sy = b > 0 ? 1 : -1, dx = a ? 1 / Math.abs(a) : 1e9, dy = b ? 1 / Math.abs(b) : 1e9;
      let tx = a ? ((a > 0 ? i + 1 : i) - x) / a : 1e9, ty = b ? ((b > 0 ? j + 1 : j) - y) / b : 1e9;
      const tg = c < 0 ? -1 : 1e9, tt = c > 0 ? (maxH - z) / c : 1e9, ts = c ? (SAIL_Z - z) / c : -1; let r = -1;
      for (;;) {
        const q = i + nx * j, te = Math.min(tx, ty, tt), h = H[q];
        if (c < 0) { const th = (h - z) / c; if (th <= te) { od += this.leaves(q, z, c, t, th); r = this.flat[q]; break; } }
        if (sail[q] && ts > t && ts <= te) { od += this.leaves(q, z, c, t, ts); if (this.through) this.fabric *= SAIL_T; else { r = -3 - q; break; } }
        od += this.leaves(q, z, c, t, te);
        if (tt <= te) break;
        t = te; let f; if (tx < ty) { i += sx; tx += dx; f = a > 0 ? 0 : 1; } else { j += sy; ty += dy; f = b > 0 ? 2 : 3; }
        if (i < 0 || j < 0 || i >= nx || j >= ny) { r = c < 0 ? -2 : -1; break; }
        const zz = z + c * t; if (zz < H[i + nx * j]) { r = this.wall[f][i + nx * j + n * (Math.max(0, zz) >> 1)]; if (r < 0) r = -1; break; }
      }
      this.tau = od ? Math.exp(-LEAF_K * od) : 1; return r;
    }
    leaves(q, z, c, t0, t1) {
      if (!this.leafTop || t1 <= t0) return 0; const { lad, n, nz } = this, steps = Math.max(1, Math.ceil(Math.abs(c) * (t1 - t0))), d = (t1 - t0) / steps; let s = 0;
      for (let k = 0; k < steps; k++) { const zz = Math.floor(z + c * (t0 + (k + .5) * d)); if (zz >= 0 && zz < this.leafTop && zz < nz) s += lad[q + n * zz] * d; } return s;
    }
    views() {                                                 // what every surface and every person sees, with the share of the view
      const { E, m, open, nx, H } = this, NR = this.NR = 40, NP = this.NP = 120, GA = Math.PI * (3 - Math.sqrt(5));
      this.hit = new Int32Array(m * NR); this.vt = new Float32Array(m * NR); this.svf = new Float32Array(m);
      for (let i = 0; i < m; i++) { const a = E.nx[i], b = E.ny[i], up = E.nz[i], rot = (i * 0.618) % 1 * 6.283; let s = 0;
        for (let r = 0; r < NR; r++) { const u = (r + .5) / NR, R = Math.sqrt(u), c = Math.sqrt(1 - u), p = r * GA + rot, X = R * Math.cos(p), Y = R * Math.sin(p);
          const d = up ? [X, Y, c] : a ? [a * c, X, Y] : [X, b * c, Y], h = this.ray(E.x[i], E.y[i], E.z[i], d[0], d[1], d[2]); this.hit[i * NR + r] = h; this.vt[i * NR + r] = this.tau; if (h === -1) s += this.tau; }
        this.svf[i] = s / NR; }
      this.ph = new Int32Array(open.length * NP); this.pt = new Float32Array(open.length * NP); this.pw = new Float32Array(NP); this.psvf = new Float32Array(open.length);
      const dirs = []; let W = 0;
      for (let r = 0; r < NP; r++) { const z = 1 - 2 * (r + .5) / NP, R = Math.sqrt(1 - z * z), p = r * GA; dirs.push([R * Math.cos(p), R * Math.sin(p), z]); W += this.pw[r] = fp(Math.abs(Math.asin(z)) / D2R); }
      for (let r = 0; r < NP; r++) this.pw[r] /= W;
      open.forEach((q, i) => { let s = 0, w = 0; for (let r = 0; r < NP; r++) { const d = dirs[r], h = this.ray(q % nx + .5, Math.floor(q / nx) + .5, 1.1, d[0], d[1], d[2]); this.ph[i * NP + r] = h; this.pt[i * NP + r] = this.tau; if (d[2] > 0) { w += d[2]; if (h === -1) s += d[2] * this.tau; } } this.psvf[i] = s / w; });
    }
    sunlit(x, y, z, s) { if (s.z <= 0.01) return 0; this.through = true; const r = this.ray(x, y, z, s.x, s.y, s.z); this.through = false; return r === -1 ? this.tau * this.fabric : 0; }
    /* one hot day repeated until it settles. wind(col, z): local speed. Keeps every hour asked for in `hours` (solar time) */
    run(w, wind, hours, o = {}) {
      const { E, m, NR, hit, vt } = this, dt = 900, days = o.days || 3, NL = 7, T = new Float32Array(m * NL).fill((w.max + w.min) / 2 + 4), Ts = new Float32Array(m), G = new Float32Array(m), J = new Float32Array(m), Lo = new Float32Array(m), sum = new Float32Array(m);
      const hc = new Float32Array(m), dr = new Float32Array(m * 48), out = {};
      this.dayAir = []; const fab = new Float32Array(this.n).fill(w.min);
      for (let i = 0; i < m; i++) hc[i] = E.nz[i] && E.z[i] > 1 ? 5.7 + 3.8 * wind(E.col[i], E.z[i] + 1.5) : 5.7 + 3.8 * wind(E.col[i], Math.max(1.5, E.z[i]));      // McAdams 1954
      const S = Array.from({ length: 48 }, (_, k) => sun(w.day, k / 2 + .25, w.lat));
      S.forEach((s, k) => { if (s.z > 0.01) for (let i = 0; i < m; i++) { const c = E.nx[i] * s.x + E.ny[i] * s.y + E.nz[i] * s.z; if (c > 0) dr[i * 48 + k] = c * this.sunlit(E.x[i], E.y[i], E.z[i], s); } });
      const sailSun = Array.from({ length: 48 }, () => null), sails = []; for (let q = 0; q < this.n; q++) if (this.sail[q]) sails.push(q);
      Ts.fill((w.max + w.min) / 2 + 3); const cp = new Float32Array(NL), dp = new Float32Array(NL);
      const last = 96 * days, begin = 96 * (days - 1);
      for (let st = 0; st < last; st++) {
        const hr = (st % 96) * dt / 3600, Ta = air(w, hr), s = S[Math.floor(hr * 2)], k2 = Math.floor(hr * 2);
        if (st % 2 === 0) {                                   // radiation every half hour
          const sky = this.sky = skyLW(w, Ta), leaf = SB * (Ta + 1 + 273.15) ** 4;
          if (sails.length) { for (const q of sails) { const I = s.dir * Math.max(0, s.z) + s.dif, h = 5.7 + 3.8 * wind(q, SAIL_Z); fab[q] = Ta + (SAIL_A * I + 0.9 * (sky + SB * (Ta + 5 + 273.15) ** 4) - 1.8 * SB * (Ta + 273.15) ** 4) / (2 * h + 1.8 * 4 * SB * (Ta + 273.15) ** 3); } }
          let ga = 0, gt = 0, gn = 0; for (let i = 0; i < this.n; i += 7) if (!this.H[i]) { ga += J[i]; gt += Lo[i]; gn++; }
          this.farJ = gn ? ga / gn : 0; this.farL = gn && st ? gt / gn : SB * (Ta + 278) ** 4;
          this.leafJ = LEAF_AL * 0.5 * (s.dir * Math.max(0, s.z) + s.dif); this.leafL = leaf; this.fab = fab; this.under = SAIL_T * (s.dir * Math.max(0, s.z) + s.dif);
          for (let i = 0; i < m; i++) Lo[i] = E.m[i].em * SB * (Ts[i] + 273.15) ** 4 + (1 - E.m[i].em) * sky;
          const bounce = s.dir > 0 ? 2 : 1; if (s.dir <= 0) J.fill(0);
          for (let b = 0; b < bounce; b++) {
            for (let i = 0; i < m; i++) { let q = 0, l = 0;
              for (let r = i * NR, e = r + NR; r < e; r++) { const h = hit[r], t = vt[r]; let a, c;
                if (h >= 0) { a = J[h]; c = Lo[h]; } else if (h === -1) { a = s.dif; c = sky; } else if (h === -2) { a = this.farJ; c = this.farL; } else { a = this.under; c = 0.9 * SB * (fab[-3 - h] + 273.15) ** 4 + 0.1 * sky; }
                q += t * a + (1 - t) * this.leafJ; l += t * c + (1 - t) * leaf; }
              G[i] = q / NR + s.dir * dr[i * 48 + k2]; sum[i] = l / NR; }
            for (let i = 0; i < m; i++) J[i] = E.m[i].al * G[i]; }
        }
        for (let i = 0; i < m; i++) {                         // heat balance of the surface and conduction below it (implicit)
          const M = E.m[i], T0 = Ts[i], K = T0 + 273.15, h = hc[i], hr4 = 4 * M.em * SB * K * K * K;
          let A = h + hr4, B = (1 - M.al) * G[i] + M.em * (sum[i] - SB * K ** 4) + hr4 * T0 + h * Ta;
          if (M.rs !== undefined || M.water) { const ra = 1200 / h, f = h / 0.066 * ra / (ra + (M.rs || 0)), e0 = es(T0), sl = 4098 * e0 / (T0 + 237.3) ** 2; if (e0 > w.ea) { A += f * sl; B -= f * (e0 - w.ea - sl * T0); } }
          if (M.water) { const C = 4.18e6 * M.water / dt; Ts[i] = (B + C * T0) / (A + C); T[i * NL] = Ts[i]; continue; }
          const Lr = M.inside ? WALL : LAYERS, nl = Lr.length, k = M.k, o = i * NL;
          const g0 = 2 * k / Lr[0], c0 = M.c * Lr[0] / dt;       // surface -> first layer: eliminated
          let up = A * g0 / (A + g0), src = g0 * B / (A + g0);
          for (let n = 0; n < nl; n++) { const C = M.c * Lr[n] / dt, dn = n < nl - 1 ? 2 * k / (Lr[n] + Lr[n + 1]) : M.inside ? 1 / (Lr[n] / 2 / k + 0.13 + 1.0) : 0;
            const a = n ? -(2 * k / (Lr[n - 1] + Lr[n])) : 0, d = C + dn + (n ? -a : up), R = C * T[o + n] + (n ? 0 : src) + (n === nl - 1 && M.inside ? dn * M.inside : 0), cc = n < nl - 1 ? -dn : 0;
            const den = d - (n ? a * cp[n - 1] : 0); cp[n] = cc / den; dp[n] = (R - (n ? a * dp[n - 1] : 0)) / den; }
          T[o + nl - 1] = dp[nl - 1]; for (let n = nl - 2; n >= 0; n--) T[o + n] = dp[n] - cp[n] * T[o + n + 1];
          Ts[i] = (B + g0 * T[o]) / (A + g0);
        }
        if (days > 1) { if (st % 96 === 0) this.mean = new Float32Array(m); for (let i = 0; i < m; i++) this.mean[i] += Ts[i] / 96;
          if (st % 96 === 95 && st < begin) for (let i = 0; i < m; i++) if (!E.m[i].inside && !E.m[i].water) { T[i * NL + 6] = this.mean[i]; T[i * NL + 5] = 0.7 * this.mean[i] + 0.3 * T[i * NL + 5]; } }
        if (st >= begin) for (const H0 of hours) if (Math.abs(((H0 % 24) + 24) % 24 - hr) < 1e-6) out[H0] = { Ta, Ts: Ts.slice(), ...this.person(s0(w, hr), Ta, J, Lo, w), Q: Float32Array.from({ length: m }, (_, i) => hc[i] * (Ts[i] - Ta) * E.A[i]), sun: s0(w, hr) };
      }
      return out;
    }
    /* mean radiant temperature of a standing person at every open square metre */
    person(s, Ta, J, Lo, w) {
      const { open, NP, ph, pt, pw, nx, fab } = this, R = new Float32Array(open.length), lit = new Float32Array(open.length), be = Math.asin(Math.max(0, s.z)) / D2R, F = fp(be);
      open.forEach((q, i) => { let a = 0, l = 0;
        for (let r = 0; r < NP; r++) { const h = ph[i * NP + r], t = pt[i * NP + r]; let x, y;
          if (h >= 0) { x = J[h]; y = Lo[h]; } else if (h === -1) { x = s.dif; y = this.sky; } else if (h === -2) { x = this.farJ; y = this.farL; } else { x = this.under; y = 0.9 * SB * (fab[-3 - h] + 273.15) ** 4 + 0.1 * this.sky; }
          a += pw[r] * (t * x + (1 - t) * this.leafJ); l += pw[r] * (t * y + (1 - t) * this.leafL); }
        lit[i] = this.sunlit(q % nx + .5, Math.floor(q / nx) + .5, 1.1, s);
        R[i] = ((0.7 * (a + F * s.dir * lit[i]) + 0.97 * l) / (0.97 * SB)) ** 0.25 - 273.15; });
      return { mrt: R, lit };
    }
  }
  const s0 = (w, h) => sun(w.day, h, w.lat);
  const fp = b => 0.308 * Math.cos(b * (1 - b * b / 48402) * D2R);      // projected area of a standing person, VDI 3787
  /* wind at 1.5 m -> 10 m as the index expects it */
  const feels = (Ta, mrt, v, ea) => g.utci(Ta, v * Math.log(10 / 0.01) / Math.log(1.5 / 0.01), mrt - Ta, ea);
  Object.assign(g, { Street, sunAt: sun, airAt: air, feels, vapour: es, MAT, SAIL_Z, GROUND: { ASPHALT, PAVING, GRASS, WATER } });
})(typeof self !== 'undefined' ? self : globalThis);
