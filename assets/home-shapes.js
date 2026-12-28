/* CiMNor front page: glowing points that turn into one engineering field after another.
   Artwork only: the motion is drawn to look right, it is not a simulation result. */
{
const stage = document.getElementById('shapes');
const canvas = stage.querySelector('canvas');
const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' });
const small = Math.min(innerWidth, screen.width) < 760;
const N = small ? 11000 : 17000;
const SEG = 48;                       // points per path
const TAU = Math.PI * 2;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const span = (a, b) => a + (b - a) * rnd();
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* one colour scale for every shape: blue, teal, pale, gold, coral */
const stops = [[.10, .36, .78], [.07, .70, .80], [.72, .96, .92], [1, .80, .36], [1, .42, .30]];
const LUT = new Float32Array(256 * 3);
for (let i = 0; i < 256; i++) {
  const q = i / 255 * 4, k = Math.min(3, q | 0), f = q - k;
  for (let c = 0; c < 3; c++) LUT[i * 3 + c] = stops[k][c] * (1 - f) + stops[k + 1][c] * f;
}

/* ---------- shape builder ---------- */
const STILL = 0, PATH = 1, SPIN = 2, WATER = 3, SWAY = 4;
class Shape {
  constructor() {
    this.p = new Float32Array(N * 3); this.c = new Float32Array(N); this.g = new Float32Array(N);
    this.m = new Uint8Array(N); this.a = new Float32Array(N); this.b = new Float32Array(N); this.w = new Float32Array(N);
    this.paths = []; this.n = 0;
  }
  /* x, y, z, colour 0..1, brightness, mode, and up to three mode numbers */
  add(x, y, z, c, g = .6, m = STILL, a = 0, b = 0, w = 0) {
    if (this.n >= N) return;
    const i = this.n++;
    this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z;
    this.c[i] = c; this.g[i] = g; this.m[i] = m; this.a[i] = a; this.b[i] = b; this.w[i] = w;
  }
  line(A, B, n, c, g, m, a, b, w) {
    for (let k = 0; k < n; k++) { const f = rnd(); this.add(A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, A[2] + (B[2] - A[2]) * f, c, g, m, a, b, w); }
  }
  /* a path is a list of [x, y, z, colour]; points travel along it for ever */
  path(pts) {
    const f = new Float32Array(SEG * 4);
    for (let k = 0; k < SEG; k++) {
      const q = k / (SEG - 1) * (pts.length - 1), i = Math.min(pts.length - 2, q | 0), r = q - i;
      for (let d = 0; d < 4; d++) f[k * 4 + d] = pts[i][d] * (1 - r) + pts[i + 1][d] * r;
    }
    this.paths.push(f);
  }
  /* fill what is left: travellers on the paths */
  flow(speed, glow = .8) {
    while (this.n < N) this.add(0, 0, 0, 0, span(glow * .5, glow * 1.2), PATH, (rnd() * this.paths.length) | 0, rnd(), speed * span(.8, 1.2));
    return this;
  }
  done() { const have = this.n; while (this.n < N) { const j = (rnd() * have) | 0; this.add(this.p[j * 3] + span(-.008, .008), this.p[j * 3 + 1] + span(-.008, .008), this.p[j * 3 + 2] + span(-.008, .008), this.c[j], this.g[j] * .7, this.m[j], this.a[j], this.b[j], this.w[j]); } return this; }
}
const part = f => Math.round(N * f);

function box(s, cx, cz, w, d, y0, h, n, c, g) {
  const X = [cx - w / 2, cx + w / 2], Z = [cz - d / 2, cz + d / 2], Y = [y0, y0 + h];
  const e = [];
  for (const y of Y) { e.push([[X[0], y, Z[0]], [X[1], y, Z[0]]], [[X[1], y, Z[0]], [X[1], y, Z[1]]], [[X[1], y, Z[1]], [X[0], y, Z[1]]], [[X[0], y, Z[1]], [X[0], y, Z[0]]]); }
  for (const x of X) for (const z of Z) e.push([[x, Y[0], z], [x, Y[1], z]]);
  const len = e.map(([A, B]) => Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2])), sum = len.reduce((a, b) => a + b);
  e.forEach(([A, B], i) => s.line(A, B, Math.round(n * .55 * len[i] / sum), c + .12, g * 1.25));
  /* floors of windows */
  for (let k = 0; k < n * .45; k++) {
    const y = y0 + Math.round(rnd() * h / .055) * .055; if (y > y0 + h) continue;
    const u = Math.round(rnd() * 7) / 7;
    if (rnd() < w / (w + d)) s.add(X[0] + w * u, y, Z[rnd() < .5 ? 0 : 1], c, g * .7); else s.add(X[rnd() < .5 ? 0 : 1], y, Z[0] + d * u, c, g * .7);
  }
}

