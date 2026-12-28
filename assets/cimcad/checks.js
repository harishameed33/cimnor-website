// Shop check: rules a machine shop applies before it can quote. Each limit is a rule of thumb, not a standard.
import { THREADS, dot, cross } from "./math.js";
const f1 = v => +v.toFixed(2);
export const H7 = [[3, 10], [6, 12], [10, 15], [18, 18], [30, 21], [50, 25], [80, 30], [120, 35], [180, 40], [250, 46]];

// Smallest wall: from sampled points on the surface, straight through the material to the opposite side
export function thinnest(m) {
  const V = m.vertices, T = m.triangles, n = T.length / 3, tri = [];
  const p = i => [V[3 * i], V[3 * i + 1], V[3 * i + 2]];
  for (let i = 0; i < n; i++) {
    const a = p(T[3 * i]), b = p(T[3 * i + 1]), c = p(T[3 * i + 2]), e1 = b.map((v, k) => v - a[k]), e2 = c.map((v, k) => v - a[k]), N = cross(e1, e2), A = Math.hypot(...N);
    if (A > 1e-9) tri.push({ a, e1, e2, n: N.map(v => v / A), area: A / 2, c: a.map((v, k) => (v + b[k] + c[k]) / 3) });
  }
  const step = Math.max(1, Math.ceil(tri.length / (2e6 / Math.max(tri.length, 2800)))), big = [...tri].sort((x, y) => y.area - x.area).slice(0, Math.min(150, 4e5 / tri.length));
  let best = { t: Infinity };
  for (const s of new Set([...tri.filter((_, i) => i % step === 0), ...big])) {
    // the centre and three points nearer the corners, because the thinnest place is often near an edge
    for (const [u, v] of [[1 / 3, 1 / 3], [.08, .08], [.84, .08], [.08, .84], [.46, .08], [.08, .46], [.46, .46]]) {
      const o = s.a.map((x, k) => x + u * s.e1[k] + v * s.e2[k]), d = s.n.map(x => -x); let t = Infinity, hit;
      for (const q of tri) {
        if (q === s) continue;
        const h = cross(d, q.e2), a = dot(q.e1, h); if (Math.abs(a) < 1e-12) continue;
        const w = o.map((x, k) => x - q.a[k]), uu = dot(w, h) / a; if (uu < 0 || uu > 1) continue;
        const g = cross(w, q.e1), vv = dot(d, g) / a; if (vv < 0 || uu + vv > 1) continue;
        const tt = dot(q.e2, g) / a; if (tt > 1e-4 && tt < t) { t = tt; hit = q }
      }
      if (hit && dot(hit.n, s.n) < -.9 && t < best.t) best = { t, at: o.map((x, k) => x + d[k] * t / 2) };
    }
  }
  return best;
}

// Inside edges that meet at a sharp angle, and blind corners where three of them meet
export function sharpInside(m) {
  const V = m.vertices, T = m.triangles, key = i => [0, 1, 2].map(k => Math.round(V[3 * i + k] * 1e3)).join(), E = new Map(), face = [];
  m.faceGroups.forEach((g, gi) => { for (let i = g.start / 3; i < (g.start + g.count) / 3; i++) face[i] = gi });
  const P = i => [V[3 * i], V[3 * i + 1], V[3 * i + 2]], sub = (a, b) => a.map((v, i) => v - b[i]);
  const N = i => { const [a, b, c] = [0, 1, 2].map(k => P(T[3 * i + k])), n = cross(sub(b, a), sub(c, a)), L = Math.hypot(...n) || 1; return n.map(v => v / L) };
  for (let i = 0; i < T.length / 3; i++) for (let k = 0; k < 3; k++) {
    const a = T[3 * i + k], b = T[3 * i + (k + 1) % 3], c = T[3 * i + (k + 2) % 3], ka = key(a), kb = key(b); if (ka === kb) continue;
    const id = ka < kb ? ka + "|" + kb : kb + "|" + ka; (E.get(id) || E.set(id, []).get(id)).push({ i, a, b, c, ka, kb });
  }
  const at = new Map(), pairs = new Map();
  for (const l of E.values()) {
    if (l.length !== 2 || face[l[0].i] === face[l[1].i]) continue;
    const n1 = N(l[0].i), n2 = N(l[1].i); if (dot(n1, n2) > .8 || dot(sub(P(l[1].c), P(l[0].a)), n1) < 1e-4) continue;
    const fs = [face[l[0].i], face[l[1].i]].sort((x, y) => x - y), id = fs.join(), d = sub(P(l[0].b), P(l[0].a)), L = Math.hypot(...d);
    pairs.set(id, { len: (pairs.get(id)?.len || 0) + L, p: P(l[0].a).map((v, i) => v + d[i] / 2) });
    for (const [k, v] of [[l[0].ka, l[0].a], [l[0].kb, l[0].b]]) { const o = at.get(k) || at.set(k, { f: new Set(), dirs: [], p: P(v) }).get(k); o.f.add(id); o.dirs.push(d.map(x => x / L)) }
  }
  const corners = [...at.values()].filter(o => o.f.size >= 3 && new Set(o.dirs.map(d => d.map(v => Math.abs(v).toFixed(1)).join())).size >= 3);
  return { edges: [...pairs.values()], corners };
}

