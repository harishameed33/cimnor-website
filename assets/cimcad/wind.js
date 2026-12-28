// Blade and floater designers. Inputs in metres and degrees, solids in millimetres.
import { AIRFOILS } from "./airfoils.js";
const RAD = Math.PI / 180, G = 9.80665, RHO = 1025;
const lerp = (a, b, t) => a + (b - a) * t, smooth = t => t * t * (3 - 2 * t), clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* ---------- blade ---------- */
export const BLADE = { shape: "quick", R: 63, hub: 1.5, B: 3, D: 3.542, cyl: 5, rm: 25, cm: 4.65, ct: 1.42, taper: 1.3, tw: 13.3, tt: .1, twp: 1.8, rootAf: "DU40_A17", tipAf: "NACA64_A17", axis: 40, prebend: 0, sweep: 0, tsr: 7.5, cl: 1, aoa: 5, scale: 1 };
export const BLADE_FIELDS = {
  R: ["Rotor radius", "m", .5, 150, .5], hub: ["Hub radius", "m", .05, 6, .05], D: ["Root diameter", "m", .02, 8, .01], cyl: ["Round root up to", "% of radius", 2, 20, .5], rm: ["Largest chord at", "% of radius", 12, 45, .5],
  cm: ["Largest chord", "m", .04, 9, .01], ct: ["Tip chord", "m", .01, 5, .01], taper: ["Taper curve", "", 1, 2, .05], tw: ["Root twist", "°", 0, 30, .1], tt: ["Tip twist", "°", -5, 10, .1], twp: ["Twist curve", "", 1, 3, .05],
  tsr: ["Tip speed ratio", "", 2, 14, .1], cl: ["Lift coefficient", "", .3, 1.6, .05], aoa: ["Angle of attack", "°", 0, 12, .1], axis: ["Pitch axis", "% of chord", 20, 50, 1], prebend: ["Prebend, upwind", "m", 0, 8, .1], sweep: ["Sweep, backward", "m", 0, 6, .1] };
// NREL 5 MW: Jonkman et al. (2009). Radius, chord, twist, thickness % (empty: that of the airfoil), airfoil.
export const NREL5 = [[1.5, 3.542, 13.308, 100, "DU40_A17"], [2.867, 3.542, 13.308, 100, "DU40_A17"], [5.6, 3.854, 13.308, 88.3, "DU40_A17"], [8.333, 4.167, 13.308, 64.1, "DU40_A17"], [11.75, 4.557, 13.308, null, "DU40_A17"], [15.85, 4.652, 11.48, null, "DU35_A17"], [19.95, 4.458, 10.162, 32.3, "DU35_A17"], [24.05, 4.249, 9.011, null, "DU30_A17"], [28.15, 4.007, 7.795, 26.7, "DU25_A17"], [32.25, 3.748, 6.544, null, "DU25_A17"], [36.35, 3.502, 5.361, 22, "DU21_A17"], [40.45, 3.256, 4.188, 19.8, "DU21_A17"], [44.55, 3.01, 3.125, null, "NACA64_A17"], [48.65, 2.764, 2.319, null, "NACA64_A17"], [52.75, 2.518, 1.526, null, "NACA64_A17"], [56.167, 2.313, .863, null, "NACA64_A17"], [58.9, 2.086, .37, null, "NACA64_A17"], [61.633, 1.419, .106, null, "NACA64_A17"], [63, 1.419, .106, null, "NACA64_A17"]].map(([r, c, t, th, af]) => ({ r, c, t, th, af }));
BLADE.table = NREL5;

