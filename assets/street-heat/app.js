{
const $ = i => document.getElementById(i), T = THREE, eur = v => '€' + v.toLocaleString('en-GB'), deg = v => v.toFixed(1).replace('-', '−') + ' °C';
const TOOLS = [['look', 'Read values', 'at one point'], ['tree', 'Tree', eur(COST.tree)], ['sail', 'Shade sail', eur(COST.sail)], ['grass', 'Grass', eur(COST.grass)], ['water', 'Water', eur(COST.water)], ['roof', 'Light roof', '€2,500 each'], ['gap', 'Remove block', 'no price']];
const HINT = { look: 'Tap the ground to read the calculated values there.', tree: 'Tap the ground to place a tree, or tap a tree to remove it.', sail: 'Tap the street to place a 4 by 4 metre fabric sail at 4 metres height.', grass: 'Tap the street to replace 4 by 4 metres with watered grass.', water: 'Tap the street to add a shallow basin, 4 by 4 metres.', roof: 'Tap a building to give its roof a light coating.', gap: 'Tap a building to remove it. Tap the empty plot to restore it.' };
$('tools').innerHTML = TOOLS.map(([k, a, b]) => `<button type="button" id="t-${k}" aria-pressed="false">${a}<span>${b}</span></button>`).join('');
let plan = emptyPlan(), past = [], tool = 'tree', data = null, state = 'wait', part = 0, id = 0, spot = null, playing = 0, sent = 0;
let tone = '';

/* ---- colours ---- */
const RAMP = { heat: [[0, 43, 91, 168], [.25, 87, 172, 196], [.45, 246, 226, 140], [.65, 240, 140, 60], [.85, 200, 40, 40], [1, 110, 10, 60]], cool: [[0, 20, 70, 160], [.3, 90, 170, 215], [.5, 246, 243, 232], [.7, 235, 150, 90], [1, 175, 30, 35]], wind: [[0, 43, 91, 168], [.25, 87, 172, 196], [.5, 246, 226, 140], [.75, 240, 140, 60], [1, 190, 35, 45]], speed: [[0, 30, 65, 130], [.25, 50, 135, 165], [.5, 210, 180, 60], [.75, 215, 105, 30], [1, 160, 20, 35]] };
const rgb = (r, t) => { t = Math.max(0, Math.min(1, t)); let i = 1; while (i < r.length - 1 && t > r[i][0]) i++; const a = r[i - 1], b = r[i], f = (t - a[0]) / (b[0] - a[0]); return [1, 2, 3].map(k => a[k] + f * (b[k] - a[k])); };
const LAYER = { feel: ['heat', 26, 50, 2, 'Feels like (UTCI), °C'], diff: ['cool', -8, 8, 1, 'Change in feels like, °C'], Ts: ['heat', 20, 68, 4, 'Surface temperature, °C'], wind: ['wind', 0, 4, .5, 'Wind speed, m/s'] };
/* colour of a value: flat bands, as in a contour plot */
const band = (S, v) => Math.max(0, Math.min((S[2] - S[1]) / S[3] - 1, Math.floor((v - S[1]) / S[3]))), tint = (S, v) => rgb(RAMP[S[0]], (band(S, v) + .5) * S[3] / (S[2] - S[1]));

/* ---- 3D ---- */
let gl; try { gl = new T.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { $('load').textContent = 'This browser cannot show 3D.'; }
const world = new T.Scene(), cam = new T.PerspectiveCamera(38, 1, 1, 900), sunL = new T.DirectionalLight(0xffffff, 1.0), sky = new T.HemisphereLight(0xffffff, 0xc9ced4, .75);
world.add(sunL, sunL.target, sky); sunL.castShadow = true; sunL.shadow.mapSize.set(2048, 2048); Object.assign(sunL.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 10, far: 330 }); sunL.shadow.bias = -.0006; sunL.shadow.normalBias = .15;
const V = (x, y, z) => new T.Vector3(x - NX / 2, z, NY / 2 - y), view = { a: -0.3, e: innerWidth < 700 ? 1.1 : 1.02, d: innerWidth < 700 ? 114 : 130, x: 0, z: 0 }, HOME = { ...view };
const lam = (c, o) => new T.MeshLambertMaterial({ color: c, ...o });
const cv = document.createElement('canvas'), PX = 10; cv.width = NX * PX; cv.height = NY * PX; const cx = cv.getContext('2d'), tex = new T.CanvasTexture(cv); tex.anisotropy = 8;
const flat = new T.MeshBasicMaterial({ map: tex }), lit = new T.MeshLambertMaterial({ map: tex }), ground = new T.Mesh(new T.PlaneGeometry(NX, NY), lit); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; world.add(ground);
const slab = new T.Mesh(new T.BoxGeometry(NX, .8, NY), lam(0xb4bcc4)); slab.position.y = -.46; world.add(slab);
const clay = lam(0xe4e7ea), edgeM = new T.LineBasicMaterial({ color: 0x5a6672 }), roofs = [], blocks = BLOCKS.map((b, i) => {
  const w = b[1] - b[0], d = b[3] - b[2], h = b[4], r = lam(0xd3d8dc), geo = new T.BoxGeometry(w, h, d), m = new T.Mesh(geo, [clay, clay, r, clay, clay, clay]), g = new T.Group(); m.castShadow = m.receiveShadow = true; m.userData.block = i;
  const e = new T.LineSegments(new T.EdgesGeometry(geo), edgeM); e.raycast = () => {}; g.add(m, e); g.position.copy(V((b[0] + b[1]) / 2, (b[2] + b[3]) / 2, h / 2)); world.add(g); roofs.push(r); return g; });
/* scale in metres along two sides of the model */
const inkL = new T.LineBasicMaterial({ color: 0x3b4854 });
function word(t, x, y) { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'); g.font = '600 40px Arial'; g.fillStyle = '#3b4854'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 64, 32); const s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), depthWrite: false })); s.scale.set(7, 3.5, 1); s.position.copy(V(x, y, 0)); world.add(s); }
{ const p = [], L = (a, b, c, d) => p.push(V(a, b, .02), V(c, d, .02)); L(0, -1.5, 80, -1.5); L(NX + 1.5, 0, NX + 1.5, 40); for (let x = 0; x <= 80; x += 10) L(x, -1.5, x, x % 20 ? -2.3 : -3); for (let y = 0; y <= 40; y += 10) L(NX + 1.5, y, NX + (y % 20 ? 2.3 : 3), y); world.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(p), inkL)); for (const x of [0, 20, 40, 60, 80]) word(x === 80 ? '80 m' : '' + x, x, -5); for (const y of [20, 40]) word(y === 40 ? '40 m' : '' + y, NX + 6, y); }
const things = new T.Group(); world.add(things);
const leafG = new T.SphereGeometry(1, 28, 18), trunkG = new T.CylinderGeometry(.14, .18, 1, 10), leafM = lam(0x7f9a83, { transparent: true, opacity: .82 }), bark = lam(0x6f757a), cloth = lam(0xf7f8f9, { side: T.DoubleSide }), post = lam(0x6f7a84);
const boxG = new T.BoxGeometry(1, 1, 1);
const pin = new T.Group(), pm = new T.MeshBasicMaterial({ color: 0x111820 }), ph = new T.Mesh(new T.SphereGeometry(.55, 16, 12), pm), ps = new T.Mesh(new T.CylinderGeometry(.07, .07, 5, 6), pm); ph.position.y = 5.1; ps.position.y = 2.5; pin.add(ph, ps); pin.visible = false; world.add(pin);
/* walls coloured by their calculated temperature */
let wallMesh = null, corner = null, wallsOf = null;
function walls(show, S, h) {
  if (!show) { if (wallMesh) wallMesh.visible = false; return; }
  const W = data.now.days.walls, n = W.length / 6;
  if (wallsOf !== W) { if (wallMesh) { world.remove(wallMesh); wallMesh.geometry.dispose(); } wallsOf = W; const P = new Float32Array(n * 12), I = [], ids = new Map(); corner = new Int32Array(n * 4);
    for (let i = 0; i < n; i++) { const [x, y, z, a, b, A] = W.subarray(i * 6, i * 6 + 6), X = x + a * .03, Y = y + b * .03;
      [[-.5, -1], [.5, -1], [.5, 1], [-.5, 1]].forEach(([s, t], k) => { const px = X + (b ? s : 0), py = Y + (a ? s : 0), pz = z + t * A / 2, v = V(px, py, pz), key = [Math.round(px * 10), Math.round(py * 10), Math.round(pz), a, b].join(); if (!ids.has(key)) ids.set(key, ids.size); corner[i * 4 + k] = ids.get(key); P.set([v.x, v.y, v.z], (i * 4 + k) * 3); }); const o = i * 4; I.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    corner.count = ids.size; const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 12), 3)); g.setIndex(I); wallMesh = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })); wallMesh.raycast = () => {}; world.add(wallMesh); }
  wallMesh.visible = true; const t = data.now.days[h].Tw, sum = new Float32Array(corner.count), num = new Float32Array(corner.count), C = wallMesh.geometry.attributes.color;
  for (let i = 0; i < n * 4; i++) { sum[corner[i]] += t[i >> 2]; num[corner[i]]++; } for (let i = 0; i < n * 4; i++) { const c = rgb(RAMP[S[0]], (sum[corner[i]] / num[corner[i]] - S[1]) / (S[2] - S[1])); C.setXYZ(i, c[0] / 255, c[1] / 255, c[2] / 255); } C.needsUpdate = true;
}
/* lines along the calculated wind, coloured by speed */
let tubes = null, tubesOf = null;
function flow(show, S) {
  if (tubes) tubes.visible = show; if (!show || tubesOf === data.now.lines) return; if (tubes) { world.remove(tubes); tubes.geometry.dispose(); } tubesOf = data.now.lines;
  const P = [], C = [], N = [], I = [], K = 5; for (const l of tubesOf) { const n = l.length / 4, base = P.length / 3;
    for (let i = 0; i < n; i++) { const p = V(l[i * 4], l[i * 4 + 1], l[i * 4 + 2]), a = Math.max(0, i - 1) * 4, b = Math.min(n - 1, i + 1) * 4, d = V(l[b], l[b + 1], l[b + 2]).sub(V(l[a], l[a + 1], l[a + 2])).normalize(), u = new T.Vector3(-d.z, 0, d.x).normalize(), v = d.clone().cross(u), c = rgb(RAMP.speed, l[i * 4 + 3] / S[2]);
      for (let k = 0; k < K; k++) { const q = k / K * 6.2832, x = Math.cos(q), y = Math.sin(q), m = u.clone().multiplyScalar(x).addScaledVector(v, y); N.push(m.x, m.y, m.z); P.push(p.x + m.x * .1, p.y + m.y * .1, p.z + m.z * .1); C.push(c[0] / 255, c[1] / 255, c[2] / 255); if (i) { const o = base + i * K + k, e = base + i * K + (k + 1) % K; I.push(o, e, o - K, e, e - K, o - K); } } } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); tubes = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })); tubes.raycast = () => {}; world.add(tubes);
}
const xy = t => [t % 22 * 4, Math.floor(t / 22) * 4];
function build() {
  things.children.slice().forEach(c => things.remove(c));
  plan.trees.forEach((t, n) => { const q = treeOf(t, plan.young), g = new T.Group(), tr = new T.Mesh(trunkG, bark), mid = (q.base + q.top) / 2, hh = (q.top - q.base) / 2; tr.scale.set(plan.young ? .5 : 1, mid, plan.young ? .5 : 1); tr.position.y = mid / 2; tr.castShadow = true; g.add(tr);
    const m = new T.Mesh(leafG, leafM); m.scale.set(q.r, hh, q.r); m.position.y = mid; m.castShadow = true; g.add(m);
    g.position.copy(V(t[0], t[1], 0)); things.add(g); });
  plan.sail.forEach(t => { const [x, y] = xy(t), m = new T.Mesh(boxG, cloth); m.scale.set(3.9, .08, 3.9); m.position.copy(V(x + 2, y + 2, SAIL_Z)); m.castShadow = true; things.add(m); for (const [a, b] of [[.1, .1], [3.9, .1], [.1, 3.9], [3.9, 3.9]]) { const p = new T.Mesh(boxG, post); p.scale.set(.1, SAIL_Z, .1); p.position.copy(V(x + a, y + b, SAIL_Z / 2)); things.add(p); } });
  blocks.forEach((b, i) => { b.visible = !plan.gone.includes(i); });
}
function paint() {                                           // contour plot on the ground, temperatures on roofs and walls
  const L = $('layer').value, h = +$('hour').value, on = L !== 'none' && !!data, S = LAYER[L], n = NX * NY, sc = scene(plan);
  if (on) {
    const D = data.now.days[h], f = Float32Array.from(L === 'wind' ? data.now.wind : L === 'diff' ? D.feel.map((v, i) => v - data.base.days[h].feel[i]) : D[L]);
    for (let q = 0; q < n; q++) if (sc.H[q]) f[q] = NaN;
    for (let r = 0; r < 3; r++) { const g = f.slice(); for (let q = 0; q < n; q++) if (g[q] !== g[q]) { const x = q % NX; let s = 0, m = 0; for (const o of [x ? q - 1 : -1, x < NX - 1 ? q + 1 : -1, q - NX, q + NX]) if (o >= 0 && o < n && g[o] === g[o]) { s += g[o]; m++; } if (m) f[q] = s / m; } }      // the plot runs on under the building edges
    const W = cv.width, H = cv.height, im = cx.createImageData(W, H), B = new Int16Array(W * H), pal = Array.from({ length: Math.round((S[2] - S[1]) / S[3]) }, (_, i) => tint(S, S[1] + (i + .5) * S[3]));
    for (let j = 0; j < H; j++) { const y = Math.max(0, Math.min(NY - 1.001, (H - j - .5) / PX - .5)), y0 = Math.floor(y), b = y - y0; for (let i = 0; i < W; i++) { const x = Math.max(0, Math.min(NX - 1.001, (i + .5) / PX - .5)), x0 = Math.floor(x), a = x - x0, q = x0 + NX * y0, k = i + W * j; const v = (f[q] * (1 - a) + f[q + 1] * a) * (1 - b) + (f[q + NX] * (1 - a) + f[q + NX + 1] * a) * b; B[k] = v === v ? band(S, v) : -1; } }
    for (let k = 0; k < W * H; k++) { const b = B[k], c = b < 0 ? [225, 229, 233] : pal[b], e = b >= 0 && ((k % W && B[k - 1] !== b && B[k - 1] >= 0) || (k >= W && B[k - W] !== b && B[k - W] >= 0)) ? .72 : 1; im.data[4 * k] = c[0] * e; im.data[4 * k + 1] = c[1] * e; im.data[4 * k + 2] = c[2] * e; im.data[4 * k + 3] = 255; }
    cx.putImageData(im, 0, 0);
  } else { const c = ['#8b9197', '#d5d9dd', '#a9bda4', '#9dbccd']; for (let q = 0; q < n; q++) { cx.fillStyle = c[sc.ground[q]]; cx.fillRect(q % NX * PX, (NY - 1 - Math.floor(q / NX)) * PX, PX, PX); } }
  const R = (x, y, w, d) => [x * PX, (NY - y - d) * PX, w * PX, d * PX];
  cx.strokeStyle = '#1c2630'; cx.lineWidth = 1; cx.setLineDash([]); for (const y of ROAD) { cx.beginPath(); cx.moveTo(0, (NY - y) * PX); cx.lineTo(cv.width, (NY - y) * PX); cx.stroke(); }
  cx.font = '600 13px Arial'; cx.fillStyle = '#111820'; cx.lineWidth = 1.5; for (const [k, t] of [['grass', 'Grass'], ['water', 'Water']]) plan[k].forEach(v => { const r = R(...xy(v), 4, 4); cx.strokeRect(r[0] + 1, r[1] + 1, r[2] - 2, r[3] - 2); cx.fillText(t, r[0] + 3, r[1] + 13); });
  if (['sail', 'grass', 'water'].includes(tool)) { cx.strokeStyle = '#1c263055'; cx.lineWidth = 1; cx.beginPath(); for (let x = 0; x <= NX; x += 4) { cx.moveTo(x * PX, (NY - 36) * PX); cx.lineTo(x * PX, (NY - 20) * PX); } for (let y = 20; y <= 36; y += 4) { cx.moveTo(0, (NY - y) * PX); cx.lineTo(cv.width, (NY - y) * PX); } cx.stroke(); }
  tex.needsUpdate = true; ground.material = on ? flat : lit;
  BLOCKS.forEach((B, i) => { const r = roofs[i], q = Math.floor((B[0] + B[1]) / 2) + NX * Math.floor((B[2] + B[3]) / 2); if (on && L === 'Ts' && sc.H[q]) { const c = tint(S, data.now.days[h].Ts[q]); r.color.setRGB(0, 0, 0); r.emissive.setRGB(c[0] / 255, c[1] / 255, c[2] / 255); } else { r.emissive.set(0); r.color.set(plan.roofs.includes(i) ? 0xffffff : 0xaeb5bb); } });
  walls(on && L === 'Ts', S, h); flow(on && L === 'wind', S); leafM.opacity = L === 'none' ? 1 : .82;
  $('key').hidden = !on; if (on) { const m = Math.round((S[2] - S[1]) / S[3]), few = m === 16 ? 4 : Math.max(1, Math.round(m / 6)); $('kt').textContent = S[4]; $('kb').innerHTML = Array.from({ length: m }, (_, i) => `<i style="background:rgb(${tint(S, S[1] + (i + .5) * S[3]).map(Math.round)})"></i>`).join(''); $('kn').innerHTML = Array.from({ length: m + 1 }, (_, i) => i % few ? '' : `<span style="left:${100 * i / m}%">${String(S[1] + i * S[3]).replace('-', '−')}</span>`).join(''); }
  light(h);
}
function light(h) {
  const s = sunAt(202, h - SHIFT, 45), night = s.z <= .02; sunL.position.set(s.x * 160, Math.max(.05, s.z) * 160, -s.y * 160); sunL.intensity = night ? 0 : .5; sky.intensity = night ? .8 : .68;
  $('sun').textContent = night ? 'Sun below the horizon' : `Sun ${Math.round(Math.asin(s.z) * 57.3)}° high`; draw();
}
let dirty = true; const draw = () => { dirty = true; };
function place() { const r = $('v').getBoundingClientRect(), a = r.width / r.height, d = view.d * Math.max(1, 1.42 / a) ; cam.aspect = a; cam.updateProjectionMatrix(); const t = V(NX / 2, NY / 2, 2); t.x += view.x; t.z += view.z; cam.position.set(t.x + d * Math.cos(view.e) * Math.sin(view.a), d * Math.sin(view.e), t.z + d * Math.cos(view.e) * Math.cos(view.a)); cam.lookAt(t); const w = +$('from').value; $('north').setAttribute('transform', `rotate(${(view.a * 57.3).toFixed(1)})`); $('blow').setAttribute('transform', `rotate(${(view.a * 57.3 + w + 180).toFixed(1)})`); }
function size() { const r = $('v').getBoundingClientRect(); gl.setPixelRatio(Math.min(2, devicePixelRatio)); gl.setSize(r.width, r.height, false); draw(); }
function loop() { requestAnimationFrame(loop); if (dirty) { dirty = false; place(); gl.render(world, cam); } }

