// Runs the geometry kernel away from the page, so that the page stays responsive.
import init from "./vendor/replicad_single.js";
import { build, measure, R } from "./kernel.js";
import { check } from "./checks.js";
import { buildBlade, buildFloater } from "./wind.js";
let ready, last;
const load = async () => {
  const r = await fetch(new URL("./vendor/replicad_single.wasm", import.meta.url)); if (!r.ok) throw Error("the geometry kernel did not load");
  const total = 22942327, rd = r.body.getReader(), buf = []; let got = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; buf.push(value); got += value.length; postMessage({ progress: Math.min(1, got / total) }) }
  const bin = new Uint8Array(got); let o = 0; for (const b of buf) { bin.set(b, o); o += b.length }
  R.setOC(await init({ wasmBinary: bin }));
};
const view = name => { const p = R.drawProjection(last.shape, name), b = p.visible.boundingBox.bounds; return { visible: p.visible.toSVGPaths().flat(), hidden: p.hidden.toSVGPaths().flat(), b } };
// The checks use a coarser copy of the surface, kept for the next check of the same shape
const coarse = info => last.coarse ||= last.shape.clone().mesh({ tolerance: Math.max(...info.size) / 400, angularTolerance: .5 });
const TAG = "ABCDEFGHJKLMNPQRSTUVWXYZ";
onmessage = async ({ data: { id, type, spec, name } }) => {
  try {
    await (ready ||= load()); let res;
    if (type === "build") {
      const b = build(spec); b.holes.forEach((h, i) => h.tag = TAG[i] || "H" + i);
      last = b; const info = measure(b.shape), size = Math.max(...info.size), mesh = b.shape.mesh({ tolerance: Math.max(.01, size / 1500), angularTolerance: .3 }), ed = b.shape.meshEdges({ tolerance: Math.max(.01, size / 1500), angularTolerance: .2 });
      last = b; res = { info, holes: b.holes, vars: b.vars, notes: b.notes, check: check(spec, b.holes, coarse(info), info, b.notes), mesh: { v: new Float32Array(mesh.vertices), n: new Float32Array(mesh.normals), t: new Uint32Array(mesh.triangles) }, lines: new Float32Array(ed.lines) };
    } else if (type === "recheck") {
      const info = measure(last.shape); res = { check: check(spec, last.holes = last.holes.map(h => ({ ...h, fit: spec.features[h.feature]?.fit || null, threadDepth: h.thread && spec.features[h.feature]?.thread_depth != null ? +spec.features[h.feature].thread_depth : null })), coarse(info), info, last.notes), holes: last.holes };
    } else if (type === "views") res = { front: view("front"), top: view("top"), left: view("right") };
    else if (type === "wind") {
      const k = 1 / (spec.scale || 1); let b = spec.kind === "blade" ? buildBlade(R, spec) : buildFloater(R, spec); if (k !== 1) b = b.scale(k);
      res = name === "stl" ? b.blobSTL({ tolerance: b.boundingBox.width / 4000, angularTolerance: .2, binary: true }) : R.exportSTEP([{ shape: b, name: "CiMCAD " + spec.kind }], { unit: "MM", modelUnit: "MM" });
    } else if (type === "step") res = R.exportSTEP([{ shape: last.shape.clone(), name: name || "part" }], { unit: "MM", modelUnit: "MM" });
    else if (type === "stl") res = last.shape.blobSTL({ tolerance: .02, angularTolerance: .1, binary: true });
    postMessage({ id, res });
  } catch (e) { postMessage({ id, error: typeof e === "object" && e?.message ? e.message : "the geometry kernel could not build this shape" }) }
};
