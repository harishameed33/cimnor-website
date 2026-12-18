# CiMNor research website

An independent research initiative site for [cimnor.org](https://cimnor.org).

## Publish using GitHub Pages
1. Create a **new public repository** in your GitHub account named `cimnor-website` (do not use or overwrite your existing personal portfolio repository).
2. Upload **the contents** of this folder to the repository root, preserving the `assets/` directory.
3. In GitHub **Settings → Pages**, select **Deploy from a branch → main → /(root)**.
4. In Settings → Pages, set custom domain to `cimnor.org`. (A `CNAME` file is included.)
5. In Spaceship DNS, add GitHub Pages A records for `@` and optionally `www` CNAME. See https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site .
6. Keep Zoho MX, SPF, DKIM and verification TXT records unchanged. Enable HTTPS after DNS has propagated.

## Update content
Edit the HTML files directly on GitHub, or clone locally. Shared styles are in `assets/style.css`.

- **News & updates** (homepage ticker + slideshow, and `/updates.html`): add one line to `assets/updates.js`. It sorts itself newest first. Give it an `image` to show a picture in the slideshow (`logo: true` for small logos).
- **Publications**: copy the commented template in `publications.html` into "In progress" or "Published" and set the status label (Submitted / Under review / Accepted / Published).

## Note
The site is intentionally a launch-stage institution-style website: no invented publications, jobs, facilities or team members.

## Search and sharing metadata
After adding or editing a page or blog post, run `python3 tools/seo.py` from the repository root. It refreshes titles, descriptions, canonical URLs, social-sharing tags and structured data on every page, and regenerates `sitemap.xml` and `feed.xml`. Page titles and descriptions for the fixed pages live at the top of that script.
