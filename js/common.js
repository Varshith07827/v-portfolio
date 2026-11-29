/* Shared runtime: smooth scroll, gate transition, nav, cursor, embers, clocks, countdown. */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const hasG = !!(window.gsap && window.ScrollTrigger);
  const SV = (window.SV = { $, $$, RM, hasG, lenis: null });
  if (hasG) gsap.registerPlugin(ScrollTrigger);

  /* ── smooth scrolling (Lenis driven by the GSAP ticker) ── */
  if (hasG && window.Lenis && !RM) {
    const lenis = new Lenis({ lerp: 0.085, smoothWheel: true, wheelMultiplier: 0.95 });
    SV.lenis = lenis;
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  SV.scrollTo = (target, opts = {}) => {
    if (SV.lenis) SV.lenis.scrollTo(target, Object.assign({ duration: 1.6, easing: (t) => 1 - Math.pow(1 - t, 4) }, opts));
    else if (typeof target === "number") window.scrollTo(0, target);
    else if (target && target.scrollIntoView) target.scrollIntoView({ behavior: RM ? "auto" : "smooth" });
  };
  SV.lock = (on) => { if (SV.lenis) on ? SV.lenis.stop() : SV.lenis.start(); };

  /* ── text splitting (words, optionally masked) ── */
  SV.split = (el, mask = true) => {
    const words = [];
    (function walk(node) {
      [...node.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.append(" "); return; }
            const w = document.createElement("span"); w.className = "w" + (mask ? " mask" : "");
            const i = document.createElement("span"); i.className = "wi"; i.textContent = part;
            w.append(i); frag.append(w); words.push(i);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) walk(n);
      });
    })(el);
    return words;
  };
  SV.esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* ── gates: the page transition ── */
  const curtain = $(".curtain");
  const gates = curtain ? $$(".gate", curtain) : [];
  // rivets along the inner edge of each gate
  $$(".gate").forEach((g) => {
    const right = g.classList.contains("l");
    for (let i = 0; i < 9; i++) {
      const r = document.createElement("i"); r.className = "riv";
      r.style[right ? "right" : "left"] = "2.2rem"; r.style.top = 8 + i * 10.5 + "%"; g.appendChild(r);
    }
  });
  const shut = () => { gsap.set(gates, { xPercent: (i) => (i ? 100 : -100) }); gsap.set([".curtain .seam", ".curtain .csig"], { opacity: 0 }); };
  SV.cover = () => new Promise((res) => {
    if (!hasG || RM || !curtain) return res();
    curtain.style.visibility = "visible"; curtain.style.pointerEvents = "auto";
    gsap.set(gates, { xPercent: (i) => (i ? 100 : -100) });
    gsap.timeline({ onComplete: res })
      .to(gates, { xPercent: 0, duration: 0.8, ease: "power3.inOut" })
      .to(".curtain .seam", { opacity: 1, duration: 0.15 }, 0.55)
      .to(".curtain .csig", { opacity: 1, scale: 1, duration: 0.4, ease: "power3.out" }, 0.55);
  });
  SV.uncover = () => new Promise((res) => {
    const done = () => {
      document.documentElement.classList.remove("arriving");
      try { sessionStorage.removeItem("sv_curtain"); } catch (e) {}
      if (curtain) { curtain.style.visibility = "hidden"; curtain.style.pointerEvents = "none"; }
      res();
    };
    if (!hasG || RM || !curtain) return done();
    curtain.style.visibility = "visible";
    gsap.set(gates, { xPercent: 0 }); gsap.set(".curtain .seam, .curtain .csig", { opacity: 1 });
    gsap.timeline({ onComplete: () => { shut(); done(); } })
      .to(".curtain .csig", { opacity: 0, duration: 0.3 }, 0.1)
      .to(".curtain .seam", { opacity: 0, duration: 0.25 }, 0.25)
      .to(gates, { xPercent: (i) => (i ? 100 : -100), duration: 1.05, ease: "power4.inOut" }, 0.3);
  });
  window.addEventListener("pageshow", (e) => {
    if (e.persisted && curtain && hasG) { shut(); curtain.style.visibility = "hidden"; document.documentElement.classList.remove("arriving"); }
  });

  /* ── menu (mobile) ── */
  const menu = $("#menu");
  const openMenu = () => {
    if (!menu) return;
    menu.style.visibility = "visible";
    if (hasG) {
      gsap.to(menu, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.8, ease: "power3.inOut" });
      gsap.fromTo("#menu a span", { yPercent: 110 }, { yPercent: 0, duration: 1, stagger: 0.06, delay: 0.3, ease: "power4.out" });
    } else menu.style.clipPath = "none";
    SV.lock(true);
  };
  const closeMenu = (instant) => {
    if (!menu || menu.style.visibility !== "visible") return;
    SV.lock(false);
    if (hasG && !instant) gsap.to(menu, { clipPath: "inset(0% 0% 100% 0%)", duration: 0.7, ease: "power3.inOut", onComplete: () => (menu.style.visibility = "hidden") });
    else { menu.style.clipPath = "inset(0 0 100% 0)"; menu.style.visibility = "hidden"; }
  };
  $("#menuBtn") && $("#menuBtn").addEventListener("click", openMenu);
  $("#menuClose") && $("#menuClose").addEventListener("click", () => closeMenu());

  /* ── link handling: in-page anchors scroll smoothly; internal pages go through the gates ── */
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a");
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || a.target === "_blank") return;
    const href = a.getAttribute("href");
    if (!href) return;
    if (href.startsWith("#")) {
      const t = href === "#top" ? 0 : $(href);
      if (t !== null && t !== undefined) {
        e.preventDefault(); closeMenu();
        // pinned rail sections: scroll to the section's own start
        setTimeout(() => SV.scrollTo(t), menu && menu.style.visibility === "visible" ? 350 : 0);
      }
      return;
    }
    if (/^(https?:|mailto:|tel:)/.test(href)) return;
    e.preventDefault();
    try { sessionStorage.setItem("sv_curtain", "1"); } catch (err) {}
    SV.cover().then(() => { location.href = href; });
  });
  const toTop = $("#toTop"); toTop && toTop.addEventListener("click", () => SV.scrollTo(0));

  /* ── nav: hide on scroll down, solid after the hero ── */
  const nav = $("#nav");
  if (nav) {
    let last = window.scrollY;
    window.addEventListener("scroll", () => {
      const y = window.scrollY;
      if (Math.abs(y - last) > 6) { nav.classList.toggle("hide", y > last && y > 240); last = y; }
      nav.classList.toggle("solid", y > 80);
    }, { passive: true });
  }
  SV.watchDark = () => {}; SV.navDark = new Set(); SV.syncNav = () => {};

  /* ── progress bar ── */
  SV.progress = () => {
    if (hasG && $(".progress")) gsap.to(".progress", { scaleX: 1, ease: "none", scrollTrigger: { start: 0, end: "max", scrub: 0.3 } });
  };

  /* ── reticle cursor ── */
  if (hasG && matchMedia("(hover: hover) and (pointer: fine)").matches && $(".cursor")) {
    const c = $(".cursor"), lab = $("b", c);
    const xTo = gsap.quickTo(c, "x", { duration: 0.28, ease: "power3" });
    const yTo = gsap.quickTo(c, "y", { duration: 0.28, ease: "power3" });
    window.addEventListener("mousemove", (e) => { c.classList.add("on"); xTo(e.clientX); yTo(e.clientY); }, { passive: true });
    document.documentElement.addEventListener("mouseleave", () => c.classList.remove("on"));
    document.addEventListener("mouseover", (e) => {
      const t = e.target.closest && e.target.closest("[data-cursor]");
      const hot = e.target.closest && e.target.closest("a, button");
      c.classList.toggle("big", !!(t || hot));
      lab.textContent = t ? t.dataset.cursor : "";
    });
  }

  /* ── embers: drifting green ash, DPR-aware, paused off-screen ── */
  (function embers() {
    const cv = $("#embers"); if (!cv || RM) return;
    const ctx = cv.getContext("2d");
    let W = 0, H = 0, dpr = 1, ps = [], vis = true;
    const R = (a, b) => a + Math.random() * (b - a);
    const make = (init) => ({ x: R(0, W), y: init ? R(0, H) : H + R(0, 40), r: R(0.5, 2.1) * dpr, vy: R(0.12, 0.55) * dpr, vx: R(-0.12, 0.12) * dpr, ph: R(0, 6.28), sp: R(0.6, 2), a: R(0.25, 0.9), hue: Math.random() < 0.8 ? 0 : 1 });
    const size = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = cv.width = Math.round(innerWidth * dpr); H = cv.height = Math.round(innerHeight * dpr);
      const n = Math.round(Math.min(150, (innerWidth * innerHeight) / 14000));
      ps = Array.from({ length: n }, () => make(true));
    };
    size(); addEventListener("resize", size);
    document.addEventListener("visibilitychange", () => (vis = !document.hidden));
    let t = 0;
    gsap.ticker.add((_, dt) => {
      if (!vis) return;
      t += dt / 1000;
      const v = SV.lenis ? SV.lenis.velocity : 0;
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = "lighter";
      for (const p of ps) {
        p.y -= p.vy * (1 + Math.min(Math.abs(v), 30) * 0.06) * (dt / 16.7);
        p.x += (p.vx + Math.sin(t * p.sp + p.ph) * 0.18 * dpr) * (dt / 16.7);
        if (p.y < -20 || p.x < -20 || p.x > W + 20) Object.assign(p, make(false));
        const fl = 0.55 + 0.45 * Math.sin(t * p.sp * 2 + p.ph);
        const rad = p.r * 5;
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rad);
        const col = p.hue ? "188,199,193" : "43,255,143";
        g.addColorStop(0, `rgba(${col},${p.a * fl})`); g.addColorStop(1, `rgba(${col},0)`);
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, rad, 0, 6.2832); ctx.fill();
      }
    });
  })();

  /* ── world clocks + countdown to Doomsday ── */
  const fmts = {};
  const DOOM = Date.UTC(2026, 11, 17, 18, 30);   // 18 Dec 2026, 00:00 IST
  const tick = () => {
    const now = new Date();
    $$("[data-clock]").forEach((el) => {
      const tz = el.dataset.clock;
      fmts[tz] = fmts[tz] || new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hour12: false });
      el.textContent = fmts[tz].format(now);
    });
    let s = Math.floor((DOOM - now.getTime()) / 1000), txt;
    if (s <= 0) txt = "Today";
    else {
      const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
      txt = `${d}d ${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m ${String(x).padStart(2, "0")}s`;
    }
    ["cd", "cd2"].forEach((id) => { const e = document.getElementById(id); if (e) e.textContent = txt; });
  };
  tick(); setInterval(tick, 1000);
})();