const N = 24, cache = {};
// 49 points round the section, chord 1, nose at x = 0
export function section(name) {
  if (cache[name]) return cache[name];
  const known = AIRFOILS[name]; if (known) return cache[name] = known;
  const code = String(name).replace(/^NACA\s*/i, ""); if (!/^\d{4}$/.test(code)) throw Error(`"${name}" is not a known airfoil. Use a listed one or a four-digit NACA number`);
  const m = +code[0] / 100, p = +code[1] / 10, t = +code.slice(2) / 100; if (t < .05) throw Error("the airfoil must be at least 5 % thick");
  const up = [], lo = [];
  for (let i = 0; i <= N; i++) {
    const x = (1 - Math.cos(Math.PI * i / N)) / 2, y = 5 * t * (.2969 * Math.sqrt(x) - .126 * x - .3516 * x * x + .2843 * x ** 3 - .1015 * x ** 4);
    const c = !p ? 0 : x < p ? m / p ** 2 * (2 * p * x - x * x) : m / (1 - p) ** 2 * (1 - 2 * p + 2 * p * x - x * x), s = Math.atan(!p ? 0 : x < p ? 2 * m / p ** 2 * (p - x) : 2 * m / (1 - p) ** 2 * (p - x));
    up.push([x - y * Math.sin(s), c + y * Math.cos(s)]); lo.push([x + y * Math.sin(s), c - y * Math.cos(s)]);
  }
  return cache[name] = { t, p: [...up.reverse(), ...lo.slice(1)] };
}
const circle = Array.from({ length: 2 * N + 1 }, (_, i) => { const a = 2 * Math.PI * (i + .12) / (2 * N + .24); return [.5 + .5 * Math.cos(a), .5 * Math.sin(a)] });

export function stations(b) {
  if (b.shape === "table") return b.table.map(s => ({ ...s })).sort((x, y) => x.r - y.r);
  const n = 17, rm = b.rm / 100 * b.R, rc = Math.max(b.hub + .01 * b.R, b.cyl / 100 * b.R), out = [];
  if (rc >= rm) throw Error("the round root must end before the largest chord");
  const theory = r => { const phi = 2 / 3 * Math.atan(b.R / (b.tsr * r)); return { c: Math.min(b.cm, 8 * Math.PI * r / (b.B * b.cl) * (1 - Math.cos(phi))), t: Math.min(b.tw, phi / RAD - b.aoa) } };
  const outer = r => { if (b.shape === "theory") return theory(r); const s = clamp((r - rm) / (b.R - rm), 0, 1); return { c: b.cm - (b.cm - b.ct) * s ** b.taper, t: b.tt + (b.tw - b.tt) * (1 - s) ** b.twp } };
  const rs = [b.hub, rc, ...[1 / 3, 2 / 3].map(f => lerp(rc, rm, f)), ...Array.from({ length: n - 4 }, (_, i) => lerp(rm, b.R, i / (n - 5)))];
  const t1 = section(b.rootAf).t, t2 = section(b.tipAf).t, r2 = Math.max(rm * 1.1, .7 * b.R), M = outer(rm);
  for (const r of rs) {
    if (r <= rm) { const s = smooth(clamp((r - rc) / (rm - rc), 0, 1)); out.push({ r, c: lerp(b.D, M.c, s), t: M.t, th: lerp(100, t1 * 100, s), af: b.rootAf, mix: 0 }) }
    else { const s = clamp((r - rm) / (r2 - rm), 0, 1); out.push({ r, ...outer(r), th: lerp(t1, t2, s) * 100, af: b.rootAf, af2: b.tipAf, mix: s }) }
  }
  return out;
}
// Unit section of one station: airfoil, blended towards a circle where it must be thicker
export function unitSection(s) {
  const A = section(s.af); let p = A.p, t = A.t;
  if (s.mix) { const Q = section(s.af2); p = p.map((q, i) => [lerp(q[0], Q.p[i][0], s.mix), lerp(q[1], Q.p[i][1], s.mix)]); t = lerp(t, Q.t, s.mix) }
  const want = s.th == null || s.th === "" ? t : s.th / 100;
  if (want <= t) { const k = want / t; return { p: p.map(q => [q[0], q[1] * k]), t: want, w: 0 } }
  const w = clamp((want - t) / (1 - t), 0, 1); return { p: p.map((q, i) => [lerp(q[0], circle[i][0], w), lerp(q[1], circle[i][1], w)]), t: want, w };
}
// Axes: z along the blade, x towards the nose at zero twist, y downwind (upper side). The rotor turns clockwise seen from upwind.
export function placed(b, s) {
  const u = unitSection(s), ax = lerp(b.axis / 100, .5, u.w), a = s.t * RAD, q = (s.r - b.hub) / (b.R - b.hub), dy = -b.prebend * q * q, dx = -b.sweep * q * q;
  return u.p.map(([x, y]) => { const X = (ax - x) * s.c, Y = y * s.c; return [X * Math.cos(a) + Y * Math.sin(a) + dx, -X * Math.sin(a) + Y * Math.cos(a) + dy] });
}
export function bladeNumbers(b) {
  const S = stations(b); let area = 0; for (let i = 1; i < S.length; i++) area += (S[i].c + S[i - 1].c) / 2 * (S[i].r - S[i - 1].r);
  const top = S.reduce((a, s) => s.c > a.c ? s : a); const swept = Math.PI * S.at(-1).r ** 2;
  return { S, length: S.at(-1).r - S[0].r, swept, solidity: b.B * area / swept, plan: area, top };
}
export function buildBlade(R, b) {
  const S = stations(b); if (S.length < 3 || S.length > 60) throw Error("the blade needs 3 to 60 stations");
  S.forEach((s, i) => { if (![s.r, s.c, s.t].every(Number.isFinite) || s.c <= 0) throw Error(`station ${i + 1} is incomplete`); if (i && s.r - S[i - 1].r < 1e-4 * S.at(-1).r) throw Error("two stations are at the same radius") });
  const bb = { ...b, hub: S[0].r, R: S.at(-1).r };
  const sk = S.map(s => R.drawPointsInterpolation(placed(bb, s).map(p => p.map(v => v * 1e3)), {}, { closeShape: true }).sketchOnPlane("XY", s.r * 1e3));
  return sk[0].loftWith(sk.slice(1), { ruled: false });
}

