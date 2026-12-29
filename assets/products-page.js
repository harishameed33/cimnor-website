/* Products page: clips play only while they are on the screen; each has a pause button. */
(function () {
  // Old links to the CiMFlow details, which now have their own page.
  if (/^#(validation|start|cite)$/.test(location.hash)) return location.replace("/cimflow.html" + location.hash);
  document.querySelectorAll("[data-clips]").forEach(function (box) {
    var videos = [].slice.call(box.querySelectorAll("video")), button = document.createElement("button");
    var wanted = true, visible = false;
    button.type = "button";
    button.className = "pp-stop";
    (box.querySelector(".pp-foot") || box).appendChild(button);
    function show() {
      button.textContent = wanted ? "❚❚ Pause" : "▶ Play";
      button.setAttribute("aria-label", (wanted ? "Pause: " : "Play: ") + box.dataset.clips);
    }
    function update() {
      videos.forEach(function (video) {
        if (!wanted || !visible) return video.pause();
        var started = video.play();
        // Some phones block clips that start by themselves, for example in low power mode.
        if (started) started.catch(function (e) { if (e.name === "NotAllowedError") { wanted = false; show(); } });
      });
    }
    button.addEventListener("click", function () { wanted = !wanted; show(); update(); });
    box.addEventListener("clipchange", update);
    if (window.IntersectionObserver) new IntersectionObserver(function (seen) {
      visible = seen[seen.length - 1].isIntersecting;
      update();
    }, { threshold: 0.15 }).observe(box);
    else { visible = true; update(); }
    show();
  });

  var tabs = document.querySelector(".pp-tabs");
  if (!tabs) return;
  var figure = tabs.parentElement, film = figure.querySelector("video"), notes = figure.querySelectorAll("figcaption span");
  tabs.hidden = false;
  tabs.addEventListener("click", function (e) {
    var chosen = e.target.closest("button");
    if (!chosen || chosen.getAttribute("aria-pressed") === "true") return;
    [].forEach.call(tabs.children, function (tab, i) {
      tab.setAttribute("aria-pressed", tab === chosen);
      notes[i].hidden = tab !== chosen;
    });
    film.poster = "/assets/" + chosen.dataset.film + ".jpg";
    film.src = "/assets/" + chosen.dataset.film + ".mp4";
    film.setAttribute("aria-label", chosen.dataset.alt);
    figure.dispatchEvent(new Event("clipchange"));
  });
})();
