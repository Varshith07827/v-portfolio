/* Light snow over the rest of the page: same gravity, drag and wind idea, in 2D. */
(function () {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const c = document.createElement("canvas"); c.className = "flurry"; c.setAttribute("aria-hidden", "true"); document.body.appendChild(c);
  const g = c.getContext("2d"), hero = document.getElementById("scene") && document.getElementById("top");
  const flakes = Array.from({ length: innerWidth < 800 ? 70 : 160 }, () => ({ x: Math.random() * innerWidth, y: Math.random() * innerHeight, r: 0.8 + Math.random() ** 2 * 2.6, vx: 0, p: Math.random() * 6.283 }));
  let last = performance.now();
  requestAnimationFrame(function tick(now) {
    const dt = Math.min((now - last) / 1000, 0.05), t = now / 1000; last = now;
    if (c.width !== innerWidth || c.height !== innerHeight) { c.width = innerWidth; c.height = innerHeight; }
    g.clearRect(0, 0, c.width, c.height);
    const from = hero && hero.classList.contains("live") ? Math.max(0, hero.getBoundingClientRect().bottom) : 0; // the 3D scene has its own snow
    const wind = 14 + Math.sin(t * 0.23) * 22 + Math.sin(t * 0.71 + 2) * 12;
    g.fillStyle = "rgba(255,255,255,.75)";
    for (const f of flakes) {
      f.vx += (wind - f.vx) * dt * 2;
      f.x = (f.x + (f.vx + Math.sin(t * 2 + f.p) * 12) * dt + c.width) % c.width;
      f.y += (18 + f.r * 22) * dt;
      if (f.y > c.height) { f.y = -4; f.x = Math.random() * c.width; }
      if (f.y > from) { g.beginPath(); g.arc(f.x, f.y, f.r, 0, 6.283); g.fill(); }
    }
    requestAnimationFrame(tick);
  });
})();
