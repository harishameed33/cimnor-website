// Turns a part description (plain JSON) into an exact solid with the replicad / OpenCascade kernel.
// Units are millimetres and degrees. Z points up.
import * as R from "./vendor/replicad.js";
import { THREADS, dot, cross } from "./math.js";

const AX = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
const DIR = { "+x": [1, 0, 0], "-x": [-1, 0, 0], "+y": [0, 1, 0], "-y": [0, -1, 0], "+z": [0, 0, 1], "-z": [0, 0, -1] };

// Small arithmetic reader, so that a size can be written as "width/2 - 5". Nothing is ever executed as code.
export function evaluate(src, vars) {
  if (typeof src === "number") { if (!isFinite(src)) throw Error("a size is not a number"); return src }
  if (typeof src !== "string") throw Error("a size is missing");
  const t = src.match(/\d+\.?\d*(?:e[+-]?\d+)?|\.\d+|[A-Za-z_]\w*|[-+*/(),]|\S/g) || [];
  let i = 0;
  const F = { sqrt: Math.sqrt, abs: Math.abs, min: Math.min, max: Math.max, sin: a => Math.sin(a * Math.PI / 180), cos: a => Math.cos(a * Math.PI / 180), tan: a => Math.tan(a * Math.PI / 180) };
  const sum = () => { let v = mul(); while (t[i] === "+" || t[i] === "-") v = t[i++] === "+" ? v + mul() : v - mul(); return v };
  const mul = () => { let v = un(); while (t[i] === "*" || t[i] === "/") v = t[i++] === "*" ? v * un() : v / un(); return v };
  const un = () => t[i] === "-" ? (i++, -un()) : t[i] === "+" ? (i++, un()) : atom();
  const atom = () => {
    const k = t[i++];
    if (k === "(") { const v = sum(); if (t[i++] !== ")") throw Error(`missing bracket in "${src}"`); return v }
    if (k !== undefined && /^[\d.]/.test(k)) return +k;
    if (k === "pi") return Math.PI;
    if (Object.hasOwn(F, k) && t[i] === "(") { i++; const a = [sum()]; while (t[i] === ",") { i++; a.push(sum()) } if (t[i++] !== ")") throw Error(`missing bracket in "${src}"`); return F[k](...a) }
    if (Object.hasOwn(vars, k)) return vars[k];
    throw Error(`"${src}" uses "${k}", which is not defined`);
  };
  const v = sum();
  if (i < t.length || !isFinite(v)) throw Error(`cannot read the size "${src}"`);
  return v;
}

const poly = (pts) => { const p = draw0(pts[0]); pts.slice(1).forEach(q => p.lineTo(q)); return p.close() };
const draw0 = p => R.draw(p);

// Turn a shape built along +z so that it points along dir
function aim(shape, d) {
  if (d[2] > .9999) return shape;
  if (d[2] < -.9999) return shape.rotate(180, [0, 0, 0], [1, 0, 0]);
  const ang = Math.acos(d[2]) * 180 / Math.PI;
  return shape.rotate(ang, [0, 0, 0], [-d[1], d[0], 0]);
}

export function nacaPoints(code, chord, n = 24) {
  if (!/^\d{4}$/.test(code)) throw Error("airfoils need a four-digit NACA number, such as 4412");
  const m = +code[0] / 100, p = +code[1] / 10, t = +code.slice(2) / 100;
  if (!t) throw Error("this airfoil has no thickness");
  const up = [], lo = [];
  for (let i = 0; i <= n; i++) {
    const x = (1 - Math.cos(Math.PI * i / n)) / 2;
    const y = 5 * t * (.2969 * Math.sqrt(x) - .126 * x - .3516 * x * x + .2843 * x ** 3 - .1015 * x ** 4);
    const c = !p ? 0 : x < p ? m / p ** 2 * (2 * p * x - x * x) : m / (1 - p) ** 2 * (1 - 2 * p + 2 * p * x - x * x);
    const s = Math.atan(!p ? 0 : x < p ? 2 * m / p ** 2 * (p - x) : 2 * m / (1 - p) ** 2 * (p - x));
    up.push([chord * (x - y * Math.sin(s)), chord * (c + y * Math.cos(s))]);
    lo.push([chord * (x + y * Math.sin(s)), chord * (c - y * Math.cos(s))]);
  }
  return [...up.reverse(), ...lo.slice(1)];
}

