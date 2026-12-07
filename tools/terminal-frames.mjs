// Captures the frames of the Terminal scene's animation from the app's visual harness. Run once when it changes:
//
//   (in the app repo's ui/)  bunx vite --port 5199 --strictPort
//   NODE_PATH=<a folder with playwright-core> node tools/terminal-frames.mjs <frames dir>
//   python3 tools/terminal-anim.py <frames dir>
//
// The harness's terminal scene shows a fixed screen (SCREEN in ui/src/visual/ipc.ts). This script rewrites that
// constant in the module Vite serves, once per frame, so the session types itself out; the app repo is not changed.
// Set CHROME to a Chromium binary if Playwright's own isn't installed.
import { chromium } from "playwright-core";

const G = (t) => `\x1b[32m${t}\x1b[0m`, B = (t) => `\x1b[34m${t}\x1b[0m`, Y = (t) => `\x1b[33m${t}\x1b[0m`, C = (t) => `\x1b[36m${t}\x1b[0m`, D = (t) => `\x1b[2m${t}\x1b[0m`;
const P = `${G("deploy@prod-db")}:${B("~")}$ `;
const LINES = [
  `${P}systemctl status postgresql@16-main --no-pager | head -6`,
  `${G("●")} postgresql@16-main.service - PostgreSQL Cluster 16-main`,
  `     Loaded: loaded (/lib/systemd/system/postgresql@.service; enabled-runtime; preset: enabled)`,
  `     Active: ${G("active (running)")} since Mon 2026-10-26 06:50:12 UTC; 41 days ago`,
  `   Main PID: 912 (postgres)`,
  `      Tasks: 14 (limit: 76896)`,
  `     Memory: 17.2G`,
  `${P}df -h /var/lib/postgresql`,
  `Filesystem      Size  Used Avail Use% Mounted on`,
  `/dev/nvme1n1    915G  637G  278G  70% /var/lib/postgresql`,
  `${P}tail -n 4 /var/log/postgresql/postgresql-16-main.log`,
  `${D("2026-12-06 10:01:58 UTC [41822]")} LOG:  checkpoint starting: time`,
  `${D("2026-12-06 10:02:12 UTC [41822]")} LOG:  checkpoint complete: wrote 2318 buffers (1.8%)`,
  `${D("2026-12-06 10:02:30 UTC [52211]")} ${C("app@orders")} LOG:  duration: 1243.512 ms  statement: SELECT count(*) FROM orders WHERE status = 'open'`,
  `${D("2026-12-06 10:02:31 UTC [52211]")} ${C("app@orders")} ${Y("WARNING")}:  there is no transaction in progress`,
  `${P}psql -d orders -c "SELECT status, count(*) FROM orders GROUP BY 1 ORDER BY 2 DESC;"`,
  `  status   | count`,
  `-----------+--------`,
  ` delivered | 184213`,
  ` shipped   |   3120`,
  ` open      |    842`,
  ` cancelled |    517`,
  `(4 rows)`,
  ``,
  P,
];

// The session as steps: type each command a few characters at a time, then show its output at once.
const steps = [];
const out = [];
let i = 0;
while (i < LINES.length) {
  const line = LINES[i];
  if (line.startsWith(P) && line.length > P.length) {
    const cmd = line.slice(P.length);
    for (let k = 0; k <= cmd.length; k += 4) steps.push({ text: [...out, P + cmd.slice(0, k)].join("\r\n"), ms: k === 0 ? 500 : 70 });
    steps.push({ text: [...out, line].join("\r\n"), ms: 350 });
    out.push(line);
    i++;
    const block = [];
    while (i < LINES.length && !LINES[i].startsWith(P)) block.push(LINES[i++]);
    out.push(...block);
    steps.push({ text: [...out, P].join("\r\n"), ms: 1400 });
  } else i++;
}
steps[steps.length - 1].ms = 4000;
const b = await chromium.launch({ executablePath: process.env.CHROME });
const p = await b.newPage({ viewport: { width: 1400, height: 820 }, colorScheme: "dark" });
let screen = "";
await p.route(/\/src\/visual\/ipc\.ts/, async (r) => {
  const res = await r.fetch(); const t = await res.text();
  await r.fulfill({ response: res, body: t.replace(/const SCREEN = \[[\s\S]*?\]\.join\([^)]*\);/, `const SCREEN = ${JSON.stringify(screen)};`) });
});
const D2 = process.argv[2] ?? "frames"; (await import("node:fs")).mkdirSync(D2, { recursive: true });
const durations = [];
for (const [n, st] of steps.entries()) {
  screen = st.text;
  await p.goto("http://localhost:5199/visual.html?s=terminal", { waitUntil: "networkidle" });
  await p.waitForTimeout(1800);
  await p.evaluate(() => document.activeElement?.blur());
  await p.mouse.move(0, 819);
  await p.screenshot({ path: `${D2}/f${String(n).padStart(3, "0")}.png` });
  durations.push(st.ms);
}
(await import("node:fs")).writeFileSync(`${D2}/durations.json`, JSON.stringify(durations));
console.log(steps.length, "frames");
await b.close();
