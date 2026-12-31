#!/usr/bin/env python3
"""Search-engine and social-sharing metadata for cimnor.org.

Run from the repository root after adding or editing a page or blog post:

    python3 tools/seo.py

It rewrites the <head> of every page with a consistent set of tags
(title, description, canonical URL, Open Graph, Twitter card, JSON-LD
structured data) and regenerates sitemap.xml and feed.xml.
It is safe to run repeatedly: it only touches the tags it manages.

New blog posts need nothing here. Their <title>, meta description,
<h1> and <time datetime> are read from the post itself, and their order
comes from the cards in blog/index.html (newest first).
"""
import html
import json
import re
import subprocess
from pathlib import Path

SITE = "https://cimnor.org"
NAME = "CiMNor"
FULL_NAME = "CiMNor: Computational Intelligence, Mechanics and Modelling"
SHARE_IMAGE = SITE + "/assets/cimnor-share.png"
LOGO = SITE + "/assets/cimnorlogo.jpg"
ROOT = Path(__file__).resolve().parent.parent
SKIP = {"googleb45102873e6974f8.html"}

ORCID = "https://orcid.org/0000-0001-7815-1624"
SCHOLAR = "https://scholar.google.com/citations?user=KqfKyqYAAAAJ"

# Titles and descriptions for the fixed pages. Descriptions stay under
# about 160 characters so search results show them in full.
PAGES = {
    "index.html": (
        "CiMNor | Computational Intelligence, Mechanics &amp; Modelling Research",
        "CiMNor is an independent research initiative in Norway working on "
        "scientific machine learning, computational fluid dynamics and surrogate modelling.",
    ),
    "about.html": (
        "About CiMNor | Independent Research Initiative in Ås, Norway",
        "CiMNor is an independently operated research initiative in Ås, Norway, "
        "linking computational science, data-driven modelling and physics-informed AI.",
    ),
    "research.html": (
        "Research: Scientific Machine Learning, CFD &amp; Surrogate Models | CiMNor",
        "CiMNor research areas: physics-informed machine learning, computational fluid "
        "dynamics, moving-boundary flows and reduced-order surrogate modelling.",
    ),
    "projects.html": (
        "Projects: Machine Learning for Unsteady Flows | CiMNor",
        "Explore CiMNor research projects, including FEG-NET for unsteady wake forecasting "
        "and iFlowAdapt for intelligent, adaptive flow modelling.",
    ),
    "products.html": (
        "Products: Flow, Structure and 3D Design Software | CiMNor",
        "Software from CiMNor: CiMFlow3D for wind, water and air, open-source CiMFlow, "
        "CiMCAD for 3D design in your browser, and CiMStruct for bending and stress.",
    ),
    "cimflow.html": (
        "CiMFlow: an Open-Source 2D Flow Solver in Python | CiMNor",
        "CiMFlow is a free Python CFD solver for 2D incompressible flow, with a live "
        "browser demo and built-in benchmarks. Code on GitHub, preprint on Zenodo.",
    ),
    "cimflow3d.html": (
        "CiMFlow3D: 3D Wake Simulation for Floating Wind Turbines | CiMNor",
        "CiMFlow3D simulates the 3D wakes of fixed and floating wind turbines on one "
        "graphics card, with a browser app to set up, run and explore each case.",
    ),
    "floating-platform.html": (
        "Floating Platform Motion in Waves: Live Simulation | CiMNor",
        "Set the waves and watch a moored floating platform move in 3D. A live CiMNor calculation in your browser, compared with published OC4 data.",
    ),
    "shared-mooring.html": (
        "Shared Mooring Line Break: Live Farm Simulation | CiMNor",
        "Cut a mooring line in a floating wind farm and watch ten turbines react in 3D. Live CiMFlow3D simulation, compared with published NREL numbers.",
    ),
    "health.html": (
        "Health and Data: Sepsis and Seizure Research Demos | CiMNor",
        "What routine medical data can already tell: sepsis alarms from a blood test and seizure detection with fewer sensors. Open patient data, live research demos.",
    ),
    "sepsis-alarms.html": (
        "Sepsis Prediction from a Blood Count: Fewer False Alarms | CiMNor",
        "Move the alarm level and see how many sepsis patients a blood count catches, and how CRP removes one false alarm in five. A CiMNor research demo.",
    ),
    "seizure-sensors.html": (
        "Seizure Detection with Fewer EEG Sensors: Live Demo | CiMNor",
        "Switch EEG sensors off on a head and see whether a small neural network still catches a real epileptic seizure. A CiMNor research demo in your browser.",
    ),
    "street-heat.html": (
        "Street Heat Simulation: Trees, Shade and Wind in 3D | CiMNor",
        "Add trees, shade, grass or water to a hot city street in 3D and see how much cooler it feels. Live CiMFlow3D demo, compared with measurements.",
    ),
    "turbine-structure.html": (
        "Wind Turbine Bending and Stress in 3D: NREL 5 MW | CiMNor",
        "Turn a 3D wind turbine and see how far its blades and tower bend. Displacement and stress of the NREL 5 MW from CiMStruct, compared with published results.",
    ),
    "cimcad.html": (
        "CiMCAD: Wind Turbine Blade and Floater Design in 3D | CiMNor",
        "Free demo: design a wind turbine blade, floater or mechanical part in your browser. Move sliders, see it in 3D, save STEP, STL and drawings.",
    ),
    "gallery.html": (
        "Gallery: Simulation Renderings | CiMNor",
        "Watch CiMNor simulation renderings: floating wind turbines, wind in a city, floods, room air, floating bodies and wings, each with a link to the details.",
    ),
    "cimflow3d-results.html": (
        "CiMFlow3D Results: Comparisons with Measurements | CiMNor",
        "See how CiMFlow3D compares with wind tunnel measurements and exact solutions "
        "for wind turbine wakes, buildings, room air flow and floods.",
    ),
    "ai-machine-learning.html": (
        "AI and Machine Learning: Live Examples | CiMNor",
        "Move a slider and watch a neural network draw a flow, and see how a model finds a worn valve from one pressure signal. Two AI examples from CiMNor.",
    ),
    "computational-mechanics.html": (
        "Computational Mechanics: Flutter of Flexible Wings | CiMNor",
        "Turn up the wind and see when a very flexible wing starts to shake. A live CiMNor calculation, compared with published wind tunnel measurements.",
    ),
    "publications.html": (
        "Publications | CiMNor",
        "Peer-reviewed publications, manuscripts and open research outputs from CiMNor "
        "in computational fluid dynamics and scientific machine learning.",
    ),
    "people.html": (
        "People: Dr. Haris Hameed Mian | CiMNor",
        "Meet the people behind CiMNor, led by Dr. Haris Hameed Mian, a researcher in "
        "computational fluid dynamics and scientific machine learning.",
    ),
    "contact.html": (
        "Contact CiMNor | Research Collaboration and Enquiries",
        "Contact CiMNor in Norway for scientific correspondence, research collaboration "
        "proposals and general enquiries.",
    ),
    "blog/index.html": (
        "Research Blog: CFD, Machine Learning &amp; Maintenance | CiMNor",
        "Practical engineering guides to new research in CFD, scientific machine "
        "learning, flow control and predictive maintenance, from CiMNor.",
    ),
}