/* ---- touch ---- */
const ray = new T.Raycaster(), ptr = new Map(); let moved = 0, pinch = 0;
function hit(e) { const r = gl.domElement.getBoundingClientRect(); ray.setFromCamera(new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), cam); const wantB = tool === 'roof' || tool === 'gap', L = ray.intersectObjects(blocks.filter(b => b.visible), true)[0], G = ray.intersectObject(ground)[0];
  if (wantB) { if (L && L.object.userData.block !== undefined) return { block: L.object.userData.block }; if (!G) return null; const x = G.point.x + NX / 2, y = NY / 2 - G.point.z, i = BLOCKS.findIndex(b => x >= b[0] && x < b[1] && y >= b[2] && y < b[3]); return i >= 0 ? { block: i } : null; }
  if (!G || (L && L.distance < G.distance && tool === 'look')) return null; return { x: G.point.x + NX / 2, y: NY / 2 - G.point.z }; }      // the street can be tapped through a building in front of it
const toggle = (a, v) => { const i = a.indexOf(v); i < 0 ? a.push(v) : a.splice(i, 1); };
function tap(e) {
  const p = hit(e); if (!p) { say(tool === 'roof' || tool === 'gap' ? 'Tap a building.' : 'Tap the ground.'); return; }
  if (tool === 'look') { spot = [Math.floor(p.x), Math.floor(p.y)]; info(); return; }
  const next = JSON.parse(JSON.stringify(plan)), solid = scene(plan).H;
  if (tool === 'roof') { if (plan.gone.includes(p.block)) return; toggle(next.roofs, p.block); }
  else if (tool === 'gap') { toggle(next.gone, p.block); next.roofs = next.roofs.filter(i => i !== p.block); if (!next.gone.includes(p.block)) { const b = BLOCKS[p.block], out = (x, y) => x < b[0] - 0 || x >= b[1] || y < b[2] || y >= b[3]; next.trees = next.trees.filter(t => out(t[0], t[1])); for (const k of ['sail', 'grass', 'water']) next[k] = next[k].filter(t => { const [x, y] = xy(t); return out(x + 2, y + 2); }); } }
  else if (tool === 'tree') { const near = next.trees.findIndex(t => Math.hypot(t[0] - p.x, t[1] - p.y) < 2.6); if (near >= 0) next.trees.splice(near, 1); else { const x = Math.round(p.x), y = Math.round(p.y); if (x < 1 || y < 1 || x > NX - 1 || y > NY - 1 || solid[Math.min(NX - 1, x) + NX * Math.min(NY - 1, y)]) { say('A building stands there. Tap the open ground.'); return; } if (next.trees.some(t => Math.hypot(t[0] - x, t[1] - y) < 4)) { say('Too close to another tree.'); return; } if (next.trees.length >= 40) { say('40 trees is the most this street can hold.'); return; } next.trees.push([x, y]); } }
  else { const t = Math.floor(p.x / 4) + 22 * Math.floor(p.y / 4), [x, y] = xy(t); let free = 0; for (let a = 0; a < 16; a++) if (!solid[x + a % 4 + NX * (y + (a >> 2))]) free++; if (!free) { say('A building stands there. Tap the open ground.'); return; } toggle(next[tool], t); if (tool === 'grass') next.water = next.water.filter(v => v !== t); if (tool === 'water') next.grass = next.grass.filter(v => v !== t); }
  change(next);
}
const el = $('v');
function events(c) {
  c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); if (ptr.size === 1) moved = 0; pinch = 0; });
  c.addEventListener('pointermove', e => { const o = ptr.get(e.pointerId); if (!o) return; const dx = e.clientX - o[0], dy = e.clientY - o[1]; moved += Math.abs(dx) + Math.abs(dy); ptr.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) view.d = Math.max(35, Math.min(190, view.d * pinch / d)); pinch = d; } else if (moved > 8) { view.a -= dx * .006; view.e = Math.max(.25, Math.min(1.5, view.e + dy * .005)); } draw(); });
  const up = e => { const had = ptr.delete(e.pointerId); if (had && e.type === 'pointerup' && moved <= 8 && !ptr.size) tap(e); if (!ptr.size) pinch = 0; }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  c.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); zoom(e.deltaY > 0 ? 1.08 : .93); }, { passive: false });
}
const zoom = f => { view.d = Math.max(35, Math.min(190, view.d * f)); draw(); };

