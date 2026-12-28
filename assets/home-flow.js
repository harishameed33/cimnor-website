/* CiMNor front page: draw a shape and watch a live 2D flow go around it.
   Lattice Boltzmann method (D2Q9, two relaxation times, simple eddy viscosity). For play, not for engineering. */
{
const stage = document.getElementById('flow');
const canvas = stage.querySelector('canvas'), ctx = canvas.getContext('2d', { alpha: false });
const hint = stage.querySelector('.flow-hint');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const U0 = .1, NU = .008;

let calmEdge, nx, ny, n, f, g, solid, ux, uy, curl, curlMax = .02;
let field, fieldCtx, img, shape, shapeCtx, trail, trailCtx, mask, maskCtx;
let W = 0, H = 0, dpr = 1, example = true, mode = 'swirl';
/* directions: rest, E, N, W, S, NE, NW, SW, SE */
const w = [4 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 36, 1 / 36, 1 / 36, 1 / 36];

function setup() {
  const r = canvas.getBoundingClientRect();
  dpr = Math.min(devicePixelRatio || 1, 2);
  const nW = Math.round(r.width * dpr), nH = Math.round(r.height * dpr);
  if (!nW || (nW === W && nH === H)) return;
  W = canvas.width = nW; H = canvas.height = nH;
  const cells = r.width < 700 ? 22000 : 38000;
  nx = Math.round(Math.sqrt(cells * W / H)); ny = Math.round(nx * H / W); n = nx * ny;
  f = Array.from({ length: 9 }, () => new Float32Array(n)); g = Array.from({ length: 9 }, () => new Float32Array(n));
  solid = new Uint8Array(n); ux = new Float32Array(n); uy = new Float32Array(n); curl = new Float32Array(n);
  /* a thicker fluid close to the borders keeps them free of ripples */
  calmEdge = new Float32Array(n); for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const d = Math.min(x / 14, y / 7, (ny - 1 - y) / 7, (nx - 1 - x) / 10); calmEdge[y * nx + x] = d < 1 ? .6 * (1 - d) ** 2 : 0; }
  const make = (a, b, o) => { const c = document.createElement('canvas'); c.width = a; c.height = b; return [c, c.getContext('2d', o)]; };
  [field, fieldCtx] = make(nx, ny); [shape, shapeCtx] = make(W, H); [trail, trailCtx] = make(W, H); [mask, maskCtx] = make(nx, ny, { willReadFrequently: true });
  img = fieldCtx.createImageData(nx, ny); for (let i = 3; i < n * 4; i += 4) img.data[i] = 255;
  seeds(); rest(); preset('circle');
}
function cellAt(i, u, v) {
  const q = 1.5 * (u * u + v * v), P = (k, e) => { f[k][i] = w[k] * (1 + 3 * e + 4.5 * e * e - q); };
  P(0, 0); P(1, u); P(2, v); P(3, -u); P(4, -v); P(5, u + v); P(6, v - u); P(7, -u - v); P(8, u - v);
}
function rest() {
  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const i = y * nx + x; ux[i] = U0; uy[i] = .012 * Math.sin(x * .09) * Math.sin(y / ny * Math.PI); if (solid[i]) ux[i] = uy[i] = 0; cellAt(i, ux[i], uy[i]); }
}

