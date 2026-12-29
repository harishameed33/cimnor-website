/* The demo street and the chain wind -> sun and heat -> air -> feels-like. Used by the page's worker and by the tests. */
(function (g) {
  const NX = 88, NY = 56, HW = 2;
  const BLOCKS = [[8, 28, 6, 20, 15], [28, 46, 6, 20, 18], [46, 62, 6, 20, 14], [62, 80, 6, 20, 17], [8, 24, 36, 50, 17], [24, 42, 36, 50, 14], [42, 60, 36, 50, 20], [60, 80, 36, 50, 16]];
  const ROAD = [24, 32], ZONE = { x0: 8, x1: 80, y0: 20, y1: 36 };
  const COST = { tree: 8200, sail: 430 * 16, grass: 100 * 16, water: 600 * 16, roof: 10 };      // per tree, per 4 x 4 m tile, roof per m2
  const LAT = 45, DAY = 202, SHIFT = 1.5;                      // 21 July, clock = sun time + 1.5 h (summer time)
  const HOURS = Array.from({ length: 18 }, (_, i) => i + 6);   // clock hours 6 to 23
  /* plan: {trees: [[x, y]], sail, grass, water: tile numbers (22 x 14 tiles of 4 m), roofs, gone: block numbers, young: bool} */
  const empty = () => ({ trees: [], sail: [], grass: [], water: [], roofs: [], gone: [], young: false });
  const tree = (t, young) => young ? { x: t[0], y: t[1], r: 1.2, base: 2.2, top: 4.6, lad: 0.8 } : { x: t[0], y: t[1], r: 3.5, base: 3, top: 9.5, lad: 1.0 };
  function scene(p) {
    const n = NX * NY, s = { nx: NX, ny: NY, H: new Uint8Array(n), ground: new Uint8Array(n).fill(1), light: new Uint8Array(n), sail: new Uint8Array(n), trees: p.trees.map(t => tree(t, p.young)) };
    for (let y = ROAD[0]; y < ROAD[1]; y++) for (let x = 0; x < NX; x++) s.ground[x + NX * y] = 0;
    BLOCKS.forEach((b, i) => { if (p.gone.includes(i)) return; for (let y = b[2]; y < b[3]; y++) for (let x = b[0]; x < b[1]; x++) { s.H[x + NX * y] = b[4]; if (p.roofs.includes(i)) s.light[x + NX * y] = 1; } });
    const tile = (a, f) => a.forEach(t => { const X = t % 22 * 4, Y = Math.floor(t / 22) * 4; for (let y = Y; y < Y + 4; y++) for (let x = X; x < X + 4; x++) { const q = x + NX * y; if (!s.H[q]) f(q); } });
    tile(p.grass, q => { s.ground[q] = 2; }); tile(p.water, q => { s.ground[q] = 3; }); tile(p.sail, q => { s.sail[q] = 1; });
    return s;
  }
  function cost(p) { return p.trees.length * COST.tree + p.sail.length * COST.sail + p.grass.length * COST.grass + p.water.length * COST.water + p.roofs.reduce((a, i) => a + (BLOCKS[i][1] - BLOCKS[i][0]) * (BLOCKS[i][3] - BLOCKS[i][2]) * COST.roof, 0); }
  const windGrid = (h = HW) => [windAxis(0, NX / h, h, 8, 9, 1.3), windAxis(0, NY / h, h, 8, 9, 1.3), windAxis(0, 24 / h, h, 0, 7, 1.3)];
  /* wind over a suburb: log law with roughness 0.3 m; gusts from its friction speed */
  function newWind(sc, c, old, h) {
    const w = new Wind(...windGrid(h), { z0: 0.03, zw: 0.01, l0: 14 }), us = 0.41 * c.wind / Math.log((10 + .3) / .3), L = new Float32Array(NX * NY * 24);
    const S = { ...sc }, trees = sc.trees;
    const lad = (x, y, z) => { let s = 0; for (const t of trees) { const cz = (t.base + t.top) / 2, a = (t.top - t.base) / 2; for (let n = 0; n < 8; n++) { const X = x + (n & 1 ? .5 : -.5), Y = y + (n & 2 ? .5 : -.5), Z = z + (n & 4 ? .5 : -.5); if (((X - t.x) / t.r) ** 2 + ((Y - t.y) / t.r) ** 2 + ((Z - cz) / a) ** 2 < 1) s += t.lad / 8; } } return Math.min(s, 1.5); };
    w.setup((x, y, z) => x > 0 && y > 0 && x < NX && y < NY && z < sc.H[Math.floor(x) + NX * Math.floor(y)], lad, z => us / 0.41 * Math.log((z + .3) / .3), c.from, z => us * us / 0.3);
    if (old && old.nx === w.nx && old.key === w.nx + '|' + c.wind + '|' + c.from) { for (const k of ['u', 'v', 'w', 'p', 'k', 'nut']) w[k].set(old[k]); w.warm = true; w.mask(); w.bounds(); } else w.start();
    w.key = w.nx + '|' + c.wind + '|' + c.from; w.edges(); return w;
  }
  /* what a person feels of the wind at 1.5 m, per square metre */
  function windMap(w, sc) { const o = new Float32Array(NX * NY); for (let q = 0; q < o.length; q++) if (!sc.H[q]) o[q] = w.gust(q % NX + .5, Math.floor(q / NX) + .5, 1.5); return o; }
  /* lines that follow the calculated mean wind: one Float32Array of x, y, z, speed per line */
  function streamlines(w, sc) {
    const out = [], ex = w.ex, ey = w.ey, inside = (x, y, z) => x > -8 && y > -8 && x < NX + 8 && y < NY + 8 && z > .2 && z < 34, body = (x, y, z) => x > 0 && y > 0 && x < NX && y < NY && z < sc.H[Math.floor(x) + NX * Math.floor(y)];
    const follow = (x, y, z, dir) => { const a = []; for (let i = 0; i < 170; i++) { if (!inside(x, y, z) || body(x, y, z)) break; const V = w.at(x, y, z), s = Math.hypot(...V); if (s < .05) break; a.push([x, y, z, s]); const h = .5 * dir / s, m = [x + h * V[0], y + h * V[1], Math.max(.3, z + h * V[2])], U = w.at(...m), t = Math.hypot(...U) || 1, k = dir / t; x += k * U[0]; y += k * U[1]; z = Math.max(.3, z + k * U[2]); } return a; };
    const seed = (x, y, z) => { if (!inside(x, y, z) || body(x, y, z)) return; const l = follow(x, y, z, -1).reverse().concat(follow(x, y, z, 1).slice(1)); if (l.length > 8) out.push(Float32Array.from(l.flat())); };
    for (let x = 5; x < NX; x += 9) for (const [y, z] of [[23, 1.6], [28, 4], [33, 1.6], [30, 10]]) seed(x, y, z);
    for (let a = -44; a <= 44; a += 11) for (const z of [5, 13, 22]) seed(NX / 2 - ex * 44 - ey * a, NY / 2 - ey * 30 + ex * a, z);
    return out;
  }
  /* warmer or cooler air than the air that blows in: steady transport of the heat given off by all surfaces */
  function airField(w, st, Q, leafQ) {
    const { nx, ny, nz, sx, sy, X, Y, Z, u, v, w: W, nut, solid } = w, N = w.N, T = new Float32Array(N), S = new Float32Array(N);
    const put = (x, y, z, q) => { let i = w.near(X, x), j = w.near(Y, y), k = w.near(Z, z), a = w.id(i, j, k); while (solid[a] && k < nz) a = w.id(i, j, ++k); S[a] += q / 1200; };
    const E = st.E; for (let i = 0; i < st.m; i++) put(E.x[i], E.y[i], E.z[i] + (E.nz[i] ? .3 : 0), Q[i]);
    for (const [x, y, z, q] of leafQ) put(x, y, z, q);
    const A = new Float32Array(N * 7), C = (V, n, d) => Math.max(V, 0) + n / d;
    for (let k = 1; k <= nz; k++) for (let j = 1; j <= ny; j++) for (let i = 1; i <= nx; i++) { const q = i + sx * j + sy * k, a = q * 7; if (solid[q]) continue;
      const ax = Y.d[j] * Z.d[k], ay = X.d[i] * Z.d[k], az = X.d[i] * Y.d[j], D = (o) => 0.02 + 0.5 * (nut[q] + nut[o]) / 0.85; let s = 1e-6;
      const f = (n, o, V, ar, d) => { if (solid[o]) return; const c = ar * C(V, D(o), d); A[a + n] = c; s += c; };
      f(1, q - 1, u[q - 1], ax, X.f[i - 1]); f(2, q + 1, -u[q], ax, X.f[i]); f(3, q - sx, v[q - sx], ay, Y.f[j - 1]); f(4, q + sx, -v[q], ay, Y.f[j]); if (k > 1) f(5, q - sy, W[q - sy], az, Z.f[k - 1]); f(6, q + sy, -W[q], az, Z.f[k]); A[a] = 1 / s; }
    for (let it = 0; it < 24; it++) { const a = it & 1, b = it & 2, c = it & 4;
      for (let K = 1; K <= nz; K++) { const k = c ? nz + 1 - K : K; for (let J = 1; J <= ny; J++) { const j = b ? ny + 1 - J : J; for (let I = 1; I <= nx; I++) { const q = (a ? nx + 1 - I : I) + sx * j + sy * k, o = q * 7; if (solid[q]) continue;
        T[q] = (S[q] + A[o + 1] * T[q - 1] + A[o + 2] * T[q + 1] + A[o + 3] * T[q - sx] + A[o + 4] * T[q + sx] + A[o + 5] * T[q - sy] + A[o + 6] * T[q + sy]) * A[o]; } } } }
    const out = new Float32Array(NX * NY); for (let q = 0; q < out.length; q++) out[q] = T[w.id(w.near(X, q % NX + .5), w.near(Y, Math.floor(q / NX) + .5), 1)];
    return out;
  }
  function leafHeat(sc, s) {                                   // half of the sun caught by the leaves warms the air, half evaporates water
    return sc.trees.map(t => { const h = t.top - t.base, path = 0.67 * h, caught = 1 - Math.exp(-0.5 * t.lad * path), A = Math.PI * t.r * t.r * (Math.max(0, s.z) + 0.5 * h / (2 * t.r) * Math.sqrt(1 - s.z * s.z));
      return [t.x, t.y, (t.base + t.top) / 2, 0.5 * 0.8 * caught * (s.dir * A + s.dif * Math.PI * t.r * t.r)]; });
  }
  /* c: {max, wind, from}. Returns per clock hour the maps of the page */
  function day(sc, c, w, wm, hours = HOURS, air = true) {
    const we = { day: DAY, lat: LAT, max: c.max, min: c.max - 13, ea: 1.6 }, st = new Street(sc);
    const near = (q, z) => { const x = q % NX + .5, y = Math.floor(q / NX) + .5; return z > 2 ? w.gust(x, y, z) : wm[q]; };
    const r = st.run(we, near, hours.map(h => h - SHIFT)), out = {};
    for (const h of hours) { const a = r[h - SHIFT], n = NX * NY, feel = new Float32Array(n).fill(NaN), mrt = new Float32Array(n).fill(NaN), lit = new Float32Array(n);
      const dT = air ? airField(w, st, a.Q, leafHeat(sc, a.sun)) : new Float32Array(n);
      st.open.forEach((q, i) => { mrt[q] = a.mrt[i]; lit[q] = a.lit[i]; feel[q] = feels(a.Ta + dT[q], a.mrt[i], wm[q], we.ea); });
      out[h] = { Ta: a.Ta, sun: a.sun, feel, mrt, lit, dT, Ts: a.Ts.slice(0, n), Tw: a.Ts.slice(n) }; }
    const E = st.E, W = out.walls = new Float32Array((st.m - NX * NY) * 6); for (let i = NX * NY, o = 0; i < st.m; i++, o += 6) W.set([E.x[i], E.y[i], E.z[i], E.nx[i], E.ny[i], E.A[i]], o);
    return out;
  }
  const inZone = (q, x = q % NX, y = Math.floor(q / NX)) => x >= ZONE.x0 && x < ZONE.x1 && y >= ZONE.y0 && y < ZONE.y1;
  function score(f) { let s = 0, n = 0, x = 0, lo = 99, hi = -99; for (let q = 0; q < NX * NY; q++) if (inZone(q) && f.feel[q] === f.feel[q]) { const v = f.feel[q]; s += v; n++; if (v > 46) x++; if (v < lo) lo = v; if (v > hi) hi = v; } return { mean: s / n, extreme: x / n, lo, hi }; }
  Object.assign(g, { NX, NY, BLOCKS, ROAD, ZONE, COST, HOURS, SHIFT, emptyPlan: empty, treeOf: tree, scene, planCost: cost, newWind, windMap, streamlines, dayOf: day, score, inZone });
})(typeof self !== 'undefined' ? self : globalThis);
