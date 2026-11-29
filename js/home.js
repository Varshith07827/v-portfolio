/* Home page: hero scene, loader, dossier rail, scroll choreography, live stats. */
(function () {
  const { $, $$, RM, hasG, esc } = window.SV;
  const SV = window.SV;
  const P = window.PROJECTS || [];
  const delay = (ms) => new Promise((r) => setTimeout(r, ms));
  const NS = "http://www.w3.org/2000/svg";
  const mq = (q) => matchMedia(q).matches;
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";

  /* ───────────── stained-glass window (generated) ───────────── */
  function buildGlass() {
    const g = $("#glass"); if (!g) return;
    let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const cols = ["#1f6b3e", "#14522f", "#0d3320", "#2bff8f", "#8dffc0", "#1a7a45", "#0a2616", "#37d37d"];
    const el = (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); g.appendChild(e); return e; };
    el("rect", { x: 780, y: -60, width: 560, height: 980, fill: "url(#gw)" });
    for (let r = 0; r < 14; r++) for (let c = 0; c < 4; c++) {
      const x = 806 + c * 116, y = -20 + r * 70, k = rnd();
      if (k < 0.55) continue;
      const bright = k > 0.93;
      el("rect", { x, y, width: 116, height: 70, fill: cols[Math.floor(rnd() * cols.length)], opacity: bright ? 0.95 : 0.35 + rnd() * 0.4 });
    }
    // cross-hatch lead light in the lower half
    el("rect", { x: 780, y: 470, width: 560, height: 430, fill: "url(#gw)", opacity: 0.35 });
  }

  /* ───────────── dossier rail ───────────── */
  function renderWork() {
    const list = $("#workList");
    list.innerHTML = P.map((p, i) => `
      <li class="card" data-i="${i}">
        <a class="card-in" href="case.html#${p.id}" aria-label="${esc(p.name)} — dossier" data-cursor="Open">
          <span class="card-no">${p.num}</span>
          <div class="frame"><img src="${esc(p.gallery[0].src)}" alt="" loading="${i < 2 ? "eager" : "lazy"}"><i class="br a"></i><i class="br b"></i><span class="tag">FIG. 1 — ${esc(p.id)}</span></div>
          <div class="card-body">
            <h3 class="card-name">${esc(p.name)}</h3>
            <p class="card-sub">${esc(p.title)}</p>
            <p class="card-tags">${esc(p.tags)}</p>
            <span class="card-go" aria-hidden="true">→</span>
          </div>
        </a>
      </li>`).join("") + `<li class="rail-end" aria-hidden="true">End of the archive.<br><em>Open any file.</em></li>`;
  }

  function railSetup() {
    const rail = $("#workList"), wrap = $("#rail"), bar = $("#railBar"), no = $("#railNo");
    const imgs = $$(".card .frame img", rail), cards = $$(".card", rail);
    const dist = () => Math.max(0, rail.scrollWidth - innerWidth);
    const mm = gsap.matchMedia();
    mm.add("(min-width: 801px)", () => {
      gsap.to(rail, {
        x: () => -dist(), ease: "none",
        scrollTrigger: {
          trigger: wrap, start: "top top", end: () => "+=" + (dist() * 0.8), pin: true, scrub: 0.7, anticipatePin: 1, invalidateOnRefresh: true,
          onUpdate(self) {
            bar.style.transform = `scaleX(${self.progress})`;
            let best = 0, bd = 1e9;
            cards.forEach((c, i) => {
              const r = c.getBoundingClientRect(), off = (r.left + r.width / 2 - innerWidth / 2) / innerWidth;
              imgs[i].style.transform = `translate3d(${(-off * r.width * 0.07).toFixed(1)}px,0,0)`;
              const d = Math.abs(off); if (d < bd) { bd = d; best = i; }
            });
            no.textContent = String(best + 1).padStart(2, "0");
          },
        },
      });
    });
  }

  /* ───────────── loader & intro ───────────── */
  function runLoader(show, built) {
    const loader = $("#loader");
    if (!loader) return built;
    if (!show) { loader.remove(); return built; }
    const o = { v: 0 }, count = $("#lc"), tag = $("#lt");
    const msgs = ["Establishing connection", "Decrypting dossiers", "Assembling the archive", "Access granted"];
    const anim = new Promise((res) => {
      const tl = gsap.timeline({ onComplete: res });
      tl.to(o, { v: 100, duration: 2.7, ease: "power2.inOut", onUpdate: () => { count.textContent = Math.round(o.v); tag.textContent = msgs[Math.min(3, Math.floor(o.v / 26))]; } }, 0)
        .to(".loader .draw", { strokeDashoffset: 0, duration: 2.7, ease: "power2.inOut" }, 0)
        .to(".loader .dag", { strokeDashoffset: 0, duration: 1.8, ease: "power2.out" }, 0.3)
        .from(".loader-sigil", { scale: 0.86, opacity: 0, duration: 1.4, ease: "power3.out" }, 0)
        .from(".loader-tag, .loader-count", { opacity: 0, y: 14, duration: 1, stagger: 0.1, ease: "power2.out" }, 0.2);
    });
    return Promise.all([anim, built]).then(() => new Promise((res) => {
      const gates = $$(".loader .gate");
      gsap.timeline()
        .to(".loader .dag", { stroke: "#ffffff", filter: "drop-shadow(0 0 1.6rem #2bff8f)", duration: 0.25 })
        .to(".loader-sigil", { scale: 1.12, duration: 0.5, ease: "power2.in" }, "<")
        .to(".loader-core", { opacity: 0, duration: 0.45, ease: "power2.in" }, 0.2)
        .to(gates, { xPercent: (i) => (i ? 100 : -100), duration: 1.3, ease: "power4.inOut", onComplete: () => loader.remove() }, 0.55)
        .add(res, 0.95);
    }));
  }

  function intro() {
    if (RM) return;
    gsap.from("#heroTitle .inner", { yPercent: 118, duration: 1.7, ease: "power4.out", stagger: 0.13 });
    document.body.classList.add("intro");   // CSS keyframes (fill: backwards) so they never fight the scroll-scrubbed tweens
    gsap.fromTo(".eyes", { opacity: 0 }, { opacity: 1, duration: 0.2, delay: 1.0, repeat: 4, yoyo: true, repeatDelay: 0.08, ease: "none" });
    // occasional glitch on the name
    const t = $("#heroTitle");
    setInterval(() => { if (document.hidden) return; t.classList.add("glitch"); setTimeout(() => t.classList.remove("glitch"), 150); }, 5200);
    // eyes flicker + rune pulse
    gsap.to(".rune", { opacity: 0.35, duration: 1.8, yoyo: true, repeat: -1, ease: "sine.inOut" });
  }

  /* ───────────── scroll choreography ───────────── */
  function setupScroll() {
    SV.progress();
    if (RM) { drawGauges(); return; }

    // hero: pin; the mask is pulled in until the eyes fill the screen, then the flash takes over
    const stage = $(".hero-stage"), mask = $("#heroMask");
    const eyeShift = () => {
      const r = mask.getBoundingClientRect(), prevX = gsap.getProperty(mask, "x"), prevY = gsap.getProperty(mask, "y");
      const cx = r.left - prevX + r.width / 2, cy = r.top - prevY + r.height * 0.4;
      return { x: innerWidth / 2 - cx, y: innerHeight / 2 - cy };
    };
    const hero = gsap.timeline({
      scrollTrigger: { trigger: ".hero", start: "top top", end: "+=200%", pin: stage, scrub: 0.7, anticipatePin: 1, invalidateOnRefresh: true },
      defaults: { ease: "none" },
    });
    hero.to("#heroTitle", { xPercent: -10, opacity: 0, duration: 0.3 }, 0)
      .to(".hero-hud, .hero-dek, .hero-count, .hero-cue", { opacity: 0, y: -30, duration: 0.2 }, 0)
      .to(mask, { scale: 3.7, x: () => eyeShift().x, y: () => eyeShift().y, transformOrigin: "50% 40%", duration: 1, ease: "power2.in" }, 0)
      .to("#heroBg", { scale: 1.35, opacity: 0.25, duration: 1 }, 0)
      .to(".hero-beam", { opacity: 0, duration: 0.6 }, 0.2)
      .to(".bloom", { opacity: 0.95, duration: 0.5 }, 0.4)
      .to("#flash", { opacity: 1, duration: 0.2, ease: "power2.in" }, 0.8)
      .to("#heroMask, #heroBg", { opacity: 0, duration: 0.12 }, 0.95)
      .to("#flash", { opacity: 0, duration: 0.05 }, 0.98);

    // parallax on pointer
    if (hasG && mq("(hover: hover) and (pointer: fine)")) {
      const mx = gsap.quickTo("#heroMask svg", "x", { duration: 1.1, ease: "power3" }), my = gsap.quickTo("#heroMask svg", "y", { duration: 1.1, ease: "power3" });
      const bx = gsap.quickTo("#heroBg svg", "x", { duration: 1.6, ease: "power3" }), by = gsap.quickTo("#heroBg svg", "y", { duration: 1.6, ease: "power3" });
      stage.addEventListener("mousemove", (e) => {
        const nx = e.clientX / innerWidth - 0.5, ny = e.clientY / innerHeight - 0.5;
        mx(nx * -26); my(ny * -18); bx(nx * 16); by(ny * 10);
      }, { passive: true });
    }

    // decree: words ignite as you read
    const credo = $("#credo");
    const cw = SV.split(credo, false);
    gsap.set(cw, { opacity: 0.12 });
    gsap.to(cw, { opacity: 1, stagger: 0.12, ease: "none", scrollTrigger: { trigger: credo, start: "top 82%", end: "bottom 46%", scrub: 0.4 } });
    gsap.fromTo(".runes-bg", { yPercent: 12 }, { yPercent: -12, ease: "none", scrollTrigger: { trigger: ".decree", start: "top bottom", end: "bottom top", scrub: 0.6 } });

    marquee($("#mq"));
    railSetup();

    $$("[data-split]").forEach((el) => {
      const words = SV.split(el, true);
      gsap.from(words, { yPercent: 118, duration: 1.3, stagger: 0.07, ease: "power4.out", scrollTrigger: { trigger: el, start: "top 88%", once: true } });
    });
    $$("[data-fade]").forEach((el) => gsap.from(el, { y: 50, opacity: 0, duration: 1.2, ease: "power3.out", scrollTrigger: { trigger: el, start: "top 90%", once: true } }));
    $$("[data-stagger]").forEach((l) => gsap.from(l.children, { y: 54, opacity: 0, duration: 1.1, stagger: 0.09, ease: "power3.out", scrollTrigger: { trigger: l, start: "top 86%", once: true } }));

    // campaigns: the line draws itself down the timeline
    gsap.to("#tlBar", { scaleY: 1, ease: "none", scrollTrigger: { trigger: "#tl", start: "top 70%", end: "bottom 60%", scrub: 0.5 } });
    $$(".job").forEach((j) => gsap.from(j.children, { y: 44, opacity: 0, duration: 1.1, stagger: 0.12, ease: "power3.out", scrollTrigger: { trigger: j, start: "top 82%", once: true } }));

    $$("[data-count]").forEach((el) => {
      const end = +el.dataset.count, o = { v: 0 }; el.textContent = "0";
      ScrollTrigger.create({ trigger: el, start: "top 90%", once: true, onEnter: () => gsap.to(o, { v: end, duration: 2.2, ease: "power2.out", onUpdate: () => (el.textContent = Math.round(o.v)) }) });
    });
    ScrollTrigger.create({ trigger: "#gauges", start: "top 85%", once: true, onEnter: () => { gaugesIn = true; drawGauges(); } });

    // closing line
    const merci = $("#merci"), txt = merci.textContent;
    merci.innerHTML = [...txt].map((c, i) => `<span class="ch${i >= 10 ? " lit" : ""}">${c === " " ? "&nbsp;" : c}</span>`).join("");
    gsap.from("#merci .ch", { yPercent: 105, opacity: 0, duration: 1.4, stagger: 0.05, ease: "power4.out", scrollTrigger: { trigger: merci, start: "top 92%", once: true } });

    gsap.fromTo(".seal svg", { rotate: -18 }, { rotate: 18, ease: "none", scrollTrigger: { trigger: "#portrait", start: "top bottom", end: "bottom top", scrub: 0.6 } });

    // light follows the pointer across the arsenal plates
    $$(".plate").forEach((p) => p.addEventListener("pointermove", (e) => { const r = p.getBoundingClientRect(); p.style.setProperty("--mx", ((e.clientX - r.left) / r.width) * 100 + "%"); p.style.setProperty("--my", ((e.clientY - r.top) / r.height) * 100 + "%"); }));
  }

  function marquee(root) {
    if (!root) return;
    const track = $(".mq-track", root), group = $(".mq-group", track);
    while (track.scrollWidth < innerWidth * 2.8) track.appendChild(group.cloneNode(true));
    const gw = () => group.offsetWidth;
    let x = 0, skew = 0;
    gsap.ticker.add((t, dt) => {
      const v = SV.lenis ? SV.lenis.velocity : 0;
      x -= (0.07 + Math.min(Math.abs(v), 45) * 0.012) * dt;
      if (x <= -gw()) x += gw();
      skew += (gsap.utils.clamp(-6, 6, -v * 0.12) - skew) * 0.1;
      track.style.transform = `translate3d(${x}px,0,0) skewX(${skew}deg)`;
    });
  }

  /* ───────────── gauges & live stats ───────────── */
  let gaugesIn = false;
  function drawGauges() {
    $$(".gauge .arc").forEach((a) => {
      const to = 100 - (+a.dataset.pct || 0);
      if (hasG && !RM) gsap.to(a, { strokeDashoffset: to, duration: 2, ease: "power3.out" });
      else a.style.strokeDashoffset = to;
    });
  }
  const fmtDate = (iso) => {
    if (!iso) return "";
    const d = new Date(iso + "T00:00:00Z"); if (isNaN(d)) return "";
    return String(d.getUTCDate()).padStart(2, "0") + " " + ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][d.getUTCMonth()] + " " + d.getUTCFullYear();
  };
  function stats() {
    const setText = (id, v) => { const e = document.getElementById(id); if (e && v != null) e.textContent = v; };
    fetch("assets/stats.json", { cache: "no-store" })
      .then((r) => { if (!r.ok) throw 0; return r.json(); })
      .then((d) => {
        const lc = d.leetcode || {}, cc = d.codechef || {};
        $$("[data-stat]").forEach((el) => { const v = el.dataset.stat.split(".").reduce((o, k) => o && o[k], d); if (v != null) el.textContent = v; });
        const total = (lc.easySolved || 0) + (lc.mediumSolved || 0) + (lc.hardSolved || 0);
        $$(".gauge").forEach((g) => {
          const v = lc[g.dataset.k]; if (v == null || !total) return;
          $("b", g).textContent = v; $(".arc", g).dataset.pct = Math.round((v / total) * 100);
        });
        if (gaugesIn) drawGauges();
        if (cc.stars) { setText("cc-stars", "★".repeat(cc.stars)); setText("tile-cc-meta", cc.stars + "★ · " + cc.currentRating + " · " + cc.contestsAttended + " contests"); }
        setText("tile-lc-meta", lc.contestRating + " · " + lc.contestsAttended + " contests");
        const a = lc.mostRecentContest, b = cc.mostRecentContest;
        const best = a && b ? (a.date >= b.date ? ["LeetCode", a] : ["CodeChef", b]) : a ? ["LeetCode", a] : b ? ["CodeChef", b] : null;
        if (best) { setText("mrc-title", best[0] + " · " + best[1].title); setText("mrc-meta", fmtDate(best[1].date) + " · rank " + best[1].rank); }
        const l = lc.contestsAttended || 0, c = cc.contestsAttended || 0, n = l + c;
        if (n) { const pct = Math.round((l / n) * 100); $("#cbp-lc-bar").style.width = pct + "%"; $("#cbp-cc-bar").style.width = 100 - pct + "%"; }
        setText("cbp-lc-count", l); setText("cbp-cc-count", c);
        if (d.generatedAt) setText("stats-updated", "LeetCode + CodeChef live · updated " + fmtDate(new Date(d.generatedAt).toISOString().slice(0, 10)));
      })
      .catch(() => { /* stats.json unavailable (e.g. file:// preview): keep the static numbers in the markup */ });
  }

  /* ───────────── hidden: Konami code shows the visit counter ───────────── */
  function easterEgg() {
    const NSP = "saiv-me-varshith07827", KEY = "visits", base = "https://abacus.jasoncameron.dev";
    let visits = null, counted = false;
    try { counted = !!sessionStorage.getItem("sv_visit_counted"); } catch (e) {}
    fetch(base + (counted ? "/get/" : "/hit/") + NSP + "/" + KEY).then((r) => r.json()).then((d) => { visits = d.value; try { sessionStorage.setItem("sv_visit_counted", "1"); } catch (e) {} }).catch(() => {});
    const seq = ["ArrowUp","ArrowUp","ArrowDown","ArrowDown","ArrowLeft","ArrowRight","ArrowLeft","ArrowRight","b","a"]; let prog = 0;
    document.addEventListener("keydown", (e) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      prog = k === seq[prog] ? prog + 1 : k === seq[0] ? 1 : 0;
      if (prog === seq.length) { prog = 0; toast(); }
    });
    function toast() {
      const old = document.getElementById("visit-toast"); if (old) old.remove();
      const t = document.createElement("div"); t.id = "visit-toast";
      t.style.cssText = "position:fixed;bottom:24px;right:24px;z-index:9999;background:#050a07;border:1px solid #2bff8f;padding:22px 26px;color:#e6efe9;opacity:0;transform:translateY(8px);transition:opacity .4s,transform .4s;max-width:280px;box-shadow:0 0 40px rgba(43,255,143,.25)";
      t.innerHTML = '<p style="font:900 54px/1 \'Big Shoulders Display\',Impact,sans-serif;color:#2bff8f;margin:0">' + (visits === null ? "—" : visits.toLocaleString()) + '</p><p style="margin:10px 0 0;font:500 10px/1.5 \'JetBrains Mono\',monospace;letter-spacing:.22em;text-transform:uppercase;color:#8dffc0">souls have entered the archive</p>';
      document.body.appendChild(t);
      requestAnimationFrame(() => { t.style.opacity = 1; t.style.transform = "none"; });
      setTimeout(() => { t.style.opacity = 0; t.style.transform = "translateY(8px)"; setTimeout(() => t.remove(), 400); }, 4200);
    }
  }

  /* ───────────── boot ───────────── */
  function init() {
    buildGlass(); renderWork(); stats(); easterEgg();
    const arriving = document.documentElement.classList.contains("arriving");
    let seen = false; try { seen = sessionStorage.getItem("sv_seen") === "1"; } catch (e) {}
    if (/[?&]skip\b/.test(location.search)) seen = true;   // ?skip jumps past the loader (handy for screenshots)
    const loader = $("#loader");

    if (!hasG) { loader && loader.remove(); document.body.classList.remove("is-loading"); drawGauges(); return; }
    window.__svReady = true;
    SV.lock(true);

    const fontsLoaded = Promise.all([document.fonts ? document.fonts.ready : 0, document.readyState === "complete" ? 0 : new Promise((r) => addEventListener("load", r))]);
    const ready = Promise.race([fontsLoaded, delay(4500)]);
    const built = ready.then(() => { setupScroll(); ScrollTrigger.refresh(); });

    const finish = () => {
      document.body.classList.remove("is-loading");
      try { sessionStorage.setItem("sv_seen", "1"); } catch (e) {}
      SV.lock(false);
      if (location.hash && $(location.hash)) SV.scrollTo($(location.hash), { immediate: true }); else window.scrollTo(0, 0);
      intro();
      if (arriving) SV.uncover();
    };
    runLoader(!RM && !seen && !arriving, built).then(finish).catch(() => { loader && loader.remove(); finish(); });
  }
  init();
})();
