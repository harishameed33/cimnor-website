// Workshop drawing of a part: three views in first-angle projection on A4, with a hole table.
import { THREADS } from "./math.js";
import { H7 } from "./checks.js";
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const f = v => String(+(+v).toFixed(2));
const SCALES = [10, 5, 2, 1, .5, .2, .1, .05, .02, .01];
const text = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-size="${o.s || 3.2}" text-anchor="${o.a || "middle"}"${o.b ? ' font-weight="700"' : ""}${o.r ? ` transform="rotate(-90 ${x} ${y})"` : ""}${o.f ? ` fill="${o.f}"` : ""}>${esc(s)}</text>`;
const arrow = (x, y, dx, dy) => { const L = Math.hypot(dx, dy), u = dx / L, v = dy / L; return `<path d="M${x} ${y}L${x + 2.4 * u - .7 * v} ${y + 2.4 * v + .7 * u}L${x + 2.4 * u + .7 * v} ${y + 2.4 * v - .7 * u}Z" fill="#11233a"/>` };
const line = (a, b, c, d) => `<path d="M${a} ${b}L${c} ${d}" class="t"/>`;
export const dimH = (x1, x2, y, from, s) => line(x1, from, x1, y + (y < from ? -1.5 : 1.5)) + line(x2, from, x2, y + (y < from ? -1.5 : 1.5)) + line(x1, y, x2, y) + arrow(x1, y, 1, 0) + arrow(x2, y, -1, 0) + text((x1 + x2) / 2, y - 1.2, s);
export const dimV = (y1, y2, x, from, s) => line(from, y1, x + (x < from ? -1.5 : 1.5), y1) + line(from, y2, x + (x < from ? -1.5 : 1.5), y2) + line(x, y1, x, y2) + arrow(x, y1, 0, 1) + arrow(x, y2, 0, -1) + text(x - 1.2, (y1 + y2) / 2, s, { r: 1 });
const STYLE = `<style>text{font-family:Arial,Helvetica,sans-serif;fill:#11233a}.v{fill:none;stroke:#11233a;stroke-width:.5}.h{fill:none;stroke:#11233a;stroke-width:.25;stroke-dasharray:1.6 1}.t{fill:none;stroke:#11233a;stroke-width:.18}.c{fill:none;stroke:#0b5b9b;stroke-width:.18;stroke-dasharray:4 1 1 1}</style>`;
export const sheet = (body, rows) => {
  const w = 118, x = 172, y = 203 - rows.length * 7; let t = `<path d="M${x} ${y}h${w}v${rows.length * 7}h${-w}Z" class="v" fill="#fff"/>`;
  rows.forEach((r, i) => { const yy = y + i * 7; if (i) t += line(x, yy, x + w, yy); t += text(x + 2, yy + 4.6, r[0], { a: "start", s: 2.7, f: "#536477" }) + text(x + 34, yy + 4.7, r[1] || "NOT STATED", { a: "start", s: 3.3, b: 1, f: r[1] ? "#11233a" : "#b42318" }) });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 297 210" role="img" aria-label="Drawing">${STYLE}<rect width="297" height="210" fill="#fff"/><path d="M7 7h283v196H7Z" class="v"/>${body}${t}</svg>`;
};
const depthText = h => (h.thread ? (h.threadDepth != null ? `thread ${f(h.threadDepth)} deep, ` : h.through ? "" : "thread depth ?, ") : "") + (h.through ? "through" : `drill ${f(h.depth)} deep`);

export function partDrawing(spec, views, info, holes) {
  const [W, D, H] = info.size, gap = 26, ax = 24, ay = 26, bw = 156, bh = 172;
  const S = SCALES.find(s => (W + D) * s + gap <= bw && (H + D) * s + gap <= bh) || .005;
  const fx = ax + (bw - (W + D) * S - gap) / 2 + 2, fy = ay + (bh - (H + D) * S - gap) / 2, [lo, hi] = [info.lo, info.hi];
  // each view: place its lower-left corner, then draw
  const P = { front: [fx, fy + H * S], left: [fx + W * S + gap, fy + H * S], top: [fx, fy + H * S + gap + D * S] }; let o = "";
  for (const k of ["front", "left", "top"]) {
    const v = views[k], [x, y] = P[k], tr = `translate(${x - v.b[0][0] * S} ${y + v.b[0][1] * S}) scale(${S})`, sw = n => `style="stroke-width:${n / S}${n < .3 ? `;stroke-dasharray:${1.6 / S} ${1 / S}` : ""}"`;
    o += `<g transform="${tr}"><path class="h" ${sw(.22)} d="${v.hidden.join("")}"/><path class="v" ${sw(.45)} d="${v.visible.join("")}"/></g>`;
  }
  o += dimH(P.front[0], P.front[0] + W * S, fy - 8, fy - 1, f(W)) + dimV(fy, fy + H * S, P.front[0] - 8, P.front[0] - 1, f(H)) + dimV(P.top[1] - D * S, P.top[1], P.top[0] - 8, P.top[0] - 1, f(D));
  const rows = [];
  holes.forEach(h => {
    const list = [];
    h.at.forEach((p, i) => {
      const a = h.dirs[i].map(Math.abs), k = a[2] > .99 ? "top" : a[1] > .99 ? "front" : a[0] > .99 ? "left" : null; if (!k) return;
      const u = k === "left" ? hi[1] - p[1] : p[0] - lo[0], v = k === "top" ? p[1] - lo[1] : p[2] - lo[2], X = P[k][0] + u * S, Y = P[k][1] - v * S, r = h.d / 2 * S + 1.6;
      o += `<path class="c" d="M${X - r} ${Y}h${2 * r}M${X} ${Y - r}v${2 * r}"/>`; if (!list.length) o += text(X + r * .75 + 1.4, Y - r * .75, h.tag, { s: 3.6, b: 1, f: "#0b5b9b" }); list.push([f(u), f(v)]);
    });
    const pat = spec.features[h.feature]?.pattern, c = h.at.length > 4 && pat?.type === "circular" ? `on Ø${f(2 * Math.hypot(h.at[0][0] - h.at[Math.floor(h.at.length / 2)][0], h.at[0][1] - h.at[Math.floor(h.at.length / 2)][1], h.at[0][2] - h.at[Math.floor(h.at.length / 2)][2]) / 2)}` : null;
    const tol = h.fit === "H7" ? ` H7 (+${H7.find(q => h.d <= q[0])?.[1] ?? "?"}/0 µm)` : "";
    rows.push([h.tag, `${h.at.length} ×`, (h.thread ? `${h.thread} × ${THREADS[h.thread][0]}` : `Ø${f(h.d)}`) + tol, depthText(h), h.cbore ? `counterbore Ø${f(h.cbore.d)} × ${f(h.cbore.depth)}` : h.csink ? `countersink Ø${f(h.csink.d)} × ${f(h.csink.angle)}°` : "", c || list.slice(0, 4).map(q => `(${q.join(", ")})`).join(" ") + (list.length > 4 ? " ..." : "")]);
  });
  let y = 16; o += text(190, y, "Holes", { a: "start", s: 4, b: 1 }); y += 3;
  if (!rows.length) o += text(190, y + 4, "None", { a: "start" });
  for (const r of rows.slice(0, 9)) { o += line(190, y, 288, y) + text(190, y + 4.6, r[0], { a: "start", s: 3.8, b: 1, f: "#0b5b9b" }) + text(197, y + 4.6, `${r[1]} ${r[2]}, ${r[3]}`, { a: "start", s: 2.9 }) + text(197, y + 8.8, [r[4], r[5]].filter(Boolean).join("   at   ").replace(/^(?!counter)/, r[4] ? "" : "at "), { a: "start", s: 2.6, f: "#536477" }); y += 11 }
  o += text(190, y + 4, "Positions from the lower left corner of the view", { a: "start", s: 2.5, f: "#536477" }) + text(190, y + 7.6, "that shows the hole as a circle.", { a: "start", s: 2.5, f: "#536477" });
  return sheet(o, [["Part", spec.name || "Part"], ["Material", spec.material], ["General tolerance", spec.tolerance], ["Surface finish", spec.finish], ["Scale, units", `${S >= 1 ? S + ":1" : "1:" + f(1 / S)}, mm, first angle`], ["Made with", "CiMCAD by CiMNor"]]);
}

export function floaterDrawing(q, L, x) {
  const R = L.rc + q.db / 2, S = Math.min(134 / (2 * R), 62 / (q.draft + q.top)), cx = 98, wl = 22 + q.top * S, X = v => cx + v * S, Z = z => wl - z * S; let o = "";
  const rect = (y, d, a, b) => `<path class="v" fill="#fff" style="fill:#fff" d="M${X(y - d / 2)} ${Z(b)}H${X(y + d / 2)}V${Z(a)}H${X(y - d / 2)}Z"/>`;
  const under = Z(-q.draft) + 14, cy = (under + 199) / 2, sc = Math.min(1, (199 - under) / 2 / (R * S));
  for (const { a, b } of L.bars) o += `<path class="v" style="stroke-width:${Math.max(.3, q.brace * S * .5)};stroke:#8fa3b5" d="M${X(a[0])} ${Z(a[2])}L${X(b[0])} ${Z(b[2])}"/><path class="v" style="stroke-width:${Math.max(.3, q.brace * S * .5 * sc)};stroke:#8fa3b5" d="M${cx + a[0] * S * sc} ${cy - a[1] * S * sc}L${cx + b[0] * S * sc} ${cy - b[1] * S * sc}"/>`;
  o += rect(0, q.dm, -q.draft, q.topm); for (const p of L.P) o += rect(p[0], q.d, -q.draft + q.hb, q.top) + rect(p[0], q.db, -q.draft, -q.draft + q.hb);
  o += `<path d="M10 ${wl}H170" class="c" style="stroke-width:.35"/>` + text(12, wl - 1.4, "Water line", { a: "start", s: 2.8, f: "#0b5b9b" });
  const circ = (p, d, dash) => `<circle class="${dash ? "h" : "v"}" style="fill:${dash ? "none" : "#fff"}" cx="${cx + p[0] * S * sc}" cy="${cy - p[1] * S * sc}" r="${d / 2 * S * sc}"/>`;
  for (const p of L.P) o += circ(p, q.db) + circ(p, q.d); o += circ([0, 0], q.dm);
  const e = L.P[0][0], g = L.P.reduce((a, p) => p[0] > a[0] ? p : a);
  o += dimV(Z(0), Z(-q.draft), X(-R) - 5, X(e - q.db / 2) - 1, f(q.draft)) + dimV(Z(q.top), Z(0), X(-R) - 5, X(e - q.d / 2) - 1, f(q.top)) + dimH(X(e - q.db / 2), X(e + q.db / 2), Z(-q.draft) + 6, Z(-q.draft) + 1, "Ø" + f(q.db)) + dimH(X(e - q.d / 2), X(e + q.d / 2), Z(q.top) - 4, Z(q.top) - 1, "Ø" + f(q.d)) + dimH(X(-q.dm / 2), X(q.dm / 2), Z(q.topm) - 4, Z(q.topm) - 1, "Ø" + f(q.dm)) + dimV(Z(-q.draft + q.hb), Z(-q.draft), X(g[0] + q.db / 2) + 6, X(g[0] + q.db / 2) + 1, f(q.hb));
  if (q.n === 3) { const a = L.P[1], b = L.P[2], xx = cx + (Math.max(a[0], b[0]) + q.db / 2) * S * sc; o += dimV(cy - Math.max(a[1], b[1]) * S * sc, cy - Math.min(a[1], b[1]) * S * sc, xx + 6, xx + 1, f(q.gap)) } else o += text(cx, cy + R * S * sc + 5, `Spacing ${f(q.gap)}`);
  const n = (a, b, i) => text(190, 18 + i * 6.4, a, { a: "start", s: 3, f: "#536477" }) + text(288, 18 + i * 6.4, b, { a: "end", s: 3.3, b: 1 }), F = (v, d = 0) => v.toLocaleString("en", { maximumFractionDigits: d });
  o += [["Displaced water", F(x.V) + " m³"], ["Water ballast", F(x.ballast) + " t"], ["Total mass", F(x.mass) + " t"], ["Centre of buoyancy", F(x.zb, 2) + " m"], ["Centre of gravity", F(x.zg, 2) + " m"], ["Metacentric height", F(x.gm, 2) + " m"], ["Heave period, estimated", F(x.heave, 1) + " s"], ["Brace diameter", f(q.brace) + " m"]].map((r, i) => n(...r, i)).join("");
  return sheet(o, [["Object", "Semi-submersible floater"], ["Columns", `${q.n} outer, 1 centre`], ["Units", "m, side view and top view"], ["Status", "Concept, not for construction"], ["Made with", "CiMCAD by CiMNor"]]);
}

export function bladeSheet(b, x, unit) {
  const S = x.S, R = S.at(-1).r, X = r => 24 + r / R * 132, cm = Math.max(...S.map(s => s.c)) * 1.12, tm = Math.max(5, ...S.map(s => s.t)) * 1.12, t0 = Math.min(0, ...S.map(s => s.t)); let o = "";
  const chart = (y0, h, key, top, low, title, col, d) => { const Y = v => y0 + h - (v - low) / (top - low) * h; let g = text(24, y0 - 3, title, { a: "start", s: 3.8, b: 1 }); for (let i = 0; i <= 4; i++) { const v = low + (top - low) * i / 4; g += `<path class="t" style="stroke:#c9d6df" d="M24 ${Y(v)}H156"/>` + text(22, Y(v) + 1, v.toFixed(d), { a: "end", s: 2.7 }) } for (let i = 0; i <= 5; i++) g += text(X(R * i / 5), y0 + h + 4.4, f((R * i / 5).toFixed(R > 10 ? 0 : 2)), { s: 2.7 }); return g + `<path class="v" style="stroke:${col};stroke-width:.8" d="M${S.map(s => `${X(s.r)} ${Y(s[key])}`).join("L")}"/>` + S.map(s => `<circle cx="${X(s.r)}" cy="${Y(s[key])}" r=".9" fill="${col}"/>`).join("") };
  o += chart(20, 48, "c", cm, 0, "Chord (m) along the radius (m)", "#0b5b9b", R > 10 ? 1 : 3) + chart(88, 42, "t", tm, t0, "Twist (°) along the radius (m)", "#087e8b", 1);
  // sections drawn to one scale, true angle
  const pick = [0, .25, .5, .75, 1].map(q => S.reduce((a, s) => Math.abs((s.r - S[0].r) / (R - S[0].r) - q) < Math.abs((a.r - S[0].r) / (R - S[0].r) - q) ? s : a)), k = 25 / Math.max(...pick.map(s => s.c));
  o += text(24, 146, "Sections, all to the same scale, nose to the right", { a: "start", s: 3.8, b: 1 }); pick.forEach((s, i) => { const cx = 34 + i * 29.5, P = unit(s); o += `<path class="v" style="fill:#e4eef5;stroke-width:.35" d="M${P.map(p => `${(cx + p[0] * k).toFixed(2)} ${(170 - p[1] * k).toFixed(2)}`).join("L")}Z"/>` + text(cx, 193, `r ${f(s.r)} m`, { s: 2.9 }) });
  o += text(176, 17, "Stations", { a: "start", s: 4, b: 1 }) + ["r (m)", "chord (m)", "twist (°)", "airfoil"].map((h, i) => text([190, 213, 235, 242][i], 23, h, { a: i > 2 ? "start" : "end", s: 2.7, f: "#536477" })).join("");
  const st = Math.min(6.2, 132 / S.length); S.forEach((s, i) => { const y = 28 + i * st; o += text(190, y, f(s.r), { a: "end", s: 2.8 }) + text(213, y, s.c.toFixed(3), { a: "end", s: 2.8 }) + text(235, y, s.t.toFixed(2), { a: "end", s: 2.8 }) + text(242, y, (s.th >= 99.5 ? "round" : s.mix > 0 && s.mix < 1 ? "blend" : s.mix === 1 ? s.af2 : s.af).replace("_", "-") + (s.th && s.th < 99.5 && !(s.mix > 0) ? `, ${f(s.th.toFixed(1))} % thick` : ""), { a: "start", s: 2.8 }) });
  return sheet(o, [["Object", "Wind turbine blade"], ["Rotor", `Ø${f(2 * R)} m, ${b.B} blades`], ["Pitch axis", f(b.axis) + " % of chord"], ["Made with", "CiMCAD by CiMNor"]]);
}
