/* Home page for the agentic build: render the project grid, wire live stats, then hand the page to the crew. */
(function () {
  const P = window.PROJECTS || [];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  document.getElementById("grid").innerHTML = P.map((p, i) => `
    <a class="card${i < 2 ? " wide" : ""}" href="case.html#${p.id}" data-b="place" data-label="${esc(p.name)} card">
      <span class="shot"><img src="${esc(p.gallery[0].src)}" alt="${esc(p.gallery[0].alt)}" loading="${i < 2 ? "eager" : "lazy"}"></span>
      <span class="card-body">
        <span class="card-top"><b>${esc(p.name)}</b><em>${p.num}</em></span>
        <span class="card-sub">${esc((window.ONE_LINERS || {})[p.id] || p.title)}</span>
        <span class="card-tags">${esc(p.tags.replace(/ · /g, ", "))}</span>
      </span>
    </a>`).join("");

  const fmtDate = (iso) => {
    const d = new Date(iso + "T00:00:00Z"); if (isNaN(d)) return "";
    return d.getUTCDate() + " " + ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getUTCMonth()] + " " + d.getUTCFullYear();
  };
  // the Researcher calls this when it reaches the contests board
  window.CrewFetch = {
    stats: () => fetch("assets/stats.json", { cache: "no-store" })
      .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then((d) => {
        const lc = d.leetcode || {}, cc = d.codechef || {};
        document.querySelectorAll("[data-stat]").forEach((el) => { const v = el.dataset.stat.split(".").reduce((o, k) => o && o[k], d); if (v != null) el.textContent = v; });
        ["e", "m", "h"].forEach((k, i) => { const v = lc[["easySolved", "mediumSolved", "hardSolved"][i]]; if (v) document.getElementById("sp-" + k).style.flex = v; });
        if (cc.stars) document.getElementById("cc-stars").textContent = "★".repeat(cc.stars);
        const a = lc.mostRecentContest, b = cc.mostRecentContest;
        const best = a && b ? (a.date >= b.date ? ["LeetCode", a] : ["CodeChef", b]) : a ? ["LeetCode", a] : b ? ["CodeChef", b] : null;
        if (best) document.getElementById("mrc").textContent = `${best[0]} ${best[1].title}, rank ${best[1].rank}, ${fmtDate(best[1].date)}`;
        return `Fetched stats.json: LeetCode ${lc.totalSolved} solved at ${lc.contestRating}, CodeChef ${cc.currentRating}`;
      })
      .catch(() => "Live stats unavailable here, kept the last recorded numbers"),
  };

  window.Crew.start();
})();