/* ---------- floater ---------- */
export const FLOATER = { n: 3, gap: 50, draft: 20, d: 12, db: 24, hb: 6, top: 12, dm: 6.5, topm: 10, brace: 1.6, steel: 3852, cg: -13.46, turbine: 600, tcg: 70, pull: 1838, hubh: 90, scale: 1 };
export const FLOATER_FIELDS = {
  n: ["Outer columns", "", 3, 5, 1], gap: ["Column spacing", "m", 20, 110, .5], draft: ["Draft", "m", 8, 40, .5], d: ["Column diameter", "m", 4, 20, .1], db: ["Base diameter", "m", 4, 40, .1], hb: ["Base height", "m", 1, 15, .1], top: ["Column above water", "m", 3, 25, .5],
  dm: ["Centre column diameter", "m", 3, 14, .1], topm: ["Centre column above water", "m", 3, 25, .5], brace: ["Brace diameter", "m", .5, 4, .1],
  steel: ["Platform steel", "t", 300, 20000, 1], cg: ["Platform centre of gravity", "m", -35, 5, .01], turbine: ["Turbine and tower", "t", 50, 3500, 1], tcg: ["Their centre of gravity", "m", 15, 160, .5], pull: ["Mooring pull, down", "kN", 0, 10000, 1], hubh: ["Hub height", "m", 30, 180, 1] };
