/* Results gallery: pause button for the animations, and any picture can be enlarged. */
(function () {
  document.querySelectorAll("[data-gif]").forEach(function (button) {
    var img = button.parentElement.querySelector("img"), film = img.getAttribute("src"), moving = true;
    button.addEventListener("click", function () {
      moving = !moving;
      img.src = moving ? film : img.dataset.still;
      button.textContent = moving ? "❚❚" : "▶";
      button.setAttribute("aria-label", moving ? "Pause animation" : "Play animation");
    });
  });
  var box = document.querySelector(".res-box");
  if (!box || !box.showModal) return;
  var place = box.querySelector("div"), text = box.querySelector("p");
  document.querySelectorAll(".res").forEach(function (fig) {
    var pic = fig.querySelector("img");
    function open() {
      var big = pic.cloneNode(true);
      big.removeAttribute("loading");
      place.replaceChildren(big);
      text.textContent = fig.querySelector("h3").textContent;
      box.showModal();
    }
    fig.querySelector(".res-open").addEventListener("click", open);
    pic.addEventListener("click", open);
  });
  box.querySelector("button").addEventListener("click", function () { box.close(); });
  box.addEventListener("click", function (e) { if (e.target === box) box.close(); });
  box.addEventListener("close", function () { place.replaceChildren(); });
})();
