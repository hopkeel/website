// Builds hopkeel.dev into public/, which Cloudflare Pages serves as is. Node builtins only.
//
// Fonts, images and the stylesheet get a content hash in their names and live in public/assets/, so they can be
// cached for a year (see src/_headers): a changed file is a new name, never a stale copy. Order matters: hash the
// fonts and images, write their names into the CSS, hash the CSS, then write every name into the HTML.

import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(fileURLToPath(import.meta.url));
const SRC = join(ROOT, "src");
const OUT = join(ROOT, "public");
const SITE = "https://hopkeel.dev";

// The release the download links point at. Asset names carry the version, so bump this with each release.
const VERSION = "0.1.1";
const DL = `https://github.com/hopkeel/hopkeel/releases/download/v${VERSION}/`;
const FILES = {
  appimage: `Hopkeel_${VERSION}_amd64.AppImage`,
  deb: `Hopkeel_${VERSION}_amd64.deb`,
  rpm: `Hopkeel-${VERSION}-1.x86_64.rpm`,
  dmg: `Hopkeel_${VERSION}_universal.dmg`,
  exe: `Hopkeel_${VERSION}_x64-setup.exe`,
  msi: `Hopkeel_${VERSION}_x64_en-US.msi`,
};

// Served at fixed names (other sites and browsers ask for them by name), so they are not hashed.
const STABLE = ["og.png", "favicon.ico", "apple-touch-icon.png"];

const hash = (buf) => createHash("sha256").update(buf).digest("hex").slice(0, 10);
const hashedName = (name, buf) => `${basename(name, extname(name))}.${hash(buf)}${extname(name)}`;

rmSync(OUT, { recursive: true, force: true });
mkdirSync(join(OUT, "assets"), { recursive: true });

// asset:<path under src> -> /assets/<hashed name>
const assets = new Map();
const emit = (rel) => {
  const buf = readFileSync(join(SRC, rel));
  const name = hashedName(rel, buf);
  writeFileSync(join(OUT, "assets", name), buf);
  assets.set(`asset:${rel}`, `/assets/${name}`);
};
for (const f of readdirSync(join(SRC, "fonts")).filter((f) => f.endsWith(".woff2"))) emit(`fonts/${f}`);
for (const f of readdirSync(join(SRC, "img")).filter((f) => /\.(webp|png)$/.test(f) && !STABLE.includes(f)))
  emit(`img/${f}`);

const resolveAssets = (text, file) => {
  const out = text.replace(/asset:[\w./-]+/g, (ref) => {
    const url = assets.get(ref);
    if (!url) throw new Error(`${file}: no such asset ${ref}`);
    return url;
  });
  return out;
};

emit("glow.js");

const css = resolveAssets(readFileSync(join(SRC, "style.css"), "utf8"), "style.css");
const cssName = hashedName("style.css", css);
writeFileSync(join(OUT, "assets", cssName), css);

const title = "Hopkeel: SSH for teams, kept in your own git";
const desc =
  "An open-source desktop SSH client for Linux, macOS and Windows. Team vaults sync through your own git remote, and passwords and keys are end-to-end encrypted.";
const base = `<link rel="stylesheet" href="/assets/${cssName}">
<link rel="preload" href="${assets.get("asset:fonts/space-grotesk-latin-600-normal.woff2")}" as="font" type="font/woff2" crossorigin>
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta name="theme-color" content="#0e1013">`;
// Only the home page is canonical and shareable; the 404 is noindex and gets the basics alone.
const share = `<link rel="canonical" href="${SITE}/">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Hopkeel">
<meta property="og:url" content="${SITE}/">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${desc}">
<meta property="og:image" content="${SITE}/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="The Hopkeel logo and the words: SSH for teams, kept in your own git.">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${title}">
<meta name="twitter:description" content="${desc}">
<meta name="twitter:image" content="${SITE}/og.png">`;

const vars = { version: VERSION, dl: DL, ...Object.fromEntries(Object.entries(FILES).map(([k, v]) => [`f.${k}`, v])) };

for (const page of ["index.html", "404.html"]) {
  const pageVars = { ...vars, head: page === "index.html" ? `${base}\n${share}` : base };
  let html = readFileSync(join(SRC, page), "utf8").replace(/\{\{([\w.]+)\}\}/g, (m, k) => {
    if (!(k in pageVars)) throw new Error(`${page}: unknown placeholder ${m}`);
    return pageVars[k];
  });
  html = resolveAssets(html, page);
  // The CSP allows no inline script or style (src/_headers); fail the build rather than ship a page it blocks.
  const inline = html.match(/<script(?![^>]*\ssrc=)|<style|\sstyle=|\son[a-z]+=/i);
  if (inline) throw new Error(`${page}: inline ${inline[0].trim()} would be blocked by the CSP`);
  writeFileSync(join(OUT, page), html);
}

for (const f of STABLE) copyFileSync(join(SRC, "img", f), join(OUT, f));
for (const f of ["favicon.svg", "_headers", "_redirects", "robots.txt"]) copyFileSync(join(SRC, f), join(OUT, f));
mkdirSync(join(OUT, "licenses"));
for (const f of readdirSync(join(SRC, "fonts")).filter((f) => f.startsWith("LICENSE")))
  copyFileSync(join(SRC, "fonts", f), join(OUT, "licenses", f.replace("LICENSE-", "font-")));

console.log(`built public/ (${assets.size} hashed assets, ${cssName})`);