/* ---- words ---- */
const say = t => { tone = t; $('msg').textContent = t; };
const clock = h => (h % 12 || 12) + (h < 12 ? ' am' : ' pm');
const nothing = () => !(plan.trees.length + plan.sail.length + plan.grass.length + plan.water.length + plan.roofs.length + plan.gone.length);
const stress = v => v > 46 ? 'extreme heat stress' : v > 38 ? 'very strong heat stress' : v > 32 ? 'strong heat stress' : v > 26 ? 'moderate heat stress' : 'no heat stress';
function best(h) { const a = data.now.days[h].feel, b = data.base.days[h].feel, d = []; for (let q = 0; q < NX * NY; q++) if (inZone(q) && a[q] === a[q] && b[q] === b[q]) d.push(a[q] - b[q]); d.sort((x, y) => x - y); return [d.slice(0, 100).reduce((x, y) => x + y) / 100, d.slice(-100).reduce((x, y) => x + y) / 100]; }
function numbers() {
  const h = +$('hour').value; $('hourO').textContent = clock(h); $('maxO').textContent = $('max').value + ' °C'; $('windO').textContent = $('wind').value + ' m/s';
  if (!data) return; const a = data.now.days[h].score.mean, b = data.base.days[h].score.mean, c = planCost(plan), d = a - b;
  $('o1').textContent = 'Feels like ' + Math.round(a) + ' °C'; $('o3').textContent = nothing() ? '' : Math.abs(d) < .05 ? 'No change' : deg(Math.abs(d)) + (d < 0 ? ' cooler' : ' hotter'); $('o4').textContent = c ? eur(c) : ''; $('o2').textContent = 'street average, air ' + Math.round(data.now.days[h].Ta) + ' °C';
  if (state === 'wait') say('Calculating…'); else if (state === 'quick') say(`First estimate. Wind calculation: ${Math.round(part * 100)}%`);
  else if (state === 'error') say('The calculation stopped. Press Reset.');
  else if (nothing()) say(`At ${clock(h)} the street average means ${stress(a)}. ${HINT[tool]}`);
  else { const [lo, hi] = best(h); say(`At ${clock(h)} the best 100 m² feel ${lo < -.05 ? deg(-lo) + ' cooler' : 'no cooler'}${hi > .3 ? `, but another 100 m² feel ${deg(hi)} hotter` : ''}. The whole street on average: ${Math.abs(d) < .05 ? 'no change' : deg(Math.abs(d)) + (d < 0 ? ' cooler' : ' hotter')}${c && d < -.05 ? `, or ${(-d * 10000 / c).toFixed(2)} °C for every €10,000` : ''}.`); }
  results(h); chart(); info();
}
function results(h) {                                         // averages over the street, before and after
  const get = (o, H) => { const D = o.days[h], a = [0, 0, 0, 0, 0]; let n = 0, x = 0; for (let q = 0; q < NX * NY; q++) if (inZone(q) && !H[q] && D.feel[q] === D.feel[q]) { n++; [D.feel[q], D.mrt[q], D.Ta + D.dT[q], D.Ts[q], o.wind[q]].forEach((v, i) => { a[i] += v; }); if (D.feel[q] > 46) x++; } return [...a.map(v => v / n), 100 * x / n]; };
  const b = get(data.base, scene(emptyPlan()).H), c = get(data.now, scene(plan).H), f = (v, i) => i === 5 ? Math.round(v) + '%' : v.toFixed(i === 4 ? 2 : 1), s = v => (v > 0 ? '+' : v < 0 ? '−' : '') + '';
  $('res').innerHTML = ['Feels like (UTCI), °C', 'Mean radiant temperature, °C', 'Air at walking height, °C', 'Ground surface, °C', 'Wind at 1.5 m, m/s', 'Area in extreme heat stress'].map((t, i) => { const d = c[i] - b[i], v = f(Math.abs(d), i), z = /^[0.%]+$/.test(v); return `<tr><td>${t}</td><td>${f(b[i], i)}</td><td>${f(c[i], i)}</td><td>${z ? '0' : (d > 0 ? '+' : '−') + v}</td></tr>`; }).join('');
}
function info() {
  const s = $('spot'); pin.visible = !!spot; if (!spot || !data) { s.hidden = true; draw(); return; } const [x, y] = spot, q = x + NX * y, h = +$('hour').value, D = data.now.days[h]; pin.position.copy(V(x + .5, y + .5, 0));
  s.hidden = false; s.textContent = D.feel[q] === D.feel[q] && !scene(plan).H[q] ? `x ${x} m, y ${y} m. ` + `Feels like ${Math.round(D.feel[q])} °C. Ground ${Math.round(D.Ts[q])} °C, air ${(D.Ta + D.dT[q]).toFixed(1)} °C, wind ${data.now.wind[q].toFixed(1)} m/s, radiant heat ${Math.round(D.mrt[q])} °C.` : 'A building stands here.'; draw();
}
function chart() {
  const s = $('day'), W = s.clientWidth || 600, H = 240, L = 34, R = 12, B = 26, h = +$('hour').value, a = HOURS.map(i => data.now.days[i].score.mean), b = HOURS.map(i => data.base.days[i].score.mean), lo = Math.floor(Math.min(...a, ...b) / 4) * 4, hi = Math.ceil((Math.max(...a, ...b) + .5) / 4) * 4;
  const X = i => L + (W - L - R) * (i - 6) / 17, Y = v => 12 + (H - 12 - B) * (hi - v) / (hi - lo), P = v => v.map((y, i) => (i ? 'L' : 'M') + X(i + 6).toFixed(1) + ' ' + Y(y).toFixed(1)).join('');
  let o = ''; for (let v = lo; v <= hi; v += 4) o += `<path d="M${L} ${Y(v)}H${W - R}" stroke="#d9dfe4"/><text x="${L - 8}" y="${Y(v) + 5}" text-anchor="end">${v}</text>`; if (hi > 38 && lo < 38) o += `<path d="M${L} ${Y(38)}H${W - R}" stroke="#c5411f" stroke-dasharray="4 4"/>`;
  for (const i of [6, 9, 12, 15, 18, 21]) o += `<text x="${X(i)}" y="${H - 4}" text-anchor="${i === 6 ? 'start' : 'middle'}">${clock(i)}</text>`; const same = nothing();
  o += `<path d="M${X(h)} 12V${H - B}" stroke="#0a3154" stroke-width="1"/><path d="${P(b)}" fill="none" stroke="#c5411f" stroke-width="3"/>` + (same ? '' : `<path d="${P(a)}" fill="none" stroke="#075da1" stroke-width="3"/>`) + `<text x="${X(20.2)}" y="${Y(b[14]) - 14}" style="fill:#c5411f;font-weight:700">Original</text>` + (same ? '' : `<text x="${X(15.4)}" y="${Math.min(H - B - 6, Y(a[9]) + 40)}" style="fill:#075da1;font-weight:700">Modified</text>`); s.innerHTML = o;
}

