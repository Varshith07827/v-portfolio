/* Story chapters for the projects, live contest stats, and the project pages. */
(function () {
  const P = window.PROJECTS || [];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const line = (p) => (window.ONE_LINERS || {})[p.id] || p.title;
  const shelf = document.getElementById("shelf");

  if (shelf) {
    const dialog = document.getElementById("project");
    window.openProject = (i) => {
      const p = P[i], L = (window.LESSONS || {})[p.id] || {};
      dialog.innerHTML = `
        <form method="dialog"><button class="close">Close</button></form>
        <h2 id="p-name">${esc(p.name)}</h2>
        <p class="lead-line">${esc(L.hook || line(p))}</p>
        <div class="shots">${p.gallery.map((g) => `<img src="${esc(g.src)}" alt="${esc(g.alt)}" loading="lazy">`).join("")}</div>
        <p>${esc(p.blurb || p.short)}</p>
        <ul class="badges">${p.stack.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
        <p class="actions"><a class="btn" href="case.html#${p.id}">Read the full story</a>${(p.links || []).map((l) => `<a class="btn line" href="${esc(l.href)}" target="_blank" rel="noopener">See the code</a>`).join("")}</p>`;
      dialog.showModal(); dialog.scrollTop = 0;
    };
    dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); }); // click outside
    shelf.innerHTML = P.map((p, i) => `<li><button type="button" data-i="${i}">${esc(p.name)}</button></li>`).join("");
    shelf.addEventListener("click", (e) => { const btn = e.target.closest("button"); if (btn) window.openProject(+btn.dataset.i); });

    fetch("assets/stats.json", { cache: "no-store" })
      .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then((d) => {
        const lc = d.leetcode || {}, cc = d.codechef || {};
        document.querySelectorAll("[data-stat]").forEach((el) => { const v = el.dataset.stat.split(".").reduce((o, k) => o && o[k], d); if (v != null) el.textContent = v; });
        ["e", "m", "h"].forEach((k, i) => { const v = lc[["easySolved", "mediumSolved", "hardSolved"][i]]; if (v) document.getElementById("sp-" + k).style.flex = v; });
        if (cc.stars) document.getElementById("cc-stars").textContent = "★".repeat(cc.stars);
        const a = lc.mostRecentContest, b = cc.mostRecentContest;
        const best = a && (!b || a.date >= b.date) ? ["LeetCode", a] : b ? ["CodeChef", b] : null;
        if (best) document.getElementById("mrc").textContent = `${best[0]} ${best[1].title}, rank ${best[1].rank}`;
      })
      .catch(() => {}) // the last recorded numbers are already in the page
      .then(countUp); // after the fetch, so it can't overwrite a rolling number
    return;
  }

  // the big numbers roll up the first time they are seen; if the library fails to load they stay as plain text
  function countUp() {
    import("https://cdn.jsdelivr.net/npm/number-flow@0.6.2/+esm").then(() => {
      const seen = new IntersectionObserver((entries) => entries.forEach(({ isIntersecting, target }) => {
        if (!isIntersecting) return;
        seen.unobserve(target);
        const [, prefix, digits, suffix] = target.dataset.value.match(/^(\D*)(\d+)(\D*)$/);
        const flow = Object.assign(document.createElement("number-flow"), { format: { useGrouping: false }, numberPrefix: prefix, numberSuffix: suffix });
        flow.update(0);
        target.replaceChildren(flow);
        requestAnimationFrame(() => requestAnimationFrame(() => flow.update(+digits)));
      }), { threshold: 0.8 });
      document.querySelectorAll(".wins b, .plat .big").forEach((el) => {
        if (!/^\D*\d+\D*$/.test(el.textContent.trim())) return;
        el.dataset.value = el.textContent.trim(); // the 3D wall reads this once the text is replaced
        seen.observe(el);
      });
    }).catch(() => {});
  }

  // project page: case.html#<id>
  const i = Math.max(0, P.findIndex((p) => p.id === location.hash.slice(1)));
  const p = P[i], next = P[(i + 1) % P.length];
  const L = (window.LESSONS || {})[p.id] || {};
  const chapters = L.chapters || p.sections.map((s) => ({ t: s.h.charAt(0) + s.h.slice(1).toLowerCase(), p: s.body }));
  const list = (cls, items) => `<ul class="${cls}">${items.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>`;
  document.title = `${p.name} — Venkata Sai Varshith`;

  document.getElementById("main").innerHTML = `
    <section class="case-hero">
      <p><a href="index.html#workshop">← All projects</a></p>
      <h1>${esc(p.name)}</h1>
      <p class="intro">${esc(L.hook || p.title)}</p>
      <p class="actions">${(p.links || []).map((l) => `<a class="btn" href="${esc(l.href)}" target="_blank" rel="noopener">See the code</a>`).join("")}</p>
      <img class="lead" src="${esc(p.gallery[0].src)}" alt="${esc(p.gallery[0].alt)}">
      ${list("badges", p.stack)}
    </section>
    ${(L.numbers || []).length ? `<section class="band alt"><ul class="baubles">${L.numbers.map(([v, l]) => `<li><b>${esc(v)}</b><span>${esc(l)}</span></li>`).join("")}</ul></section>` : ""}
    <section class="band">
      ${chapters.map((c) => `<article class="part"><h2>${esc(c.t)}</h2>${c.p.map((t) => `<p>${esc(t)}</p>`).join("")}
        ${c.flow ? `<ol class="flow">${c.flow.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>` : ""}
        ${c.q ? `<blockquote>${esc(c.q)}</blockquote>` : ""}</article>`).join("")}
    </section>
    <section class="band">
      <h2>See it running</h2>
      <div class="prints">${p.gallery.map((g, n) => `<figure class="print"><img src="${esc(g.src)}" alt="${esc(g.alt)}" loading="lazy"><figcaption>${esc((L.caps || [])[n] || g.cap)}</figcaption></figure>`).join("")}</div>
    </section>
    <section class="band alt">
      <h2>Where it stands</h2>${list("badges", p.now)}
      ${(p.next || []).length ? `<h3>Coming next</h3>${list("badges", p.next)}` : ""}
      ${(L.takeaways || []).length ? `<h2>Three things to remember</h2>${list("beliefs", L.takeaways)}` : ""}
    </section>
    <section class="case-next">
      <p>Next project</p><h2><a href="case.html#${next.id}">${esc(next.name)}</a></h2>
      <ul class="contacts">${P.map((q) => `<li><a href="case.html#${q.id}"${q.id === p.id ? ' aria-current="page"' : ""}>${esc(q.name)}</a></li>`).join("")}</ul>
    </section>`;
  addEventListener("hashchange", () => { scrollTo(0, 0); location.reload(); });
})();
