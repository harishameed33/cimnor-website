/* Ready-made bodies for float.js. */
(function (root) {
'use strict';
const G = 9.80665, RHO = 1025;
/* OC4 DeepCwind semisubmersible with the NREL 5 MW turbine as one rigid body.
 * Numbers: Robertson et al. (2014), Definition of the Semisubmersible Floating
 * System for Phase II of OC4, NREL/TP-5000-60601. Brace end points: OpenFAST
 * r-test, 5MW_OC4Semi_WSt_WavesWN. */
function oc4({mooring = true, turbine = true, Cdz = 4.8, drag = true} = {}) {
  const a = 14.43376, c = 28.86751, cols = [[a, 25], [-c, 0], [a, -25]], cd = drag ? 1 : 0;
  const members = [{a: [0, 0, -20], b: [0, 0, 10], d: 6.5, Cd: .56*cd, Ca: .63, n: 30, ring: 6}], plates = [];
  for (const [x, y] of cols) {
    members.push({a: [x, y, -14], b: [x, y, 12], d: 12, Cd: .61*cd, Ca: .63, n: 26, ring: 6, kind: 'upper'});
    members.push({a: [x, y, -20], b: [x, y, -14], d: 24, Cd: .68*cd, Ca: .63, n: 6, ring: 6, kind: 'base'});
    plates.push({p: [x, y, -17], axis: [0, 0, 1], area: Math.PI*144, Cd: Cdz*cd, Va: 4880});
  }
  const J = [[9.2376, 22, 10, -23.6713, 3, 10], [-23.6713, -3, 10, 9.2376, -22, 10], [14.43375, -19, 10, 14.43375, 19, 10],
    [4.04145, 19, -17, -18.4752, 6, -17], [-18.4752, -6, -17, 4.04145, -19, -17], [14.43375, -13, -17, 14.43375, 13, -17],
    [1.625, 2.815, 10, 11.43376, 19.80385, 10], [-3.25, 0, 10, -22.87, 0, 10], [1.625, -2.815, 10, 11.43376, -19.80385, 10],
    [1.625, 2.815, -17, 8.43376, 14.6077, -17], [-3.25, 0, -17, -16.87, 0, -17], [1.625, -2.815, -17, 8.43376, -14.6077, -17],
    [1.625, 2.815, -16.2, 11.43376, 19.80385, 9.13], [-3.25, 0, -16.2, -22.87, 0, 9.13], [1.625, -2.815, -16.2, 11.43376, -19.80385, 9.13]];
  for (const j of J) { const p = j.slice(0, 3), q = j.slice(3), L = Math.hypot(q[0]-p[0], q[1]-p[1], q[2]-p[2]);
    members.push({a: p, b: q, d: 1.6, Cd: .63*cd, Ca: .63, n: Math.max(3, Math.round(L/2.5)), kind: 'brace'}); }
  // platform, tower (uniform-taper inertia approximated by a rod), rotor and nacelle as a point mass near hub height
  const parts = [{m: 1.3473e7, z: -13.46, Ixx: 6.827e9, Izz: 1.226e10}];
  if (turbine) parts.push({m: 249718, z: 43.4, Ixx: 249718*77.6**2/12, Izz: 0}, {m: 350000, z: 89.35, Ixx: 4e7, Izz: 4e7});
  const mass = parts.reduce((s, p) => s+p.m, 0), zg = parts.reduce((s, p) => s+p.m*p.z, 0)/mass;
  const Ixx = parts.reduce((s, p) => s+p.Ixx+p.m*(p.z-zg)**2, 0), Izz = parts.reduce((s, p) => s+p.Izz, 0);
  const lines = mooring ? [60, 180, 300].map(d => { const q = d*Math.PI/180, x = Math.cos(q), y = Math.sin(q);
    return {anchor: [837.6*x, 837.6*y, -200], fair: [40.868*x, 40.868*y, -14], L: 835.5, w: 108.63*G, EA: 7.536e8}; }) : [];
  return {name: 'OC4 semisubmersible', rho: RHO, mass, cg: [0, 0, zg], inertia: [[Ixx, 0, 0], [0, Ixx, 0], [0, 0, Izz]], members, plates, lines};
}
/* A cube. sg: mass over the mass of the same volume of sea water. zg: height of the centre of
 * gravity above the cube's centre (negative = ballast at the bottom). The reference point is the
 * still water level with the cube floating upright. Added mass 0.68 and drag 1.05: textbook values
 * for a cube deep under water, so a rough choice at the surface. */
function cube({side = 8, sg = .5, zg = -1.4, Ca = .68, Cd = 1.05, n = 8, depth = 40, lines = 4, slack = 1.06, wline = 900, reach = 90} = {}) {
  const mass = sg*RHO*side**3, zc = side/2-sg*side, I = mass*side*side/6;
  const L = [];
  for (let i = 0; i < lines; i++) { const q = 2*Math.PI*(i+.5)/lines, x = Math.cos(q), y = Math.sin(q), r = side/Math.SQRT2;
    const fz = zc-side/2; L.push({anchor: [(r+reach)*x, (r+reach)*y, -depth], fair: [r*x, r*y, fz], L: slack*Math.hypot(reach, depth+fz), w: wline, EA: 3e8}); }
  return {name: 'Cube', rho: RHO, mass, cg: [0, 0, zc+zg], inertia: [[I, 0, 0], [0, I, 0], [0, 0, I]], boxes: [{c: [0, 0, zc], size: [side, side, side], n, Ca, Cd}], lines: L};
}
const api = {oc4, cube};
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Bodies = api;
})(typeof self !== 'undefined' ? self : this);