/* the CiMNor mark and name, taken from the logo drawing */
function mark() {
  const s = new Shape(), k = document.createElement('canvas'); k.width = 760; k.height = 460;
  const g = k.getContext('2d', { willReadFrequently: true });
  g.save(); g.translate(110, 0); g.scale(4.9, 4.9); g.fillStyle = '#f00';
  [[4, 39, 5], [15, 30, 7], [25, 39, 6], [33, 26, 7]].forEach(([x, y, w]) => g.fillRect(x, y, w, w));
  g.fill(new Path2D('M33 37 50 28 70 10 79 19 90 2 106 19 110 24 91 14 83 20 90 9 78 25 70 21 64 30 60 27 48 38Z'));
  g.lineWidth = 1.3; g.strokeStyle = '#0f0';
  g.stroke(new Path2D('M23 47Q45 58 69 43T109 41M24 50Q51 61 75 48T109 46M25 53Q54 63 80 52T109 50M35 53Q48 43 56 34M47 57Q60 41 70 33M61 57Q74 40 83 33M75 54Q88 40 95 36M87 50Q99 43 108 42'));
  g.restore();
  g.fillStyle = '#00f'; g.font = 'bold 136px Arial, sans-serif'; g.textAlign = 'center'; g.fillText('CiMNor', 380, 436);
  const d = g.getImageData(0, 0, 760, 460).data, cells = [];
  for (let y = 0; y < 460; y += 2) for (let x = 0; x < 760; x += 2) { const i = (y * 760 + x) * 4; if (d[i + 3] > 120) cells.push([x, y, d[i] > 120 ? 0 : d[i + 1] > 120 ? 1 : 2]); }
  while (s.n < N) {
    const [x, y, t] = cells[(rnd() * cells.length) | 0], X = (x + span(-1, 1) - 380) / 290, Y = (235 - y + span(-1, 1)) / 290;
    if (t === 1) s.add(X, Y, span(-.03, .03), .3, .62, WATER, .022, 5, 0);
    else s.add(X, Y, span(-.05, .05), t ? .5 : .18 + clamp(Y, 0, .8) * .5, .5);
  }
  return s;
}

/* wind finding its way between tall buildings */
function city() {
  const s = new Shape(), y0 = -.52, B = [];
  const plan = [[-.62, -.38, .2, .2, .5], [-.6, .28, .22, .26, .36], [-.2, -.05, .24, .24, 1.12], [-.18, .5, .2, .18, .5], [-.12, -.55, .26, .16, .42], [.26, .3, .22, .22, .82], [.28, -.34, .24, .22, .64], [.66, .02, .2, .26, .46], [.72, .52, .18, .18, .3], [.72, -.5, .18, .2, .36]];
  for (const [x, z, w, d, h] of plan) { B.push([x, z, Math.hypot(w, d) * .56, y0 + h]); box(s, x, z, w, d, y0, h, part(.040 + .034 * h), .36, 1); }
  for (let i = 0; i < part(.07); i++) { const a = Math.round(span(-13, 13)) / 10, b = span(-.85, .85); rnd() < .5 ? s.add(a, y0, b, .02, .4) : s.add(span(-1.3, 1.3), y0, clamp(Math.round(b * 10) / 10, -.8, .8), .02, .4); }
  for (let k = 0; k < 95; k++) {
    let x = -1.28, z = span(-.85, .85), y = y0 + .04 + Math.pow(rnd(), 1.3) * 1.15; const pts = [];
    for (let q = 0; q < 330 && x < 1.28; q++) {
      let u = 1, v = 0, up = 0;
      for (const [bx, bz, r, top] of B) {
        const dx = x - bx, dz = z - bz, r2 = dx * dx + dz * dz + 1e-4, in_ = clamp((top + .06 - y) / .12, 0, 1), f = r * r / r2;
        if (r2 < r * r * 6 || dx > 0) {
          const g = Math.min(f, 1.1) * in_;
          u -= g * (dx * dx - dz * dz) / r2; v -= g * 2 * dx * dz / r2;
          if (dx < 0 && in_ > 0 && in_ < 1) up += f * .9;
          if (dx > 0 && Math.abs(dz) < r) u -= .55 * in_ * Math.exp(-dx / (r * 3));
        }
      }
      const sp = Math.hypot(u, v); u = Math.max(u, .12);
      if (q % 3 === 0) pts.push([x, y, z, clamp(.2 + (sp - 1) * (sp > 1 ? 1.5 : .2), .03, 1)]);
      const st = .0125; x += u * st; z += v * st; y += up * st;
      for (const [bx, bz, r, top] of B) { const dx = x - bx, dz = z - bz, e = Math.hypot(dx, dz); if (y < top && e < r * .8) { z = bz + (dz < 0 ? -1 : 1) * Math.sqrt(Math.max(0, r * r * .64 - dx * dx)); } }
    }
    if (pts.length > 4) s.path(pts);
  }
  return s.flow(.12, .6);
}