export function gearPoints(m, z, pa = 20) {
  const a = pa * Math.PI / 180, rp = m * z / 2, rb = rp * Math.cos(a), ra = rp + m, rf = rp - 1.25 * m;
  const inv = x => Math.tan(x) - x, half = Math.PI / (2 * z) + inv(a), pts = [];
  const r0 = Math.max(rb, rf), N = 6;
  for (let k = 0; k < z; k++) {
    const c = 2 * Math.PI * k / z, f = [];
    for (let i = 0; i <= N; i++) { const r = r0 + (ra - r0) * i / N; f.push([r, half - inv(Math.acos(Math.min(1, rb / r)))]) }
    if (rf < r0) f.unshift([rf, f[0][1]]);
    for (const [r, g] of f) pts.push([r * Math.cos(c - g), r * Math.sin(c - g)]);
    for (const [r, g] of f.reverse()) pts.push([r * Math.cos(c + g), r * Math.sin(c + g)]);
  }
  return pts;
}

function pickEdges(shape, sel) {
  const seen = new Map();
  for (const f of shape.faces) for (const h of new Set(f.edges.map(e => e.hashCode))) seen.set(h, (seen.get(h) || 0) + 1);
  const [lo, hi] = shape.boundingBox.bounds, tol = 1e-3;
  const box = sel && sel.box && sel.box, near = sel && sel.near;
  return e => {
    if ((seen.get(e.hashCode) || 0) < 2) return false; // the seam of a cylinder is not a real edge
    const P = [0, .5, 1].map(t => e.pointAt(t).toTuple());
    const line = e.geomType === "LINE", d = P[2].map((v, i) => v - P[0][i]), L = Math.hypot(...d) || 1;
    const along = i => line && Math.abs(d[i]) / L > .9999, flat = z => P.every(p => Math.abs(p[2] - z) < tol);
    if (box) return P.every(p => p.every((v, i) => v >= Math.min(box[0][i], box[1][i]) - tol && v <= Math.max(box[0][i], box[1][i]) + tol));
    if (near) return P.some(p => Math.hypot(...p.map((v, i) => v - near[i])) < .05) || (line && Math.hypot(...cross(near.map((v, i) => v - P[0][i]), d)) / L < .02 && dot(near.map((v, i) => v - P[0][i]), d) >= 0 && dot(near.map((v, i) => v - P[0][i]), d) <= L * L);
    return { all: true, vertical: along(2), along_z: along(2), along_x: along(0), along_y: along(1), top: flat(hi[2]), bottom: flat(lo[2]) }[sel || "all"];
  };
}

