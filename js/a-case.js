/* Project page for the agentic build: render one project from the shared data, then let the crew assemble it. */
(function () {
  const P = window.PROJECTS || [];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const id = location.hash.replace("#", "") || (P[0] && P[0].id);
  const i = Math.max(0, P.findIndex((p) => p.id === id));
  const p = P[i], next = P[(i + 1) % P.length];
  document.title = p.name + " — Venkata Sai Varshith";

  const sentence = (h) => h.charAt(0) + h.slice(1).toLowerCase();
  const links = (p.links || []).map((l) => `<a class="btn ghost" href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.label.replace("↗", "").trim())} ↗</a>`).join("");

  document.getElementById("main").innerHTML = `
    <section class="sec c-hero" data-sec="Project ${i + 1} of ${P.length}" data-tone="planner">
      <a class="back" href="index.html#shipped" data-b="place" data-label="back link">← All projects</a>
      <h1 class="c-title" data-b="type">${esc(p.name)}</h1>
      <p class="c-dek" data-b="type">${esc((window.ONE_LINERS || {})[p.id] || p.title)}</p>
      <div class="c-meta">
        <p class="c-blurb" data-b="stream">${esc(p.blurb)}</p>
        <div data-b="place" data-label="stack list">
          <p class="aside-h">Stack</p>
          <ul class="stack">${p.stack.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
          ${links}
        </div>
      </div>
    </section>

    <section class="sec" data-sec="Screens" data-tone="builder">
      <div class="figs">${p.gallery.map((g, n) => `
        <figure data-b="place" data-label="figure ${n + 1}">
          <span class="shot"><img src="${esc(g.src)}" alt="${esc(g.alt)}" ${n ? 'loading="lazy"' : ""}></span>
          <figcaption>Figure ${n + 1}. ${esc(g.cap)}</figcaption>
        </figure>`).join("")}</div>
    </section>

    ${p.sections.map((s) => `
    <section class="sec" data-sec="${esc(sentence(s.h))}" data-tone="writer">
      <div class="sec-head"><h2 data-b="type">${esc(sentence(s.h))}</h2></div>
      <div class="c-body">${s.body.map((t) => `<p data-b="stream">${esc(t)}</p>`).join("")}</div>
    </section>`).join("")}

    <section class="sec" data-sec="Where it stands" data-tone="researcher">
      <div class="sec-head"><h2 data-b="type">Where it stands</h2></div>
      <ul class="status" data-b="place" data-label="status list">${p.now.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
      ${(p.next || []).length ? `<h3 class="sub" data-b="type">Next</h3><ul class="status" data-b="place" data-label="next steps">${p.next.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
    </section>

    <section class="sec next contact" data-sec="Next project" data-tone="planner">
      <a href="case.html#${next.id}" data-b="place" data-label="next project link"><span>Next project</span><b>${esc(next.name)}</b><span>${esc(next.title)}</span></a>
      <nav class="all" aria-label="All projects" data-b="place" data-label="project index">${P.map((q) => `<a href="case.html#${q.id}"${q.id === p.id ? ' aria-current="page"' : ""}>${esc(q.name)}</a>`).join("")}</nav>
    </section>

    <footer class="foot"><p id="receipt">The crew is still working.</p><p><button data-replay class="link">Replay the build</button></p></footer>`;

  // switching projects is a fresh build
  window.addEventListener("hashchange", () => { window.scrollTo(0, 0); location.reload(); });
  window.Crew.start();
})();