/* ---- calculation ---- */
let work = null, second = false;
const START = 'The calculation could not start. Reload the page to try again.';
async function inside() {                                    // for frames that refuse a worker file: the same files as one text
  second = true; try { const t = await Promise.all(['utci.js', 'wind.js', 'heat.js', 'street.js', 'worker.js'].map(f => fetch('/assets/street-heat/' + f).then(r => { if (!r.ok) throw 0; return r.text(); })));
    hire(new Worker(URL.createObjectURL(new Blob([`self.BASE=${JSON.stringify(new URL('/assets/street-heat/', location.href).href)};\n`, t.join('\n').replace(/^importScripts.*$/m, '')], { type: 'text/javascript' })))); calc(); } catch (e) { state = 'error'; say(START); }
}
function calc() { state = 'wait'; part = 0; numbers(); say('Calculating…'); clearTimeout(sent); sent = setTimeout(() => work && work.postMessage({ id: ++id, plan, c: { max: +$('max').value, wind: +$('wind').value, from: +$('from').value } }), 120); }
function hire(w) { work = w; work.onerror = () => { if (!second && !data) inside(); else { state = 'error'; say(START); } };
  work.onmessage = e => { const m = e.data; if (m.id !== id) return; if (m.kind === 'error') { state = 'error'; console.error(m.text); say('The calculation stopped. Press Reset.'); return; } if (m.kind === 'progress') { part = m.part; if (state === 'quick') say(`First estimate. Wind calculation: ${Math.round(part * 100)}%`); return; } data = m; state = m.kind === 'ready' ? 'ready' : 'quick'; document.body.dataset.state = state; paint(); numbers(); }; }
