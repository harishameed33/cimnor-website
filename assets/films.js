/* Film gallery: films play only while they are on the screen, so the page stays light on phones. */
(function () {
  if (!window.IntersectionObserver) return; // the films keep their normal video controls
  var still = matchMedia("(prefers-reduced-motion:reduce)").matches;
  document.querySelector(".film-grid").classList.add("films-on");
  document.querySelectorAll(".film").forEach(function (film) {
    var video = film.querySelector("video"), button = film.querySelector("button"), name = film.querySelector("h2").textContent;
    var wanted = !still, visible = false;
    function show() {
      button.textContent = wanted ? "❚❚" : "▶";
      button.classList.toggle("paused", !wanted);
      button.setAttribute("aria-label", (wanted ? "Pause film: " : "Play film: ") + name);
    }
    function update() {
      if (!wanted || !visible) return video.pause();
      var started = video.play();
      if (started) started.catch(function (e) {
        // Some phones block films that start by themselves, for example in low power mode.
        if (e.name === "NotAllowedError") { wanted = false; show(); }
      });
    }
    video.controls = false;
    button.hidden = false;
    button.addEventListener("click", function () { wanted = !wanted; show(); update(); });
    new IntersectionObserver(function (seen) {
      visible = seen[seen.length - 1].isIntersecting;
      update();
    }, { threshold: 0.25 }).observe(film.querySelector(".film-pic"));
    show();
  });
})();
