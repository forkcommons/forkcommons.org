# forkcommons.org

The website for Fork Commons: free, open-source software for town halls, local newsrooms, public media and shared workshops, run by Forkcommons, a Colorado nonprofit corporation that exists to hold it in trust for the public.

[Website](https://forkcommons.org) · [Fork Commons on GitHub](https://github.com/forkcommons) · [TownLight on GitHub](https://github.com/townlight)

## How the site is built

The pages at the root of this repository are generated. Do not edit them by hand.

- `site/data/products.json` lists every program, product, core component and workshop tool, with its status and links.
- `site/src/pages/*.html.tmpl` hold the words and layout of each page. Product tables, counts, and each program page's name, summary, audience, buttons and release note are `{{tokens}}`. Other page words are plain text in the templates. The `.tmpl` ending keeps GitHub Pages from serving the templates as pages.
- `site/src/build.ts` fills the tokens from `products.json`. A page with no products in a group loses that table. If products land in a group a page has no table for, the build stops with an error.
- `site/data/project-pages.json` holds the title, description and words of each project page. Every entry with status live or released needs one. `site/data/licenses.json` holds each repository's license as GitHub reports it.
- The build also writes `projects/` (the directory of every project and one page per live or released one), `404.html`, `robots.txt`, `sitemap.xml`, `llms.txt`, and a canonical tag on every page.
- `site/src/site.css`, `interior.css` and `home.css` are the styles. `site/src/assets/` holds the fonts, photos and drawings. Photo sources and licenses are in `site/src/assets/photos/credits.json` and on `credits.html`.
- `data/site-inventory.json` records where each repository's own website lives.

To rebuild, run `node site/src/build.ts` with Node 22.18 or newer, then copy the files from `site/dist/` to the repository root.

GitHub Pages serves the repository root at forkcommons.org (see `CNAME`).

## Project status

Forkcommons is a Colorado nonprofit corporation. Its application for 501(c)(3) tax-exempt status is in process and not yet approved. The site lists each product's status as Live, Released, Beta, Preview, In development, Planned or Archived, taken from that product's own repository.
