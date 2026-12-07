# hopkeel.dev

The public website for [Hopkeel](https://github.com/hopkeel/hopkeel), an open-source desktop SSH client. A
single static page plus a 404, served by Cloudflare Pages.

It ships one small script (`src/glow.js`, a pointer glow on the background grid; the page works fully without
it), makes no requests to other sites, and has no trackers or analytics. Fonts are
self-hosted.

## Build and preview

You need Node 20 or later. There are no npm dependencies.

```sh
node build.mjs      # writes public/
node serve.mjs      # serves public/ on http://localhost:4321, applying _headers and _redirects
```

`npm run preview` does both.

`public/` is committed, so a deploy doesn't depend on the build running. Run the build and commit `public/`
whenever `src/` changes.

## Cloudflare Pages settings

| Setting | Value |
|---|---|
| Framework preset | None |
| Build command | `node build.mjs` |
| Build output directory | `public` |
| Environment variable | `NODE_VERSION` = `20` (or later) |

Pages finds `functions/` at the repository root on its own; it needs no setting.

The custom domain (hopkeel.dev) is set in the Cloudflare dashboard. There is no `CNAME` file.

## What's where

| Path | What it is |
|---|---|
| `src/index.html`, `src/404.html` | The pages. `{{name}}` placeholders and `asset:` paths are filled in by the build. |
| `src/style.css` | The one stylesheet. |
| `src/fonts/` | Inter, Space Grotesk and JetBrains Mono (latin subsets, from the app's font packages), with their OFL licences. |
| `src/img/` | Screenshots as WebP and PNG, the favicon, touch icon and Open Graph image. Made by `tools/images.py`. |
| `src/img/source/` | The app's original screenshots, from the app repo's `docs/images/`. |
| `src/_headers`, `src/_redirects` | Security and cache headers; `/download` and `/source` redirects. |
| `functions/download/[file].js` | A Pages Function: `/download/appimage` (and `deb`, `rpm`, `dmg`, `exe`, `msi`, `sha256sums`) redirects to that file in the latest GitHub release, reading the version from the release's `latest.json`. |
| `build.mjs` | The build: content-hashes assets, fills in the pages, writes `public/`. |
| `serve.mjs` | A local server that applies `_headers` the way Cloudflare Pages does. |
| `tools/terminal-frames.mjs`, `tools/terminal-anim.py` | Remake the Terminal scene's animation (an animated WebP; reduced motion gets its last frame as a still). See the comment at the top of `terminal-frames.mjs`. |
| `tools/images.py` | Remakes `src/img/` from `src/img/source/`. Needs Python 3 and Pillow. Its outputs are committed. |

## How the build works

- Fonts, images and the stylesheet get a content hash in their names (`style.d22bd20ef3.css`) and go to
  `public/assets/`. `_headers` caches `/assets/*` for a year as immutable. A changed file gets a new name,
  so nobody keeps a stale copy.
- HTML is cached for five minutes.
- The CSP is `default-src 'self'; script-src 'self'; style-src 'self'` with no third-party origins. The
  build fails if a page contains an inline `<script>`, a `<style>`, a `style=` attribute or an inline event handler.
- On Cloudflare Pages a header set by two matching rules is comma-joined, so the `/assets/*` rule
  detaches `Cache-Control` (`! Cache-Control`) before setting its own. `serve.mjs` merges the same way, so
  the local preview shows the real headers.

## Updating for a new release

Nothing to do: the download links always go to the latest release. If the release's file names change, update
the names in `functions/download/[file].js`.

## Updating the screenshots

Copy the new PNGs from the app repo's `docs/images/` into `src/img/source/`, then run
`python3 tools/images.py`, `node build.mjs`, and commit.
