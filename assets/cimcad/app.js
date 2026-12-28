import { BLADE, BLADE_FIELDS, FLOATER, FLOATER_FIELDS, NREL5, stations, bladeNumbers, placed, floaterNumbers, floaterCheck, floaterLayout } from "./wind.js";
import { AIRFOILS } from "./airfoils.js";
import { PARTS } from "./parts.js";
import { density } from "./checks.js";
import { partDrawing, floaterDrawing, bladeSheet, esc } from "./drawing.js";
import { makeView } from "./view.js";

const $ = id => document.getElementById(id), copy = o => structuredClone(o), num = (v, d = 1) => Number.isFinite(v) ? v.toLocaleString("en", { maximumFractionDigits: d }) : "–";
const fresh = () => ({ mode: "blade", blade: copy(BLADE), floater: copy(FLOATER), part: copy(PARTS[0]), whole: false, turbine: true });
let st = fresh(), built = null, sheetOn = false, past = [], future = [];
const KEY = "cimcad-1", valid = s => s && ["blade", "floater", "part"].includes(s.mode) && s.blade?.table && s.floater && s.part?.features;
let view; try { view = makeView($("view")) } catch { const noView = () => {}; view = new Proxy({}, { get: () => noView }); $("view").innerHTML = '<p style="padding:70px 20px">The 3D view needs WebGL, which this browser has switched off. The numbers and drawings still work.</p>' }

/* geometry kernel: loaded only when a solid is needed, restarted when a step takes too long */
let W = null, jobs = new Map(), nr = 0, loaded = false;
function kernel(type, data = {}, limit = 45000) {
  if (!W) { W = new Worker(new URL("./worker.js", import.meta.url), { type: "module" }); W.onmessage = ({ data: d }) => { if (d.progress !== undefined) { if (!loaded) busy(d.progress < 1 ? `Loading the solid modeller, ${Math.round(d.progress * 100)} %` : "Starting the solid modeller"); return } loaded = true; const j = jobs.get(d.id); jobs.delete(d.id); if (!j) return; clearTimeout(j.t); d.error ? j.no(Error(d.error)) : j.ok(d.res) }; W.onerror = () => stop("The solid modeller could not start. Reload the page and try again.") }
  return new Promise((ok, no) => { const id = ++nr, wait = () => setTimeout(() => stop("This shape took too long to compute. Try simpler values."), loaded ? limit : 180000); jobs.set(id, { ok, no, t: wait() }); W.postMessage({ id, type, ...data }) });
}
function stop(why) { W?.terminate(); W = null; loaded = false; built = null; const all = [...jobs.values()]; jobs.clear(); all.forEach(j => { clearTimeout(j.t); j.no(Error(why)) }) }
const busy = t => { $("busy").hidden = !t; $("busy").textContent = t || "" };
const fail = t => { $("err").hidden = !t; $("err").textContent = t || "" };

/* state */
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)) } catch {} };
let last = JSON.stringify(st);
function commit() { const s = JSON.stringify(st); if (s === last) return; past.push(last); if (past.length > 60) past.shift(); future = []; last = s; save(); undoState() }
function jump(from, to) { if (!from.length) return; to.push(last); last = from.pop(); st = JSON.parse(last); save(); all() }
const undoState = () => { const u = $("undo"), r = $("redo"); if (u) { u.disabled = !past.length; r.disabled = !future.length } };

