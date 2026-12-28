// The 3D view. Blade and floater are drawn directly from their numbers, so they follow every slider at once.
import * as T from "./vendor/three.module.min.js";
import { OrbitControls } from "./vendor/OrbitControls.js";
import { stations, placed, floaterLayout } from "./wind.js";

export function makeView(el) {
  const ren = new T.WebGLRenderer({ antialias: true, alpha: true }), scene = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, .1, 1e5), root = new T.Group();
  ren.setPixelRatio(Math.min(devicePixelRatio, 2)); el.append(ren.domElement); cam.up.set(0, 0, 1); scene.add(root);
  scene.add(new T.HemisphereLight(0xffffff, 0x8ea6b6, 2.1)); const sun = new T.DirectionalLight(0xffffff, 2.4); cam.add(sun); sun.position.set(-1, 1.6, 1.2); scene.add(cam);
  const ctl = new OrbitControls(cam, ren.domElement); ctl.enableDamping = false; let dirty = true, fitKey = "", ball = new T.Sphere(new T.Vector3(), 1), pin = null;
  const draw = () => { dirty = true }; ctl.addEventListener("change", draw);
  const size = () => { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; ren.setSize(w, h, false); const was = cam.aspect; cam.aspect = w / h; cam.updateProjectionMatrix(); if (Math.abs(was - cam.aspect) > .02) fit(); draw() };
  const sizeWatch = new ResizeObserver(size); sizeWatch.observe(el);
  const loop = () => { requestAnimationFrame(loop); if (dirty && !api.hold) { dirty = false; ren.render(scene, cam) } };
  const dirs = { blade: [.35, -1, .55], rotor: [-.5, -1, .12], floater: [-.75, -1, .38], full: [-.75, -1, .16], part: [-.8, -1, .75] }; let look = "blade";
  let box0 = new T.Box3(new T.Vector3(-1, -1, -1), new T.Vector3(1, 1, 1));
  // Nearest distance from which every corner of the model is inside the picture, below the buttons
  function fit() {
    const D = new T.Vector3(...dirs[look]).normalize(), right = new T.Vector3().crossVectors(cam.up, D).normalize(), up = new T.Vector3().crossVectors(D, right), tv = Math.tan(cam.fov * Math.PI / 360), h = el.clientHeight || 1, room = Math.max(.5, 1 - 90 / h), th = tv * cam.aspect * .93, c = box0.getCenter(new T.Vector3()); let d = 0;
    for (let i = 0; i < 8; i++) { const p = new T.Vector3(i & 1 ? box0.max.x : box0.min.x, i & 2 ? box0.max.y : box0.min.y, i & 4 ? box0.max.z : box0.min.z).sub(c), z = p.dot(D); d = Math.max(d, z + Math.abs(p.dot(right)) / th, z + Math.abs(p.dot(up)) / (tv * room)) }
    ctl.target.copy(c); cam.position.copy(c).addScaledVector(D, d); cam.near = d / 100; cam.far = d * 20; cam.updateProjectionMatrix(); ctl.update(); draw();
  }
  const clear = () => { root.traverse(o => { o.geometry?.dispose() }); root.clear(); pin = null };
  const done = (kind, box) => { look = kind; box0.copy(box); box.getBoundingSphere(ball); const k = kind + "|" + Math.round(Math.log2(ball.radius) * 1.2); if (k !== fitKey) { fitKey = k; fit() } draw() };
  const mat = (color, rough = .55, metal = .05) => new T.MeshStandardMaterial({ color, roughness: rough, metalness: metal, side: T.DoubleSide });
  const M = { blade: mat(0xf4f7f8), steel: mat(0xf2b90d, .6), dark: mat(0x33475a), tower: mat(0xe9eef1), part: mat(0xa9bccb, .38, .35), ring: new T.LineBasicMaterial({ color: 0x0b5b9b }), edge: new T.LineBasicMaterial({ color: 0x1c3348 }), sea: new T.MeshStandardMaterial({ color: 0x1c7fb0, transparent: true, opacity: .34, roughness: .25, side: T.DoubleSide, depthWrite: false }) };

  function bladeGeometry(b, rings = true) {
    const S = stations(b), bb = { ...b, hub: S[0].r, R: S.at(-1).r }, P = S.map(s => placed(bb, s)), n = P[0].length, Z = S.map(s => s.r), rows = [], K = 6;
    const slope = P.map((_, i) => P[0].map((_, j) => [0, 1].map(k => { const a = Math.max(0, i - 1), c = Math.min(P.length - 1, i + 1); return (P[c][j][k] - P[a][j][k]) / (Z[c] - Z[a]) })));
    P.forEach((p, i) => { if (i === P.length - 1) return rows.push([Z[i], p]); const h = Z[i + 1] - Z[i]; for (let q = 0; q < K; q++) { const t = q / K, t2 = t * t, t3 = t2 * t; rows.push([Z[i] + h * t, p.map((v, j) => [0, 1].map(k => (2 * t3 - 3 * t2 + 1) * v[k] + (t3 - 2 * t2 + t) * h * slope[i][j][k] + (3 * t2 - 2 * t3) * P[i + 1][j][k] + (t3 - t2) * h * slope[i + 1][j][k]))]) } });
    const v = [], f = []; for (const [z, p] of rows) for (const q of p) v.push(q[0], q[1], z);
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b1 = i * n + (j + 1) % n, c = a + n, d = b1 + n; f.push(a, d, b1, a, c, d) }
    for (const [base, flip] of [[0, 1], [(rows.length - 1) * n, 0]]) { const p = rows[base / n][1], z = rows[base / n][0], o = v.length / 3; for (const q of p) v.push(q[0], q[1], z); for (let j = 1; j < n - 1; j++) flip ? f.push(o, o + j, o + j + 1) : f.push(o, o + j + 1, o + j) }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(v, 3)); g.setIndex(f); g.computeVertexNormals();
    let lines = null; if (rings) { const l = []; P.forEach((p, i) => p.forEach((q, j) => { const w = p[(j + 1) % n]; l.push(q[0], q[1], Z[i], w[0], w[1], Z[i]) })); lines = new T.BufferGeometry(); lines.setAttribute("position", new T.Float32BufferAttribute(l, 3)) }
    return { g, lines, S };
  }
  // Rotor about the y axis, hub centre at the origin
  function rotor(b, turn = 0) {
    const G = new T.Group(), { g, S } = bladeGeometry(b, false), h = S[0].r, D = S[0].c;
    for (let i = 0; i < b.B; i++) { const m = new T.Mesh(g, M.blade); m.rotation.y = turn + 2 * Math.PI * i / b.B; G.add(m) }
    const hub = new T.Mesh(new T.SphereGeometry(Math.max(h * 1.12, D * .62), 32, 20), M.tower); hub.scale.y = 1.15; G.add(hub); return G;
  }
  const cyl = (d1, d2, a, b, m) => { const A = new T.Vector3(...a), B = new T.Vector3(...b), L = A.distanceTo(B), o = new T.Mesh(new T.CylinderGeometry(d2 / 2, d1 / 2, L, 40), m); o.position.copy(A).add(B).multiplyScalar(.5); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), B.sub(A).normalize()); return o };
  const outline = o => { const e = new T.LineSegments(new T.EdgesGeometry(o.geometry, 30), M.edge); e.position.copy(o.position); e.quaternion.copy(o.quaternion); return e };

  const api = {
    hold: false, ren, scene, cam, ctl, root, get ball() { return ball }, fit: () => fit(), draw, render: () => ren.render(scene, cam),
    blade(b, whole, turn = 0) {
      const next = whole ? rotor(b, turn) : new T.Group();
      if (!whole) { const { g, lines } = bladeGeometry(b); next.add(new T.Mesh(g, M.blade), new T.LineSegments(lines, M.ring)); next.rotation.y = Math.PI / 2 }
      clear(); root.add(next); next.updateMatrixWorld(true); done(whole ? "rotor" : "blade", new T.Box3().setFromObject(next));
    },
    floater(f, b, turbine, turn = .35) {
      const L = floaterLayout(f), G = new T.Group(), add = (o, e) => { G.add(o); if (e) G.add(outline(o)) };
      add(cyl(f.dm, f.dm, [0, 0, -f.draft], [0, 0, f.topm], M.steel), 1);
      for (const p of L.P) { add(cyl(f.d, f.d, [...p, -f.draft + f.hb], [...p, f.top], M.steel), 1); add(cyl(f.db, f.db, [...p, -f.draft], [...p, -f.draft + f.hb], M.steel), 1) }
      for (const { a, b } of L.bars) add(cyl(f.brace, f.brace, a, b, M.steel));
      const box = new T.Box3().setFromObject(G);
      if (turbine) { const h = f.hubh, D = Math.min(f.dm, 9), r = rotor(b, turn), k = D / 6.5, tip = stations(b).at(-1).r; r.scale.setScalar(.7 * h / tip); // drawn in proportion to the hub height
        add(cyl(D, D * .6, [0, 0, f.topm], [0, 0, h - 2 * k], M.tower)); const n = new T.Mesh(new T.BoxGeometry(4.4 * k, 13 * k, 4.4 * k), M.tower); n.position.set(0, 2 * k, h); G.add(n); r.position.set(0, -6.5 * k, h); G.add(r) }
      clear(); root.add(G); if (turbine) box.setFromObject(G); const w = Math.max(L.rc * 5, turbine ? box.max.z * 1.6 : 0), sea = new T.Mesh(new T.CircleGeometry(w / 2, 96), M.sea); G.add(sea); done(turbine ? "full" : "floater", box);
    },
    part(m, lines) {
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(m.v, 3)); g.setAttribute("normal", new T.BufferAttribute(m.n, 3)); g.setIndex(new T.BufferAttribute(m.t, 1));
      const l = new T.BufferGeometry(); l.setAttribute("position", new T.BufferAttribute(lines, 3)); const p = new T.Mesh(g, new T.MeshStandardMaterial({ color: 0xa9bccb, roughness: .38, metalness: .35, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
      clear(); root.add(p, new T.LineSegments(l, M.edge)); done("part", new T.Box3().setFromObject(p));
    },
    empty() { clear(); draw() },
    show(p) { pin?.removeFromParent(); pin = new T.Mesh(new T.SphereGeometry(ball.radius * .035, 20, 14), new T.MeshBasicMaterial({ color: 0xd92d20, depthTest: false, transparent: true, opacity: .85 })); pin.renderOrder = 9; pin.position.set(...p); root.add(pin); draw() },
    // Watertight surface as a binary STL in millimetres
    bladeSTL(b) { const { g } = bladeGeometry(b, false), p = g.attributes.position.array, t = g.index.array, k = 1e3 / b.scale, n = t.length / 3, B = new DataView(new ArrayBuffer(84 + 50 * n)); B.setUint32(80, n, true); for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) for (let c = 0; c < 3; c++) B.setFloat32(84 + 50 * i + 12 + 12 * j + 4 * c, p[3 * t[3 * i + j] + c] * k, true); return new Blob([B.buffer], { type: "model/stl" }) }
  };
  size(); loop(); return api;
}