/* a river through a valley with a village on the bank */
const bend = x => .26 * Math.sin(x * 2.5 + .5) + .06 * Math.sin(x * 5.3);
const ground = (x, z) => { const d = Math.abs(z - bend(x)) - .2; return d < 0 ? -.34 : -.34 + .62 * d * d * 1.3 + .05 * Math.sin(x * 6 + z * 4) * Math.min(1, d * 4) + .1 * Math.min(1, d * 5); };
function river() {
  const s = new Shape();
  for (let i = 0; i < part(.34); i++) {
    const lines = rnd() < .5, x = lines ? Math.round(span(-20, 20)) / 15.4 : span(-1.3, 1.3), z = lines ? span(-.9, .9) : Math.round(span(-14, 14)) / 15.6;
    if (Math.abs(z - bend(x)) < .2) continue;
    const y = ground(x, z); s.add(x, y, z, .1 + clamp((y + .3) * .6, 0, .4), .6);
  }
  for (const [x, o, w, h] of [[-.85, .36, .12, .11], [-.62, .4, .1, .1], [-.3, -.4, .13, .12], [-.05, -.37, .11, .1], [.18, -.42, .12, .13], [.42, .36, .12, .11], [.62, .42, .13, .12], [.9, -.36, .12, .11]]) {
    const z = bend(x) + o, y = ground(x, z) - .01, n = part(.010), d = w * .8;
    box(s, x, z, w, d, y, h, n, .66, .8);
    for (const q of [-1, 1]) for (const e of [-1, 1]) s.line([x - w / 2 * e, y + h, z + q * d / 2], [x, y + h + .07, z + q * d / 2], n * .1 | 0, .86, .9);
    s.line([x, y + h + .07, z - d / 2], [x, y + h + .07, z + d / 2], n * .12 | 0, .86, .9);
  }
  for (let i = 0; i < part(.10); i++) { const x = span(-1.3, 1.3); s.add(x, -.32, bend(x) + span(-.2, .2), .2, .5, WATER, .02, 9, 0); }
  for (let k = 0; k < 90; k++) {
    const o = span(-1, 1), pts = [], y = span(-.33, -.27);
    for (let q = 0; q <= 60; q++) { const x = -1.35 + q * .045; const e = Math.abs(o); pts.push([x, y + .018 * Math.sin(x * 11 + o * 3), bend(x) + o * .19 + .012 * Math.sin(x * 17 + k), .52 - .38 * e + .12 * Math.cos(x * 5 + .5) * o]); }
    s.path(pts);
  }
  return s.flow(.1, .8);
}

