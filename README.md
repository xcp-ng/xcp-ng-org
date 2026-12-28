# XCP-ng website & documentation

This repository holds the sources of two independent sites:

- [**Website**](#website): the [xcp-ng.org](https://xcp-ng.org/) home page, plain static files at the root of the repository.
- [**Documentation**](#documentation): [docs.xcp-ng.org](https://docs.xcp-ng.org), built with Docusaurus.

XCP-ng is the free and open source virtualization platform based on the Xen hypervisor, a Xen Project incubation project hosted by the Linux Foundation.

## Website

### Stack

A static site with no build step and no dependencies:

- plain HTML
- vanilla CSS
- vanilla JavaScript

External resources are loaded from `cdn.vates.tech`: Poppins fonts, the icon font and the cookie consent script. Everything else (blog, forum, docs, mirrors) is linked, not embedded.

### Project structure

```
.
├── index.html          # Home page (content, SEO and social meta tags, JSON-LD)
├── history.html        # Project history (timeline from the blog) and Kickstarter backers
├── sponsors.html       # Redirect to history.html#backers (old URL)
├── style.css           # All styles (design tokens on :root)
├── scripts.js          # Nav, mobile menu, scroll reveal, counters, terminal, tabs, modals
├── assets/             # Logos, favicons, web manifest, sponsor logos, illustrations
│   ├── sponsors/       # Kickstarter sponsor logos ("Open by nature" and history.html)
│   └── img/            # Images of the documentation (not used by the home page)
├── tools/              # Generators for assets (run with Node.js, output committed)
├── llms.txt            # LLM-friendly summary of the project and key links
├── robots.txt          # Crawler rules (all allowed) + blog and forum sitemaps
├── sitemap.xml         # Sitemap index
├── sitemap-pages.xml   # Static pages listed in the sitemap index
├── AGENTS.md           # Guidance for AI coding agents
└── CLAUDE.md           # Imports AGENTS.md for Claude Code
```

The other files at the root (`docs/`, `src/`, `static/`, `blog/`, `docusaurus.config.js`, `sidebars.js`, `babel.config.js`, `package.json`, `deploy.sh`) belong to the documentation.

### Local development

Nothing to install. Serve the repository root with any static server (opening `index.html` directly from disk is not supported):

```sh
# Python
python -m http.server 8000

# Node.js
npx serve .
```

Then open <http://localhost:8000> (or the port shown) and check both desktop and mobile widths.

`assets/xcp-ng-animation.svg` is generated: edit `tools/xcp-ng-animation.gen.js`, then run `node tools/xcp-ng-animation.gen.js` and commit both files.

### Deployment

xcp-ng.org serves the root of this repository as static files, in sync with the `master` branch: like the documentation, which is rebuilt after each push to `master`, merging to `master` publishes the home page. Every file of the repository is therefore publicly reachable: never commit anything private.

When you publish content changes, update `<lastmod>` in `sitemap-pages.xml` and in `sitemap.xml`. When you replace a file under the same name (stylesheet, Open Graph image), bump its `?nocache=` number in `index.html`.

### Updating content

The page is updated by hand: nothing is fetched at runtime. Each update is one pull request that lists every value changed (old → new). Never estimate a value: take it from the sources below, and if a source is not online yet, wait.

All edits are in `index.html` unless stated otherwise.

#### Latest news (each month, or after notable posts)

The "Latest news" section, at the end of the page, shows the 3 most recent blog posts, all tags included (security updates, devblog, RISC-V…). List them with the blog's public Content API key (`reading_time` is only returned when `fields` is left out):

```sh
curl -s "https://xcp-ng.org/blog/ghost/api/content/posts/?key=7e284536043257383006fe39c6&limit=3&include=tags" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{for(const p of JSON.parse(s).posts)console.log({title:p.title,url:p.url,published_at:p.published_at,reading_time:p.reading_time,tag:p.tags[0]?.name,feature_image:p.feature_image,custom_excerpt:p.custom_excerpt})})'
```

For each new post, add an `<a class="post">` card at the top and delete the last one:

- `href`: the post `url`.
- Image: the `feature_image` URL, resized to 600px wide (a few KB instead of several hundred): for images hosted on the blog, insert `/size/w600` after `/content/images`; for Unsplash images, replace `w=2000` with `w=600`. Keep `alt=""` since the title follows.
- Badge: the post's main tag (`Security`, `RISC-V`, `DevBlog`…); only the first card gets the `latest` class.
- Date: `published_at`, written as `Month D, YYYY`, followed by ` · N min read` from `reading_time`.
- Title: the post title.
- Description: one short sentence summarizing the post, based on `custom_excerpt`.

#### New ISO refresh

When a refreshed installation ISO is published (file names carry a date stamp, e.g. `xcp-ng-8.3.0-20260806.iso`):

1. Get the file names and checksums from the mirror:
   ```sh
   curl -sL "https://mirrors.xcp-ng.org/isos/8.3/SHA256SUMS" | sort -k2
   ```
   The file lists every ISO of the branch; keep the lines with the latest date stamp (full and net install, and watch for respins such as `20250606.2`). It is signed (`SHA256SUMS.asc`).
2. Get the sizes (in MiB, rounded):
   ```sh
   curl -sIL "https://mirrors.xcp-ng.org/isos/8.3/<file>.iso?https=1" | grep -i content-length
   ```
3. Update the **download tab** (full ISO and net install links, sizes, SHA256 values) and `llms.txt` (same links, sizes and checksums).
4. Check the release notes link (`docs.xcp-ng.org/releases/...`) still points to the right page.

#### New major release or LTS

Everything from "New ISO refresh", plus:

- Hero version pill and JSON-LD `"softwareVersion"` in `<head>`.
- The older releases tab (which version is now "previous", support status).
- The docs links that carry a version (release notes, upgrade guide).
- Copy that names the version: meta description, OG/Twitter tags, features, `llms.txt`.

#### Hero stats (with any update)

- **Forum posts**: total post count from the forum API:
  ```sh
  curl -s https://xcp-ng.org/forum/api/categories | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).categories.reduce((n,c)=>n+c.totalPostCount,0)))'
  ```
  Round down to the thousand (`data-count="107"` → "107k+"), and update the Community section copy and `llms.txt`.
- **Forum contributors** (Community section copy and `llms.txt`): registered users from the forum API, rounded down to the thousand:
  ```sh
  curl -s https://xcp-ng.org/forum/api/users | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).userCount))'
  ```
- **Downloads**: no public source; the figure is given by the repository owner. Ask them for the current value (the "1.5M+" on the page dates from late 2025).

#### Sponsors (when they change)

Update the logos in the "Open by nature" section of `index.html` and the `#backers` section of `history.html` (`assets/sponsors/`, with `width`/`height` and `alt`).

#### History page (after a milestone)

`history.html` tells the project's story from blog posts. When a milestone is published (major or LTS release, end of life of a release, governance change…), add a `<li class="tl-item">` card in its year (create the `tl-year` block if needed): the date as written in the post, a short title, one or two sentences in the tone of the other cards, and a "Read the post" link to it. Add `key` to the class for the biggest milestones. Every fact must come from the linked post. Keep the wording kind to Citrix and XenServer: they are our upstream, not competitors. If the "Eight years of open virtualization" heading no longer matches, update it.

The "Our story" section of `index.html` (`#story`) teases this page with 5 milestones, each linking to its year (`history.html#y2018`…): when a milestone becomes more significant than one of them (a new major or LTS release, for example), replace the oldest or least relevant step, with the same facts and link as on the history page.

The page uses the same header, footer and legal notice as `index.html`: when you change them in one file, change the other too.

#### Checks before opening the pull request

- `grep -n` the previous value of everything you changed (old version, old ISO date stamp, old checksum) to make sure no occurrence is left in `index.html` and `llms.txt`.
- Served locally: the hero counters end on the right values, the news cards are in order with the right badges, the ISO links download the right files, and the tabs still deep-link (`#install-security`…).

## Documentation

Our documentation is built using [Docusaurus 3](https://docusaurus.io/), a modern static website and documentation generator. It's available at https://docs.xcp-ng.org

### Installation

```
$ npm i
```

### Local Development

```
$ npm run start
```

This command starts a local development server and opens up a browser window. Most changes are reflected live without having to restart the server.

### Build

```
$ npm run build
```

This command generates static content into the `build` directory and can be served using any static contents hosting service.


### Autogeneration

This documentation is automatically rebuilt after each push event on `master` branch.

## Contributing

1. Create a branch.
2. Make your changes and check them locally (for the website, on desktop and mobile widths).
3. Sign off your commits (`git commit -s`): contributions must comply with the [Developer Certificate of Origin](https://docs.xcp-ng.org/project/contributing/#developer-certificate-of-origin-dco).
4. Open a pull request and check both boxes of the template (CC BY-SA 2.0 license, DCO).

## Related links

- [Documentation](https://docs.xcp-ng.org)
- [Blog](https://xcp-ng.org/blog)
- [Forum](https://xcp-ng.org/forum)
- [Source code](https://github.com/xcp-ng)
- [Xen Orchestra](https://xen-orchestra.org)

## License

Contributions are placed under the [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/) license. Copyright © The Linux Foundation®.