function change(p, keep = true) { if (keep) past.push(JSON.stringify(plan)); plan = p; document.body.dataset.state = 'wait'; build(); paint(); calc(); }
const pick = t => { tool = t; TOOLS.forEach(([k]) => $('t-' + k).setAttribute('aria-pressed', k === t)); if (t !== 'look') { spot = null; info(); } if (state === 'ready' || state === 'wait') say(HINT[t]); paint(); };
TOOLS.forEach(([k]) => { $('t-' + k).onclick = () => pick(k); });
$('undo').onclick = () => { if (past.length) { plan = JSON.parse(past.pop()); $('age').value = plan.young ? 'young' : 'old'; change(plan, false); } else say('Nothing to undo.'); };
$('clear').onclick = () => { spot = null; $('age').value = 'old'; change(emptyPlan()); };
$('ex').onclick = () => { $('age').value = 'old'; change({ ...emptyPlan(), trees: [14, 26, 38, 50, 62, 74].map(x => [x, 34]), sail: [4, 7, 10, 13, 16].map(i => i + 22 * 7), grass: [3, 6, 9, 12, 15, 18].flatMap(i => [i + 22 * 8, i + 22 * 5]) }); };
$('hour').oninput = () => { stop(); paint(); numbers(); }; $('layer').onchange = () => { paint(); numbers(); };
$('age').onchange = () => change({ ...JSON.parse(JSON.stringify(plan)), young: $('age').value === 'young' });
for (const k of ['max', 'wind']) { $(k).oninput = () => { $(k + 'O').textContent = $(k).value + (k === 'max' ? ' °C' : ' m/s'); }; $(k).onchange = calc; } $('from').onchange = calc;
const stop = () => { clearInterval(playing); playing = 0; $('play').textContent = 'Run day'; };
$('play').onclick = () => { if (playing) return stop(); $('play').textContent = 'Pause'; playing = setInterval(() => { const h = $('hour'); h.value = +h.value >= 23 ? 6 : +h.value + 1; paint(); numbers(); }, 700); };
$('zi').onclick = () => zoom(.84); $('zo').onclick = () => zoom(1.19); $('top').onclick = () => { const on = view.e < 1.45; if (on) Object.assign(view, { e: 1.5, a: 0, d: 100 }); else Object.assign(view, HOME); $('top').setAttribute('aria-pressed', on); draw(); };

