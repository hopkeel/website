// Serves public/ on http://localhost:4321 the way Cloudflare Pages would, so the headers can be checked before a
// deploy: _headers rules apply in file order, a header set twice is comma-joined, "! Name" detaches what earlier
// rules set, _redirects is honoured, a missing page gets 404.html with status 404, and /download/<file> runs the
// Pages Function in functions/download/. Node builtins only.

import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = fileURLToPath(new URL("./public", import.meta.url));
const PORT = Number(process.env.PORT) || 4321;
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".woff2": "font/woff2",
  ".webp": "image/webp",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
};

const pattern = (p) => new RegExp(`^${p.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}$`);

function parseHeaders(text) {
  const rules = [];
  for (const line of text.split("\n")) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    if (!/^\s/.test(line)) rules.push({ match: pattern(line.trim()), ops: [] });
    else {
      const t = line.trim();
      const rule = rules.at(-1);
      if (t.startsWith("! ")) rule.ops.push({ detach: t.slice(2).toLowerCase() });
      else {
        const i = t.indexOf(":");
        rule.ops.push({ name: t.slice(0, i).trim(), value: t.slice(i + 1).trim() });
      }
    }
  }
  return rules;
}

export function headersFor(rules, path) {
  const set = new Map(); // lower-case name -> [name, value]
  for (const r of rules.filter((r) => r.match.test(path)))
    for (const op of r.ops) {
      if (op.detach) set.delete(op.detach);
      else {
        const k = op.name.toLowerCase();
        set.set(k, set.has(k) ? [op.name, `${set.get(k)[1]}, ${op.value}`] : [op.name, op.value]);
      }
    }
  return Object.fromEntries(set.values());
}

const download = await import(new URL("./functions/download/[file].js", import.meta.url));
const rules = parseHeaders(readFileSync(join(OUT, "_headers"), "utf8"));
const redirects = readFileSync(join(OUT, "_redirects"), "utf8")
  .split("\n")
  .filter((l) => l.trim() && !l.startsWith("#"))
  .map((l) => l.trim().split(/\s+/));

createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const fn = path.match(/^\/download\/([^/]+)$/);
  if (fn) {
    // As on Pages, _headers does not apply to a Function's response.
    const r = await download.onRequestGet({ params: { file: fn[1] } });
    res.writeHead(r.status, Object.fromEntries(r.headers));
    return res.end(await r.text());
  }
  const redirect = redirects.find(([from]) => from === path);
  if (redirect) {
    res.writeHead(Number(redirect[2] || 302), { Location: redirect[1] });
    return res.end();
  }
  let file = normalize(join(OUT, path));
  if (!file.startsWith(OUT)) file = join(OUT, "404.html");
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
  if (!existsSync(file) && existsSync(`${file}.html`)) file = `${file}.html`;
  const found = existsSync(file) && !/\/_(headers|redirects)$/.test(file);
  if (!found) file = join(OUT, "404.html");
  res.writeHead(found ? 200 : 404, {
    "Content-Type": TYPES[extname(file)] ?? "application/octet-stream",
    ...headersFor(rules, path),
  });
  res.end(readFileSync(file));
}).listen(PORT, () => console.log(`http://localhost:${PORT}`));
