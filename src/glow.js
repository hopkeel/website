// Lights the background grid around the pointer. Decoration only: without this script the grid is simply unlit.
// Writes --mx/--my through the CSSOM, which the CSP's style-src 'self' allows (it blocks style attributes only).
if (matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches) {
  const hosts = [...document.querySelectorAll("[data-glow]")];
  let x = 0;
  let y = 0;
  let frame = 0;
  const paint = () => {
    frame = 0;
    for (const host of hosts) {
      if (!host.classList.contains("glow-on")) continue;
      const r = host.getBoundingClientRect();
      host.style.setProperty("--mx", `${x - r.left}px`);
      host.style.setProperty("--my", `${y - r.top}px`);
    }
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(paint);
  };
  // Content the glow must not sit behind: it lights only open background.
  const CONTENT = ".top, .hero-text, .route, .scene-text, .scene-shot, .scene-stops";
  addEventListener("pointermove", (e) => {
    x = e.clientX;
    y = e.clientY;
    const overContent = e.target.closest(CONTENT);
    for (const host of hosts) host.classList.toggle("glow-on", host.contains(e.target) && !overContent);
    schedule();
  }, { passive: true });
  document.documentElement.addEventListener("pointerleave", () => {
    for (const host of hosts) host.classList.remove("glow-on");
  });
  // The page moves under a still pointer when it scrolls.
  addEventListener("scroll", schedule, { passive: true });
}