# Fixed pages with their own share image instead of the CiMNor one.
SHARE_IMAGES = {
    "cimcad.html": (SITE + "/assets/cimcad-share.jpg", "CiMCAD: a wind turbine on a floater, designed with sliders"),
    "gallery.html": (SITE + "/assets/cimflow3d-share.jpg", "CiMFlow3D: wake of a wind turbine in motion"),
    "cimflow.html": (SITE + "/assets/cimflow-share.png", "CiMFlow: open-source 2D flow solver in Python"),
    "floating-platform.html": (SITE + "/assets/floating-platform-share.jpg", "A cube with the CiMNor logo floating in waves, held by chains"),
    "shared-mooring.html": (SITE + "/assets/shared-mooring-share.jpg", "Floating wind turbines tied together by mooring lines, one of them drifting after a line break"),
    "health.html": (SITE + "/assets/sepsis-alarms-share.jpg", "Dots for 1,000 hospital patients, coloured by whether a sepsis alarm was right"),
    "sepsis-alarms.html": (SITE + "/assets/sepsis-alarms-share.jpg", "Dots for 1,000 hospital patients, coloured by whether a sepsis alarm was right"),
    "seizure-sensors.html": (SITE + "/assets/seizure-sensors-share.jpg", "A head seen from above with its EEG sensors, beside brain signals during a seizure"),
    "street-heat.html": (SITE + "/assets/street-heat-share.jpg", "3D model of a city street with buildings and trees, coloured by surface temperature"),
    "turbine-structure.html": (SITE + "/assets/turbine-structure-share.jpg", "Wind turbine coloured by displacement and by stress"),
    "cimflow3d.html": (SITE + "/assets/cimflow3d-share.jpg", "CiMFlow3D: wake of a wind turbine in motion"),
    "cimflow3d-results.html": (SITE + "/assets/cimflow3d-share.jpg", "CiMFlow3D: wake of a wind turbine in motion"),
}
CIMFLOW_CODE = {
    "@type": "SoftwareSourceCode",
    "@id": SITE + "/cimflow.html",
    "name": "CiMFlow",
    "description": PAGES["cimflow.html"][1],
    "url": SITE + "/cimflow.html",
    "codeRepository": "https://github.com/harishameed33/cimflow",
    "programmingLanguage": "Python",
    "version": "0.4.0",
    "license": "https://opensource.org/license/mit",
    "author": {"@id": SITE + "/people.html#haris"},
    "publisher": {"@id": SITE + "/#organization"},
    "citation": "https://doi.org/10.5281/zenodo.25520988",
}