/* ---- fixed results ---- */
const SPEND = [['6 trees, full-grown', 49200, -.39, -4.70], ['112 m² of shade sails', 48160, -.61, -4.12], ['496 m² of watered grass', 49600, -.92, -2.04], ['80 m² of shallow water', 48000, -.34, -1.51], ['All 8 roofs in a light colour', 20160, -.01, -.02]];
$('bars').innerHTML = SPEND.map(([n, c, m, b]) => `<div class="bar"><b>${n}<span>${eur(c)}</span></b><div><p class="a"><i style="width:${(-b / 4.7 * 55).toFixed(1)}%"></i>${Math.abs(b) < .05 ? 'nothing to feel' : deg(-b) + ' cooler, best 100 m²'}</p><p class="m"><i style="width:${(-m / 4.7 * 55).toFixed(1)}%"></i>${Math.abs(m) < .05 ? 'no change on average' : deg(-m) + ' cooler on average'}</p></div></div>`).join('');
const CHECKS = [['Radiant heat, hottest spot between two buildings', '76.5 °C', '76.4 °C'], ['Feels like at that spot', '54.1 °C', '54.5 °C'], ['Open watered grass against open concrete, radiant heat', '10 °C lower', '10 °C lower or more'], ['Shade of dense trees, radiant heat', '22 °C lower', 'up to 33 °C lower'], ['Asphalt in full sun, hottest', '74 °C, too hot', '66 °C'], ['Grass under dense trees, hottest', '31 °C, too cool', '37 °C'],
  ['Wind around one tower, 186 points', '77% right', 'passes, 66% needed'], ['Wind between nine blocks, 120 points', '59 to 64% right', 'just misses, 66% needed']];
