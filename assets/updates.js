/*
  CiMNor "Latest" feed — the ONE place to add news.

  To add an update, copy one line below and edit it. Order does not matter:
  the feed sorts itself newest first. Items with the same date keep the
  order they have here (put the one you want on top first).

    date : "2026-12-18" (day), "2026-12" (month) or "2023" (year)
    type : blog | publication | membership | editorial | talk | news
    title: short headline
    url  : optional link (site path like "/blog/x.html" or a full https link)
    note : optional one-line detail
    label: optional text that replaces the date shown (e.g. "Since 2023")

  The homepage shows the newest few; /updates.html shows everything.
*/
window.CIMNOR_UPDATES = [
  { date: "2026-12-18", type: "blog", title: "Five new engineering guides on AI and CFD", url: "/blog/", note: "AI agents in CFD, neural-operator surrogates, reinforcement-learning flow control, machine-tuned turbulence constants and PINN time normalisation." },
  { date: "2026-12-18", type: "blog", title: "CiMNor blog launched", url: "/blog/", note: "First guides on validating CFD wake predictions and testing bearing-fault alarm thresholds." },
  { date: "2026-12", type: "membership", title: "Registered expert, European Commission", url: "/people.html#memberships", note: "EU Funding & Tenders Portal, database of external experts." },
  { date: "2026", type: "editorial", title: "Guest Associate Editor, Frontiers", url: "/people.html#memberships", note: "Research Topic: Machine Learning for Time-Dependent Multiphysics Systems." },
  { date: "2023", type: "membership", title: "Member, Tekna", url: "/people.html#memberships", note: "The Norwegian Society of Graduate Technical and Scientific Professionals.", label: "Since 2023" }
];

(function () {
  var TYPES = {
    blog: "Blog", publication: "Publication", membership: "Membership",
    editorial: "Editorial", talk: "Talk", news: "News"
  };
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function shownDate(d) {
    var p = String(d).split("-");
    if (p.length === 3) return Number(p[2]) + " " + MONTHS[p[1] - 1] + " " + p[0];
    if (p.length === 2) return MONTHS[p[1] - 1] + " " + p[0];
    return p[0];
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }

  function render(box) {
    var items = (window.CIMNOR_UPDATES || []).map(function (it, i) { return { it: it, i: i }; });
    items.sort(function (a, b) {
      // pad partial dates so "2026-12" sorts with the start of that month
      var da = (a.it.date + "-00-00").slice(0, 10), db = (b.it.date + "-00-00").slice(0, 10);
      return da < db ? 1 : da > db ? -1 : a.i - b.i;
    });
    var limit = parseInt(box.getAttribute("data-limit"), 10);
    if (limit > 0) items = items.slice(0, limit);

    var list = el("ol", "feed");
    items.forEach(function (x) {
      var it = x.it, type = TYPES[it.type] ? it.type : "news";
      var li = el("li", "feed-item");
      var time = el("time", "feed-date", it.label || shownDate(it.date));
      time.setAttribute("datetime", it.date);
      li.appendChild(time);
      li.appendChild(el("span", "feed-type feed-" + type, TYPES[type]));
      var body = el("div", "feed-body");
      var title;
      if (it.url) {
        title = el("a", "feed-title", it.title);
        title.href = it.url;
        if (/^https?:/.test(it.url)) title.rel = "noopener";
      } else {
        title = el("span", "feed-title", it.title);
      }
      body.appendChild(title);
      if (it.note) body.appendChild(el("p", "feed-note", it.note));
      li.appendChild(body);
      list.appendChild(li);
    });
    box.innerHTML = "";
    box.appendChild(list);
  }

  function init() {
    document.querySelectorAll("[data-updates]").forEach(render);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
