/* =========================================================
   OPERATION BRIEFINGS — full-screen overlay on the case file:
   ASCII 3D models, live data-flow diagrams, session replays,
   the classified door.  needs core.js
   ========================================================= */
(() => {
  "use strict";
  const { $, $$, body, reduced, rand, pick, esc, Snd, scramble, glitch } = window.CORE;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const armers = [];
  /* ---------------------------------------------------------
     ASCII 3D — tiny software renderer into a <pre>
     --------------------------------------------------------- */
  const RAMP = ".,-~:;=!*#$@";
  function sampleShape(kind) {
    const P = [];  // [x,y,z,nx,ny,nz,boost]
    if (kind === "cube") {
      const s = 1, st = .055;
      for (let a = -s; a <= s + 1e-6; a += st) for (let b = -s; b <= s + 1e-6; b += st) {
        // ridges like a shipping container on the side faces
        const ridge = Math.abs(Math.sin(a * 9)) > .95 ? .12 : 0;
        const edge = (Math.abs(Math.abs(a) - s) < st || Math.abs(Math.abs(b) - s) < st) ? .45 : 0;
        const bo = Math.max(ridge, edge);
        P.push([a, b, -s, 0, 0, -1, bo], [a, b, s, 0, 0, 1, bo],
               [-s, a, b, -1, 0, 0, bo], [s, a, b, 1, 0, 0, bo],
               [a, -s, b, 0, -1, 0, edge], [a, s, b, 0, 1, 0, edge]);
      }
    } else if (kind === "torus") {
      const R1 = .42, R2 = .95;
      for (let t = 0; t < 6.283; t += .085) for (let p = 0; p < 6.283; p += .03) {
        const ct = Math.cos(t), stt = Math.sin(t), cp = Math.cos(p), sp = Math.sin(p);
        const cx = R2 + R1 * ct;
        const tick = (Math.abs(Math.sin(p * 6)) > .97 && ct > .3) ? .5 : 0;   // watch-face ticks
        P.push([cx * cp, R1 * stt, cx * sp, ct * cp, stt, ct * sp, tick]);
      }
      // hands
      for (let r = 0; r < .55; r += .02) { P.push([r * .8, 0, -r * .6, 0, 0, -1, .8]); P.push([0, 0, -r, 0, 0, -1, .8]); }
    } else { // globe with lat/long grid + orbiting satellites
      const R = 1.15;
      for (let la = -1.57; la <= 1.57; la += .045) for (let lo = 0; lo < 6.283; lo += .045) {
        const x = R * Math.cos(la) * Math.cos(lo), y = R * Math.sin(la), z = R * Math.cos(la) * Math.sin(lo);
        const grid = (Math.abs(Math.sin(la * 6)) < .12 || Math.abs(Math.sin(lo * 6)) < .1) ? 1 : 0;
        P.push([x, y, z, x / R, y / R, z / R, grid ? .75 : -1]);
      }
    }
    return P;
  }
  function asciiModel(pre, kind) {
    const W = 64, H = 44, P = sampleShape(kind), K2 = 7, K1 = W * .4 * K2 / 1.6;
    const L = (() => { const l = [-.35, .55, -.75], m = Math.hypot(...l); return l.map(v => v / m); })();
    const buf = new Array(W * H), zb = new Float32Array(W * H);
    const A0 = kind === "torus" ? -1.05 : kind === "globe" ? -.35 : -.5; let A = A0, B = .6, on = false, last = 0, mx = 0, my = 0;
    function draw() {
      buf.fill(" "); zb.fill(0);
      const cA = Math.cos(A + my), sA = Math.sin(A + my), cB = Math.cos(B + mx), sB = Math.sin(B + mx);
      for (const [x, y, z, nx, ny, nz, bo] of P) {
        const x1 = x * cB + z * sB, z1 = -x * sB + z * cB, y2 = y * cA - z1 * sA, z2 = y * sA + z1 * cA;
        const ooz = 1 / (z2 + K2);
        const xp = (W / 2 + K1 * ooz * x1) | 0, yp = (H / 2 - K1 * ooz * y2 * .7) | 0;
        if (xp < 0 || xp >= W || yp < 0 || yp >= H) continue;
        const i = xp + yp * W;
        if (ooz <= zb[i]) continue;
        const n1x = nx * cB + nz * sB, n1z = -nx * sB + nz * cB, n2y = ny * cA - n1z * sA, n2z = ny * sA + n1z * cA;
        let lum = n1x * L[0] + n2y * L[1] + n2z * L[2];
        if (n2z > .15 && kind !== "torus") { if (kind === "globe" && bo > 0) { zb[i] = ooz; buf[i] = "·"; } continue; }  // cull back faces
        zb[i] = ooz;
        if (kind === "globe") lum = bo > 0 ? Math.max(.45, lum) : lum * .32;
        else lum = Math.max(lum, 0) * .85 + Math.max(0, bo);
        buf[i] = RAMP[Math.max(0, Math.min(11, (lum * 11.5) | 0))];
      }
      let s = "";
      for (let r = 0; r < H; r++) s += buf.slice(r * W, r * W + W).join("") + "\n";
      pre.textContent = s;
    }
    function loop(t) {
      if (!on) return;
      if (t - last > 33) {
        last = t;
        A = A0 + Math.sin(t / 1800) * .12; B += kind === "torus" ? .012 : .014;
        draw();
      }
      requestAnimationFrame(loop);
    }
    draw();
    if (!reduced) {
      new IntersectionObserver(es => { const was = on; on = es[0].isIntersecting; if (on && !was) requestAnimationFrame(loop); }).observe(pre);
      const fig = pre.closest("figure");
      fig.addEventListener("pointermove", e => { const r = fig.getBoundingClientRect(); mx = ((e.clientX - r.left) / r.width - .5) * 1.2; my = ((e.clientY - r.top) / r.height - .5) * .8; });
      fig.addEventListener("pointerleave", () => { mx = my = 0; });
    }
  }
  $$(".opx[data-shape]").forEach(sec => asciiModel($(".ascii", sec), sec.dataset.shape));

  /* ---------------------------------------------------------
     DATA-FLOW DIAGRAMS — snake layout, live packets
     --------------------------------------------------------- */
  const SVGNS = "http://www.w3.org/2000/svg";
  function flow(stage) {
    const data = JSON.parse(stage.dataset.flow);
    const nodes = data.map(([t, s], i) => {
      const d = document.createElement("div");
      d.className = "fnode"; d.dataset.n = String(i + 1).padStart(2, "0");
      d.innerHTML = `<b>${esc(t)}</b><span>${esc(s)}</span>`;
      stage.appendChild(d); return d;
    });
    const svg = document.createElementNS(SVGNS, "svg"); svg.classList.add("flow__svg");
    const wire = document.createElementNS(SVGNS, "path"); wire.classList.add("wire");
    svg.appendChild(wire); stage.prepend(svg);
    let stops = [], total = 0, packets = [], on = false, lastSpawn = 0;

    function layout() {
      const w = stage.clientWidth, n = nodes.length;
      const cols = Math.min(n, w > 980 ? 5 : w > 680 ? 3 : w > 270 ? 2 : 1);
      stage.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
      nodes.forEach((d, i) => {
        const row = (i / cols) | 0, c = i % cols, col = row % 2 ? cols - 1 - c : c;
        d.style.gridRow = row + 1; d.style.gridColumn = col + 1;
      });
      const sr = stage.getBoundingClientRect();
      const pts = nodes.map(d => { const r = d.getBoundingClientRect(); return [r.left - sr.left + r.width / 2, r.top - sr.top + r.height / 2]; });
      wire.setAttribute("d", "M" + pts.map(p => p.join(",")).join(" L"));
      total = wire.getTotalLength();
      // distance of each node along the path
      stops = []; let acc = 0;
      pts.forEach((p, i) => { if (i) acc += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]); stops.push(acc); });
    }
    function spawn() {
      const g = document.createElementNS(SVGNS, "g");
      const tail = document.createElementNS(SVGNS, "path"); tail.classList.add("pk-tail");
      const c = document.createElementNS(SVGNS, "circle"); c.classList.add("pk"); c.setAttribute("r", 3.2);
      g.append(tail, c); svg.appendChild(g);
      packets.push({ s: 0, v: rand(2.4, 3.4), g, c, tail, hit: -1 });
    }
    function tick(t) {
      if (!on) return;
      if (t - lastSpawn > 1500 && packets.length < 4) { spawn(); lastSpawn = t; }
      for (let i = packets.length - 1; i >= 0; i--) {
        const p = packets[i];
        p.s += p.v;
        if (p.s > total) { p.g.remove(); packets.splice(i, 1); continue; }
        const a = wire.getPointAtLength(p.s), b = wire.getPointAtLength(Math.max(0, p.s - 34));
        p.c.setAttribute("cx", a.x); p.c.setAttribute("cy", a.y);
        p.tail.setAttribute("d", `M${b.x},${b.y} L${a.x},${a.y}`);
        const k = stops.findIndex(s => Math.abs(s - p.s) < p.v);
        if (k >= 0 && k !== p.hit) {
          p.hit = k; const nd = nodes[k];
          nd.classList.add("hit"); setTimeout(() => nd.classList.remove("hit"), 380);
          if (Math.random() < .35) Snd.tick();
        }
      }
      requestAnimationFrame(tick);
    }
    layout();
    addEventListener("resize", () => { clearTimeout(stage._rz); stage._rz = setTimeout(layout, 120); });
    document.fonts && document.fonts.ready.then(layout);
    if (!reduced) new IntersectionObserver(es => { const was = on; on = es[0].isIntersecting; if (on && !was) { layout(); requestAnimationFrame(tick); } }).observe(stage);
  }
  $$(".flow__stage").forEach(flow);

  /* ---------------------------------------------------------
     SESSION REPLAYS — reconstructed from each README
     --------------------------------------------------------- */
  const SCRIPTS = {
    usercraft: [
      ["c", "git push origin main"],
      ["dim", "→ GitHub Actions · workflow ci.yml"],
      ["ok", "  ✓ pytest ................................ passed"],
      ["dim", "→ workflow docker.yml"],
      ["ok", "  ✓ docker build -t usercraft ."],
      ["ok", "  ✓ push image → Docker Hub"],
      ["ok", "  ✓ ssh → server · docker compose pull && up -d"],
      ["c", `curl -X POST http://server:8000/users -d '{"name":"ada","family":"lovelace","email":"ada@example.com","password":"********"}'`],
      ["ok", "HTTP/1.1 200 OK"],
      ["js", `{ "id": 1, "name": "ada", "family": "lovelace", "email": "ada@example.com" }`],
      ["warn", "# no password field in the response — by design"],
      ["c", "curl http://server:8000/9"],
      ["err", "HTTP/1.1 404 NOT FOUND"],
      ["js", `{ "response": "Client does not exist" }`]
    ],
    slotsentry: [
      ["c", `curl -X POST /watches -d '{"title":"embassy appointment","check_interval_minutes":15,"contact_email":"test@example.com"}'`],
      ["ok", "HTTP/1.1 201 CREATED"],
      ["js", `{ "id": 1, "status": "active", "title": "embassy appointment", "check_interval_minutes": 15 }`],
      ["c", `curl -X PATCH /watches/1 -d '{"status":"paused"}'`],
      ["ok", "HTTP/1.1 200 OK"],
      ["js", `{ "id": 1, "status": "paused", … }`],
      ["c", `curl -X POST /watches -d '{}'`],
      ["err", "HTTP/1.1 400 BAD REQUEST"],
      ["js", `{ "response": "Missing required field: title" }`],
      ["c", "curl -X DELETE /watches/1"],
      ["ok", "HTTP/1.1 204 NO CONTENT"],
      ["c", "ruff check ."],
      ["ok", "All checks passed!"]
    ],
    scrapezilla: [
      ["c", `curl -X POST /api/start -d '{"method":"threading","pages":3,"category":"mobile-phone","brand":"samsung"}'`],
      ["ok", "HTTP/1.1 200 OK"],
      ["js", `{ "message": "Scraping started." }`],
      ["c", "curl -X POST /api/start -d '{…}'    # again, while a job is running"],
      ["err", "HTTP/1.1 409 CONFLICT"],
      ["c", "watch curl /api/status"],
      ["bar", 3],
      ["js", `{ "running": false, "progress": 3, "total_pages": 3, "products_count": … }`],
      ["ok", "✓ saved → digikala_products.csv"],
      ["c", "pytest --cov"],
      ["ok", "tests/test_app.py ✓  test_concurrency.py ✓  test_csv.py ✓  test_scraper.py ✓"]
    ]
  };
  function replay(pre) {
    const script = SCRIPTS[pre.dataset.script];
    let tok = 0;
    async function play() {
      const my = ++tok;
      pre.innerHTML = "";
      const alive = () => my === tok;
      for (const [k, v] of script) {
        if (!alive()) return;
        const ln = document.createElement("div"); ln.className = k === "bar" ? "ok" : k; pre.appendChild(ln);
        if (k === "c") {
          for (const ch of v) { if (!alive()) return; ln.textContent += ch; if (ch !== " " && Math.random() < .5) Snd.key(); await sleep(reduced ? 0 : 14); }
          await sleep(reduced ? 0 : 380);
        } else if (k === "bar") {
          for (let p = 0; p <= 20 * v; p++) {
            if (!alive()) return;
            const f = p / (20 * v), n = Math.round(f * 24);
            ln.textContent = `[${"█".repeat(n)}${"░".repeat(24 - n)}] page ${Math.min(v, Math.floor(f * v) + (f >= 1 ? 0 : 1))}/${v}  running: ${f < 1}`;
            await sleep(reduced ? 0 : 45);
          }
        } else { ln.textContent = v; Snd.tick(); await sleep(reduced ? 0 : (k === "js" ? 260 : 170)); }
      }
      const cur = document.createElement("div"); cur.className = "c caret"; pre.appendChild(cur);
    }
    let started = false;
    armers.push(() => new IntersectionObserver(es => { if (es[0].isIntersecting && !started) { started = true; play(); } }, { threshold: .4 }).observe(pre));
    pre.closest(".panel").querySelector(".replay__btn").addEventListener("click", play);
  }
  $$(".replay__out").forEach(replay);

  /* ---------------------------------------------------------
     COUNTERS, TITLES, NAV
     --------------------------------------------------------- */
  function count(el) {
    const to = +el.dataset.count, t0 = performance.now(), d = reduced ? 1 : 1300;
    const step = now => { const p = Math.min(1, (now - t0) / d); el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }

  /* ---------------------------------------------------------
     OP-04 — the door that won't open (yet)
     --------------------------------------------------------- */
  (() => {
    const door = $("#door"), core = $("#doorCore"), log = $("#crackLog"), dial = $(".door__dial");
    let busy = false, rot = 0;
    const line = (html, cls) => { const d = document.createElement("div"); if (cls) d.className = cls; d.innerHTML = html; log.appendChild(d); while (log.children.length > 9) log.firstChild.remove(); };
    const spin = () => { rot += rand(-200, 200); dial.style.transform = `rotate(${rot}deg)`; };
    async function deny(extra) {
      door.classList.remove("shake"); void door.offsetWidth; door.classList.add("shake");
      const f = $(".fx__flash"); f.style.background = "var(--red)"; f.classList.remove("on"); void f.offsetWidth; f.classList.add("on");
      Snd.alarm();
      core.textContent = "DENIED"; core.style.color = "var(--red)";
      if (extra) line(extra, "a");
      line("[!] ACCESS DENIED — clearance level insufficient", "r");
      await sleep(500);
      line("[i] this operation is still being built: a hands-on <b>network-security lab</b>.", "g");
      line(`[i] ETA: soon. watch <a href="https://github.com/asalbaharlouie" target="_blank" rel="noopener" class="g">github.com/asalbaharlouie</a>`, "g");
      setTimeout(() => { core.textContent = "SEALED"; core.style.color = ""; }, 2500);
    }
    $("#brute").addEventListener("click", async () => {
      if (busy) return; busy = true; door.classList.add("busy"); log.innerHTML = "";
      core.textContent = "CRACKING";
      line("[*] hydra-lite → vault:op-04  (wordlist: 12)", "a");
      const words = ["admin", "password", "123456", "letmein", "hunter2", "root", "0xA5A1", "wireshark", "lpic-1", "curiosity", "asal", "open-sesame"];
      for (const w of words) {
        spin(); Snd.tick();
        line(`[-] trying '${esc(w)}' ${".".repeat(Math.max(2, 16 - w.length))} <span class="r">✗</span>`);
        await sleep(reduced ? 0 : 140);
      }
      line("[!] lockout triggered after 12 attempts", "r");
      door.classList.remove("busy");
      await deny();
      busy = false;
    });
    $("#crack").addEventListener("submit", async e => {
      e.preventDefault(); if (busy) return;
      const v = $("#crackIn").value.trim(); $("#crackIn").value = "";
      if (!v) return;
      busy = true; spin(); log.innerHTML = "";
      line(`[-] verifying passphrase (${v.length} chars) …`);
      await sleep(700);
      await deny(/asal|0xa5a1/i.test(v) ? "[?] close… but even the right key can't open an unfinished file." : null);
      busy = false;
    });
  })();

  /* ---------------------------------------------------------
     OVERLAY — open / switch / close
     --------------------------------------------------------- */
  const brief = $("#brief"), scrollEl = $("#briefScroll");
  const ORDER = ["op-01", "op-02", "op-03", "op-04"];
  const NAMES = { "op-01": "OP-01 · USERCRAFT", "op-02": "OP-02 · SLOTSENTRY", "op-03": "OP-03 · SCRAPEZILLA", "op-04": "OP-04 · ████████" };
  const ACC = { "op-02": "var(--amber)", "op-04": "var(--red)" };
  const boot = document.createElement("div");
  boot.className = "brief__boot"; boot.innerHTML = '<p class="mono"></p>';
  brief.appendChild(boot);
  let cur = null, lastFocus = null;

  function open(id, fromPop) {
    if (!ORDER.includes(id)) return;
    const first = !brief.classList.contains("on");
    if (first) {
      lastFocus = document.activeElement;
      // own history entry, so the browser / phone back button closes the briefing
      if (!fromPop) history.pushState({ brief: true }, "", "#" + id);
      brief.classList.add("on"); brief.setAttribute("aria-hidden", "false");
      body.classList.add("brief-open");
    }
    if (cur === id) return;
    cur = id;
    if (!reduced) {
      boot.querySelector("p").textContent = id === "op-04" ? "ATTEMPTING ACCESS · OP-04" : "DECRYPTING " + NAMES[id];
      boot.classList.remove("on"); void boot.offsetWidth; boot.classList.add("on");
    }
    brief.style.setProperty("--accent", ACC[id] || "var(--green)");
    $$(".brief .opx").forEach(s => s.classList.toggle("on", s.id === id));
    $$(".brief__tabs button").forEach(b => b.classList.toggle("on", b.dataset.go === id));
    $("#briefName").textContent = "· " + NAMES[id];
    scrollEl.scrollTop = 0; onScroll();
    if (!first) history.replaceState(history.state, "", "#" + id);
    Snd.whoosh(); setTimeout(() => Snd.hit(), 250);
    setTimeout(() => {
      const t = $("#" + id + " .opx__name.scramble");
      if (t) { scramble(t, t.dataset.text, 1000); glitch(t, 800); }
      $$("#" + id + " [data-count]").forEach(count);
    }, reduced ? 0 : 450);
    if (first) $("#briefClose").focus({ preventScroll: true });
  }
  // UI close: step back through history if we pushed an entry, otherwise close directly
  function close() {
    if (!brief.classList.contains("on")) return;
    if (history.state && history.state.brief) history.back();
    else { shut(); history.replaceState(null, "", "#operations"); }
  }
  function shut() {
    if (!brief.classList.contains("on")) return;
    brief.classList.remove("on"); brief.setAttribute("aria-hidden", "true");
    body.classList.remove("brief-open");
    cur = null;
    Snd.whoosh();
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  const step = d => open(ORDER[(ORDER.indexOf(cur) + d + ORDER.length) % ORDER.length]);

  document.addEventListener("click", e => {
    const a = e.target.closest("[data-go]");
    if (!a || e.metaKey || e.ctrlKey) return;
    e.preventDefault(); open(a.dataset.go);
  });
  $("#briefClose").addEventListener("click", close);
  $("#briefBack").addEventListener("click", close);
  addEventListener("popstate", () => {
    const id = location.hash.slice(1);
    if (ORDER.includes(id)) open(id, true); else shut();
  });
  // a "back to the story" button at the end of every briefing
  $$(".brief .opx").forEach(sec => {
    const b = document.createElement("button");
    b.className = "brief__home mono"; b.type = "button";
    b.innerHTML = "<span>←</span> Back to the story";
    b.addEventListener("click", close);
    sec.appendChild(b);
  });
  $("#briefPrev").addEventListener("click", () => step(-1));
  $("#briefNext").addEventListener("click", () => step(1));
  addEventListener("keydown", e => {
    if (!cur) return;
    if (e.key === "Escape") { e.preventDefault(); close(); }
    else if (!e.target.closest("input")) {
      if (e.key === "ArrowRight") step(1);
      else if (e.key === "ArrowLeft") step(-1);
    }
  });

  // progress + parallax background word inside the overlay
  const prog = $("#briefProg");
  function onScroll() {
    const max = scrollEl.scrollHeight - scrollEl.clientHeight;
    prog.style.width = (scrollEl.scrollTop / Math.max(1, max) * 100) + "%";
    if (reduced || !cur) return;
    const b = $("#" + cur + " .opx__bgword");
    if (b) b.style.transform = `translate(calc(-50% + ${scrollEl.scrollTop * -.1}px), ${scrollEl.scrollTop * .25}px)`;
  }
  scrollEl.addEventListener("scroll", onScroll, { passive: true });

  armers.splice(0).forEach(f => f());

  // deep link: #op-01 … opens straight into the briefing
  const h = location.hash.slice(1);
  if (ORDER.includes(h)) setTimeout(() => open(h), 120);
})();
