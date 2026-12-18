/*
  CiMNor news & updates — the ONE place to add news.

  To add an update, copy one line below and edit it. Order does not matter:
  everything sorts itself newest first. Items with the same date keep the
  order they have here (put the one you want on top first).

    date : "2026-12-18" (day), "2026-12" (month) or "2023" (year)
    type : blog | publication | membership | editorial | talk | news
    title: short headline
    url  : optional link (site path like "/blog/x.html" or a full https link)
    note : optional one-line detail
    label: optional text that replaces the date shown (e.g. "Since 2023")
    image: optional picture for the homepage slideshow
           (an illustration like "/blog/wake.svg" fills the card;
            add logo: true for a small logo such as "/assets/icons/tekna.png")

  Where it appears:
    homepage slideshow + list  -> newest 6
    scrolling ticker on top    -> newest 6
    /updates.html              -> everything
*/
window.CIMNOR_UPDATES = [
  { date: "2026-12-18", type: "blog", title: "Five new engineering guides on AI and CFD", url: "/blog/", image: "/blog/wake.svg", note: "AI agents in CFD, neural-operator surrogates, reinforcement-learning flow control, machine-tuned turbulence constants and PINN time normalisation." },
  { date: "2026-12-18", type: "blog", title: "CiMNor blog launched", url: "/blog/", image: "/blog/signal.svg", note: "First guides on validating CFD wake predictions and testing bearing-fault alarm thresholds." },
  { date: "2026-12", type: "membership", title: "Registered expert, European Commission", url: "/people.html#memberships", image: "/assets/eu-emblem.svg", logo: true, note: "EU Funding & Tenders Portal, database of external experts." },
  { date: "2026", type: "editorial", title: "Guest Associate Editor, Frontiers", url: "/people.html#memberships", image: "/assets/icons/frontiers.png", logo: true, note: "Research Topic: Machine Learning for Time-Dependent Multiphysics Systems." },
  { date: "2023", type: "membership", title: "Member, Tekna", url: "/people.html#memberships", image: "/assets/icons/tekna.png", logo: true, note: "The Norwegian Society of Graduate Technical and Scientific Professionals.", label: "Since 2023" }
];

