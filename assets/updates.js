/* CiMNor updates: automatic blog, project and publication entries. Add only other announcements to CIMNOR_UPDATES. */
window.CIMNOR_UPDATES = [
  { date: "2027-01-01", type: "news", title: "A floating wind turbine in wind and waves", url: "/cimflow3d-results.html#floating-turbine", image: "/assets/cimflow3d-floating-wake.jpg", note: "See the 3D wake behind the NREL 5 MW turbine on a floating platform, computed with CiMFlow3D with wind and waves acting together." },
  { date: "2026-12-31", type: "news", title: "Catching sepsis without crying wolf", url: "/sepsis-alarms.html", image: "/assets/sepsis-alarms.jpg", note: "Our new Health and data area opens with a research demo: how many false sepsis alarms can one common blood test remove?" },
  { date: "2026-12-31", type: "news", title: "How few sensors can still catch a seizure?", url: "/seizure-sensors.html", image: "/assets/seizure-sensors.jpg", note: "Switch brain sensors off in our new research demo and see whether a small neural network still raises the alarm." },
  { date: "2026-12-29", type: "news", title: "How do you cool a hot street?", url: "/street-heat.html", image: "/assets/street-heat.jpg", note: "Add trees, shade, grass or water to a city street in our live 3D simulation and see how much cooler it feels to walk there." },
  { date: "2026-12-29", type: "news", title: "Cut a mooring line, see what the wind farm does", url: "/shared-mooring.html", image: "/assets/shared-mooring.jpg", note: "Ten floating wind turbines share their mooring lines. Break one in our live 3D simulation and watch the others take the load." },
  { date: "2026-12-28", type: "news", title: "Try the CiMCAD demo: design a wind turbine", url: "/cimcad.html", image: "/assets/cimcad.jpg", note: "A first demo of our browser tool for blades, floaters and mechanical parts: move the sliders, see the 3D model, save the STEP file." },
  { date: "2026-12-28", type: "news", title: "See how far a wind turbine bends", url: "/turbine-structure.html", image: "/assets/turbine-structure.jpg", note: "Displacement and stress of the NREL 5 MW turbine on a 3D model that you can turn, computed with CiMStruct, our new structural solver." },
  { date: "2026-12-25", type: "news", title: "New film gallery", url: "/gallery.html", image: "/assets/cimflow3d-building-city.jpg", note: "Our simulations as films in one place: wind, floods, ventilation, floating bodies and more." },
  { date: "2026-12-25", type: "news", title: "Film: a floating wind turbine that rolls", url: "/cimflow3d-results.html#wind-turbine", image: "/assets/cimflow3d-turbine-roll.jpg", note: "The wake behind a rolling floating wind turbine, computed with CiMFlow3D." },
  { date: "2026-12-25", type: "news", title: "Try our floating platform tool", url: "/floating-platform.html", image: "/assets/floating-cube.jpg", note: "Set the waves and watch a moored floating platform move in 3D, computed live in your browser." },
  { date: "2026-12-24", type: "news", title: "CiMFlow3D results gallery", url: "/cimflow3d-results.html", image: "/assets/cimflow3d-turbine-swing.jpg", note: "How CiMFlow3D compares with wind tunnel measurements and exact solutions for wind turbines, buildings, ventilation and floods." },
  { date: "2026-12-23", type: "news", title: "Introducing CiMFlow3D", url: "/cimflow3d.html", image: "/assets/cimflow3d-wake.jpg", note: "Our 3D simulation tool for the wakes of fixed and floating wind turbines, with its own app. In development." },
  { date: "2026-12-22", type: "news", title: "Try CiMFlow in your browser", url: "/products.html#cimflow", image: "/assets/cimflow-wake.jpg", note: "Our open-source 2D flow solver now has a live online demo, with the code on GitHub." },
  { date: "2026-12-18", archiveOnly: true, type: "news", title: "Five new engineering guides on AI and CFD", url: "/blog/", image: "/blog/wake.svg", note: "AI agents in CFD, neural-operator surrogates, reinforcement-learning flow control, machine-tuned turbulence constants and PINN time normalisation." },
  { date: "2026-12-18", archiveOnly: true, type: "news", title: "CiMNor blog launched", url: "/blog/", image: "/blog/signal.svg", note: "First guides on validating CFD wake predictions and testing bearing-fault alarm thresholds." },
  { date: "2026-12", type: "membership", title: "Registered expert, European Commission", url: "/people.html#memberships", image: "/assets/eu-emblem.svg", logo: true, note: "EU Funding & Tenders Portal, database of external experts." },
  { date: "2026", type: "editorial", title: "Guest Associate Editor, Frontiers", url: "/people.html#memberships", image: "/assets/icons/frontiers.png", logo: true, note: "Research Topic: Machine Learning for Time-Dependent Multiphysics Systems." },
  { date: "2023", type: "membership", title: "Member, Tekna", url: "/people.html#memberships", image: "/assets/icons/tekna.png", logo: true, note: "The Norwegian Society of Graduate Technical and Scientific Professionals.", label: "Since 2023" }
];