/* fresh air entering a room and warming up on its way round */
function room() {
  const s = new Shape(), X = 1.12, Y = .56, Z = .55;
  const C = [[-X, -Y, -Z], [X, -Y, -Z], [X, -Y, Z], [-X, -Y, Z], [-X, Y, -Z], [X, Y, -Z], [X, Y, Z], [-X, Y, Z]];
  for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]]) s.line(C[a], C[b], part(.0125), .22, .7);
  for (let i = 0; i < part(.045); i++) s.add(Math.round(span(-9, 9)) / 9 * X, -Y, span(-Z, Z), .03, .35);
  /* inlet and outlet */
  for (let i = 0; i < part(.02); i++) { s.add(-X, span(.34, .48), Math.round(span(-8, 8)) / 8 * .3, .5, .9); s.add(X, span(-.5, -.36), Math.round(span(-8, 8)) / 8 * .3, .95, .9); }
  /* two people at a table */
  const person = (px, f) => {
    const n = part(.014);
    for (let i = 0; i < n; i++) { const a = rnd() * TAU, b = Math.acos(span(-1, 1)); s.add(px + .062 * Math.sin(b) * Math.cos(a), .0 + .075 * Math.cos(b), .062 * Math.sin(b) * Math.sin(a), .8, 1.1); }
    for (let i = 0; i < n * 1.7; i++) { const a = rnd() * TAU, h = rnd(); s.add(px + (.07 + .02 * h) * Math.cos(a), -.36 + h * .27, (.09 + .035 * h) * Math.sin(a), .88 - h * .1, .95); }
    s.line([px, -.36, -.05], [px + f * .2, -.36, -.05], n * .3 | 0, .85, .6); s.line([px, -.36, .05], [px + f * .2, -.36, .05], n * .3 | 0, .85, .6);
    s.line([px + f * .2, -.36, -.05], [px + f * .2, -Y, -.05], n * .3 | 0, .85, .6); s.line([px + f * .2, -.36, .05], [px + f * .2, -Y, .05], n * .3 | 0, .85, .6);
  };
  person(-.42, 1); person(.42, -1); box(s, 0, 0, .46, .5, -.29, .025, part(.03), .3, .6);
  for (let k = 0; k < 130; k++) {
    const pts = [], z0 = span(-.3, .3), r = span(.25, 1), loops = span(.9, 1.9), side = span(-.2, .2); let a = Math.PI * .75;
    pts.push([-X, .41 + (r - .6) * .1, z0, .02]);
    const ox = span(-.16, .16), oy = span(-.07, .07); const steps = 70, ax = .22 + .84 * r, ay = .1 + .40 * r;
    for (let q = 0; q <= steps; q++) {
      const f = q / steps, th = a - f * loops * TAU, sh = 1 - .45 * f;
      pts.push([ox * f + ax * sh * Math.cos(th), ay * sh * Math.sin(th) + oy * f, clamp(z0 + side * f * 2 + .05 * Math.sin(th * 2 + k), -.5, .5), .06 + .86 * f]);
    }
    s.path(pts);
  }
  return s.flow(.055, .5);
}

/* two gears that really mesh: 24 and 14 teeth, same tooth size */
function gears() {
  const s = new Shape(), mod = .058, n1 = 24, n2 = 14, r1 = mod * n1 / 2, r2 = mod * n2 / 2, tilt = .42, D = r1 + r2 + .004;
  const cx1 = -.36, cy1 = .06, cx2 = cx1 + D * Math.cos(tilt), cy2 = cy1 - D * Math.sin(tilt);
  /* outline radius of a tooth profile */
  const prof = (th, n, r) => { const q = ((th * n / TAU) % 1 + 1) % 1, d = Math.abs(q - .5) * 2, up = clamp((d - .38) / .24, 0, 1); return r - mod * .62 + mod * 1.12 * up; };
  const gear = (cx, cy, r, n, m, hub, w, ph, count) => {
    const T = .13, put = (rr, th, z, c, g) => s.add(rr * Math.cos(th), rr * Math.sin(th), z, c, g, SPIN, cx, cy, w);
    for (let i = 0; i < count; i++) {
      const u = rnd(), th = rnd() * TAU, f = rnd() < .5 ? -T : T, R = prof(th - ph, n, r);
      if (u < .34) put(R, th, f, .5, .7);
      else if (u < .52) put(R, th, span(-T, T), .26, .42);
      else if (u < .62) put(r * .8, th, f, .3, .6);
      else if (u < .72) put(hub, th, rnd() < .6 ? f : span(-T, T), .74, .75);
      else if (u < .80) put(hub * 1.7, th, f, .34, .6);
      else if (u < .88) put(span(r * .8, R), th, f, .16, .4);
      else { const k = Math.round(rnd() * m) * TAU / m + ph, rr = span(hub * 1.7, r * .8), e = (rnd() < .5 ? -1 : 1) * .045; put(Math.hypot(rr, e), k + Math.atan2(e, rr), f, .2, .6); }
    }
  };
  /* phases: a tooth of one gear sits in a gap of the other on the line between centres */
  const half1 = Math.PI / n1, line = -tilt;
  gear(cx1, cy1, r1, n1, 6, .12, .34, line, part(.6));
  gear(cx2, cy2, r2, n2, 5, .08, -.34 * n1 / n2, line + Math.PI + Math.PI / n2, part(.33));
  for (const [x, y, r] of [[cx1, cy1, .1], [cx2, cy2, .062]]) for (let i = 0; i < part(.035); i++) { const a = rnd() * TAU; s.add(x + r * Math.cos(a), y + r * Math.sin(a), Math.round(span(-9, 9)) / 9 * .42, .84, .5); }
  return s.done();
}