# Shorter descriptions for posts whose own description runs long.
POST_DESCRIPTIONS = {
    "blog/agent-cfd-evidence.html":
        "An AI agent finished 28 of 30 OpenFOAM tasks in a new urban wind benchmark, "
        "but its numbers held up on six. The evidence to demand before trusting it.",
    "blog/bearing-alarms.html":
        "A recent study caught all 16 bearing faults at two thresholds. We work through "
        "the alarm counts and test a cutoff against a pump’s maintenance history.",
    "blog/drl-wall-sensors.html":
        "Reinforcement learning cut drag on a stalled wing by about 58% using only wall "
        "pressure sensors. How to read that number before trying it on hardware.",
    "blog/neural-operator-separation.html":
        "Surface pressure is the easy part. A recent airfoil study shows why flow "
        "surrogates miss skin friction and separation first, and the term that decides it.",
    "blog/pinn-time-normalization.html":
        "Normalising in time cut a PINN’s pressure error from 71.8% to under 0.1% on a "
        "cylinder with fast-growing inflow, at no extra compute. Here’s why it works.",
    "blog/tuned-turbulence-constants.html":
        "Reinforcement learning tuned five SST coefficients during a RANS run and cut "
        "the error by 39%. Why a 10% change to one constant can move the log law.",
}

MANAGED = [
    r"<title>.*?</title>",
    r'<meta name="description"[^>]*>',
    r'<meta name="robots"[^>]*>',
    r'<meta property="(?:og|article):[^"]*"[^>]*>',
    r'<meta name="twitter:[^"]*"[^>]*>',
    r'<link rel="canonical"[^>]*>',
    r'<link rel="alternate" type="application/rss\+xml"[^>]*>',
    r'<script type="application/ld\+json">.*?</script>',
    r"<!-- seo -->",
    r"<!-- /seo -->",
]


def attr(text):
    """Escape plain text for an HTML attribute (leaves existing entities)."""
    return html.escape(html.unescape(text), quote=True)


def plain(text):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", text))).strip()


def git_date(path):
    out = subprocess.run(
        ["git", "log", "-1", "--format=%cs", "--", str(path)],
        cwd=ROOT, capture_output=True, text=True,
    ).stdout.strip()
    return out or None


def url_for(rel):
    if rel == "index.html":
        return SITE + "/"
    if rel.endswith("/index.html"):
        return SITE + "/" + rel[: -len("index.html")]
    return SITE + "/" + rel


def jsonld(data):
    text = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    return '<script type="application/ld+json">' + text.replace("</", "<\\/") + "</script>"


ORG = {
    "@type": "ResearchOrganization",
    "@id": SITE + "/#organization",
    "name": NAME,
    "alternateName": "Computational Intelligence, Mechanics and Modelling",
    "url": SITE + "/",
    "logo": LOGO,
    "image": SHARE_IMAGE,
    "email": "contact@cimnor.org",
    "description": PAGES["index.html"][1],
    "address": {"@type": "PostalAddress", "addressLocality": "Ås", "addressCountry": "NO"},
    "founder": {"@id": SITE + "/people.html#haris"},
    "knowsAbout": [
        "Scientific machine learning", "Computational fluid dynamics",
        "Physics-informed neural networks", "Reduced-order modelling",
        "Surrogate modelling", "Moving-boundary flows",
    ],
}
PERSON = {
    "@type": "Person",
    "@id": SITE + "/people.html#haris",
    "name": "Haris Hameed Mian",
    "honorificPrefix": "Dr.",
    "jobTitle": "Founder and Research Lead",
    "url": SITE + "/people.html",
    "worksFor": {"@id": SITE + "/#organization"},
    "sameAs": [ORCID, SCHOLAR],
    "knowsAbout": ORG["knowsAbout"],
}


