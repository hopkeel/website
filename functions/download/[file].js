// /download/<file> sends the browser to that file in the latest release, so the site never names a version.
// Release asset names carry the version, so the version is read from the release's latest.json (the app's updater
// manifest), cached at the edge for five minutes. If that fails, the release page is the fallback.

const REPO = "https://github.com/hopkeel/hopkeel/releases";
const FILES = {
  appimage: (v) => `Hopkeel_${v}_amd64.AppImage`,
  deb: (v) => `Hopkeel_${v}_amd64.deb`,
  rpm: (v) => `Hopkeel-${v}-1.x86_64.rpm`,
  dmg: (v) => `Hopkeel_${v}_universal.dmg`,
  exe: (v) => `Hopkeel_${v}_x64-setup.exe`,
  msi: (v) => `Hopkeel_${v}_x64_en-US.msi`,
  sha256sums: () => "SHA256SUMS",
};

const go = (to) => new Response(null, { status: 302, headers: { Location: to, "Cache-Control": "no-store" } });

export async function onRequestGet({ params }) {
  const name = FILES[params.file];
  if (!name) return new Response("Not found", { status: 404 });
  try {
    const res = await fetch(`${REPO}/latest/download/latest.json`, { cf: { cacheTtl: 300, cacheEverything: true } });
    const { version } = await res.json();
    // The version goes into a URL: accept only a plain release number.
    if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`unexpected version ${version}`);
    return go(`${REPO}/download/v${version}/${name(version)}`);
  } catch {
    return go(`${REPO}/latest`);
  }
}
