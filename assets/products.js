/* Pause button for the moving picture on the products page. */
document.querySelectorAll("[data-pause]").forEach(function (button) {
  var video = button.parentElement.querySelector("video");
  function show() {
    button.textContent = video.paused ? "▶" : "❚❚";
    button.setAttribute("aria-label", video.paused ? "Play animation" : "Pause animation");
  }
  video.addEventListener("play", show);
  video.addEventListener("pause", show);
  button.addEventListener("click", function () { if (video.paused) video.play(); else video.pause(); });
  show();
  button.hidden = false;
});