/* one time step: stream with bounce back at solid cells, then collide */
const tauP = 3 * NU + .5;
function step() {
  const [f0, f1, f2, f3, f4, f5, f6, f7, f8] = f, [g0, g1, g2, g3, g4, g5, g6, g7, g8] = g;
  for (let y = 1; y < ny - 1; y++) {
    for (let x = 1, i = y * nx + 1; x < nx - 1; x++, i++) {
      if (solid[i]) { ux[i] = uy[i] = 0; continue; }
      const a = f0[i];
      const b = solid[i - 1] ? f3[i] : f1[i - 1], d = solid[i + 1] ? f1[i] : f3[i + 1];
      const c = solid[i - nx] ? f4[i] : f2[i - nx], e = solid[i + nx] ? f2[i] : f4[i + nx];
      const h = solid[i - 1 - nx] ? f7[i] : f5[i - 1 - nx], k = solid[i + 1 + nx] ? f5[i] : f7[i + 1 + nx];
      const j = solid[i + 1 - nx] ? f8[i] : f6[i + 1 - nx], l = solid[i - 1 + nx] ? f6[i] : f8[i - 1 + nx];
      const rho = a + b + c + d + e + h + j + k + l, inv = 1 / rho;
      let u = (b + h + l - d - j - k) * inv, v = (c + h + j - e - k - l) * inv;
      const s2 = u * u + v * v; if (s2 > .0625) { const m = .25 / Math.sqrt(s2); u *= m; v *= m; }
      ux[i] = u; uy[i] = v;
      const q = 1 - 1.5 * (u * u + v * v), r1 = rho / 9, r2 = rho / 36, p = u + v, m = u - v;
      /* even and odd halves of the equilibrium for each pair of directions */
      const e1 = r1 * (q + 4.5 * u * u), o1 = r1 * 3 * u, e2 = r1 * (q + 4.5 * v * v), o2 = r1 * 3 * v;
      const e5 = r2 * (q + 4.5 * p * p), o5 = r2 * 3 * p, e8 = r2 * (q + 4.5 * m * m), o8 = r2 * 3 * m;
      const E1 = (b + d) * .5 - e1, E2 = (c + e) * .5 - e2, E5 = (h + k) * .5 - e5, E8 = (l + j) * .5 - e8;
      /* eddy viscosity from the local strain keeps thin gaps and sharp corners stable */
      const xx = 2 * (E1 + E5 + E8), yy = 2 * (E2 + E5 + E8), xy = 2 * (E5 - E8), Q = Math.sqrt(xx * xx + yy * yy + 2 * xy * xy);
      const tp = calmEdge[i] + .5 * (tauP + Math.sqrt(tauP * tauP + .55 * Q * inv)), wp = 1 / tp, wm = 1 / (.5 + .1875 / (tp - .5));
      const O1 = ((b - d) * .5 - o1) * wm, O2 = ((c - e) * .5 - o2) * wm, O5 = ((h - k) * .5 - o5) * wm, O8 = ((l - j) * .5 - o8) * wm;
      const D1 = E1 * wp, D2 = E2 * wp, D5 = E5 * wp, D8 = E8 * wp;
      g0[i] = a - wp * (a - rho * 4 / 9 * q);
      g1[i] = b - D1 - O1; g3[i] = d - D1 + O1; g2[i] = c - D2 - O2; g4[i] = e - D2 + O2;
      g5[i] = h - D5 - O5; g7[i] = k - D5 + O5; g8[i] = l - D8 - O8; g6[i] = j - D8 + O8;
    }
  }
  [f, g] = [g, f];
  /* far field on the left, top and bottom; free outflow on the right */
  clock++;
  const v = .004 * Math.sin(clock * .0035);
  for (let y = 0; y < ny; y++) { edge(y * nx, U0, v); const i = y * nx + nx - 1; for (let k = 0; k < 9; k++) f[k][i] = f[k][i - 1]; ux[i] = ux[i - 1]; uy[i] = uy[i - 1]; }
  for (let x = 0; x < nx; x++) { edge(x, U0, v); edge((ny - 1) * nx + x, U0, v); }
}
let clock = 0;
function edge(i, u, v) { cellAt(i, u, v); ux[i] = u; uy[i] = v; }