$('chk').innerHTML = CHECKS.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('');
$('src').innerHTML = ['Tree: €8,200 with pit, soil and first care, the average of the <a href="https://umwelt.bremen.de/sixcms/media.php/13/20260604_Evaluierung%20der%20Baumkosten.pdf">city of Bremen</a>, 2025.', 'Shade: €430 per m², from three awning projects in <a href="https://en.ara.cat/society/barcelona-will-install-awnings-at-portal-angel-and-along-the-seafront-to-provide-more-shade_1_5544698.html">Barcelona</a> (€2.15 million for 5,000 m²).', 'Light roof: €10 per m², the middle of the range given by <a href="https://coolroofs.arup.com/faq">Arup</a> ($5 to 15).', 'Grass €100 and water €600 per m² are our own rough guesses. Upkeep and watering are not included anywhere.'].map(t => `<li>${t}</li>`).join('');

if (gl) { gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap; el.insertBefore(gl.domElement, $('load').nextSibling); $('load').remove(); events(gl.domElement); new ResizeObserver(size).observe(el); size(); build(); pick('tree'); requestAnimationFrame(loop); }
const wide = new ResizeObserver(() => { if (data) chart(); }); wide.observe($('day'));
try { hire(new Worker('/assets/street-heat/worker.js')); calc(); } catch (e) { inside(); }
}
