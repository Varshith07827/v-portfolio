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
    $("#stageList").innerHTML = P.map((p, i) => `
      <a class="s-row${i === 0 ? " on" : ""}" href="case.html#${p.id}" data-i="${i}">
        <span class="s-num">${p.num}</span><span class="s-name">${esc(p.name)}</span><span class="s-sub">${esc(p.title)}</span>
      </a>`).join("");
    $("#workList").innerHTML = P.map((p, i) => `
      <div class="card${i === 0 ? " on" : ""}" data-i="${i}">
        <a class="card-in" href="case.html#${p.id}" aria-label="${esc(p.name)}: open project" data-cursor="Open">
          <span class="card-no">${p.num}</span>
          <div class="frame"><img src="${esc(p.gallery[0].src)}" alt="" loading="${i < 2 ? "eager" : "lazy"}"><i class="br a"></i><i class="br b"></i></div>
          <div class="card-body">
            <h3 class="card-name">${esc(p.name)}</h3>
            <p class="card-sub">${esc(p.title)}</p>
            <p class="card-tags">${esc(p.tags.replace(/ · /g, ", "))}</p>
            <span class="card-go" aria-hidden="true">→</span>
          </div>
        </a>
      </div>`).join("");
  }

  function railSetup() {
    // desktop: the section pins and scrolling steps through the projects; hovering a title jumps to it
    const wrap = $("#rail"), bar = $("#railBar"), no = $("#railNo");
    const rows = $$(".s-row"), cards = $$("#workList .card");
    let cur = 0;
    const set = (i) => {
      if (i === cur) return; cur = i;
      rows.forEach((r, k) => r.classList.toggle("on", k === i)); cards.forEach((c, k) => c.classList.toggle("on", k === i));
      no.textContent = String(i + 1).padStart(2, "0");
    };
    const mm = gsap.matchMedia();
    mm.add("(min-width: 801px)", () => {
      ScrollTrigger.create({
        trigger: wrap, start: "top top", end: () => "+=" + P.length * innerHeight * 0.6, pin: true, anticipatePin: 1, invalidateOnRefresh: true,
        onUpdate: (self) => { bar.style.transform = `scaleX(${self.progress})`; set(Math.min(P.length - 1, Math.floor(self.progress * P.length))); },
      });
      rows.forEach((r, i) => r.addEventListener("mouseenter", () => set(i)));
    });
  }

  /* ───────────── loader & intro ───────────── */
  function runLoader(show, built) {
    const loader = $("#loader");
    if (!loader) return built;
    if (!show) { loader.remove(); return built; }
    const vid = $("#loadVid"), count = $("#lc"), tag = $("#lt"), skip = $("#loadSkip");
    const msgs = ["Waking the Sentinels", "Decrypting the archive", "Assembling the work", "Ready"];
    const o = { v: 0 };
    let tl = null;
    // wait (briefly) for the footage; if it cannot play, fall back to a short timed loader
    const ready = new Promise((r) => {
      if (!vid) return r(false);
      const t = setTimeout(() => r(false), 4000);
      const ok = () => { clearTimeout(t); r(true); };
      if (vid.readyState >= 3) ok(); else vid.addEventListener("canplay", ok, { once: true });
      vid.addEventListener("error", () => { clearTimeout(t); r(false); }, { once: true });
    });
    const anim = ready.then((ok) => new Promise((res) => {
      const D = ok ? Math.min(10, vid.duration || 10) : 3.2;
      tl = gsap.timeline({ onComplete: res });
      tl.to(o, { v: 100, duration: D, ease: "none", onUpdate: () => { count.textContent = Math.round(o.v); tag.textContent = msgs[Math.min(3, Math.floor(o.v / 26))]; } }, 0)
        .to(".loader .draw", { strokeDashoffset: 0, duration: D, ease: "none" }, 0)
        .to(".loader .dag", { strokeDashoffset: 0, duration: Math.min(D, 2.4), ease: "power2.out", stagger: 0.12 }, 0.2)
        .from(".loader-sigil", { scale: 0.86, opacity: 0, duration: 1.2, ease: "power3.out" }, 0)
        .from(".loader-tag, .loader-count, .loader-skip", { opacity: 0, y: 14, duration: 1, stagger: 0.1, ease: "power2.out" }, 0.2);
      if (ok) {
        vid.classList.add("on");
        const snd = $("#loadSound"), label = () => { if (snd) snd.textContent = vid.muted ? "Sound on" : "Sound off"; };
        vid.muted = false; vid.volume = 0.9;                                   // try with the dialogue first
        vid.play().then(label).catch(() => { vid.muted = true; vid.play().catch(() => {}); label(); });   // autoplay with sound refused: start muted
        snd && snd.addEventListener("click", () => { vid.muted = !vid.muted; if (vid.paused) vid.play().catch(() => {}); label(); });
        vid.addEventListener("ended", () => tl && tl.progress(1), { once: true });
      } else { const snd = $("#loadSound"); snd && snd.remove(); }
      skip && skip.addEventListener("click", () => { tl && tl.timeScale(9); }, { once: true });
    }));
    return Promise.all([anim, built]).then(() => new Promise((res) => {
      gsap.timeline()
        .to(".loader .dag", { stroke: "#ffffff", duration: 0.2 })
        .to(".loader-flash", { opacity: 0.9, duration: 0.28, ease: "power2.in" }, 0.05)
        .to(".loader-core, .loader-vid, .loader-shade", { opacity: 0, duration: 0.3 }, 0.3)
        .to(vid || {}, { volume: 0, duration: 0.7, ease: "none" }, 0.1)
        .to(loader, { opacity: 0, duration: 0.9, ease: "power2.inOut", onComplete: () => { try { vid && vid.pause(); } catch (e) {} loader.remove(); } }, 0.45)
        .add(res, 0.65);
    }));
  }

  function intro() {
    if (RM) return;
    gsap.from("#heroImg", { scale: 1.18, duration: 2.8, ease: "power3.out" });
    document.body.classList.add("intro");   // CSS keyframes (fill: backwards) so they never fight the scroll-scrubbed tweens
    // occasional glitch on the name
    const t = $("#heroTitle");
    setInterval(() => { if (document.hidden) return; t.classList.add("glitch"); setTimeout(() => t.classList.remove("glitch"), 150); }, 5200);
  }

  /* ───────────── scroll choreography ───────────── */
  function setupScroll() {
    SV.progress();
    if (RM) { drawGauges(); return; }

    // hero: pin; the camera pushes into the mask until the eyes fill the frame, then a flash takes over
    const stage = $(".hero-stage"), img = $("#heroImg");   // eyes close-up (#heroImg2) fades in as we push closer
    const hero = gsap.timeline({
      scrollTrigger: { trigger: ".hero", start: "top top", end: "+=200%", pin: stage, scrub: 0.7, anticipatePin: 1, invalidateOnRefresh: true },
      defaults: { ease: "none" },
    });
    hero.fromTo("#heroTitle", { xPercent: 0, opacity: 1 }, { xPercent: -10, opacity: 0, duration: 0.3 }, 0)
      .to("#heroUi", { opacity: 0, y: -30, duration: 0.2 }, 0)
      .to(img, { scale: 2.0, duration: 1, ease: "power2.in" }, 0)
      .to("#heroImg", { opacity: 0, duration: 0.22 }, 0.38)
      .fromTo("#heroImg2", { opacity: 0 }, { opacity: 1, duration: 0.22 }, 0.34)
      .fromTo("#heroImg2", { scale: 1.0 }, { scale: 1.28, duration: 0.66, ease: "power1.in", immediateRender: false }, 0.34)
      .to(".hero-scrim", { opacity: 0, duration: 0.5 }, 0.15)
      .to(".hero-beam", { opacity: 0, duration: 0.6 }, 0.2)
      .to("#flash", { opacity: 1, duration: 0.2, ease: "power2.in" }, 0.8)
      .to("#heroBg", { opacity: 0, duration: 0.12 }, 0.95)
      .to("#flash", { opacity: 0, duration: 0.05 }, 0.98);

    // parallax on pointer
    if (hasG && mq("(hover: hover) and (pointer: fine)")) {
      const bx = gsap.quickTo(img, "x", { duration: 1.4, ease: "power3" }), by = gsap.quickTo(img, "y", { duration: 1.4, ease: "power3" });
      stage.addEventListener("mousemove", (e) => { bx((e.clientX / innerWidth - 0.5) * -34); by((e.clientY / innerHeight - 0.5) * -22); }, { passive: true });
    }

    // depth on the art
    gsap.fromTo(".decree-fig img", { yPercent: -6 }, { yPercent: 6, ease: "none", scrollTrigger: { trigger: ".decree", start: "top bottom", end: "bottom top", scrub: 0.6 } });
    gsap.fromTo(".face-in img", { yPercent: -4 }, { yPercent: 4, ease: "none", scrollTrigger: { trigger: "#portrait", start: "top bottom", end: "bottom top", scrub: 0.6 } });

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
    if (RM || seen || arriving) document.body.classList.add("intro");   // no loader to wait behind: start the hero reveal now, not after fonts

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