/* ---------- shapes ---------- */
function readMask() {
  maskCtx.clearRect(0, 0, nx, ny); maskCtx.drawImage(shape, 0, 0, nx, ny);
  const d = maskCtx.getImageData(0, 0, nx, ny).data, now = new Uint8Array(n);
  for (let y = 3; y < ny - 3; y++) for (let x = 5; x < nx - 4; x++) { const i = y * nx + x; now[i] = d[i * 4 + 3] > 110 ? 1 : 0; }
  return now;
}
function apply(now) {
  for (let i = 0; i < n; i++) if (now[i] !== solid[i]) { if (!now[i]) { cellAt(i, U0 * .3, 0); } solid[i] = now[i]; }
}
/* a closed line becomes a filled body */
function fillInside() {
  const now = readMask(), out = new Uint8Array(n), stack = [0]; out[0] = 1;
  while (stack.length) { const i = stack.pop(), x = i % nx; for (const j of [x && i - 1, x < nx - 1 && i + 1, i >= nx && i - nx, i < n - nx && i + nx]) if (j !== false && j >= 0 && !out[j] && !now[j]) { out[j] = 1; stack.push(j); } }
  const s = W / nx; let any = false; shapeCtx.fillStyle = '#fff';
  for (let i = 0; i < n; i++) if (!out[i] && !now[i]) { any = true; shapeCtx.fillRect((i % nx - .6) * s, ((i / nx | 0) - .6) * s, s * 2.2, s * 2.2); }
  apply(any ? readMask() : now);
}
function preset(name) {
  const c = shapeCtx; c.clearRect(0, 0, W, H); c.fillStyle = c.strokeStyle = '#fff'; c.lineCap = c.lineJoin = 'round';
  const u = Math.min(H, W * .8), X = W * .27, Y = H * .5;
  c.save();
  if (name === 'circle') { c.beginPath(); c.arc(X, Y, u * .11, 0, 7); c.fill(); }
  if (name === 'wing') { c.translate(W * .2, Y - u * .03); c.rotate(.27); c.scale(Math.min(u * .62, W * .44), Math.min(u * .62, W * .44)); c.beginPath(); for (let i = 0; i <= 80; i++) { const up = i <= 40, x = up ? 1 - i / 40 : (i - 40) / 40, t = .75 * (.2969 * Math.sqrt(x) - .126 * x - .3516 * x * x + .2843 * x ** 3 - .1036 * x ** 4), m = .16 * x * (1 - x); c.lineTo(x, up ? -m - t : -m + t); } c.fill(); }
  if (name === 'car') { const k = Math.min(u * .0062, W * .0045); c.translate(W * .16, Y + 26 * k); c.scale(k, k); c.fill(new Path2D('M2-8Q0-22 12-24L30-27Q42-42 56-43L74-42Q88-40 94-27L99-24Q103-14 98-7L90-6A10 10 0 0 0 70-6L34-6A10 10 0 0 0 14-6Z')); for (const x of [24, 80]) { c.beginPath(); c.arc(x, -5, 7.6, 0, 7); c.fill(); } }
  if (name === 'city') { const b = H * .97, k = Math.min(W * .1, u * .15); [[.13, 2.3, .8], [.27, 3.7, .75], [.43, 1.7, .9], [.57, 2.9, .7]].forEach(([x, h, w]) => c.fillRect(W * x, b - k * h, k * w, k * h + H * .03)); c.fillRect(0, H * .955, W, H * .045); }
  if (name === 'fish') { const k = Math.min(u * .0056, W * .0042); c.translate(W * .16, Y); c.scale(k, k); c.fill(new Path2D('M0 0Q22-26 56-17Q74-11 88-3L108-19Q103 0 108 19L88 3Q74 13 56 18Q22 26 0 0Z')); c.fill(new Path2D('M34-18Q50-38 64-32L60-12Z')); c.globalCompositeOperation = 'destination-out'; }
  if (name === 'name') { const s = Math.min(W * .19, u * .4); c.font = `bold ${s}px Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = s * .02; c.fillText('CiMNor', W * .45, Y); c.strokeText('CiMNor', W * .45, Y); }
  c.restore(); apply(readMask());
}

/* ---------- picture ---------- */
const ramp = list => { const t = new Uint8Array(768); for (let i = 0; i < 256; i++) { const q = i / 255 * (list.length - 1), k = Math.min(list.length - 2, q | 0), r = q - k; for (let c = 0; c < 3; c++) t[i * 3 + c] = list[k][c] * (1 - r) + list[k + 1][c] * r; } return t; };
const colours = {
  swirl: ramp([[255, 214, 120], [255, 122, 80], [150, 52, 92], [7, 32, 58], [10, 92, 140], [28, 190, 200], [200, 255, 240]]),
  speed: ramp([[5, 25, 48], [10, 58, 110], [12, 120, 165], [40, 190, 190], [190, 240, 190], [255, 205, 95], [255, 110, 75]])
};
function paint() {
  const d = img.data, t = colours[mode], sw = mode === 'swirl';
  for (let y = 0; y < ny; y++) for (let x = 0, i = y * nx; x < nx; x++, i++) {
    let v;
    if (sw) {
      const e = x && x < nx - 1 && y && y < ny - 1 && !solid[i] ? uy[i + 1] - uy[i - 1] - ux[i + nx] + ux[i - nx] : 0;
      curl[i] += (e - curl[i]) * .5; const c = curl[i] * 26; v = .5 + .5 * c / Math.sqrt(1 + c * c) ;
    } else v = Math.sqrt(ux[i] * ux[i] + uy[i] * uy[i]) / .19;
    const k = (clamp(v, 0, 1) * 255 | 0) * 3, j = i * 4; d[j] = t[k]; d[j + 1] = t[k + 1]; d[j + 2] = t[k + 2];
  }
  fieldCtx.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(field, 0, 0, W, H);
  ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(trail, 0, 0); ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(shape, 0, 0);
}
let tr;
function seeds() { const m = W / dpr < 700 ? 420 : 900; tr = new Float32Array(m * 3); for (let i = 0; i < m; i++) { tr[i * 3] = Math.random() * nx; tr[i * 3 + 1] = Math.random() * ny; tr[i * 3 + 2] = Math.random() * 400; } }
function tracers(steps) {
  const c = trailCtx, s = W / nx; c.globalCompositeOperation = 'destination-in'; c.fillStyle = 'rgba(0,0,0,.90)'; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over';
  c.strokeStyle = 'rgba(200,240,250,.42)'; c.lineWidth = dpr * 1.1; c.beginPath();
  for (let i = 0; i < tr.length; i += 3) {
    let x = tr[i], y = tr[i + 1]; const k = (y | 0) * nx + (x | 0);
    tr[i + 2] -= 1;
    if (x >= nx - 2 || x < 0 || y < 1 || y >= ny - 1 || solid[k] || tr[i + 2] < 0) { const old = tr[i + 2] < 0; tr[i] = old ? Math.random() * nx : 0; tr[i + 1] = 1 + Math.random() * (ny - 3); tr[i + 2] = 200 + Math.random() * 400; continue; }
    const X = x + ux[k] * steps, Y = y + uy[k] * steps; c.moveTo((x + .5) * s, (y + .5) * s); c.lineTo((X + .5) * s, (Y + .5) * s); tr[i] = X; tr[i + 1] = Y;
  }
  c.stroke();
}

/* ---------- drawing with a finger ---------- */
let pen = null;
const spot = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
function ink(a, b) { const c = shapeCtx; c.strokeStyle = '#fff'; c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = Math.max(12 * dpr, W / nx * 4.5); c.beginPath(); c.moveTo(...a); c.lineTo(b[0] + .01, b[1]); c.stroke(); }
canvas.addEventListener('pointerdown', e => {
  if (e.button) return; e.preventDefault(); canvas.setPointerCapture?.(e.pointerId);
  if (example) { shapeCtx.clearRect(0, 0, W, H); example = false; press(null); }
  hint.classList.add('gone'); pen = { at: spot(e), first: spot(e), id: e.pointerId, far: 0 }; ink(pen.at, pen.at); apply(readMask());
});
canvas.addEventListener('pointermove', e => { if (!pen || e.pointerId !== pen.id) return; const p = spot(e); ink(pen.at, p); pen.at = p; pen.far = Math.max(pen.far, Math.hypot(p[0] - pen.first[0], p[1] - pen.first[1])); pen.dirty = true; });
const lift = e => { if (!pen || e.pointerId !== pen.id) return; const gap = Math.hypot(pen.at[0] - pen.first[0], pen.at[1] - pen.first[1]); if (pen.far > 40 * dpr && gap < pen.far * .3) ink(pen.at, pen.first); pen = null; fillInside(); };
canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);

const picks = [...stage.querySelectorAll('[data-shape]')], looks = [...stage.querySelectorAll('[data-look]')];
const press = b => picks.forEach(p => p.setAttribute('aria-pressed', p === b));
picks.forEach(b => b.addEventListener('click', () => { preset(b.dataset.shape); example = true; press(b); hint.classList.remove('gone'); wake(); }));
looks.forEach(b => b.addEventListener('click', () => { mode = b.dataset.look; looks.forEach(p => p.setAttribute('aria-pressed', p === b)); paint(); }));
stage.querySelector('[data-clear]').addEventListener('click', () => { shapeCtx.clearRect(0, 0, W, H); apply(readMask()); example = false; press(null); hint.classList.remove('gone'); wake(); });

/* ---------- clock: as many steps as the device can take ---------- */
let seen = false, paused = false, raf = 0, last = 0, cost = 1.2;
function frame(ts) {
  const dt = last ? Math.min(50, ts - last) : 16; last = ts;
  if (pen?.dirty) { pen.dirty = false; apply(readMask()); }
  const want = (calm.matches ? .22 : .42) * dt, steps = clamp(Math.round(Math.min(want, 8.5 / cost)), 1, 14), t0 = performance.now();
  for (let k = 0; k < steps; k++) step();
  cost += ((performance.now() - t0) / steps - cost) * .1;
  if (!(ux[(ny >> 1) * nx + (nx * .8 | 0)] < 1)) rest();   /* also true for NaN */
  tracers(steps); paint(); raf = requestAnimationFrame(frame);
}
function run() { cancelAnimationFrame(raf); last = 0; if (seen && !paused && !document.hidden && !window.__still) raf = requestAnimationFrame(frame); }
const pause = stage.querySelector('.shape-pause');
function hold(v) { paused = v; pause.classList.toggle('is-paused', v); pause.setAttribute('aria-label', v ? 'Play the flow' : 'Pause the flow'); run(); }
function wake() { if (paused) hold(false); }
pause.addEventListener('click', () => hold(!paused));
canvas.addEventListener('pointerdown', wake);
new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); }, { rootMargin: '250px' }).observe(canvas);
document.addEventListener('visibilitychange', run);
let timer; new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(setup, 120); }).observe(canvas);
setup();
/* for testing: run a number of steps and draw */
if (window.__still) window.__flow = (name, steps, look) => { if (name) { preset(name); } if (look) mode = look; const t = performance.now(); for (let k = 0; k < steps; k++) { step(); if (k % 7 === 0 && k > steps - 400) tracers(7); } const ms = performance.now() - t; for (let k = 0; k < 5; k++) paint(); let m = 0; for (let i = 0; i < n; i++) m = Math.max(m, Math.hypot(ux[i], uy[i])); return { nx, ny, msPerStep: ms / steps, umax: m, solid: solid.reduce((a, b) => a + b, 0) }; };
}
