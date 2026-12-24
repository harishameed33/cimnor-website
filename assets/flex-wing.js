/* Draws a very flexible wing in a wind tunnel, bent and vibrating as computed by CiMNor's own model.
   Data: flex-wing.json (wind speeds 20 to 60 m/s at three angles; shapes, frequencies and damping). */
(function () {
  var box = document.querySelector("[data-wing]");
  if (!box) return;
  var canvas = box.querySelector("canvas"), slider = box.querySelector("input"), button = box.querySelector("[data-wing-pause]"),
    value = box.querySelector("[data-wing-value]"), state = box.querySelector("[data-wing-state]"),
    angles = [].slice.call(box.querySelectorAll("[data-angle]"));
  var ctx = canvas.getContext("2d"), W = canvas.width, H = canvas.height;
  var SLOW = 11, LIMIT = 0.05, SUB = 3, CHORD = [0, 0.02, 0.08, 0.2, 0.36, 0.54, 0.72, 0.87, 1];

  /* half thickness of the NACA 0018 section, as a share of the chord */
  var HALF = CHORD.map(function (x) {
    return x === 1 ? 0 : 0.9 * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x * x * x - 0.1036 * x * x * x * x);
  });
  function project(p) {
    /* x downstream, y along the wing, z up */
    return [118 + p[1] * 1480 - p[0] * 390, 430 - p[2] * 1330 + p[0] * 560 + p[1] * 40];
  }

  function start(data) {
    var raw = atob(data.shapes), bytes = new Uint8Array(raw.length), i;
    for (i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    var shapes = new Int16Array(bytes.buffer), n = data.stations, size = n * 2 * 3;
    var angle = 1, phase = 0, amp = 0.014, last = 0, wait = 0, moving = true, visible = true, waiting = false;
    var streaks = [];
    for (i = 0; i < 34; i++) streaks.push({ y: 0.02 + 0.6 * ((i * 0.618) % 1), z: -0.07 + 0.34 * ((i * 0.381) % 1), x: Math.random() });

    function pick() { return data.angles[angle].runs[+slider.value - data.v0]; }
    function shape() {
      var run = angle * data.nv + (+slider.value - data.v0), o = run * size * 3, k, out = [], c = Math.cos(phase), s = Math.sin(phase);
      for (k = 0; k < size; k++) out.push(shapes[o + k] * data.scale[0] + amp * data.scale[1] * (shapes[o + size + k] * c - shapes[o + 2 * size + k] * s));
      return out;
    }
    function at(q, s, e, a) {
      /* smooth curve through the computed stations */
      var j = Math.min(n - 2, Math.floor(s)), t = s - j, g = function (m) { m = Math.max(0, Math.min(n - 1, m)); return q[(m * 2 + e) * 3 + a]; };
      var p0 = g(j - 1), p1 = g(j), p2 = g(j + 1), p3 = g(j + 2);
      return p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
    }
    function reach(j) {
      /* how far this station moves up and down, per unit of shaking */
      var o = (angle * data.nv + (+slider.value - data.v0)) * size * 3 + size + j * 6;
      return Math.hypot(shapes[o + 2] + shapes[o + 5], shapes[o + size + 2] + shapes[o + size + 5]) * 0.5 * data.scale[1];
    }
    function wind(front) {
      ctx.lineCap = "round";
      streaks.forEach(function (d, k) {
        if ((k % 2 === 0) !== front) return;
        var x = -0.42 + d.x * 0.95, a = project([x, d.y, d.z]), b = project([x + 0.035 + 0.0016 * slider.value, d.y, d.z]);
        ctx.strokeStyle = "rgba(143,205,235," + 0.42 * Math.sin(Math.PI * d.x) + ")"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      });
    }
    function draw() {
      var q = shape(), i, j, k, rows = [], still = [];
      ctx.fillStyle = "#0b2034"; ctx.fillRect(0, 0, W, H);
      /* tunnel wall at the root */
      var c = [[-0.2, 0, -0.12], [0.3, 0, -0.12], [0.3, 0, 0.17], [-0.2, 0, 0.17]].map(project);
      ctx.fillStyle = "#143049"; ctx.strokeStyle = "#2b506b"; ctx.lineWidth = 1.5; ctx.beginPath();
      c.forEach(function (p, m) { ctx[m ? "lineTo" : "moveTo"](p[0], p[1]); }); ctx.closePath(); ctx.fill(); ctx.stroke();
      wind(false);
      /* the wing without wind */
      ctx.setLineDash([9, 9]); ctx.strokeStyle = "#6f93aa"; ctx.lineWidth = 2; ctx.beginPath();
      [[-0.0427, 0, 0], [-0.0427, 0.55, 0], [0.0573, 0.55, 0], [0.0573, 0, 0]].map(project).forEach(function (p, m) { ctx[m ? "lineTo" : "moveTo"](p[0], p[1]); });
      ctx.stroke(); ctx.setLineDash([]);
      for (i = 0; i <= (n - 1) * SUB; i++) {
        var s = i / SUB, L = [], T = [], move = 0, up = [], len;
        for (k = 0; k < 3; k++) { L.push(at(q, s, 0, k)); T.push(at(q, s, 1, k)); }
        var ds = [at(q, Math.min(n - 1, s + 0.3), 0, 1) - at(q, Math.max(0, s - 0.3), 0, 1), at(q, Math.min(n - 1, s + 0.3), 0, 2) - at(q, Math.max(0, s - 0.3), 0, 2)];
        var ch = [T[0] - L[0], T[1] - L[1], T[2] - L[2]];
        up = [ch[1] * ds[1] - ch[2] * ds[0], -ch[0] * ds[1], ch[0] * ds[0]]; len = Math.hypot(up[0], up[1], up[2]) || 1;
        j = Math.min(n - 2, Math.floor(s));
        move = Math.min(1, (reach(j) * (1 - s + j) + reach(j + 1) * (s - j)) * amp / 0.04);
        rows.push({ m: move, nz: up[2] / len, p: [1, -1].map(function (side) {
          return CHORD.map(function (x, m) {
            var h = side * HALF[m] * 0.1 / len;
            return project([L[0] + x * ch[0] + h * up[0], L[1] + x * ch[1] + h * up[1], L[2] + x * ch[2] + h * up[2]]);
          });
        }) });
      }
      for (i = 0; i < rows.length - 1; i++) [1, 0].forEach(function (side) {
        for (j = 0; j < CHORD.length - 1; j++) {
          var a = rows[i].p[side], b = rows[i + 1].p[side], m = Math.pow(rows[i].m, 0.8), light = (side ? 0.5 : 0.74 + 0.3 * Math.sin(Math.PI * Math.pow(CHORD[j], 0.6)));
          ctx.fillStyle = "rgb(" + [94 + m * 161, 190 - m * 42, 205 - m * 137].map(function (v) { return Math.round(Math.min(255, v * light)); }) + ")";
          ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(a[j][0], a[j][1]); ctx.lineTo(b[j][0], b[j][1]); ctx.lineTo(b[j + 1][0], b[j + 1][1]); ctx.lineTo(a[j + 1][0], a[j + 1][1]); ctx.closePath(); ctx.fill(); ctx.stroke();
        }
      });
      var tip = rows[rows.length - 1].p;
      ctx.fillStyle = "#3f6675"; ctx.beginPath();
      tip[0].concat(tip[1].slice().reverse()).forEach(function (p, m) { ctx[m ? "lineTo" : "moveTo"](p[0], p[1]); }); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "rgba(6,32,43,.35)"; ctx.lineWidth = 1.5;
      for (i = 0; i < rows.length; i += SUB) { ctx.beginPath(); rows[i].p[0].forEach(function (p, m) { ctx[m ? "lineTo" : "moveTo"](p[0], p[1]); }); ctx.stroke(); }
      wind(true);
      ctx.fillStyle = "#8fb0c4"; ctx.font = "26px Arial,sans-serif"; ctx.fillText("CiMNor", 24, 42);
      ctx.fillText("Tip raised by " + Math.round(pick().tip * 55) + " cm", 24, H - 24);
    }
    function step(dt) {
      var r = pick(), rate = r.damping * 2 * Math.PI * r.hz / SLOW * 2;
      phase = (phase + 2 * Math.PI * r.hz / SLOW * dt) % (2 * Math.PI);
      if (r.damping > 0) amp = Math.min(LIMIT, Math.max(amp, 0.006) * Math.exp(Math.max(rate, 0.35) * dt));
      else {
        amp *= Math.exp(Math.min(rate, -0.12) * dt);
        if (amp < 0.0012 && (wait += dt) > 0.9) { amp = 0.016; wait = 0; phase = 0; }
      }
      streaks.forEach(function (d) { d.x = (d.x + dt * slider.value / 62) % 1; });
    }
    function tick(now) {
      waiting = false;
      if (!moving || !visible) return;
      step(Math.min(0.05, (now - last) / 1000)); last = now;
      draw(); go();
    }
    function go() { if (!waiting) { waiting = true; requestAnimationFrame(tick); } }
    function label() {
      var r = pick(), bad = r.damping > 0;
      value.textContent = slider.value + " m/s";
      state.textContent = bad ? "Flutter: every nudge grows" : "Stable: a nudge dies out";
      state.className = "st " + (bad ? "no" : "ok");
      angles.forEach(function (b, m) { b.setAttribute("aria-pressed", String(m === angle)); });
      if (!moving) { amp = bad ? 0.03 : 0; draw(); }
    }
    function set(on) {
      moving = on;
      button.textContent = on ? "❚❚" : "▶";
      button.setAttribute("aria-label", on ? "Pause animation" : "Play animation");
      if (on) { last = performance.now(); go(); }
    }
    slider.addEventListener("input", label);
    angles.forEach(function (b, m) { b.addEventListener("click", function () { angle = m; label(); }); });
    button.addEventListener("click", function () { set(!moving); });
    if (window.IntersectionObserver) new IntersectionObserver(function (seen) {
      visible = seen[seen.length - 1].isIntersecting;
      if (visible) go();
    }).observe(canvas);
    label(); draw(); button.hidden = false;
    set(!matchMedia("(prefers-reduced-motion:reduce)").matches);
    if (!moving) label();
  }
  if (window.CIMNOR_WING) start(window.CIMNOR_WING);
  else fetch("/assets/flex-wing.json").then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(start)
    .catch(function () { state.textContent = "The wing could not be loaded"; });
})();
