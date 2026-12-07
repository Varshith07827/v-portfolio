/* Project page as a lesson: render one project from the shared data and its lesson copy, then let the crew assemble it. */
(function () {
  const P = window.PROJECTS || [];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pad = (n) => String(n).padStart(2, "0");
  const id = location.hash.replace("#", "") || (P[0] && P[0].id);
  const i = Math.max(0, P.findIndex((p) => p.id === id));
  const p = P[i], next = P[(i + 1) % P.length];
  const L = (window.LESSONS || {})[p.id] || {};
  const LN = (window.LESSONS || {})[next.id] || {};
  const sentence = (h) => h.charAt(0) + h.slice(1).toLowerCase();
  const chapters = L.chapters || p.sections.map((s) => ({ t: sentence(s.h), p: s.body }));
  const words = [L.hook || "", ...chapters.flatMap((c) => c.p), ...(L.caps || [])].join(" ").split(/\s+/).length;
  const mins = Math.max(2, Math.round(words / 200));
  const tones = ["writer", "builder", "designer", "reviewer"];
  document.title = `Lesson ${i + 1}: ${p.name} — Venkata Sai Varshith`;

  const links = (p.links || []).map((l) => `<a class="btn ghost" href="${esc(l.href)}" target="_blank" rel="noopener">See the code ↗</a>`).join("");
  const flow = (steps) => `<ol class="flow" data-b="draw" data-label="the flow diagram">${steps.map((s, k) => `<li style="--d:${k}"><span>${k + 1}</span>${esc(s)}</li>`).join("")}</ol>`;

  document.getElementById("main").innerHTML = `
    <section class="sec lesson-hero" data-sec="Lesson ${i + 1} of ${P.length}" data-tone="planner">
      <a class="back" href="index.html#shipped" data-b="place" data-label="back link">← All projects</a>
      <p class="lesson-no" data-b="place" data-label="lesson number"><span>Lesson</span><b>${pad(i + 1)}</b></p>
      <h1 class="c-title" data-b="type" data-style="the title: draft sans → Instrument Serif display">${esc(p.name)}</h1>
      <p class="hook" data-b="type">${esc(L.hook || p.title)}</p>
      <div class="lesson-meta" data-b="place" data-label="lesson details">
        <div><span>Reading time</span><b>${mins} minutes</b></div>
        <div><span>Chapters</span><b>${chapters.length}</b></div>
        <div class="wide"><span>Built with</span><ul class="stack">${p.stack.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></div>
        ${links ? `<div>${links}</div>` : ""}
      </div>
      <nav class="toc" aria-label="In this lesson" data-b="place" data-label="contents">
        <p>In this lesson</p>
        <ol>${chapters.map((c, n) => `<li style="--t:var(--${tones[n % 4]})"><a href="#ch-${n + 1}"><span>${pad(n + 1)}</span>${esc(c.t)}</a></li>`).join("")}</ol>
      </nav>
      <figure class="lead-shot" data-b="place" data-label="lead screenshot"><span class="shot"><img src="${esc(p.gallery[0].src)}" alt="${esc(p.gallery[0].alt)}"></span></figure>
    </section>

    ${(L.numbers || []).length ? `
    <section class="sec lesson-nums" data-sec="In numbers" data-tone="researcher">
      <ul class="wins">${L.numbers.map(([v, l], k) => `<li style="--t:var(--${["writer", "designer", "planner", "builder"][k % 4]})"><p><b data-b="count" data-label="${esc(l)}">${esc(v)}</b></p><span>${esc(l)}</span></li>`).join("")}</ul>
    </section>` : ""}

    ${chapters.map((c, n) => `
    <section class="sec chapter" id="ch-${n + 1}" data-sec="Chapter ${n + 1}" data-tone="${tones[n % 4]}">
      <div class="ch-grid">
        <p class="ch-no" aria-hidden="true">${pad(n + 1)}</p>
        <div class="ch-body">
          <h2 data-b="type">${esc(c.t)}</h2>
          ${c.p.map((t) => `<p data-b="stream">${esc(t)}</p>`).join("")}
          ${c.flow ? flow(c.flow) : ""}
          ${c.q ? `<blockquote class="pull" data-b="type">${esc(c.q)}</blockquote>` : ""}
        </div>
      </div>
    </section>`).join("")}

    <section class="sec" data-sec="Screens" data-tone="builder">
      <div class="sec-head"><h2 data-b="type">See it running</h2></div>
      <div class="figs">${p.gallery.map((g, n) => `
        <figure data-b="place" data-label="screenshot ${n + 1}">
          <span class="shot"><img src="${esc(g.src)}" alt="${esc(g.alt)}" ${n ? 'loading="lazy"' : ""}></span>
          <figcaption><b>${pad(n + 1)}</b>${esc((L.caps || [])[n] || g.cap)}</figcaption>
        </figure>`).join("")}</div>
    </section>

    <section class="sec" data-sec="Where it stands" data-tone="researcher">
      <div class="sec-head"><h2 data-b="type">Where it stands</h2></div>
      <ul class="feat" data-b="place" data-label="what works today">${p.now.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
      ${(p.next || []).length ? `<h3 class="sub" data-b="type">Coming next</h3><ul class="feat next-up" data-b="place" data-label="next steps">${p.next.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
    </section>

    ${(L.takeaways || []).length ? `
    <section class="sec takeaways think" data-sec="Takeaways" data-tone="designer">
      <h2 data-b="type">Three things to remember</h2>
      <ol>${L.takeaways.map((t, k) => `<li data-b="place" data-label="takeaway ${k + 1}"><b>${k + 1}</b><p>${esc(t)}</p></li>`).join("")}</ol>
    </section>` : ""}

    <section class="sec next contact" data-sec="Next lesson" data-tone="planner">
      <a href="case.html#${next.id}" data-b="place" data-label="next lesson link"><span>Next lesson, ${pad(((i + 1) % P.length) + 1)}</span><b>${esc(next.name)}</b><em>${esc(LN.hook || next.title)}</em></a>
      <nav class="all" aria-label="All lessons" data-b="place" data-label="lesson index">${P.map((q, k) => `<a href="case.html#${q.id}"${q.id === p.id ? ' aria-current="page"' : ""}>${pad(k + 1)} ${esc(q.name)}</a>`).join("")}</nav>
    </section>

    <footer class="foot"><p id="receipt">The crew is still working.</p><p>Built with consistency, caffeine and questionable sleep. <button data-replay class="link">Replay the build</button></p></footer>`;

  // reading progress
  const bar = document.querySelector(".readbar i");
  if (bar) {
    const upd = () => { const h = document.documentElement.scrollHeight - innerHeight; bar.style.transform = `scaleX(${h > 0 ? scrollY / h : 0})`; };
    addEventListener("scroll", upd, { passive: true }); upd();
  }
  // switching lessons is a fresh build
  window.addEventListener("hashchange", () => { window.scrollTo(0, 0); location.reload(); });
  window.Crew.start();
})();