// spec -> { shape, holes, notes, vars }
export function build(spec) {
  const vars = {};
  for (const p of spec.params || []) {
    if (!/^[A-Za-z_]\w*$/.test(p.name)) throw Error(`"${p.name}" cannot be used as a dimension name`);
    vars[p.name] = evaluate(p.value, vars);
  }
  const n = (v, d) => v === undefined || v === null ? d : evaluate(v, vars);
  const vec = (v, d) => { if (v === undefined || v === null) return d; if (!Array.isArray(v)) throw Error("a position needs three numbers"); return v.map(x => evaluate(x, vars)) };
  const pos = (v, what) => { const x = n(v); if (!(x > 0)) throw Error(`${what} must be larger than zero`); return x };
  let body = null; const holes = [], notes = [];
  if (!spec.features?.length) throw Error("the part has no features");
  if (spec.features.length > 80) throw Error("the part has too many features");

  const solid = f => {
    switch (f.op) {
      case "box": { const s = f.size; if (!Array.isArray(s)) throw Error("the box has no size"); return R.makeBaseBox(pos(s[0], "length"), pos(s[1], "width"), pos(s[2], "height")) }
      case "cylinder": return aim(R.makeCylinder(pos(f.d, "diameter") / 2, pos(f.h, "height")), AX[f.axis || "z"]);
      case "cone": { const a = n(f.d1) / 2, b = n(f.d2, 0) / 2, h = pos(f.h, "height"); const p = [[0, 0], [a, 0], [b, h], [0, h]].filter((q, i, A) => !i || Math.hypot(q[0] - A[i - 1][0], q[1] - A[i - 1][1]) > 1e-6); return aim(poly(p).sketchOnPlane("XZ").revolve(), AX[f.axis || "z"]) }
      case "sphere": return R.makeSphere(pos(f.d, "diameter") / 2);
      case "extrude": {
        const pts = f.points.map(p => vec(p)), h = pos(f.h, "height");
        const pl = { XY: ["XY", 1], XZ: ["XZ", -1], YZ: ["YZ", 1] }[f.plane || "XY"]; if (!pl) throw Error("unknown sketch plane");
        return poly(pts).sketchOnPlane(pl[0]).extrude(h * pl[1]);
      }
      case "revolve": return aim(poly(f.points.map(p => vec(p))).sketchOnPlane("XZ").revolve(), AX[f.axis || "z"]);
      case "gear": { const z = Math.round(pos(f.teeth, "number of teeth")); if (z < 8 || z > 120) throw Error("gears need 8 to 120 teeth"); return poly(gearPoints(pos(f.module, "module"), z)).sketchOnPlane("XY").extrude(pos(f.h, "width")) }
      case "airfoil": {
        const c = pos(f.chord, "chord"), c2 = n(f.tip_chord, c), tw = n(f.twist, 0), span = pos(f.span, "span"), code = String(f.naca);
        const sec = (ch, a, z) => { let p = nacaPoints(code, ch).map(([x, y]) => [x - ch / 4, y]); const s = Math.sin(a * Math.PI / 180), k = Math.cos(a * Math.PI / 180); p = p.map(([x, y]) => [x * k + y * s, -x * s + y * k]); return R.drawPointsInterpolation(p, {}, { closeShape: true }).sketchOnPlane("XY", z) };
        return Math.abs(c - c2) < 1e-9 && !tw ? sec(c, 0, 0).extrude(span) : sec(c, 0, 0).loftWith(sec(c2, tw, span));
      }
    }
    throw Error(`"${f.op}" is not a known feature`);
  };

  const holeTool = f => {
    let d = n(f.d), thread = null, drill;
    if (f.thread) { const T = THREADS[String(f.thread).toUpperCase().split(/[Xx×]/)[0].trim()]; if (!T) throw Error(`the thread ${f.thread} is not in the table (M2 to M30)`); thread = String(f.thread).toUpperCase().split(/[Xx×]/)[0].trim(); d = T[1] }
    if (!(d > 0)) throw Error("the hole has no diameter");
    const through = f.depth === "through" || f.depth === undefined || f.depth === null, r = d / 2;
    const far = body.boundingBox, L = through ? Math.hypot(far.width, far.height, far.depth) + 1 : pos(f.depth, "hole depth");
    const p = [[0, 0]]; let cb = null, cs = null;
    if (f.cbore) { cb = { d: pos(f.cbore.d, "counterbore diameter"), depth: pos(f.cbore.depth, "counterbore depth") }; if (cb.d <= d) throw Error("the counterbore is not wider than its hole"); p.push([cb.d / 2, 0], [cb.d / 2, cb.depth], [r, cb.depth]) }
    else if (f.csink) { cs = { d: pos(f.csink.d, "countersink diameter"), angle: n(f.csink.angle, 90) }; if (cs.d <= d) throw Error("the countersink is not wider than its hole"); p.push([cs.d / 2, 0], [r, (cs.d - d) / 2 / Math.tan(cs.angle * Math.PI / 360)]) }
    else p.push([r, 0]);
    p.push([r, L]);
    p.push([0, through || f.flat ? L : L + r / Math.tan(59 * Math.PI / 180)]);
    const dir = DIR[f.dir || "-z"]; if (!dir) throw Error("unknown hole direction");
    drill = aim(poly(p).sketchOnPlane("XZ").revolve(), dir);
    return { tool: drill, info: { d, thread, threadDepth: thread && f.thread_depth != null ? n(f.thread_depth) : null, through, depth: through ? null : L, cbore: cb, csink: cs, fit: f.fit || null, dir, name: f.name || "" } };
  };

  const places = f => {
    const out = [{ move: [0, 0, 0] }], q = f.pattern;
    if (!q) return out;
    if (q.type === "circular") {
      const N = Math.round(n(q.n)), tot = n(q.angle, 360), c = vec(q.center, [0, 0, 0]);
      if (!(N >= 1 && N <= 200)) throw Error("the pattern needs 1 to 200 copies");
      return Array.from({ length: N }, (_, i) => ({ rot: tot / (Math.abs(tot) >= 360 ? N : Math.max(1, N - 1)) * i, c, ax: AX[q.axis || "z"] }));
    }
    const N = Math.round(n(q.n)), M = Math.round(n(q.n2, 1)), s = vec(q.step, [0, 0, 0]), s2 = vec(q.step2, [0, 0, 0]);
    if (!(N >= 1 && M >= 1 && N * M <= 200)) throw Error("the pattern needs 1 to 200 copies");
    return Array.from({ length: N * M }, (_, k) => ({ move: s.map((v, i) => v * (k % N) + s2[i] * Math.floor(k / N)) }));
  };
  const turn = (p, c, ax, deg) => { const a = deg * Math.PI / 180, v = p.map((x, i) => x - c[i]), k = cross(ax, v), d = dot(ax, v); return v.map((x, i) => x * Math.cos(a) + k[i] * Math.sin(a) + ax[i] * d * (1 - Math.cos(a)) + c[i]) };

  spec.features.forEach((f, idx) => {
    const label = f.name || f.op;
    try {
      if (f.op === "fillet" || f.op === "chamfer") {
        if (!body) throw Error("there is no solid yet");
        const r = pos(f.r ?? f.size, "radius"); let sel = f.edges;
        if (sel && typeof sel === "object") sel = { box: sel.box?.map(p => vec(p)), near: vec(sel.near, undefined) };
        const ok = pickEdges(body, sel); if (!body.edges.some(ok)) throw Error("no edge matches the choice");
        try { const b = body[f.op](r, e => e.when(({ element }) => ok(element))); if (!(R.measureVolume(b) > 0)) throw 0; body = b }
        catch { throw Error(`a ${f.op} of ${+r.toFixed(3)} mm does not fit on these edges`) }
        return;
      }
      if (f.op === "shell") {
        if (!body) throw Error("there is no solid yet");
        const t = pos(f.t, "wall thickness"), [lo, hi] = body.boundingBox.bounds;
        const z = f.open === "bottom" ? lo[2] : hi[2];
        try { body = body.shell(t, s => s.inPlane("XY", z)) } catch { throw Error(`a wall of ${t} mm does not work on this shape`) }
        return;
      }
      const isHole = f.op === "hole"; if (isHole && !body) throw Error("there is no solid to drill yet");
      const H = isHole ? holeTool(f) : null, at = vec(f.at, [0, 0, 0]);
      let s = isHole ? H.tool : solid(f);
      if (f.rotate && !isHole) s = s.rotate(n(f.rotate.angle), [0, 0, 0], AX[f.rotate.axis || "z"]);
      s = s.translate(at);
      const P = places(f), copies = P.map((p, i) => { const c = i < P.length - 1 ? s.clone() : s; return p.move ? (p.move.some(Boolean) ? c.translate(p.move) : c) : (p.rot ? c.rotate(p.rot, p.c, p.ax) : c) });
      if (isHole) holes.push({ ...H.info, feature: idx, at: P.map(p => p.move ? at.map((v, i) => v + p.move[i]) : turn(at, p.c, p.ax, p.rot)), dirs: P.map(p => p.move ? H.info.dir : turn(H.info.dir, [0, 0, 0], p.ax, p.rot)) });
      const mode = isHole ? "cut" : f.mode || "add";
      if (!body) { if (mode !== "add") throw Error("the first feature must add material"); body = copies.reduce((a, b) => a.fuse(b)); return }
      const before = R.measureVolume(body);
      if (mode === "intersect") body = body.intersect(copies.reduce((a, b) => a.fuse(b)));
      else for (const c of copies) body = mode === "cut" ? body.cut(c) : body.fuse(c);
      const after = R.measureVolume(body);
      if (!(after > 1e-6)) throw Error("this step removes the whole part");
      if (Math.abs(after - before) < 1e-6 * before) notes.push({ feature: idx, text: `"${label}" changes nothing. It may be in the wrong place.` });
    } catch (e) {
      const text = `${label}: ${typeof e === "object" && e?.message ? e.message : "the geometry kernel could not build this step"}`;
      if ((f.op === "fillet" || f.op === "chamfer") && body) notes.push({ feature: idx, text }); else throw Error(text);
    }
  });
  return { shape: body, holes, notes, vars };
}

export function measure(shape) {
  const [lo, hi] = shape.boundingBox.bounds;
  let solids = 1; try { solids = [...R.iterTopo(shape.wrapped, "solid")].length } catch {}
  return { volume: R.measureVolume(shape), area: R.measureArea(shape), lo, hi, size: hi.map((v, i) => v - lo[i]), solids };
}
export { R };