/* a suspension bridge that bends under its traffic */
function bridge() {
  const s = new Shape(), T = .72, y0 = -.16, top = .52, W = .13;
  const cable = x => { const a = Math.abs(x); return a <= T ? y0 + .06 + (top - y0 - .06) * (a / T) ** 2 : top + (y0 - top) * (a - T) / (1.35 - T); };
  const load = x => clamp(.95 - Math.abs(x) * 1.05, .1, 1);
  for (const z of [-W, W]) {
    for (let i = 0; i < part(.095); i++) { const x = span(-1.35, 1.35); s.add(x, cable(x) + span(-.006, .006), z, .5 + .25 * Math.abs(x), .75, SWAY, Math.abs(x) < T ? 1 - (x / T) ** 2 : 0); }
    for (let k = -20; k <= 20; k++) { const x = k * .062; if (Math.abs(Math.abs(x) - T) < .02) continue; const a = Math.abs(x) < T ? 1 - (x / T) ** 2 : 0; s.line([x, y0, z], [x, cable(x), z], part(.0011 + .0022 * (cable(x) - y0)), .3, .42, SWAY, a); }
    for (const x of [-T, T]) { for (const o of [-.03, .03]) s.line([x + o, -.62, z], [x + o, top + .03, z], part(.014), .2, .7); }
    for (let i = 0; i < part(.075); i++) { const x = span(-1.35, 1.35), a = Math.abs(x) < T ? 1 - (x / T) ** 2 : 0, low = rnd() < .5, q = ((x + 9) / .09) % 1; s.add(x, y0 - (low ? .055 : 0), z, load(x), .75, SWAY, a); if (rnd() < .55) s.add(x, y0 - .055 * (q < .5 ? q * 2 : 2 - q * 2), z, load(x) * .8, .6, SWAY, a); }
  }
  for (const x of [-T, T]) for (const y of [-.36, y0 - .07, .2, top]) s.line([x, y, -W], [x, y, W], part(.006), .24, .7);
  for (let i = 0; i < part(.06); i++) { const x = Math.round(span(-22, 22)) / 16.3, a = Math.abs(x) < T ? 1 - (x / T) ** 2 : 0; s.add(x, y0, span(-W, W), load(x) * .8, .4, SWAY, a); }
  for (let i = 0; i < part(.2); i++) s.add(span(-1.4, 1.4), -.62, Math.round(span(-15, 15)) / 15 * .75, .06 + .1 * rnd(), .42, WATER, .03, 7, 0);
  /* traffic: short glowing cars on the deck */
  while (s.n < N) { const dir = rnd() < .5 ? 1 : -1, car = (rnd() * 9) | 0; s.add(car / 9 * 2.7 + span(0, .07), y0 + .012 + span(0, .035), dir * .055 + span(-.018, .018), dir > 0 ? .62 : .9, .7, SWAY, 0, dir, .11); }
  return s;
}

