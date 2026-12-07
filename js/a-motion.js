/* Smooth scrolling and scroll-linked motion for the agentic build. Skipped entirely for reduced motion. */
(function () {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  let lenis = null;
  if (window.Lenis) {
    lenis = new Lenis({ lerp: 0.085, smoothWheel: true, wheelMultiplier: 0.95, anchors: { offset: -80 } });
    window.lenis = lenis;
    document.documentElement.style.scrollBehavior = "auto";           // Lenis does the easing now
    const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
  }

  // parallax: screenshots drift inside their frames, chapter numerals lag behind the text, the hero eases away
  const vh = () => innerHeight;
  function tick() {
    const H = vh();
    document.querySelectorAll(".shot img").forEach((img) => {
      const r = img.parentElement.getBoundingClientRect();
      if (r.bottom < -100 || r.top > H + 100) return;
      const p = (r.top + r.height / 2 - H / 2) / H;                    // -1 … 1 across the viewport
      img.style.setProperty("--py", (p * -6).toFixed(2) + "%");
    });
    document.querySelectorAll(".ch-no").forEach((n) => {
      const sec = n.closest(".chapter"); if (!sec) return;
      const r = sec.getBoundingClientRect();
      if (r.bottom < 0 || r.top > H) return;
      const p = Math.min(1, Math.max(0, (H - r.top) / (H + r.height)));
      n.style.setProperty("--ny", (p * 60 - 30).toFixed(1) + "px");
    });
    const hero = document.querySelector(".hero, .lesson-hero");
    if (hero) {
      const r = hero.getBoundingClientRect(), p = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height)));
      hero.style.setProperty("--hp", p.toFixed(3));
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();