export function check(spec, holes, mesh, info, notes) {
  const out = [], add = (level, title, text, fix, p) => out.push({ level, title, text, fix, p }), printed = spec.process === "3D printing";
  // What the shop has to ask for
  if (!spec.material) add("missing", "Material", "Not stated. The shop can't price the stock or choose tools.", "material");
  if (!spec.tolerance) add("missing", "General tolerance", "Not stated. Nobody knows how accurate the plain dimensions must be.", "tolerance");
  if (!spec.finish) add("missing", "Surface finish", "Not stated. It decides how the last cut is made.", "finish");
  holes.filter(h => !h.thread && !h.fit).forEach(h => add("missing", `${h.tag}: ${h.at.length > 1 ? h.at.length + " holes" : "hole"} Ø${f1(h.d)}`, "Is it for clearance or for a precise fit such as a dowel? Choose one.", "fit:" + h.feature, h.at[0]));
  holes.filter(h => h.thread && !h.through && h.threadDepth == null).forEach(h => add("missing", `${h.tag}: ${h.thread} thread depth`, "The drilled depth is given but not how deep the thread goes.", "thread:" + h.feature, h.at[0]));
  // What can't be made, or costs more
  if (info.solids > 1) add("bad", "Separate pieces", `The model is ${info.solids} loose bodies, not one part.`);
  for (const h of holes) {
    if (h.thread && h.threadDepth != null && !h.through) { const need = h.threadDepth + 2 * THREADS[h.thread][0]; if (h.depth < need - 1e-6) add("bad", `${h.tag}: thread too deep`, `A ${f1(h.threadDepth)} mm ${h.thread} thread needs a drilled depth of about ${f1(need)} mm. It is ${f1(h.depth)} mm.`, null, h.at[0]) }
    const deep = h.through ? null : h.depth / h.d;
    if (deep > 10) add("bad", `${h.tag}: very deep hole`, `${f1(deep)} times deeper than wide. This needs gun drilling.`, null, h.at[0]);
    else if (deep > 5) add("warn", `${h.tag}: deep hole`, `${f1(deep)} times deeper than wide. Above about 5 the drilling gets slower.`, null, h.at[0]);
    if (h.d < 1) add("warn", `${h.tag}: tiny hole`, `Ø${f1(h.d)} mm drills break easily.`, null, h.at[0]);
  }
  const s = sharpInside(mesh);
  if (!printed && s.corners.length) add("bad", "Sharp pocket corners", `${s.corners.length} blind inside corner${s.corners.length > 1 ? "s" : ""}. A round cutter can't reach into them. Round the upright edges.`, null, s.corners[0].p);
  else if (!printed && s.edges.some(e => e.len > 1)) add("warn", "Sharp inside edge", "A cutter leaves a small radius here. Add one, or state the largest radius you accept.", null, s.edges.sort((a, b) => b.len - a.len)[0].p);
  const w = thinnest(mesh), lim = printed ? [.8, 1.2] : [.5, 1];
  if (w.t < lim[0]) add("bad", "Wall too thin", `About ${f1(w.t)} mm at the thinnest place found.`, null, w.at);
  else if (w.t < lim[1]) add("warn", "Thin wall", `About ${f1(w.t)} mm at the thinnest place found. It may bend or vibrate.`, null, w.at);
  if (!printed) { const dirs = new Set(holes.flatMap(h => h.dirs.map(d => (h.through ? d.map(Math.abs) : d).map(v => v.toFixed(2)).join()))); if (dirs.size > 2) add("warn", "Several set-ups", `The holes point in ${dirs.size} directions, so the part must be turned in the machine.`) }
  notes.forEach(n => add("bad", "A step was skipped or does nothing", n.text));
  return { items: out, wall: isFinite(w.t) ? w.t : null };
}

export const DENSITY = [[/alum|6061|6082|7075|5083/i, 2.7], [/stainless|304|316/i, 8], [/steel|s235|s355|42cr/i, 7.85], [/titan/i, 4.43], [/brass/i, 8.5], [/copper/i, 8.96], [/pom|acetal|delrin/i, 1.41], [/pla\b/i, 1.24], [/petg/i, 1.27], [/abs/i, 1.04], [/nylon|pa6|pa12/i, 1.1]];
export const density = m => m ? DENSITY.find(([r]) => r.test(m))?.[1] ?? null : null;