def crumbs(items):
    return {
        "@type": "BreadcrumbList",
        "itemListElement": [
            {"@type": "ListItem", "position": i + 1, "name": n, "item": u}
            for i, (n, u) in enumerate(items)
        ],
    }


def process(path, post_order):
    rel = path.relative_to(ROOT).as_posix()
    src = path.read_text(encoding="utf-8")
    if "</head>" not in src:
        return None
    head, body = src.split("</head>", 1)

    old_title = re.search(r"<title>(.*?)</title>", head, re.S)
    old_desc = re.search(r'<meta name="description" content="([^"]*)"', head)
    title = old_title.group(1).strip() if old_title else NAME
    desc = old_desc.group(1) if old_desc else PAGES["index.html"][1]
    if rel in PAGES:
        title, desc = PAGES[rel]
    desc = POST_DESCRIPTIONS.get(rel, desc)

    for pat in MANAGED:
        head = re.sub(pat, "", head, flags=re.S)

    url = url_for(rel)
    is_404 = rel == "404.html"
    is_post = rel.startswith("blog/") and rel != "blog/index.html"
    h1 = re.search(r"<h1[^>]*>(.*?)</h1>", body, re.S)
    headline = plain(h1.group(1)) if h1 else plain(title)
    published = re.search(r'<time datetime="([^"]+)"', body)
    published = published.group(1) if published else None
    modified = git_date(path) or published
    if published and modified and modified < published:
        modified = published

    share, share_alt = SHARE_IMAGES.get(rel, (SHARE_IMAGE, FULL_NAME))

    tags = ["<!-- seo -->", f"<title>{title}</title>",
            f'<meta name="description" content="{attr(desc)}">']
    if is_404:
        tags.append('<meta name="robots" content="noindex">')
    else:
        og_title = headline if is_post else plain(title)
        tags += [
            f'<link rel="canonical" href="{url}">',
            f'<link rel="alternate" type="application/rss+xml" title="CiMNor blog" href="{SITE}/feed.xml">',
            f'<meta property="og:site_name" content="{NAME}">',
            f'<meta property="og:type" content="{"article" if is_post else "website"}">',
            f'<meta property="og:title" content="{attr(og_title)}">',
            f'<meta property="og:description" content="{attr(desc)}">',
            f'<meta property="og:url" content="{url}">',
            f'<meta property="og:image" content="{share}">',
            '<meta property="og:image:width" content="1200">',
            '<meta property="og:image:height" content="630">',
            f'<meta property="og:image:alt" content="{attr(share_alt)}">',
            '<meta property="og:locale" content="en_GB">',
            '<meta name="twitter:card" content="summary_large_image">',
        ]
        if is_post and published:
            tags.append(f'<meta property="article:published_time" content="{published}">')
            if modified:
                tags.append(f'<meta property="article:modified_time" content="{modified}">')

        graph = []
        if rel == "index.html":
            graph += [ORG, {
                "@type": "WebSite", "@id": SITE + "/#website", "url": SITE + "/",
                "name": NAME, "alternateName": FULL_NAME, "inLanguage": "en",
                "publisher": {"@id": SITE + "/#organization"},
            }]
        elif rel == "people.html":
            graph += [PERSON, crumbs([("Home", SITE + "/"), ("People", url)])]
        elif rel == "blog/index.html":
            graph += [{
                "@type": "Blog", "@id": url + "#blog", "url": url, "name": "CiMNor research blog",
                "description": plain(desc), "inLanguage": "en",
                "publisher": {"@id": SITE + "/#organization"},
                "blogPost": [{"@id": url_for(p) + "#article"} for p in post_order],
            }, crumbs([("Home", SITE + "/"), ("Blog", url)])]
        elif is_post:
            article = {
                "@type": "BlogPosting", "@id": url + "#article",
                "mainEntityOfPage": url, "url": url, "headline": headline,
                "description": plain(desc), "image": SHARE_IMAGE, "inLanguage": "en",
                "author": {"@type": "Organization", "@id": SITE + "/#organization", "name": NAME, "url": SITE + "/"},
                "publisher": {"@type": "Organization", "@id": SITE + "/#organization", "name": NAME,
                              "logo": {"@type": "ImageObject", "url": LOGO}},
                "isPartOf": {"@id": SITE + "/blog/#blog"},
            }
            if published:
                article["datePublished"] = published
                article["dateModified"] = modified or published
            graph += [article, crumbs([("Home", SITE + "/"), ("Blog", SITE + "/blog/"), (headline, url)])]
        else:
            graph += [{"@type": "WebPage", "@id": url, "url": url, "name": plain(title),
                       "description": plain(desc), "isPartOf": {"@id": SITE + "/#website"},
                       "about": {"@id": SITE + "/#organization"}},
                      crumbs([("Home", SITE + "/"), (headline, url)])]
            if rel == "cimflow.html":
                graph.append(CIMFLOW_CODE)
        if graph:
            tags.append(jsonld({"@context": "https://schema.org", "@graph": graph}))
    tags.append("<!-- /seo -->")

    block = "".join(tags)
    viewport = re.search(r'<meta name="viewport"[^>]*>', head)
    if viewport:
        head = head[: viewport.end()] + block + head[viewport.end():]
    else:
        head = head + block
    out = head + "</head>" + body
    if out != src:
        path.write_text(out, encoding="utf-8")
    return {"rel": rel, "url": url, "title": headline, "desc": plain(desc),
            "published": published, "modified": modified, "post": is_post, "404": is_404}