/* a neural network with signals running through it */
function network() {
  const s = new Shape(), L = [5, 8, 9, 7, 3], nodes = L.map((n, l) => Array.from({ length: n }, (_, k) => { const a = k / n * TAU + l * .7, r = n < 4 ? .16 : .24 + .036 * n; return [-1.1 + l * .55, r * Math.cos(a), r * Math.sin(a) * .85]; }));
  const each = part(.42) / L.reduce((a, b) => a + b);
  nodes.forEach((row, l) => row.forEach(([x, y, z], k) => { const act = [.12, .3, .5, .68, .9][l], R = .05 + .012 * ((k * 7) % 3); for (let i = 0; i < each; i++) { const a = rnd() * TAU, b = Math.acos(span(-1, 1)); s.add(x + R * Math.sin(b) * Math.cos(a), y + R * Math.cos(b), z + R * Math.sin(b) * Math.sin(a), act, .62); } }));
  for (let l = 0; l < L.length - 1; l++) for (const A of nodes[l]) for (const B of nodes[l + 1]) {
    if (rnd() < .28) continue;
    s.line(A, B, part(.0011), .06 + l * .06, .28);
    const pts = []; for (let q = 0; q <= 8; q++) { const f = q / 8; pts.push([A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, A[2] + (B[2] - A[2]) * f, .2 + (l + f) * .19]); } s.path(pts);
  }
  return s.flow(.32, 1);
}

const scenes = [
  { make: mark, pitch: 0, yaw: 0, swing: .22, hold: 4.2 },
  { make: city, pitch: .42, yaw: -.55, swing: .35 },
  { make: river, pitch: .62, yaw: -.35, swing: .3 },
  { make: room, pitch: .2, yaw: -.42, swing: .28 },
  { make: gears, pitch: .12, yaw: .5, swing: .3 },
  { make: bridge, pitch: .2, yaw: -.62, swing: .3 },
  { make: network, pitch: .08, yaw: -.4, swing: .4 }
];
const HOLD = 7.5, MORPH = 2.1;

if (!gl) { stage.classList.add('no-gl'); }
else {
/* ---------- drawing ---------- */
const sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); return o; };
const prog = gl.createProgram();
gl.attachShader(prog, sh(gl.VERTEX_SHADER, `
attribute vec3 p; attribute vec4 c; uniform vec4 cam, fit; uniform vec3 touch; uniform float size, ratio; varying vec4 v;
void main(){
  vec3 q = vec3(p.x*cam.x + p.z*cam.y, p.y, p.z*cam.x - p.x*cam.y);
  q = vec3(q.x, q.y*cam.z - q.z*cam.w, q.z*cam.z + q.y*cam.w);
  float w = 3.4/(3.4 - q.z);
  vec2 s = fit.xy + q.xy*fit.zw*w;
  vec2 d = (s - touch.xy)*vec2(ratio,1.); float r = length(d);
  s += touch.z*.16*exp(-r*r*22.)*d/(r+.02)/vec2(ratio,1.);
  gl_Position = vec4(s,0.,1.);
  gl_PointSize = size*w*(.75+.5*c.a);
  v = vec4(c.rgb, c.a*clamp(.35+.6*(q.z+1.),.25,1.35));
}`));
gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, `
precision mediump float; varying vec4 v;
void main(){ vec2 d = gl_PointCoord-.5; float r = dot(d,d)*4.; if(r>1.) discard; float a = (1.-r); a *= a; gl_FragColor = vec4((v.rgb+a*a*.25)*a*v.a,1.); }`));
gl.linkProgram(prog); gl.useProgram(prog);
const U = n => gl.getUniformLocation(prog, n), uCam = U('cam'), uFit = U('fit'), uTouch = U('touch'), uSize = U('size'), uRatio = U('ratio');
const data = new Float32Array(N * 7), buf = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
const at = (n, k, o) => { const l = gl.getAttribLocation(prog, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, k, gl.FLOAT, false, 28, o); };
at('p', 3, 0); at('c', 4, 12);
gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.clearColor(.018, .098, .175, 1);

const late = new Float32Array(N), whirl = new Float32Array(N);
for (let i = 0; i < N; i++) { late[i] = rnd() * .45; whirl[i] = rnd() * TAU; }

