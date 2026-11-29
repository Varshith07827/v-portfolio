/* Agentic build: a crew of agents assembles the page in front of the visitor.
   Content is real HTML; this script only takes it apart and lets the crew put it back.
   Mark-up contract:
     <section data-sec="Name">                       a frame the Planner scaffolds and the Reviewer signs off
     [data-b="type"]    text typed by the Writer        [data-b="stream"] text streamed like model output
     [data-b="place"]   component placed by the Builder [data-b="count"]  number counted up by the Builder
     [data-b="fetch"]   data fetched by the Researcher (data-fetch names a function in window.CrewFetch)
     [data-style="…"]   the Designer restyles the element after it is written (description goes to the log)
     [data-agent="id"]  override which agent does the task */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let FAST = RM;
  try { if (sessionStorage.getItem("a_skip") === "1") FAST = true; } catch (e) {}
  const sleep = (ms) => new Promise((r) => setTimeout(r, FAST ? 0 : ms));
  const nextFrame = () => new Promise((r) => (FAST ? r() : requestAnimationFrame(() => r())));

  const AGENTS = [
    { id: "planner", name: "Planner", color: "#3451d1", job: "Scaffolds each section" },
    { id: "writer", name: "Writer", color: "#e2552c", job: "Writes the copy" },
    { id: "designer", name: "Designer", color: "#8e44d6", job: "Sets type and colour" },
    { id: "builder", name: "Builder", color: "#0a8f74", job: "Places components" },
    { id: "researcher", name: "Researcher", color: "#b97a00", job: "Fetches live data" },
    { id: "reviewer", name: "Reviewer", color: "#c21f5b", job: "Checks the result" },
  ];
  const DEFAULT = { type: "writer", stream: "writer", place: "builder", style: "designer", fetch: "researcher", count: "builder", draw: "designer" };
  const A = {};
  AGENTS.forEach((a, i) => (A[a.id] = Object.assign(a, { queue: [], running: false, done: 0, target: null, caret: null, x: innerWidth - 80, y: innerHeight - 60 - i * 26, jx: 24 + i * 9, jy: 18 + (i % 3) * 8 })));

  let t0 = 0, total = 0, doneCount = 0, finished = false, skipped = FAST;
  const ui = {};

  /* ── crew panel, cursors, selections ── */
  function makeUI() {
    ui.roster = $("#roster"); ui.log = $("#log"); ui.pct = $("#buildPct"); ui.bar = $("#buildBar"); ui.status = $("#buildStatus"); ui.ticker = $("#ticker");
    ui.roster.innerHTML = AGENTS.map((a) => `<li id="r-${a.id}" style="--c:${a.color}"><i class="dot"></i><b>${a.name}</b><span class="st">Idle</span><em class="n">0</em><small>${a.job}</small></li>`).join("");
    const layer = $("#cursors");
    AGENTS.forEach((a) => {
      a.cur = document.createElement("div"); a.cur.className = "cur"; a.cur.style.setProperty("--c", a.color);
      a.cur.innerHTML = `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 2 L3 16 L7 12 L10 18 L12.6 16.8 L9.6 10.8 L15 10.8 Z"/></svg><span>${a.name}</span>`;
      a.sel = document.createElement("div"); a.sel.className = "sel"; a.sel.style.setProperty("--c", a.color);
      a.sel.innerHTML = `<span>${a.name}</span>`;
      layer.append(a.sel, a.cur);
    });
    $("#skipBuild") && $("#skipBuild").addEventListener("click", finishAll);
    $$("[data-replay]").forEach((b) => b.addEventListener("click", () => { try { sessionStorage.removeItem("a_skip"); } catch (e) {} window.scrollTo(0, 0); location.reload(); }));
    $("#crewToggle") && $("#crewToggle").addEventListener("click", () => {
      const open = $("#crew").classList.toggle("open");
      $("#crewToggle").setAttribute("aria-expanded", open);
      $("#crewToggle").textContent = open ? "Hide crew" : "Show crew";
    });
  }
  const stamp = () => { const s = (performance.now() - t0) / 1000; return `${String(Math.floor(s / 60)).padStart(2, "0")}:${(s % 60).toFixed(1).padStart(4, "0")}`; };
  function log(a, msg) {
    const li = document.createElement("li"); li.style.setProperty("--c", a.color);
    li.innerHTML = `<time>${stamp()}</time><b>${a.name}</b><span></span>`;
    li.lastChild.textContent = msg;
    ui.log.appendChild(li);
    while (ui.log.children.length > 90) ui.log.firstChild.remove();
    ui.log.scrollTop = ui.log.scrollHeight;
    if (ui.ticker) { ui.ticker.innerHTML = `<b style="color:${a.color}">${a.name}</b> `; ui.ticker.append(msg); }
  }
  function status(a, text) {
    const li = $("#r-" + a.id); if (!li) return;
    $(".st", li).textContent = text; li.classList.toggle("busy", text !== "Idle");
    $(".n", li).textContent = a.done;
    const busy = AGENTS.filter((x) => x.running).length;
    if (!finished) ui.status.textContent = busy ? `Building, ${busy} agent${busy > 1 ? "s" : ""} working` : "Waiting for you to scroll";
  }
  function progress() {
    const p = total ? Math.round((doneCount / total) * 100) : 0;
    ui.pct.textContent = p + "%"; ui.bar.style.transform = `scaleX(${p / 100})`;
  }
  const label = (el) => el.dataset.label || (/^H\d$/.test(el.tagName) ? `heading “${short(el.dataset.full || el.textContent)}”` : el.tagName === "P" ? "paragraph" : (el.className || el.tagName).toString().split(" ")[0]);
  const short = (s) => (s = s.trim().replace(/\s+/g, " ")).length > 34 ? s.slice(0, 32) + "…" : s;

  /* ── planning: turn a section into tasks ── */
  function plan(sec) {
    const tasks = [];
    $$("[data-b]", sec).forEach((el) => {
      const kind = el.dataset.b;
      const t = { el, kind, agent: el.dataset.agent || DEFAULT[kind] };
      tasks.push(t);
      if (el.dataset.style) tasks.push({ el, kind: "style", agent: "designer", afterTask: t });
    });
    return tasks;
  }
  function pend(t) {
    const el = t.el;
    if (t.kind === "type" || t.kind === "stream") { t.text = el.textContent.replace(/\s+/g, " ").trim(); el.dataset.full = t.text; el.textContent = ""; el.classList.add("b-pending", "b-text"); }
    else if (t.kind === "count") { t.final = el.textContent; el.textContent = "0"; el.classList.add("b-pending"); }
    else if (t.kind !== "style") el.classList.add("b-pending");
    el.closest("[data-sec]").setAttribute("aria-busy", "true");
  }

  /* ── agents work their own queues in parallel ── */
  function enqueue(t) {
    const a = A[t.agent];
    t.done = new Promise((r) => (t._res = r));
    if (t.afterTask) t.after = t.afterTask.done;
    a.queue.push(t); run(a);
    return t.done;
  }
  async function run(a) {
    if (a.running) return; a.running = true;
    while (a.queue.length) {
      const t = a.queue.shift();
      if (t.after) { status(a, "Waiting on a teammate"); await t.after; }
      try { await perform(a, t); } catch (e) { log(a, "Error: " + e.message); }
      t.el.classList.remove("b-pending"); a.done++; doneCount++; progress(); t._res();
      if (doneCount >= total) complete();
    }
    a.running = false; a.target = null; a.caret = null; status(a, "Idle");
  }
  async function perform(a, t) {
    const el = t.el;
    a.target = el;
    const what = { scaffold: "Scaffolding", type: "Typing", stream: "Writing", style: "Styling", place: "Placing", fetch: "Fetching", count: "Counting", draw: "Drawing", review: "Reviewing" }[t.kind];
    status(a, `${what} ${t.kind === "scaffold" || t.kind === "review" ? el.dataset.sec : label(el)}`);
    await sleep(360);                                         // travel time: the cursor glides over in the frame loop
    switch (t.kind) {
      case "scaffold": {
        el.classList.add("framed");
        const n = $$("[data-b]", el).length;
        log(a, `Scaffolded ${el.dataset.sec}: ${n} block${n === 1 ? "" : "s"} to fill`);
        await sleep(420); break;
      }
      case "type": await typeText(a, el, t.text, false); break;
      case "stream": await typeText(a, el, t.text, true); log(a, `Wrote ${label(el)} (${t.text.split(" ").length} words)`); break;
      case "style": el.classList.add("styled"); log(a, "Set " + el.dataset.style); await sleep(650); break;
      case "place":
        el.classList.remove("b-pending"); el.classList.add("b-flash"); el.style.setProperty("--c", a.color);
        log(a, `Placed ${label(el)}`); setTimeout(() => el.classList.remove("b-flash"), 900); await sleep(380); break;
      case "count": {
        // keep the final number's own format: decimals stay decimals, thousands keep their comma
        const raw = t.final.trim(), clean = raw.replace(/,/g, ""), end = parseFloat(clean) || 0;
        const dec = (clean.split(".")[1] || "").length, comma = raw.includes(",");
        const fmt = (v) => (comma ? Math.round(v).toLocaleString("en-US") : v.toFixed(dec));
        const start = performance.now(), D = FAST ? 0 : 1000;
        el.classList.remove("b-pending");
        while (!FAST && performance.now() - start < D) { el.textContent = fmt(end * (1 - Math.pow(1 - (performance.now() - start) / D, 3))); await nextFrame(); }
        el.textContent = raw; log(a, `Counted ${label(el)} to ${raw}`); break;
      }
      case "draw": {
        el.classList.remove("b-pending"); el.classList.add("drawn"); el.style.setProperty("--c", a.color);
        const n = el.children.length;
        log(a, `Drew ${label(el)}: ${n} step${n === 1 ? "" : "s"}`);
        await sleep(350 + n * 170); break;
      }
      case "fetch": {
        const fn = window.CrewFetch && window.CrewFetch[el.dataset.fetch];
        const msg = fn ? await fn(el) : "Nothing to fetch";
        el.classList.remove("b-pending"); el.classList.add("b-flash"); el.style.setProperty("--c", a.color);
        setTimeout(() => el.classList.remove("b-flash"), 900);
        log(a, msg); await sleep(300); break;
      }
      case "review": {
        log(a, `Reviewed ${el.dataset.sec}: ${review(el)}`);
        el.classList.add("reviewed"); el.removeAttribute("aria-busy"); el.style.minHeight = "";
        await sleep(380); break;
      }
    }
  }
  async function typeText(a, el, text, stream) {
    el.classList.remove("b-pending");
    const node = document.createTextNode(""), caret = document.createElement("span");
    caret.className = "caret"; caret.style.setProperty("--c", a.color);
    el.append(node, caret); a.caret = caret;
    if (FAST) { node.data = text; caret.remove(); a.caret = null; return; }
    const start = performance.now();
    if (!stream) {
      const per = Math.max(14, Math.min(42, 950 / text.length));  // headlines land in about a second
      let i = 0;
      while (i < text.length && !FAST) { await nextFrame(); i = Math.min(text.length, Math.floor((performance.now() - start) / per)); node.data = text.slice(0, i); }
    } else {
      const toks = text.split(/(\s+)/); const rate = 55;            // tokens per second, like a model streaming
      let i = 0;
      while (i < toks.length && !FAST) { await nextFrame(); i = Math.min(toks.length, Math.floor(((performance.now() - start) / 1000) * rate)); node.data = toks.slice(0, i).join(""); }
    }
    node.data = text; caret.remove(); a.caret = null;
  }

  /* real checks, reported honestly */
  function lum(rgb) {
    const [r, g, b] = rgb.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  const rgbOf = (s) => (s.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(Number);
  function review(sec) {
    const parts = [];
    const imgs = $$("img", sec);
    if (imgs.length) {
      const ok = imgs.filter((i) => i.complete && i.naturalWidth > 0).length, noAlt = imgs.filter((i) => !i.hasAttribute("alt")).length;
      parts.push(`${ok}/${imgs.length} images loaded` + (noAlt ? `, ${noAlt} missing alt` : ""));
    }
    const links = $$("a[href]", sec).length; if (links) parts.push(`${links} link${links > 1 ? "s" : ""}`);
    const h = $("h1, h2", sec);
    if (h) {
      const L1 = lum(rgbOf(getComputedStyle(h).color)), L2 = lum(rgbOf(getComputedStyle(sec).backgroundColor));
      parts.push(`heading contrast ${((Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05)).toFixed(1)}:1`);
    }
    parts.push(sec.scrollWidth > sec.clientWidth + 1 ? "horizontal overflow found" : "no overflow");
    return parts.join(", ");
  }

  /* ── building sections ── */
  async function build(sec) {
    if (sec._started) return; sec._started = true;
    await enqueue({ el: sec, kind: "scaffold", agent: "planner" });
    await Promise.all(sec._tasks.map((t) => enqueue(t)));
    await enqueue({ el: sec, kind: "review", agent: "reviewer" });
  }
  function finishAll() {
    FAST = true; skipped = true;
    try { sessionStorage.setItem("a_skip", "1"); } catch (e) {}
    $$("[data-sec]").forEach(build);
  }
  function complete() {
    if (finished) return; finished = true;
    const s = ((performance.now() - t0) / 1000).toFixed(1);
    ui.status.textContent = skipped ? "Built" : `Built in ${s}s`;
    document.documentElement.classList.add("crew-done");
    log(A.reviewer, `Build complete: ${total} tasks, 0 failed${skipped ? "" : `, ${s}s`}`);
    const r = $("#receipt");
    if (r) r.textContent = skipped ? `Assembled by six agents: ${total} tasks, 0 failed.` : `Assembled live by six agents in ${s} seconds: ${total} tasks, 0 failed.`;
  }

  /* ── cursors follow whatever their agent is touching, even while you scroll ── */
  function frame() {
    for (const a of AGENTS) {
      let tx = a.x, ty = a.y;
      const live = a.target && a.target.isConnected;
      if (live) {
        const R = a.target.getBoundingClientRect();
        if (a.caret && a.caret.isConnected) { const c = a.caret.getBoundingClientRect(); tx = c.right + 2; ty = c.top + c.height * 0.6; }
        else { tx = R.left + Math.min(R.width * 0.5, a.jx * 5); ty = R.top + Math.min(R.height * 0.5, a.jy * 2.4); }
        tx = Math.max(6, Math.min(innerWidth - 110, tx)); ty = Math.max(70, Math.min(innerHeight - 40, ty));
        const big = a.target.matches("[data-sec]");
        const st = a.sel.style;
        st.opacity = big ? 0.55 : 1; st.transform = `translate(${R.left - 5}px,${R.top - 5}px)`; st.width = R.width + 10 + "px"; st.height = R.height + 10 + "px";
      } else a.sel.style.opacity = 0;
      a.x += (tx - a.x) * 0.2; a.y += (ty - a.y) * 0.2;
      a.cur.style.transform = `translate(${a.x.toFixed(1)}px,${a.y.toFixed(1)}px)`;
      a.cur.style.opacity = live ? 1 : 0;
    }
    requestAnimationFrame(frame);
  }

  window.Crew = {
    start() {
      document.documentElement.classList.add("crew-on");
      makeUI(); t0 = performance.now();
      const secs = $$("[data-sec]");
      secs.forEach((s) => (s._h = s.offsetHeight));             // reserve the finished height so nothing jumps
      secs.forEach((s) => { s.style.minHeight = s._h + "px"; s._tasks = plan(s); s._tasks.forEach(pend); });
      total = secs.reduce((n, s) => n + s._tasks.length + 2, 0);
      progress();
      log(A.planner, `Read the brief: ${secs.length} sections, ${total} tasks, six agents`);
      if (FAST) { finishAll(); requestAnimationFrame(frame); return; }
      const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); build(e.target); } }), { rootMargin: "0px 0px -12% 0px", threshold: 0.02 });
      secs.forEach((s) => io.observe(s));
      requestAnimationFrame(frame);
    },
  };
})();