/* drawing of the current design */
let partTimer, partRun = 0;
function refresh() {
  try {
    if (st.mode === "blade") { const n = bladeNumbers(st.blade); view.blade(st.blade, st.whole); fail(); facts([[num(2 * n.S.at(-1).r, 2) + " m", "rotor diameter"], [num(n.length, 2) + " m", "blade length"], [num(n.top.c, 3) + " m", "largest chord"], [num(n.swept, n.swept < 100 ? 2 : 0) + " m²", "swept area"], [num(n.solidity * 100, 2) + " %", "solidity"], [num(n.plan, n.plan < 10 ? 3 : 1) + " m²", "blade planform"]]); $("checks").innerHTML = ""; if (sheetOn) $("sheet").innerHTML = bladeSheet(st.blade, n, s => placed({ ...st.blade, hub: n.S[0].r, R: n.S.at(-1).r, prebend: 0, sweep: 0 }, s)) }
    else if (st.mode === "floater") { const x = floaterNumbers(st.floater); view.floater(st.floater, st.blade, st.turbine); fail(); facts([[num(x.V, 0) + " m³", "displaced water"], [num(x.ballast, 0) + " t", "water ballast"], [num(x.mass, 0) + " t", "total mass"], [num(x.gm, 2) + " m", "metacentric height"], [num(x.heave, 1) + " s", "heave period, estimated"], [num(x.zb, 2) + " m", "centre of buoyancy"]]); checks(floaterCheck(st.floater, x), "Concept check"); if (sheetOn) $("sheet").innerHTML = floaterDrawing(st.floater, floaterLayout(st.floater), x) }
    else { clearTimeout(partTimer); partTimer = setTimeout(buildPart, built ? 160 : 0) }
  } catch (e) { fail(cap(e.message)) }
}
const cap = s => s[0].toUpperCase() + s.slice(1) + (/[.!?]$/.test(s) ? "" : ".");
async function buildPart() {
  if (partRun) { partRun = 2; return } partRun = 1; busy(loaded ? "Building" : "Loading the solid modeller"); const spec = copy(st.part); let ok = true;
  try { const r = await kernel("build", { spec }); if (st.mode === "part") { built = { ...r, spec }; view.part(r.mesh, r.lines); fail(); partFacts(); checks(r.check.items, "Shop check"); if (sheetOn) await partSheet() } }
  catch (e) { ok = false; if (st.mode === "part") fail(cap(e.message)) }
  const again = partRun === 2; partRun = 0; busy(); if (again && st.mode === "part") return buildPart(); return ok;
}
function partFacts() { const i = built.info, d = density(st.part.material), kg = d && i.volume * d / 1e6; facts([[i.size.map(v => num(v, 1)).join(" × "), "size, mm"], [num(i.volume / 1e3, i.volume < 1e4 ? 2 : 1) + " cm³", "volume"], [kg ? (kg < 1 ? num(kg * 1e3, 0) + " g" : num(kg, 2) + " kg") : "–", kg ? "mass" : "mass, needs a material"], [built.check.wall ? num(built.check.wall, 1) + " mm" : "–", "thinnest wall found"], [num(100 - 100 * i.volume / (i.size[0] * i.size[1] * i.size[2]), 0) + " %", "cut away from a block"]]) }
async function partSheet() { if (!built) return; if (!built.views) { busy("Drawing the views"); try { built.views = await kernel("views") } catch (e) { $("sheet").innerHTML = `<p>${esc(e.message)}</p>`; busy(); return } busy() } if (st.mode === "part") $("sheet").innerHTML = partDrawing(st.part, built.views, built.info, built.holes) }
const facts = a => $("facts").innerHTML = a.map(([v, l]) => `<div><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join("");

/* shop check */
const PICK = { material: ["Aluminium 6082-T6", "Aluminium 6061-T6", "Steel S355", "Stainless steel 316", "Brass", "POM", "PLA", "PETG", "Nylon PA12"], tolerance: ["ISO 2768-f", "ISO 2768-m", "ISO 2768-c"], finish: ["Ra 0.8", "Ra 1.6", "Ra 3.2", "Ra 6.3", "As printed"] };
function checks(items, title) {
  const miss = items.filter(i => i.level === "missing").length, bad = items.filter(i => i.level === "bad").length, warn = items.length - miss - bad, say = [miss && `${miss} missing`, bad && `${bad} to fix`, warn && `${warn} to consider`].filter(Boolean).join(", ");
  $("checks").innerHTML = `<h2>${title}</h2><p class="score">${say ? say[0].toUpperCase() + say.slice(1) : st.mode === "part" ? "Nothing missing. Ready to ask for a quote." : "Nothing stands out."}</p>` + items.map((c, i) => {
    let set = ""; if (c.fix) { const [k, f] = c.fix.split(":"); set = `<div class="set">` + (k === "thread" ? `<input type="number" id="fix-${i}" data-fix="${k}:${f}" min="1" step="1" placeholder="Depth in mm" aria-label="Thread depth in mm">` : `<select id="fix-${i}" data-fix="${esc(c.fix)}" aria-label="${esc(c.title)}"><option value="">Choose</option>${(k === "fit" ? ["clearance", "H7"] : PICK[k]).map(o => `<option value="${o}">${o === "H7" ? "Precise fit, H7" : o === "clearance" ? "Clearance" : o}</option>`).join("")}</select>`) + `</div>` }
    return `<div class="ck ${c.level}"><b>${esc(c.title)}</b><p>${esc(c.text)}</p>${set}${c.p ? `<button type="button" class="show" data-p="${c.p.map(v => +v.toFixed(3)).join()}">Show where</button>` : ""}</div>` }).join("");
}
$("checks").addEventListener("change", async e => {
  const x = e.target.dataset.fix; if (!x || !e.target.value) return; const [k, f] = x.split(":");
  if (k === "fit") st.part.features[f].fit = e.target.value; else if (k === "thread") st.part.features[f].thread_depth = +e.target.value; else st.part[k] = e.target.value;
  commit(); controls(); const r = await kernel("recheck", { spec: copy(st.part) }).catch(() => null); if (!r || !built) return refresh(); built.check = r.check; built.holes = r.holes; partFacts(); checks(r.check.items, "Shop check"); if (sheetOn) partSheet();
});
$("checks").addEventListener("click", e => { const p = e.target.dataset.p; if (p) { showSheet(false); view.show(p.split(",").map(Number)); $("stage").scrollIntoView({ block: "nearest" }) } });

/* controls */
const field = (id, [l, u, a, b, s], v) => `<div class="fl"><label for="${id}">${esc(l)}${u ? ` <small>${esc(u)}</small>` : ""}</label><input type="number" id="${id}" data-k="${id}" value="${v}" step="any"><input type="range" data-k="${id}" min="${Math.min(a, v)}" max="${Math.max(b, v)}" step="${s}" value="${v}" aria-label="${esc(l)}"></div>`;
const choose = (id, l, list, v) => `<div class="fl w"><label for="${id}">${esc(l)}</label><select id="${id}" data-k="${id}">${list.map(([k, t]) => `<option value="${esc(k)}"${String(k) === String(v) ? " selected" : ""}>${esc(t)}</option>`).join("")}</select></div>`;
const FOILS = [...Object.keys(AIRFOILS).map(k => [k, k.replace("_", "-")]), ...["NACA 0012", "NACA 0015", "NACA 0018", "NACA 2412", "NACA 4412", "NACA 4415", "NACA 4418", "NACA 4424", "NACA 6412"].map(k => [k, k])];
const foils = v => FOILS.some(f => f[0] === v) ? FOILS : [...FOILS, [v, v]];
const hist = `<div class="row" style="margin:0 0 12px"><button type="button" id="undo">Undo</button><button type="button" id="redo">Redo</button><button type="button" id="reset">Start again</button></div>`;
function controls() {
  const b = st.blade, F = st.floater, G = (o, S, ks) => ks.map(k => field(k, S[k], o[k])).join(""); let h = hist;
  if (st.mode === "blade") {
    h += `<div class="pick" role="group" aria-label="How to shape the blade">${[["quick", "Sliders"], ["theory", "Design theory"], ["table", "Station table"]].map(([k, t]) => `<button type="button" data-shape="${k}" aria-pressed="${b.shape === k}">${t}</button>`).join("")}</div>`;
    if (b.shape === "table") h += `<h2>Stations</h2><table><thead><tr><th>Radius</th><th>Chord</th><th>Twist</th><th>Airfoil</th><th></th></tr></thead><tbody>${b.table.map((s, i) => `<tr>${["r", "c", "t"].map((k, j) => `<td><input type="number" step="any" data-row="${i}" data-c="${k}" value="${s[k]}" aria-label="${["Radius", "Chord", "Twist"][j]} of station ${i + 1}"></td>`).join("")}<td><select data-row="${i}" data-c="af" aria-label="Airfoil of station ${i + 1}">${[["round", "Round"], ...foils(s.af)].map(([k, t]) => `<option value="${k}"${(s.th >= 99.5 ? "round" : s.af) === k ? " selected" : ""}>${t}${s.th && s.th < 99.5 && k === s.af ? `, ${s.th} %` : ""}</option>`).join("")}</select></td><td><button type="button" data-del="${i}" aria-label="Remove station ${i + 1}">×</button></td></tr>`).join("")}</tbody></table><div class="row"><button type="button" id="add-row">Add station</button><button type="button" id="nrel">Load NREL 5 MW</button></div><h2>Rotor</h2>${G(b, BLADE_FIELDS, ["axis", "prebend", "sweep"])}`;
    else h += `<h2>Rotor</h2>${G(b, BLADE_FIELDS, ["R", "hub"])}<h2>Root</h2>${G(b, BLADE_FIELDS, ["D", "cyl"])}<h2>Chord</h2>${G(b, BLADE_FIELDS, b.shape === "theory" ? ["cm", "rm"] : ["cm", "rm", "ct", "taper"])}` + (b.shape === "theory" ? `<h2>Design point</h2>${G(b, BLADE_FIELDS, ["tsr", "cl", "aoa"])}` : "") + `<h2>Twist</h2>${G(b, BLADE_FIELDS, b.shape === "theory" ? ["tw"] : ["tw", "tt", "twp"])}<h2>Airfoils</h2>${choose("rootAf", "Near the root", foils(b.rootAf), b.rootAf)}${choose("tipAf", "Outer blade", foils(b.tipAf), b.tipAf)}<h2>Shape along the span</h2>${G(b, BLADE_FIELDS, ["axis", "prebend", "sweep"])}`;
    h += choose("B", "Number of blades", [1, 2, 3, 4, 5].map(i => [i, i]), b.B);
  } else if (st.mode === "floater") h += `<h2>Columns</h2>${G(F, FLOATER_FIELDS, ["n", "gap", "draft", "d", "db", "hb", "top"])}<h2>Centre column and braces</h2>${G(F, FLOATER_FIELDS, ["dm", "topm", "brace"])}<h2>Masses</h2>${G(F, FLOATER_FIELDS, ["steel", "cg", "turbine", "tcg", "pull", "hubh"])}`;
  else {
    h += `<div class="pick" role="group" aria-label="Start from">${PARTS.map((p, i) => `<button type="button" data-part="${i}" aria-pressed="${p.name === st.part.name}">${p.name}</button>`).join("")}</div><h2>${esc(st.part.name || "Part")}</h2>` + (st.part.params || []).map((p, i) => field("p" + i, [p.label || p.name, "mm", p.min ?? 0, p.max ?? p.value * 3, p.step || 1], p.value).replace(/ <small>mm<\/small>/, /teeth|bolts|number|count|angle|twist/i.test(p.label) ? "" : " <small>mm</small>")).join("");
    h += `<h2>Specification</h2>` + ["material", "tolerance", "finish"].map(k => choose(k, { material: "Material", tolerance: "General tolerance", finish: "Surface finish" }[k], [["", "Not stated"], ...[...new Set([...PICK[k], st.part[k]].filter(Boolean))].map(o => [o, o])], st.part[k] || "")).join("") + choose("process", "Made by", [["CNC machining", "CNC machining"], ["3D printing", "3D printing"]], st.part.process || "CNC machining");
    h += `<h2>Steps</h2><ol style="margin:0;padding-left:22px;font-size:15px">${st.part.features.map(f => `<li>${esc(f.name || f.op)} <small style="color:var(--mut)">${esc(f.op)}</small></li>`).join("")}</ol>`;
  }
  $("controls").innerHTML = h; undoState();
}
function setValue(k, raw) {
  const o = st[st.mode];
  if (st.mode === "part") { if (/^p\d+$/.test(k)) { const v = parseFloat(raw); if (!Number.isFinite(v)) return false; o.params[+k.slice(1)].value = v } else o[k] = raw || null; return true }
  if (k === "rootAf" || k === "tipAf") o[k] = raw; else { const v = parseFloat(raw); if (!Number.isFinite(v)) return false; o[k] = k === "n" || k === "B" ? Math.round(v) : v } return true;
}
$("controls").addEventListener("input", e => {
  const t = e.target, k = t.dataset.k;
  if (t.dataset.row) { const s = st.blade.table[t.dataset.row], c = t.dataset.c; if (c === "af") { if (t.value === "round") s.th = 100; else { s.af = t.value; s.th = null } } else { const v = parseFloat(t.value); if (!Number.isFinite(v)) return; s[c] = v } return refresh() }
  if (!k || !setValue(k, t.value)) return; for (const o of $("controls").querySelectorAll(`[data-k="${k}"]`)) if (o !== t) o.value = t.value; refresh();
});
$("controls").addEventListener("change", commit);
$("controls").addEventListener("click", e => {
  const t = e.target.closest("button"); if (!t) return; const d = t.dataset;
  if (t.id === "undo") return jump(past, future); if (t.id === "redo") return jump(future, past);
  if (t.id === "reset") { const f = fresh(); st[st.mode] = f[st.mode] }
  else if (d.shape) { if (d.shape === "table" && st.blade.shape !== "table") { try { st.blade.table = stations(st.blade).map(s => ({ r: +s.r.toFixed(3), c: +s.c.toFixed(4), t: +s.t.toFixed(2), th: +s.th.toFixed(1), af: s.mix > .5 ? s.af2 : s.af })) } catch (x) { return fail(cap(x.message)) } } st.blade.shape = d.shape }
  else if (d.del) st.blade.table.splice(d.del, 1);
  else if (t.id === "add-row") { const T = st.blade.table.sort((a, b) => a.r - b.r); if (T.length > 1) { let k = 1; for (let i = 1; i < T.length; i++) if (T[i].r - T[i - 1].r > T[k].r - T[k - 1].r) k = i; const a = T[k - 1], b = T[k], m = q => +((a[q] + b[q]) / 2).toFixed(3); T.splice(k, 0, { r: m("r"), c: m("c"), t: m("t"), th: a.th && b.th ? m("th") : null, af: a.af }) } }
  else if (t.id === "nrel") st.blade = { ...copy(BLADE), shape: "table" };
  else if (d.part) { const { material, tolerance, finish } = st.part; st.part = copy(PARTS[d.part]); Object.assign(st.part, { material, tolerance, finish }) }
  else return; commit(); controls(); refresh();
});

/* views */
function showSheet(on) { sheetOn = on; $("sheet").hidden = !on; $("view").style.visibility = on ? "hidden" : ""; $("tools").hidden = $("mark").hidden = on; $("v-3d").setAttribute("aria-pressed", !on); $("v-sheet").setAttribute("aria-pressed", on); if (on) { $("sheet").innerHTML = ""; st.mode === "part" ? partSheet() : refresh() } }
$("v-3d").onclick = () => showSheet(false); $("v-sheet").onclick = () => showSheet(true); $("t-fit").onclick = () => view.fit();
$("t-extra").onclick = () => { if (st.mode === "blade") st.whole = !st.whole; else st.turbine = !st.turbine; extra(); commit(); refresh() };
const extra = () => { const t = $("t-extra"); t.hidden = st.mode === "part"; t.textContent = st.mode === "blade" ? "Whole rotor" : "With turbine"; t.setAttribute("aria-pressed", st.mode === "blade" ? st.whole : st.turbine) };
const LIMITS = { blade: `Outer shape only: no spar, shell thickness or load calculation yet. NREL 5 MW data: Jonkman et al. (2009); airfoil shapes from WISDEM (Apache 2.0).`, floater: `First concept numbers for calm water. The turbine is drawn to match the hub height. Starting values: OC4 semi-submersible, Robertson et al. (2014). Heave period uses the added mass of thin discs. For motion in waves use the <a href="/floating-platform.html">CiMNor platform tool</a>.`, part: `The shop check uses workshop rules of thumb. It does not calculate strength. Have an engineer check a part before it carries load.` };
function all() {
  document.querySelectorAll("nav button").forEach(b => b.setAttribute("aria-selected", b.dataset.mode === st.mode)); extra(); controls(); if (st.mode === "part") { $("facts").innerHTML = "<div><b>…</b><span>building</span></div>"; $("checks").innerHTML = ""; built = null; view.empty() }
  $("limits").innerHTML = LIMITS[st.mode]; files(); fail(); if (sheetOn) showSheet(st.mode !== "part"); refresh();
}
document.querySelector("nav").onclick = e => { const m = e.target.dataset.mode; if (!m || m === st.mode) return; st.mode = m; $("saved").textContent = ""; commit(); all() };

/* saving */
function files() {
  const wind = st.mode !== "part"; $("files").innerHTML = (wind ? `<select id="scale" aria-label="Scale of the saved model" style="min-height:44px;border:1px solid #b9cad6;border-radius:8px;padding:0 8px">${[1, 20, 50, 100, 200, 500].map(s => `<option value="${s}"${st[st.mode].scale == s ? " selected" : ""}>${s === 1 ? "Full size" : "Scale 1:" + s}</option>`).join("")}</select>` : "") + `<button type="button" class="main" data-f="step">STEP</button><button type="button" data-f="stl">STL</button><button type="button" data-f="pdf">Drawing, PDF</button>${st.mode === "blade" ? `<button type="button" data-f="csv">Stations, CSV</button>` : ""}`;
}
$("files").addEventListener("change", e => { if (e.target.id === "scale") { st[st.mode].scale = +e.target.value; commit() } });
$("files").addEventListener("click", async e => {
  const f = e.target.dataset.f; if (!f) return; const m = st.mode, o = $("saved"), base = "CiMCAD-" + (m === "part" ? (st.part.name || "part").replace(/[^\w-]+/g, "-") : m); o.textContent = "Preparing the file"; e.target.disabled = true;
  try {
    let d;
    if (f === "csv") d = new Blob(["radius_m,chord_m,twist_deg,thickness_percent,airfoil\n" + stations(st.blade).map(s => [s.r, s.c, s.t].map(v => +v.toFixed(4)).concat(s.th == null ? "" : +(+s.th).toFixed(2), s.th >= 99.5 ? "circle" : s.mix > 0 && s.mix < 1 ? `${s.af}+${s.af2}` : s.mix === 1 ? s.af2 : s.af).join()).join("\n") + "\n"], { type: "text/csv" });
    else if (f === "pdf") { const was = sheetOn; if (m === "part") await partSheet(); else { sheetOn = true; refresh(); sheetOn = was } d = await pdf($("sheet").querySelector("svg")) }
    else if (f === "stl" && m === "blade") { d = view.bladeSTL(st.blade); if (!d) throw Error("The STL file needs WebGL") }
    else { if (m === "part" && !built && !await buildPart()) throw Error("Fix the shape first"); busy(f === "step" ? "Making the STEP file" : "Making the STL file"); d = await (m === "part" ? kernel(f, { name: st.part.name }) : kernel("wind", { spec: { ...copy(st[m]), kind: m }, name: f }, 90000)) }
    const filename = `${base}${m !== "part" && f !== "pdf" && f !== "csv" && st[m].scale > 1 ? "-1to" + st[m].scale : ""}.${f}`;
    { const a = document.createElement("a"); a.href = URL.createObjectURL(d); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4) }
    o.textContent = `${filename}, ${num(d.size / 1024 ** 2, 1)} MB${f === "stl" ? ", in millimetres" : ""}`;
  } catch (x) { o.textContent = cap(x.message || "The file could not be made") } busy(); e.target.disabled = false;
});
// One A4 page holding the drawing as a sharp picture
async function pdf(svg) {
  const img = new Image(), w = 2970, h = 2100, u = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg).replace("<svg ", `<svg width="${w}" height="${h}" `)], { type: "image/svg+xml" })); await new Promise((a, b) => { img.onload = a; img.onerror = () => b(Error("The drawing could not be saved")); img.src = u });
  const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h); URL.revokeObjectURL(u);
  const j = new Uint8Array(await (await new Promise(r => c.toBlob(r, "image/jpeg", .92))).arrayBuffer()), enc = new TextEncoder(), parts = [], at = []; let n = 0; const put = x => { const b = typeof x === "string" ? enc.encode(x) : x; parts.push(b); n += b.length }, obj = (i, s) => { at[i] = n; put(`${i} 0 obj\n${s}`) };
  const page = "q 841.89 0 0 595.28 0 0 cm /I Do Q"; put("%PDF-1.4\n"); obj(1, "<</Type/Catalog/Pages 2 0 R>>\nendobj\n"); obj(2, "<</Type/Pages/Kids[3 0 R]/Count 1>>\nendobj\n"); obj(3, "<</Type/Page/Parent 2 0 R/MediaBox[0 0 841.89 595.28]/Resources<</XObject<</I 5 0 R>>>>/Contents 4 0 R>>\nendobj\n"); obj(4, `<</Length ${page.length}>>stream\n${page}\nendstream\nendobj\n`); obj(5, `<</Type/XObject/Subtype/Image/Width ${w}/Height ${h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${j.length}>>stream\n`); put(j); put("\nendstream\nendobj\n");
  const x = n; put(`xref\n0 6\n0000000000 65535 f \n${at.slice(1).map(o => String(o).padStart(10, "0") + " 00000 n \n").join("")}trailer<</Size 6/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`); return new Blob(parts, { type: "application/pdf" });
}

/* start */
function start() { let s = null; try { s = JSON.parse(localStorage.getItem(KEY)) } catch {} if (valid(s)) st = { ...fresh(), ...s }; last = JSON.stringify(st); all() }
start();