let W = 1, H = 1, fit = [0, 0, 1, 1], size = 3;
const box2 = stage.querySelector('.shape-space');
function resize() {
  const r = canvas.getBoundingClientRect(), b = box2.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, small ? 2 : 1.75);
  W = Math.round(r.width * dpr); H = Math.round(r.height * dpr);
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  gl.viewport(0, 0, W, H);
  const k = Math.min(b.width / 2.85, b.height / 1.72);
  fit = [((b.left - r.left + b.width / 2) / r.width) * 2 - 1, 1 - ((b.top - r.top + b.height / 2) / r.height) * 2, 2 * k / r.width, 2 * k / r.height];
  size = dpr * clamp(k * .0125, small ? 2.5 : 2.1, 4.4);
}

const get = k => scenes[k].shape ||= scenes[k].make();
/* where point i of a shape is at time t, written to o as x y z colour */
const o1 = new Float32Array(4), o2 = new Float32Array(4);
function where(s, i, t, o) {
  let x = s.p[i * 3], y = s.p[i * 3 + 1], z = s.p[i * 3 + 2], c = s.c[i];
  const m = s.m[i];
  if (m === PATH) {
    const f = s.paths[s.a[i]], q = ((s.b[i] + t * s.w[i]) % 1) * (SEG - 1), k = q | 0, r = q - k, j = k * 4;
    x = f[j] + (f[j + 4] - f[j]) * r; y = f[j + 1] + (f[j + 5] - f[j + 1]) * r; z = f[j + 2] + (f[j + 6] - f[j + 2]) * r; c = f[j + 3] + (f[j + 7] - f[j + 3]) * r;
  } else if (m === SPIN) {
    const a = t * s.w[i], C = Math.cos(a), S = Math.sin(a), u = x * C - y * S; y = x * S + y * C + s.b[i]; x = u + s.a[i];
  } else if (m === WATER) y += s.a[i] * (Math.sin(x * s.b[i] - t * 1.9 + z * 3) + .5 * Math.sin(x * s.b[i] * 1.7 + t * 1.3 - z * 5));
  else if (m === SWAY) {
    let a = s.a[i];
    if (s.b[i]) { x = ((x + s.b[i] * t * s.w[i]) % 2.7 + 2.7) % 2.7 - 1.35; a = Math.abs(x) < .72 ? 1 - (x / .72) ** 2 : 0; }
    y -= a * (.035 + .032 * Math.sin(t * 1.5) + .02 * Math.sin(x * 8.7 - t * 2.2));
  }
  o[0] = x; o[1] = y; o[2] = z; o[3] = c;
}

let from = 0, to = 0, morph = 1, held = 0, time = 0, picked = false, paused = false, seen = true, last = 0, raf = 0;
let yaw = 0, pitch = 0, dragYaw = 0, spinV = 0;
const touch = { x: 9, y: 9, on: 0, want: 0 };

function fill() {
  const A = get(from), B = get(to), moving = morph < 1;
  for (let i = 0, j = 0; i < N; i++, j += 7) {
    where(B, i, time, o2);
    let x = o2[0], y = o2[1], z = o2[2], g = B.g[i], k = clamp(o2[3] * 255, 0, 255) | 0;
    let r = LUT[k * 3], gg = LUT[k * 3 + 1], b = LUT[k * 3 + 2];
    if (moving) {
      let m = clamp((morph - late[i]) / .55, 0, 1); m = m * m * (3 - 2 * m);
      where(A, i, time, o1);
      const n = 1 - m, amp = Math.sin(Math.PI * m) * .3, a = whirl[i] + m * 3.2;
      x = o1[0] * n + x * m + amp * Math.cos(a); y = o1[1] * n + y * m + amp * Math.sin(a) * .8; z = o1[2] * n + z * m + amp * Math.sin(a * 1.7);
      k = clamp(o1[3] * 255, 0, 255) | 0; r = LUT[k * 3] * n + r * m; gg = LUT[k * 3 + 1] * n + gg * m; b = LUT[k * 3 + 2] * n + b * m; g = A.g[i] * n + g * m;
    }
    data[j] = x; data[j + 1] = y; data[j + 2] = z; data[j + 3] = r; data[j + 4] = gg; data[j + 5] = b; data[j + 6] = g;
  }
}
function draw() {
  const S = scenes[to], F = scenes[from], m = morph * morph * (3 - 2 * morph), mix = (a, b) => a * (1 - m) + b * m;
  yaw = mix(F.yaw + F.swing * Math.sin(time * .32), S.yaw + S.swing * Math.sin(time * .32)) + dragYaw; pitch = mix(F.pitch, S.pitch);
  fill();
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, data); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform4f(uCam, Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch));
  gl.uniform4f(uFit, ...fit); gl.uniform3f(uTouch, touch.x, touch.y, touch.on); gl.uniform1f(uSize, size); gl.uniform1f(uRatio, W / H);
  gl.drawArrays(gl.POINTS, 0, N);
}