def main():
    index = (ROOT / "blog/index.html").read_text(encoding="utf-8")
    post_order = []
    for slug in re.findall(r'href="/blog/([a-z0-9-]+\.html)"', index):
        if "blog/" + slug not in post_order and (ROOT / "blog" / slug).exists():
            post_order.append("blog/" + slug)

    pages = sorted(p for p in ROOT.glob("*.html") if p.name not in SKIP)
    pages += [ROOT / "blog/index.html"] + [ROOT / p for p in post_order]
    extra = sorted(p for p in (ROOT / "blog").glob("*.html")
                   if p.relative_to(ROOT).as_posix() not in post_order and p.name != "index.html")
    pages += extra

    info = [i for i in (process(p, post_order) for p in pages) if i]

    # Sitemap: home first, then the other pages, the blog and its posts.
    rank = {"index.html": 0}
    entries = sorted((i for i in info if not i["404"]),
                     key=lambda i: (rank.get(i["rel"], 2 if i["rel"].startswith("blog/") else 1)))
    lines = ['<?xml version="1.0" encoding="UTF-8"?>',
             '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for i in entries:
        lastmod = i["modified"] or i["published"]
        lines.append(f"<url><loc>{i['url']}</loc>" + (f"<lastmod>{lastmod}</lastmod>" if lastmod else "") + "</url>")
    lines.append("</urlset>")
    (ROOT / "sitemap.xml").write_text("\n".join(lines) + "\n", encoding="utf-8")

    # RSS feed of blog posts, newest first.
    from email.utils import format_datetime
    from datetime import datetime, timezone
    by_rel = {i["rel"]: i for i in info}
    items = []
    for rel in post_order:
        i = by_rel.get(rel)
        if not i:
            continue
        pub = ""
        if i["published"]:
            d = datetime.fromisoformat(i["published"]).replace(hour=12, tzinfo=timezone.utc)
            pub = f"<pubDate>{format_datetime(d)}</pubDate>"
        items.append(f"<item><title>{html.escape(i['title'])}</title><link>{i['url']}</link>"
                     f"<guid isPermaLink=\"true\">{i['url']}</guid>{pub}"
                     f"<description>{html.escape(i['desc'])}</description></item>")
    feed = ('<?xml version="1.0" encoding="UTF-8"?>\n'
            '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>'
            f"<title>CiMNor research blog</title><link>{SITE}/blog/</link>"
            f'<atom:link href="{SITE}/feed.xml" rel="self" type="application/rss+xml"/>'
            f"<description>{html.escape(PAGES['blog/index.html'][1])}</description>"
            "<language>en</language>" + "".join(items) + "</channel></rss>\n")
    (ROOT / "feed.xml").write_text(feed, encoding="utf-8")
    print(f"Updated {len(info)} pages, sitemap.xml ({len(entries)} URLs) and feed.xml ({len(items)} posts).")


if __name__ == "__main__":
    main()
