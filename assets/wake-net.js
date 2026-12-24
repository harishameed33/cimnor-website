/* Runs a small trained neural network in the page and draws the flow it predicts.
   Data and weights: wake-net.json (own CiMFlow simulations, Reynolds numbers 60 to 160). */
(function () {
  var box = document.querySelector("[data-wake]");
  if (!box) return;
  var canvas = box.querySelector("canvas"), slider = box.querySelector("input"), button = box.querySelector("[data-wake-pause]"),
    value = box.querySelector("[data-wake-value]"), state = box.querySelector("[data-wake-state]");
  var LOW = 60, HIGH = 160;

  function start(net) {
    var n = net.nx * net.ny, raw = atob(net.modes), modes = new Int8Array(raw.length);
    for (var i = 0; i < raw.length; i++) modes[i] = raw.charCodeAt(i);
    var small = document.createElement("canvas"), field = new Float32Array(n);
    small.width = net.nx; small.height = net.ny;
    var pen = small.getContext("2d"), image = pen.createImageData(net.nx, net.ny), ctx = canvas.getContext("2d");
    var phase = 0, last = 0, moving = true, visible = true, waiting = false;

    function layer(x, W, b, bend) {
      return W.map(function (row, r) {
        for (var s = b[r], c = 0; c < x.length; c++) s += row[c] * x[c];
        return bend ? Math.tanh(s) : s;
      });
    }
    function network(re) {
      var x = [(re - 110) / 50];
      for (var k = 1; k < 4; k++) x.push(Math.cos(2 * Math.PI * k * phase), Math.sin(2 * Math.PI * k * phase));
      net.W.forEach(function (W, l) { x = layer(x, W, net.b[l], l < net.W.length - 1); });
      return x;
    }
    function draw() {
      var re = +slider.value, c = [1].concat(network(re)), i, m, a, o;
      field.fill(0);
      for (m = 0; m < c.length; m++) for (a = c[m] * net.scale[m], o = m * n, i = 0; i < n; i++) field[i] += a * modes[o + i];
      for (i = 0; i < n; i++) {
        var w = field[i] / 1.6, s = Math.min(1, Math.pow(Math.abs(w), 0.75)), p = 4 * i;
        /* navy to orange (counter-clockwise) or to light blue (clockwise) */
        image.data[p] = 11 + s * ((w > 0 ? 255 : 105) - 11);
        image.data[p + 1] = 32 + s * ((w > 0 ? 158 : 205) - 32);
        image.data[p + 2] = 52 + s * ((w > 0 ? 82 : 255) - 52);
        image.data[p + 3] = 255;
      }
      pen.putImageData(image, 0, 0);
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
      ctx.save(); ctx.translate(0, canvas.height); ctx.scale(1, -1);
      ctx.drawImage(small, 0, 0, canvas.width, canvas.height); ctx.restore();
      var sx = canvas.width / (net.nx * net.h), sy = canvas.height / (net.ny * net.h);
      ctx.fillStyle = "#eaf3f9";
      ctx.fillRect((-0.5 - net.x0 + net.h / 2) * sx, (-0.5 - net.y0 + net.h / 2) * sy, sx, sy);
      ctx.fillStyle = "#8fb0c4"; ctx.font = "26px Arial,sans-serif"; ctx.fillText("CiMNor · CiMFlow", 24, 42);
    }
    function tick(now) {
      waiting = false;
      if (!moving || !visible) return;
      if (now - last > 30) {
        var z = 1 / Math.sqrt(+slider.value), st = (net.st[0] * z + net.st[1]) * z + net.st[2];
        phase = (phase + st * Math.min(0.1, (now - last) / 1000) * 3.2) % 1;
        last = now;
        draw();
      }
      go();
    }
    function go() { if (!waiting) { waiting = true; requestAnimationFrame(tick); } }
    function label() {
      var re = +slider.value, ok = re >= LOW && re <= HIGH;
      value.textContent = re;
      state.textContent = ok ? "Inside what it learned" : "Outside what it learned: do not trust this";
      state.className = "st " + (ok ? "ok" : "no");
      if (!moving) draw();
    }
    function set(on) {
      moving = on;
      button.textContent = on ? "❚❚" : "▶";
      button.setAttribute("aria-label", on ? "Pause animation" : "Play animation");
      if (on) go();
    }
    slider.addEventListener("input", label);
    button.addEventListener("click", function () { set(!moving); });
    if (window.IntersectionObserver) new IntersectionObserver(function (seen) {
      visible = seen[seen.length - 1].isIntersecting;
      if (visible) go();
    }).observe(canvas);
    draw(); label(); button.hidden = false;
    set(!matchMedia("(prefers-reduced-motion:reduce)").matches);
  }
  if (window.CIMNOR_WAKE) start(window.CIMNOR_WAKE);
  else fetch("/assets/wake-net.json").then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(start)
    .catch(function () { state.textContent = "The network could not be loaded"; });
})();
