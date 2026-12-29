/* Runs the calculation beside the page. Messages in: {id, plan, c}. Out: {kind: 'maps' | 'progress' | 'ready' | 'error'} */
importScripts('utci.js', 'wind.js', 'heat.js', 'street.js');
let job = null, W = null, key = '', base = null, baseKey = '';
const files = {}, tick = () => new Promise(r => { const m = new MessageChannel(); m.port1.onmessage = r; m.port2.postMessage(0); });
async function still(from, sc0) {                            // settled wind of the empty street, calculated beforehand
  if (!files[from]) { const r = await fetch((self.BASE || '') + `wind-${from}.json`); if (!r.ok) throw new Error('The wind file did not load.'); files[from] = new Int16Array(Uint8Array.from(atob((await r.json())[0].int16), c => c.charCodeAt(0)).buffer); }
  const a = files[from], w = newWind(sc0, { wind: 3, from }), N = w.N; ['u', 'v', 'w', 'p', 'k'].forEach((k, i) => { for (let q = 0; q < N; q++) w[k][q] = a[i * N + q] / 1000; });
  for (let q = 0; q < N; q++) w.nut[q] = 0.548 * w.len[q] * Math.sqrt(w.k[q]); w.mask(); w.bounds(); w.edges(); return w;
}
const sum = d => { const o = { walls: d.walls }; for (const h of HOURS) o[h] = { Ta: d[h].Ta, sun: d[h].sun, feel: d[h].feel, mrt: d[h].mrt, dT: d[h].dT, Ts: d[h].Ts, Tw: d[h].Tw, score: score(d[h]) }; return o; };
const zone = (m, sc) => { let s = 0, n = 0; for (let q = 0; q < m.length; q++) if (inZone(q) && !sc.H[q]) { s += m[q]; n++; } return s / n; };
/* neutral wind: the pattern is the same at every speed, so it is calculated at 3 m/s and scaled */
function scaled(w, f) { const o = Object.create(w); if (f === 1) return o; for (const k of ['u', 'v', 'w', 'nut']) o[k] = w[k].map(x => x * f); o.k = w.k.map(x => x * f * f); return o; }
async function run(j) {
  const f = j.c.wind / 3, bare = scene(emptyPlan()), dead = () => job !== j;
  const bk = JSON.stringify(j.c);
  if (baseKey !== bk) { const w = scaled(await still(j.c.from, bare), f), m = windMap(w, bare); base = { days: sum(dayOf(bare, j.c, w, m)), wind: m, lines: streamlines(w, bare) }; baseKey = bk; if (dead()) return; }
  const p = j.plan, sc = scene(p), empty = !(p.trees.length + p.sail.length + p.grass.length + p.water.length + p.roofs.length + p.gone.length);
  if (empty) { postMessage({ kind: 'ready', id: j.id, now: base, base }); return; }
  const wk = JSON.stringify([p.trees, p.gone, p.trees.length ? p.young : 0, j.c.from]);
  let steps = 0;
  if (!p.trees.length && !p.gone.length) { W = await still(j.c.from, bare); key = wk; }
  else if (key !== wk) {
    const old = W && W.key.endsWith('|' + j.c.from) ? W : await still(j.c.from, bare);
    W = newWind(sc, { wind: 3, from: j.c.from }, old); key = ''; steps = 420;
  }
  if (dead()) return;
  if (steps) {
    const w = scaled(W, f), m = windMap(w, sc); postMessage({ kind: 'maps', id: j.id, now: { days: sum(dayOf(sc, j.c, w, m)), wind: m, lines: streamlines(w, sc) }, base }); await tick(); if (dead()) return;
    let last = 0, calm = 0;
    for (let i = 1; i <= steps; i++) { W.step(); if (i % 5 === 0) { await tick(); if (dead()) return; }
      if (i % 20 === 0) { const z = zone(windMap(W, sc), sc); calm = Math.abs(z - last) < 0.006 ? calm + 1 : 0; last = z; postMessage({ kind: 'progress', id: j.id, part: i / steps }); if (calm >= 4 && i > 160) break; } }
    key = wk;
  }
  const w = scaled(W, f), m = windMap(w, sc); if (dead()) return;
  postMessage({ kind: 'ready', id: j.id, now: { days: sum(dayOf(sc, j.c, w, m)), wind: m, lines: streamlines(w, sc) }, base });
}
let busy = false;
onmessage = async e => { job = e.data; if (busy) return; busy = true; let d; while (d !== job) { d = job; try { await run(d); } catch (x) { key = ''; postMessage({ kind: 'error', id: d.id, text: String(x.message || x) }); } } busy = false; };
