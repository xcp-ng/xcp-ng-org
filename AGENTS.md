# AGENTS.md

Guidance for AI coding agents (Claude Code, Codex, Cursor, etc.) working on this repository. Human-oriented docs, including the update checklists, are in `README.md`, which stays the single source of truth for procedures: follow it instead of duplicating its steps here.

## What this is

Source of the home page of https://xcp-ng.org/: a single-page hub for XCP-ng, the open source virtualization platform (a Xen Project incubation project hosted by the Linux Foundation). Plain HTML + vanilla CSS + vanilla JS: no build step, no package manager, no tests, no linter. It links out to the other parts of the project rather than duplicating them: docs (docs.xcp-ng.org), blog (xcp-ng.org/blog, Ghost), forum (xcp-ng.org/forum, NodeBB), mirrors (mirrors.xcp-ng.org).

This repository holds two independent sites: this home page, at the repository root, and the Docusaurus sources of docs.xcp-ng.org (`docs/`, `src/`, `static/`, `docusaurus.config.js`, `sidebars.js`, `package.json`…), described in the "Documentation" section of `README.md`. This file covers the home page. Do not touch the Docusaurus part when working on the home page, and vice versa. Exception: `assets/img/` belongs to the documentation (its pages link to those images, also as `https://xcp-ng.org/assets/img/...`); the home page uses the other folders of `assets/`.

## Running locally

```sh
python -m http.server 8000   # or: npx serve .
```

Serve the folder rather than opening `index.html` from disk. Check changes at desktop and mobile widths (breakpoints in `style.css` are mobile-first `min-width` queries at roughly 600/700/900/1000px).

## Architecture

- **`index.html`**: the single page. The `<head>` carries SEO/Open Graph/Twitter meta and a JSON-LD `SoftwareApplication` block (`softwareVersion`). Sections: `nav`/mobile menu, hero, `#download` (tabbed install paths: download, from XenServer, from VMware, management, security, older releases), `#features`, "Open by nature" (governance and sponsors), `#community`, `#mirrors` (the live mirror map, embedded from mirrors.xcp-ng.org/live), latest news, a discreet pro support note, footer, and a `#legal-notice` modal. External resources come from Vates infrastructure: Poppins fonts and the icon font from `cdn.vates.tech`, the cookie consent script `cdn.vates.tech/rgpd/xcp-ng-org.js`.
- **`scripts.js`**: one flat file of independent behaviors, each keyed off IDs/attributes in `index.html`, so renaming an ID in the HTML breaks the matching JS:
  - `.reveal` elements fade in via IntersectionObserver, with a timeout safety net so content is never left hidden; the `js` class on `<html>` lets CSS hide reveal content only when JS runs.
  - `[data-count]` (+ optional `data-dec`) animated counters. Values go through `parseFloat`, so `1.5` needs `data-dec="1"`.
  - `#term` typed terminal animation: its commands live in the `seq` array in JS, not in HTML. `#copyBtn` copies them.
  - `#bitfield` canvas background, paused when the tab is hidden.
  - Modals: any `.modal` with an `id` is opened by `[data-modal-open="<id>"]`, closed by `[data-modal-close="<id>"]`/Escape, and is deep-linkable via `#<id>`.
  - Tabs in `#install-tabs`: `.tab-btn` ↔ `.tab-panel`, deep-linkable via `#install-<name>` (e.g. `#install-security`).
  - `.live-map iframe[data-src]`: the live mirror map gets its `src` only when `#mirrors` nears the screen, and is unloaded after a minute in a hidden tab. Its server caps simultaneous streams: keep the section low on the page and never set `src` directly in the HTML.
  - Animations respect `prefers-reduced-motion`.
- **`style.css`**: design tokens on `:root`. The type scale is restricted to the `--fs-*` variables ("only these 7 sizes are allowed sitewide") and font weights to `--fw-regular/medium/semibold` (no 300/900 for Poppins here). Use the tokens instead of raw values.
- **`assets/`**: logos, favicons, web manifest, `sponsors/` logos, and SVG illustrations. `assets/xcp-ng-animation.svg` is **generated**: edit `tools/xcp-ng-animation.gen.js` and run `node tools/xcp-ng-animation.gen.js`, never hand-edit the SVG.
- **`llms.txt`**, **`robots.txt`** (all crawlers allowed, AI crawlers included; declares the blog and forum sitemaps), **`sitemap.xml`** (sitemap index) → **`sitemap-pages.xml`** (the home page). The blog and forum publish their own sitemap indexes, which cannot be nested in ours: they are declared in `robots.txt` instead.

`style.css` is referenced with a `?nocache=N` query string; bump it when a change must bypass caches. Do the same for images whose file is replaced under the same name, especially the Open Graph image.

## Content kept in sync

The same facts appear in several places, which must change together:

- **Current release** (`8.3 LTS`): hero pill, JSON-LD `softwareVersion`, download tab, older releases tab, `llms.txt`.
- **ISO** (file name with its date stamp, size, SHA256, net install variant): download tab, security tab, `llms.txt`.
- **Hero stats** (downloads, forum posts): hero `data-count` values and `llms.txt`.
- **Product description**: visible copy, meta description, OG/Twitter tags, JSON-LD, `llms.txt`.
- **Sponsors**: "Open by nature" logos in `index.html` and the `#backers` section of `history.html`.
- **Header, footer and legal notice**: duplicated in `index.html` and `history.html` (no templating).
- **Project milestones**: the history timeline in `history.html` and its 5-step teaser in the "Our story" section of `index.html` (`#story`).

`history.html` is the project history: a timeline built only from blog posts (each card links its source) and the Kickstarter backers. It replaces the old `sponsors.html`. Keep its tone kind to Citrix and XenServer, the upstream XCP-ng was forked from because of open source convictions, not rivalry.

Facts must come from a source, never from an estimate: the mirrors (`mirrors.xcp-ng.org/isos/<version>/SHA256SUMS`), the blog and forum APIs, the docs release notes. `README.md` lists the commands.

## Update tasks

The page is refreshed by hand, never by a script fetching data at runtime. The checklists are in the "Updating content" section of `README.md`: follow them step by step and report every value changed (old → new) in the PR description. When doing these tasks:

- Get dates, titles and tags of news posts from the Ghost Content API (key and command in `README.md`); never copy marketing copy, and keep card text in the tone and length of the existing cards.
- If a source (blog post, ISO, release notes) is not online yet, stop and say so instead of guessing.
- Update `<lastmod>` in `sitemap-pages.xml` and `sitemap.xml` when publishing content changes.

## Contribution rules

This is a Linux Foundation project. Contributions are under CC BY-SA 2.0 and must comply with the Developer Certificate of Origin (see `pull_request_template.md` and https://docs.xcp-ng.org/project/contributing/#developer-certificate-of-origin-dco): sign off commits (`git commit -s`). Never imply that Vates owns XCP-ng: Vates is the main contributor and offers optional commercial support, which the page keeps discreet.