/* ---------- captions and buttons ---------- */
const tabs = [...stage.querySelectorAll('.shape-tabs button')], notes = [...stage.querySelectorAll('.shape-notes > *')];
function show(k) {
  if (k === to && morph >= 1) return;
  if (morph < 1 && morph > .5) from = to; else if (morph >= 1) from = to;
  to = k; morph = 0; held = 0; get(k);
  label();
}
function label() {
  tabs.forEach((b, i) => b.setAttribute('aria-pressed', i + 1 === to));
  notes.forEach((n, i) => { n.hidden = i !== to; });
}
tabs.forEach((b, i) => b.addEventListener('click', () => { picked = true; show(i + 1); if (paused) { morph = 1; draw(); } }));

function step(dt) {
  dt *= calm.matches ? .5 : 1;
  time += dt;
  if (morph < 1) { morph = Math.min(1, morph + dt / MORPH); if (morph === 1) setTimeout(() => get((to + 1) % scenes.length), 60); }
  else { held += dt; if (held > (scenes[to].hold || HOLD) * (picked ? 3 : 1)) { picked = false; show(to + 1 < scenes.length ? to + 1 : 1); } }
  touch.on += (touch.want - touch.on) * Math.min(1, dt * 7);
  if (!grab) { dragYaw += spinV * dt; spinV *= Math.exp(-dt * 2.5); dragYaw *= Math.exp(-dt * .35); }
}
function tick(ts) { const dt = last ? Math.min(ts - last, 60) / 1000 : 0; last = ts; step(dt); draw(); raf = requestAnimationFrame(tick); }
function run() { cancelAnimationFrame(raf); last = 0; if (!paused && seen && !document.hidden && !window.__still) raf = requestAnimationFrame(tick); }

/* finger or mouse: push the points aside, drag sideways to turn */
let grab = null;
const place = e => { const r = canvas.getBoundingClientRect(); touch.x = (e.clientX - r.left) / r.width * 2 - 1; touch.y = 1 - (e.clientY - r.top) / r.height * 2; touch.want = 1; };
canvas.addEventListener('pointerdown', e => { grab = { x: e.clientX, t: e.timeStamp }; spinV = 0; place(e); });
canvas.addEventListener('pointermove', e => {
  place(e);
  if (grab) { const d = (e.clientX - grab.x) * .007, dt = Math.max(8, e.timeStamp - grab.t) / 1000; dragYaw += d; spinV = clamp(d / dt, -4, 4); grab = { x: e.clientX, t: e.timeStamp }; }
});
const off = () => { grab = null; touch.want = 0; };
canvas.addEventListener('pointerleave', off); canvas.addEventListener('pointercancel', off);
addEventListener('pointerup', e => { grab = null; if (e.pointerType !== 'mouse') touch.want = 0; });

const pause = stage.querySelector('.shape-pause');
pause.addEventListener('click', () => { paused = !paused; pause.setAttribute('aria-label', paused ? 'Play animation' : 'Pause animation'); pause.classList.toggle('is-paused', paused); run(); });
new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); }).observe(stage);
document.addEventListener('visibilitychange', run);
new ResizeObserver(() => { resize(); draw(); }).observe(stage);
canvas.addEventListener('webglcontextlost', () => { stage.classList.add('no-gl'); paused = true; run(); });
resize(); label(); draw(); run();
setTimeout(() => get(1), 300);
/* for testing: jump to a scene and draw one frame */
if (window.__still) window.__shapes = (k, t, m = 1, f = k) => { from = f; to = k; morph = m; time = t; label(); draw(); };
}
}