export function buildFloater(R, f) {
  const mm = 1e3, { P, bars } = floaterLayout(f);
  const cyl = (d, a, z) => R.makeCylinder(d / 2 * mm, (z[1] - z[0]) * mm, [a[0] * mm, a[1] * mm, z[0] * mm], [0, 0, 1]);
  let s = cyl(f.dm, [0, 0], [-f.draft, f.topm]);
  for (const p of P) s = s.fuse(cyl(f.d, p, [-f.draft + f.hb, f.top]).fuse(cyl(f.db, p, [-f.draft, -f.draft + f.hb])));
  // each brace ends a little inside its columns, so that braces never overlap each other
  for (const { a: a0, b: b0, s: [u, w] } of bars) { const a = a0.map((x, i) => lerp(x, b0[i], u * .7)), b = a0.map((x, i) => lerp(x, b0[i], 1 - (1 - w) * .7)), v = b.map((x, i) => x - a[i]), L = Math.hypot(...v); s = s.fuse(R.makeCylinder(f.brace / 2 * mm, L * mm, a.map(x => x * mm), v.map(x => x / L))) }
  return s;
}
// Braces from the centre line of one column to the next, and the share of each that is outside the columns
export function floaterLayout(f) {
  if (f.db < f.d) throw Error("the base must be at least as wide as the column"); if (f.hb >= f.draft) throw Error("the base must be lower than the draft"); if (f.db >= f.gap) throw Error("the bases touch each other: increase the spacing");
  const rc = f.gap / 2 / Math.sin(Math.PI / f.n), P = Array.from({ length: f.n }, (_, i) => { const a = Math.PI + 2 * Math.PI * i / f.n; return [rc * Math.cos(a), rc * Math.sin(a)] });
  if (rc < (f.db + f.dm) / 2) throw Error("the bases touch the centre column: increase the spacing");
  const zl = -f.draft + f.hb / 2, zu = Math.min(f.topm, f.top) - f.brace / 2 - .2, half = f.d / 2, base = f.db / 2, m = f.dm / 2, bars = [];
  P.forEach((p, i) => {
    const q = P[(i + 1) % f.n], add = (a, b, ca, cb) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); bars.push({ a, b, s: [ca / L, 1 - cb / L] }) };
    add([...p, zl], [...q, zl], base, base); add([...p, zu], [...q, zu], half, half);
    add([0, 0, zl], [...p, zl], m, base); add([0, 0, zu], [...p, zu], m, half); add([0, 0, zl + f.brace], [...p, zu - f.brace], m, half);
  });
  return { rc, P, bars };
}
export function floaterNumbers(f) {
  const { bars } = floaterLayout(f), Q = d => Math.PI * d * d / 4; let V = 0, M = 0; const put = (v, z) => { V += v; M += v * z };
  put(Q(f.dm) * f.draft, -f.draft / 2); put(f.n * Q(f.d) * (f.draft - f.hb), -(f.draft - f.hb) / 2); put(f.n * Q(f.db) * f.hb, -f.draft + f.hb / 2);
  for (const { a, b, s } of bars) { const L = Math.hypot(...b.map((v, i) => v - a[i])), z0 = lerp(a[2], b[2], s[0]), z1 = lerp(a[2], b[2], s[1]); if (z0 >= 0) continue; const k = z1 > 0 ? -z0 / (z1 - z0) : 1; put(Q(f.brace) * L * (s[1] - s[0]) * k, (z0 + Math.min(z1, 0)) / 2) }
  const zb = M / V;
  const rc = f.gap / 2 / Math.sin(Math.PI / f.n), A = d => Math.PI * d * d / 4, I = d => Math.PI * d ** 4 / 64;
  const Aw = f.n * A(f.d) + A(f.dm), Iw = f.n * (I(f.d) + A(f.d) * rc * rc / 2) + I(f.dm);
  const disp = V * RHO / 1e3, pull = f.pull / G, ballast = disp - pull - f.turbine - f.steel, plat = f.steel + ballast, mass = plat + f.turbine, zg = (plat * f.cg + f.turbine * f.tcg) / mass;
  const added = f.n * RHO * f.db ** 3 / 3 / 1e3; // still-water added mass of a thin disc on each base
  return { V, disp, zb, Aw, Iw, ballast, mass, zg, gm: (disp * zb + RHO / 1e3 * Iw - mass * zg) / mass, heave: 2 * Math.PI * Math.sqrt((mass + added) * 1e3 / (RHO * G * Aw)), added };
}
export function floaterCheck(f, x) {
  const o = [], add = (level, title, text) => o.push({ level, title, text });
  if (x.ballast < 0) add("bad", "Too heavy to float at this draft", `It sinks deeper: ${Math.round(-x.ballast)} t too much. Use wider columns or a deeper draft.`);
  else if (x.ballast < .1 * x.disp) add("warn", "Little ballast", `Only ${Math.round(x.ballast)} t of water ballast fits, so the draft is hard to adjust.`);
  if (x.gm <= 0) add("bad", "Tips over", "The metacentric height is negative. Increase the column spacing or lower the centre of gravity."); else if (x.gm < 2) add("warn", "Low stability", `Metacentric height is only ${x.gm.toFixed(1)} m.`);
  if (x.heave < 20) add("warn", "Heave period near the waves", `${x.heave.toFixed(1)} s. Long storm waves reach up to about 20 s, so calculate the motion in waves.`);
  if (f.top < 8) add("warn", "Low columns", "Less than 8 m above the water. High waves can hit the braces and deck.");
  return o;
}