(function () {
  var TYPES = {
    blog: "Blog", publication: "Publication", membership: "Membership",
    editorial: "Editorial", talk: "Talk", news: "News"
  };
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var DELAY = 7000; // ms each slide stays up

  function shownDate(it) {
    if (it.label) return it.label;
    var p = String(it.date).split("-");
    if (p.length === 3) return Number(p[2]) + " " + MONTHS[p[1] - 1] + " " + p[0];
    if (p.length === 2) return MONTHS[p[1] - 1] + " " + p[0];
    return p[0];
  }
  function typeOf(it) { return TYPES[it.type] ? it.type : "news"; }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }
  function link(it, cls, text) {
    var a = el(it.url ? "a" : "span", cls, text);
    if (it.url) {
      a.href = it.url;
      if (/^https?:/.test(it.url)) a.rel = "noopener";
    }
    return a;
  }
  function sorted(limit) {
    var items = (window.CIMNOR_UPDATES || []).map(function (it, i) { return { it: it, i: i }; });
    items.sort(function (a, b) {
      var da = (a.it.date + "-00-00").slice(0, 10), db = (b.it.date + "-00-00").slice(0, 10);
      return da < db ? 1 : da > db ? -1 : a.i - b.i;
    });
    items = items.map(function (x) { return x.it; });
    return limit > 0 ? items.slice(0, limit) : items;
  }
  function tag(it) { return el("span", "feed-type feed-" + typeOf(it), TYPES[typeOf(it)]); }
  function time(it) {
    var t = el("time", "feed-date", shownDate(it));
    t.setAttribute("datetime", it.date);
    return t;
  }

  /* ---- plain list (/updates.html) ---- */
  function renderList(box) {
    var list = el("ol", "feed");
    sorted(parseInt(box.getAttribute("data-limit"), 10)).forEach(function (it) {
      var li = el("li", "feed-item");
      li.appendChild(time(it));
      li.appendChild(tag(it));
      var body = el("div", "feed-body");
      body.appendChild(link(it, "feed-title", it.title));
      if (it.note) body.appendChild(el("p", "feed-note", it.note));
      li.appendChild(body);
      list.appendChild(li);
    });
    box.innerHTML = "";
    box.appendChild(list);
  }

  /* ---- scrolling ticker (under the homepage hero) ---- */
  function renderTicker(box) {
    var items = sorted(parseInt(box.getAttribute("data-limit"), 10) || 6);
    if (!items.length) return;
    var inner = el("div", "ticker-inner container");
    inner.appendChild(el("span", "ticker-label", "Latest"));
    var view = el("div", "ticker-view");
    var track = el("div", "ticker-track");
    for (var copy = 0; copy < 2; copy++) { // two copies make a seamless loop
      var group = el("div", "ticker-group");
      if (copy) group.setAttribute("aria-hidden", "true");
      items.forEach(function (it) {
        var a = link(it, "ticker-item");
        if (copy) a.tabIndex = -1;
        a.appendChild(el("span", "ticker-dot feed-" + typeOf(it)));
        a.appendChild(el("b", null, it.title));
        a.appendChild(el("span", "ticker-when", shownDate(it)));
        group.appendChild(a);
      });
      track.appendChild(group);
    }
    view.appendChild(track);
    inner.appendChild(view);
    box.innerHTML = "";
    box.appendChild(inner);
    box.hidden = false;
    // speed: about 45px per second whatever the length
    requestAnimationFrame(function () {
      var w = track.firstChild.getBoundingClientRect().width;
      track.style.animationDuration = Math.max(20, w / 45) + "s";
    });
  }

  /* ---- slideshow + list (homepage) ---- */
  function renderNews(box) {
    var items = sorted(parseInt(box.getAttribute("data-limit"), 10) || 6);
    if (!items.length) return;
    var stage = el("div", "news-stage");
    stage.setAttribute("aria-roledescription", "carousel");
    stage.setAttribute("aria-label", "News and updates");
    var list = el("ol", "news-list");
    var slides = [], rows = [];

    items.forEach(function (it, i) {
      var s = link(it, "news-slide news-" + typeOf(it));
      s.setAttribute("role", "group");
      s.setAttribute("aria-roledescription", "slide");
      s.setAttribute("aria-label", (i + 1) + " of " + items.length);
      var media = el("div", "news-media" + (it.logo ? " is-logo" : "") + (it.image ? "" : " no-image"));
      media.appendChild(el("span", "news-mesh"));
      if (it.image) {
        var img = el("img");
        img.src = it.image;
        img.alt = "";
        img.loading = i ? "lazy" : "eager";
        media.appendChild(img);
      } else {
        media.appendChild(el("span", "news-glyph", TYPES[typeOf(it)].charAt(0)));
      }
      s.appendChild(media);
      var copy = el("div", "news-copy");
      var meta = el("div", "news-meta");
      meta.appendChild(tag(it));
      meta.appendChild(time(it));
      copy.appendChild(meta);
      copy.appendChild(el("h3", "news-title", it.title));
      if (it.note) copy.appendChild(el("p", "news-note", it.note));
      if (it.url) copy.appendChild(el("span", "textlink", "Read more →"));
      s.appendChild(copy);
      stage.appendChild(s);
      slides.push(s);

      var li = el("li");
      var b = el("button", "news-row");
      b.type = "button";
      b.appendChild(el("span", "news-row-date", shownDate(it)));
      b.appendChild(el("span", "news-row-title", it.title));
      b.appendChild(el("span", "news-progress"));
      b.addEventListener("click", function () { go(i, true); });
      li.appendChild(b);
      list.appendChild(li);
      rows.push(b);
    });

    var controls = el("div", "news-controls");
    var prev = el("button", "news-btn", "←"); prev.type = "button"; prev.setAttribute("aria-label", "Previous update");
    var pause = el("button", "news-btn"); pause.type = "button";
    var next = el("button", "news-btn", "→"); next.type = "button"; next.setAttribute("aria-label", "Next update");
    var count = el("span", "news-count");
    controls.appendChild(prev); controls.appendChild(pause); controls.appendChild(next); controls.appendChild(count);

    var main = el("div", "news-main");
    main.appendChild(stage);
    main.appendChild(controls);
    box.innerHTML = "";
    box.appendChild(main);
    box.appendChild(list);

    var cur = 0, timer = 0, userPaused = false, hover = false;
    function setPauseLabel() {
      pause.textContent = userPaused ? "▶" : "❚❚";
      pause.setAttribute("aria-label", userPaused ? "Play slideshow" : "Pause slideshow");
      box.classList.toggle("is-paused", userPaused || hover);
    }
    function schedule() {
      clearTimeout(timer);
      if (!userPaused && !hover && !document.hidden && items.length > 1) timer = setTimeout(function () { go(cur + 1); }, DELAY);
    }
    function go(n, fromUser) {
      cur = (n + items.length) % items.length;
      slides.forEach(function (s, i) {
        var on = i === cur;
        s.classList.toggle("is-active", on);
        s.setAttribute("aria-hidden", on ? "false" : "true");
        s.tabIndex = on ? 0 : -1;
      });
      rows.forEach(function (r, i) {
        r.classList.toggle("is-active", i === cur);
        r.setAttribute("aria-current", i === cur ? "true" : "false");
        // restart the progress bar
        var bar = r.querySelector(".news-progress");
        bar.style.animation = "none"; void bar.offsetWidth; bar.style.animation = "";
      });
      count.textContent = (cur + 1) + " / " + items.length;
      if (fromUser) { stage.setAttribute("aria-live", "polite"); } else { stage.setAttribute("aria-live", "off"); }
      schedule();
    }
    prev.addEventListener("click", function () { go(cur - 1, true); });
    next.addEventListener("click", function () { go(cur + 1, true); });
    pause.addEventListener("click", function () { userPaused = !userPaused; setPauseLabel(); schedule(); });
    box.addEventListener("mouseenter", function () { hover = true; setPauseLabel(); schedule(); });
    box.addEventListener("mouseleave", function () { hover = false; setPauseLabel(); go(cur); });
    box.addEventListener("focusin", function () { hover = true; setPauseLabel(); schedule(); });
    box.addEventListener("focusout", function (e) { if (!box.contains(e.relatedTarget)) { hover = false; setPauseLabel(); schedule(); } });
    box.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") { go(cur + 1, true); e.preventDefault(); }
      if (e.key === "ArrowLeft") { go(cur - 1, true); e.preventDefault(); }
    });
    var x0 = null;
    stage.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    stage.addEventListener("touchend", function (e) {
      if (x0 === null) return;
      var dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 40) go(cur + (dx < 0 ? 1 : -1), true);
    });
    document.addEventListener("visibilitychange", schedule);
    box.style.setProperty("--news-delay", DELAY + "ms");
    setPauseLabel();
    go(0);
  }

  function init() {
    document.querySelectorAll("[data-updates]").forEach(renderList);
    document.querySelectorAll("[data-ticker]").forEach(renderTicker);
    document.querySelectorAll("[data-news]").forEach(renderNews);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