(function () {
  var TYPES = {
    blog: "Blog", publication: "Publication", membership: "Membership",
    editorial: "Editorial", talk: "Talk", project: "Project", news: "News"
  };
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var DELAY = 7000; // ms each slide stays up
  var automaticItems = [];
  var projects = [];

  function shownDate(it) {
    if (it.label) return it.label;
    if (!it.date) return it.type === "project" ? (it.status || "Current project") : "Undated";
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
  function sortItems(items) {
    return items.map(function (it, i) { return { it: it, i: i }; })
      .sort(function (a, b) {
        var da = (String(a.it.date || "") + "-00-00").slice(0, 10);
        var db = (String(b.it.date || "") + "-00-00").slice(0, 10);
        return da < db ? 1 : da > db ? -1 : a.i - b.i;
      }).map(function (x) { return x.it; });
  }
  function sorted(limit) {
    var seen = new Set();
    var items = sortItems(automaticItems.concat(window.CIMNOR_UPDATES || [])).filter(function (it) {
      var key = it.type + "|" + (it.url || "") + (it.type === "blog" && it.url ? "" : "|" + it.title);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    return limit > 0 ? items.slice(0, limit) : items;
  }
  // Hold space for active research even when the blog publishes frequently.
  function homeItems(limit) {
    var items = sorted(0).filter(function (it) { return !it.archiveOnly && (it.type !== "project" || it.active); });
    var active = items.filter(function (it) { return it.type === "project"; });
    var recent = items.filter(function (it) { return it.type !== "project"; });
    var projectSlots = Math.min(active.length, Math.max(1, Math.floor(limit / 3)));
    var featured = recent.slice(0, limit - projectSlots).concat(active.slice(0, projectSlots));
    if (featured.length < limit) {
      featured = featured.concat(active.slice(projectSlots, projectSlots + limit - featured.length));
    }
    return sortItems(featured).slice(0, limit);
  }

  // Read only content already published on CiMNor. No external APIs or scraped news.
  function clean(node) { return node ? (node.textContent || "").replace(/\s+/g, " ").trim() : ""; }
  function dateValue(value) { return /^\d{4}(?:-\d{2}(?:-\d{2})?)?$/.test(value || "") ? value : ""; }
  function localURL(value, base) {
    if (!value) return "";
    try {
      var u = new URL(value, new URL(base, location.origin));
      return u.origin === location.origin && /^https?:$/.test(u.protocol) ? u.pathname + u.search + u.hash : "";
    } catch (_) { return ""; }
  }
  function loadPage(path) {
    return fetch(path, { cache: "no-cache", credentials: "same-origin" }).then(function (response) {
      if (!response.ok) throw new Error("HTTP " + response.status);
      return response.text();
    }).then(function (html) {
      return new DOMParser().parseFromString(html, "text/html");
    }).catch(function () { return null; });
  }
  function readBlogs(doc) {
    if (!doc) return [];
    return Array.from(doc.querySelectorAll(".stories a.story[href]")).map(function (story) {
      var url = localURL(story.getAttribute("href"), "/blog/");
      var title = clean(story.querySelector("h2"));
      var day = story.querySelector("time[datetime]");
      var date = dateValue(day && day.getAttribute("datetime"));
      var imageNode = story.querySelector("img[src]");
      var topics = (story.getAttribute("data-topics") || "").split(/\s+/);
      var image = localURL(story.getAttribute("data-image") || (imageNode && imageNode.getAttribute("src")), "/blog/");
      if (!image) image = topics.includes("maintenance") ? "/blog/signal.svg" : "/blog/wake.svg";
      return { type: "blog", title: title, date: date, url: url, note: clean(story.querySelector("p")), image: image };
    }).filter(function (it) { return it.title && it.url; });
  }
  function readProjects(doc) {
    if (!doc) return [];
    return Array.from(doc.querySelectorAll("main .pagebody article.feature, main article[data-project]")).map(function (card) {
      var titleNode = card.querySelector("h2, h3");
      var wordmark = titleNode && titleNode.querySelector("img[alt]");
      var title = clean(titleNode) || (wordmark && wordmark.getAttribute("alt")) || "";
      var status = clean(card.querySelector(".tag")) || "In development";
      // Existing cards may omit a date; do not invent one.
      var dateNode = card.querySelector("time[datetime]");
      var date = dateValue(card.getAttribute("data-date") || (dateNode && dateNode.getAttribute("datetime")));
      var active = card.getAttribute("data-active") !== "false" && !/\b(completed|archived|closed)\b/i.test(status);
      var paragraphs = Array.from(card.querySelectorAll(".feature-copy p")).map(clean);
      var description = paragraphs.find(function (p) { return p.length > 65; }) || paragraphs[0] || "";
      var art = card.querySelector(".iflowadapt-art img[src], .feature-art img[src], [data-project-image]");
      var image = art && localURL(art.getAttribute("src") || art.getAttribute("data-project-image"), "/projects.html");
      var url = "/projects.html" + (card.id ? "#" + encodeURIComponent(card.id) : "");
      return { type: "project", title: title, status: status, active: active, date: date, url: url,
               note: status + (description ? " — " + description : ""), description: description,
               image: image || "/assets/flow.svg", artwork: Boolean(card.querySelector(".iflowadapt-art")) };
    }).filter(function (it) { return it.title; });
  }
  function readPublications(doc) {
    if (!doc) return [];
    return Array.from(doc.querySelectorAll("main article.pub")).map(function (card) {
      var title = clean(card.querySelector("h3"));
      var status = clean(card.querySelector(".status"));
      var dateNode = card.querySelector("time[datetime]");
      var date = dateValue(card.getAttribute("data-date") || (dateNode && dateNode.getAttribute("datetime")));
      var doi = card.querySelector('a[href^="https://doi.org/"]');
      var url = card.id ? "/publications.html#" + encodeURIComponent(card.id) : (doi ? doi.getAttribute("href") : "/publications.html");
      var detail = clean(card.querySelector("p em"));
      return { type: "publication", title: title, date: date, url: url,
               note: [status, detail].filter(Boolean).join(" — "),
               image: localURL(card.getAttribute("data-image"), "/publications.html") || "/assets/cimnor-share.png" };
    }).filter(function (it) { return it.title; });
  }

  function tag(it) { return el("span", "feed-type feed-" + typeOf(it), TYPES[typeOf(it)]); }
  function time(it) {
    var t = el("time", "feed-date", shownDate(it));
    if (it.date) t.setAttribute("datetime", it.date);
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
    var items = homeItems(parseInt(box.getAttribute("data-limit"), 10) || 6);
    if (!items.length) return;
    var inner = el("div", "ticker-inner container");
    inner.appendChild(el("span", "ticker-label", "Updates"));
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
    var items = homeItems(parseInt(box.getAttribute("data-limit"), 10) || 6);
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
      var media = el("div", "news-media" + (it.logo ? " is-logo" : "") + (it.artwork ? " is-project-art" : "") + (it.image ? "" : " no-image"));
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

  /* ---- active research portfolio (homepage) ---- */
  function renderProjects(box) {
    var active = sortItems(projects.filter(function (it) { return it.active; }));
    if (!active.length) return; // preserve the static fallback
    var fragment = document.createDocumentFragment();
    active.forEach(function (it) {
      var article = el("article", "feature active-project");
      var copy = el("div", "feature-copy");
      copy.appendChild(el("span", "tag", it.status));
      copy.appendChild(el("h3", "", it.title));
      if (it.description) copy.appendChild(el("p", "", it.description));
      copy.appendChild(link(it, "textlink", "Discover the project →"));
      article.appendChild(copy);
      if (it.image) {
        var art = el("div", it.artwork ? "active-project-art" : "feature-art");
        var img = el("img");
        img.src = it.image;
        img.alt = it.title + " — project illustration";
        img.loading = "lazy";
        if (it.artwork) { img.width = 1800; img.height = 1000; }
        else { img.width = 230; img.height = 177; }
        art.appendChild(img);
        article.appendChild(art);
      }
      fragment.appendChild(article);
    });
    box.replaceChildren(fragment);
  }
  function init() {
    if (!document.querySelector("[data-updates], [data-ticker], [data-news], [data-active-projects]")) return;
    Promise.all([loadPage("/blog/"), loadPage("/projects.html"), loadPage("/publications.html")]).then(function (docs) {
      projects = readProjects(docs[1]);
      automaticItems = projects.concat(readPublications(docs[2]), readBlogs(docs[0])); // on the same day a paper ranks above a blog post
      document.querySelectorAll("[data-updates]").forEach(renderList);
      document.querySelectorAll("[data-ticker]").forEach(renderTicker);
      document.querySelectorAll("[data-news]").forEach(renderNews);
      document.querySelectorAll("[data-active-projects]").forEach(renderProjects);
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
