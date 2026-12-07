/* =========================================================
   0xASAL — CASE FILE · story engine
   cold open → chapters → shell → declassified résumé
   needs core.js
   ========================================================= */
(() => {
  "use strict";
  const { $, $$, body, reduced, rand, pick, esc, Snd, NET, scramble, glitch } = window.CORE;
  /* ---------------------------------------------------------
     INTRO — cold open (cancellable)
     --------------------------------------------------------- */
  let run = null;                                  // current intro token
  const wait = (ms, tok = run) => new Promise((res, rej) => setTimeout(() => (tok && tok.alive ? res() : rej("skip")), ms));

  const BOOT_A = [
    "[    0.000000] Linux version 6.8.0-soc (root@nightshift) #1 SMP PREEMPT_DYNAMIC",
    "[    0.000000] Command line: BOOT_IMAGE=/vmlinuz root=/dev/nvme0n1p2 ro quiet",
    "[    0.012874] x86/fpu: Supporting XSAVE feature 0x001: 'x87 floating point registers'",
    "[    0.214551] Memory: 16243120K/16777216K available",
    "[    0.388014] secureboot: Secure boot enabled",
    "[    1.002193] e1000e 0000:00:1f.6 eth0: NIC Link is Up 1000 Mbps Full Duplex",
    "@Started Journal Service.",
    "@Reached target Network.",
    "@Started OpenSSH server daemon.",
    "@Started nftables firewall.",
    "@Started Intrusion Detection System (passive mode).",
    "@Started Packet capture on eth0.",
    "@Reached target Multi-User System.",
    ""
  ];
  const BOOT_B = [
    "Last login: 02:58:11 on tty1",
    "#analyst@soc:~$ tail -f /var/log/ids/alerts.log",
    "  waiting for events…"
  ];
  // the traceroute, revealed hop by hop; "pick" = the visitor chooses the next hop here
  const TRACE = [
    ["g", "$ traceroute --follow-signal 0xA5A1"],
    ["d", "traceroute to 0xA5A1 (?.?.?.?), 30 hops max"],
    ["", " 1  gateway.soc.local          0.412 ms"],
    ["d", " 2  * * *                      [ encrypted hop ]"],
    ["pick", 0],
    ["", " 3  edge-relay.unknown         11.80 ms"],
    ["d", " 4  * * *                      [ encrypted hop ]"],
    ["d", " 5  * * *                      [ encrypted hop ]"],
    ["pick", 1],
    ["", " 6  relay-07.dark.net          48.27 ms"],
    ["pick", 2],
    ["r", " 7  0xA5A1.origin              ??? ms   ◄ SIGNAL SOURCE"]
  ];
  const HOPS = [
    [
      { t: "edge-relay.unknown", s: 4, ok: true },
      { t: "printer-3f.soc.local", s: 1, why: "It's always the printer. <em>Not today, though.</em>" },
      { t: "cdn.cat-pictures.net", s: 2, why: "Tempting. <em>Focus.</em>" }
    ],
    [
      { t: "free-wifi.honeypot", s: 4, pot: true, why: "🍯 <em>HONEYPOT.</em> Congrats — now <em>you</em> are the suspicious packet." },
      { t: "relay-07.dark.net", s: 4, ok: true },
      { t: "127.0.0.1", s: 4, why: "That's… you. <em>You just traced yourself.</em>" }
    ],
    [
      { t: "◎ LOCK ON — 0xA5A1.origin", s: 4, ok: true, big: true }
    ]
  ];

  const scenes = n => $(`.scene--${n}`);
  const show = n => scenes(n).classList.add("on");
  const hide = n => scenes(n).classList.remove("on");
  const subs = $("#subs");
  const bars = s => "▂▄▆█".split("").map((c, i) => i < s ? c : "·").join("");

  // the visitor's name — only kept in this tab, never sent anywhere
  let visitor = sessionStorage.getItem("visitor") || "";
  const shown = () => esc(visitor || "guest");

  async function sub(html, hold, tok) {
    subs.classList.add("off");
    await wait(250, tok);
    subs.innerHTML = html;
    subs.classList.remove("off");
    await wait(hold, tok);
    subs.classList.add("off");
    await wait(350, tok);
  }
  async function typeLine(el, text, speed, tok) {
    for (const ch of text) { el.textContent += ch; if (ch !== " ") Snd.key(); await wait(speed, tok); }
  }
  function flash(red) { const f = $(".fx__flash"); f.classList.toggle("red", !!red); f.classList.remove("on"); void f.offsetWidth; f.classList.add("on"); }

  /* wait for the visitor: setup(done, bump) wires the listeners and returns a cleanup.
     Resolves with done(value), or "timeout" after ms of no activity (bump() restarts the clock).
     Rejects with "skip" when the intro is skipped. */
  function interact(setup, ms, tok) {
    return new Promise((res, rej) => {
      let over = false, timer = null, cleanup = null;
      const end = (v, fn) => { if (over) return; over = true; clearTimeout(timer); clearInterval(poll); if (cleanup) cleanup(); fn(v); };
      const arm = () => { if (!ms) return; clearTimeout(timer); timer = setTimeout(() => end("timeout", res), ms); };
      const poll = setInterval(() => { if (!tok.alive) end("skip", rej); }, 120);
      cleanup = setup(v => end(v, res), arm);
      if (over && cleanup) cleanup();
      arm();
    });
  }

  /* ---------- beat 1: log in with your own name ---------- */
  function judgeName(raw) {
    const name = raw.normalize("NFC").replace(/[^\p{L}\p{N} ._-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 18);
    const lc = name.toLowerCase();
    if (!name) return { name: "", note: "no name given. ok, mysterious one.", sub: "No name? <em>Very hacker of you.</em>" };
    if (/^(root|admin|administrator|sudo|superuser)$/.test(lc))
      return { name: "intern", note: "root login disabled since 1997. you've been demoted to: intern", sub: "Typed <em>root</em> on a stranger's machine. Bold. Welcome, <em>intern</em>." };
    if (/^asal( baharlouie)?$/.test(lc) || lc === "0xasal")
      return { name: "Not-Asal", note: "impostor detected. the real Asal is the one being traced.", sub: "Nice try, <em>impostor</em>. We'll call you Not-Asal." };
    if (/^(hacker|h4ck3r|hax0r|anonymous|anon|neo|mr ?robot|elliot)$/.test(lc))
      return { name, note: "very inconspicuous. nobody will suspect a thing.", sub: `<em>Sure</em>, ${esc(name)}. Totally undercover.` };
    if (/^(test|asdf|qwerty|aaa+|123+|user|guest)$/.test(lc))
      return { name, note: "keyboard smash accepted.", sub: `Creative. Welcome anyway, <em>${esc(name)}</em>.` };
    if (/^(recruiter|hr|hiring ?manager)$/.test(lc))
      return { name, note: "VIP detected. rolling out the red carpet…", sub: `Oh hi, <em>${esc(name)}</em>. Pretend you didn't see the bugs.` };
    return { name, note: "", sub: `Welcome to the night shift, <em>${esc(name)}</em>.` };
  }

  async function login(log, tok) {
    const line = document.createElement("div");
    line.className = "w login";
    line.innerHTML = `nightshift login: <input class="login__in" maxlength="18" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" aria-label="Type your name, then press Enter"><button type="button" class="login__go" aria-label="Log in">↵</button><span class="login__hint">◂ type your name + ENTER</span>`;
    log.appendChild(line);
    const inp = $("input", line), hint = $(".login__hint", line);
    inp.focus({ preventScroll: true });
    const v = await interact((done, bump) => {
      const k = e => { if (e.key === "Enter") { e.preventDefault(); done(inp.value); } else if (e.key !== "Escape") { Snd.key(); bump(); hint.classList.add("off"); } };
      const go = () => done(inp.value), typing = () => { bump(); hint.classList.add("off"); };
      const btn = $(".login__go", line);
      inp.addEventListener("keydown", k); inp.addEventListener("input", typing); btn.addEventListener("click", go);
      return () => { inp.removeEventListener("keydown", k); inp.removeEventListener("input", typing); btn.removeEventListener("click", go); };
    }, 12000, tok);
    inp.blur();
    const typed = v === "timeout" ? inp.value : v;
    const j = judgeName(typed);
    const late = v === "timeout" && !typed.trim();
    line.textContent = "nightshift login: ";
    if (late) { await typeLine(line, "guest", 60, tok); }
    else line.textContent += typed.trim().slice(0, 18) || " ";
    visitor = j.name;
    sessionStorage.setItem("visitor", visitor);
    if (late) { j.note = "too slow — the system logged you in as guest."; j.sub = "Took too long. <em>The system picked for you.</em>"; }
    if (j.note) { const n = document.createElement("div"); n.className = "login__note"; n.textContent = "# " + j.note; log.appendChild(n); Snd.tick(); await wait(500, tok); }
    const pw = document.createElement("div"); pw.className = "w"; log.appendChild(pw);
    await typeLine(pw, "Password: ••••••••", 40, tok);
    const pn = document.createElement("div"); pn.className = "login__note";
    pn.textContent = "# relax — we typed it for you. lesson one: never type a real password into a stranger's site.";
    log.appendChild(pn);
    return j;
  }

  /* ---------- beat 2: the alert — trace it, or try to ignore it ---------- */
  async function decide(tok) {
    const box = $("#choice"), ign = $(".choice__ignore", box), msg = $(".choice__msg", box);
    const LINES = ["nope.", "analysts don't ignore alerts.", "seriously?", "ok, you're persistent. respect.", "fine. this button is broken now."];
    let dodges = 0;
    box.hidden = false;
    ign.style.transform = ""; ign.textContent = "IGNORE"; msg.textContent = "";
    requestAnimationFrame(() => box.classList.add("in"));
    const flee = () => {
      if (dodges >= LINES.length) return;
      msg.textContent = LINES[dodges++]; Snd.tick();
      if (dodges === LINES.length) { ign.textContent = "TRACE IT (no choice)"; ign.style.transform = ""; return; }
      const r = ign.getBoundingClientRect(), pad = 16;
      let dx, dy, tries = 0;
      do {
        dx = rand(-220, 220); dy = rand(-120, 90);
        tries++;
      } while (tries < 30 && (Math.abs(dx) < 90 || r.left + dx < pad || r.right + dx > innerWidth - pad || r.top + dy < innerHeight * .12 || r.bottom + dy > innerHeight * .86));
      const cur = (ign.style.transform.match(/-?[\d.]+/g) || [0, 0]).map(Number);
      // keep it near home so it never runs off-screen
      const nx = Math.max(-260, Math.min(260, cur[0] + dx)), ny = Math.max(-140, Math.min(120, cur[1] + dy));
      ign.style.transform = `translate(${nx}px, ${ny}px)`;
    };
    const v = await interact((done, bump) => {
      const onEnter = e => { if (e.pointerType === "mouse") { flee(); bump(); } };
      const onDown = e => { if (dodges < LINES.length) { e.preventDefault(); flee(); bump(); } };
      const onClick = e => { const c = e.target.closest("[data-c]"); if (!c) return; if (c === ign && dodges < LINES.length) { flee(); bump(); return; } done(c === ign ? "forced" : "trace"); };
      ign.addEventListener("pointerenter", onEnter); ign.addEventListener("pointerdown", onDown); box.addEventListener("click", onClick);
      return () => { ign.removeEventListener("pointerenter", onEnter); ign.removeEventListener("pointerdown", onDown); box.removeEventListener("click", onClick); };
    }, 10000, tok);
    box.classList.remove("in");
    setTimeout(() => { box.hidden = true; }, 400);
    Snd.ok();
    if (v === "timeout") return "Too slow. <em>The SOC lead traced it for you.</em>";
    if (v === "forced") return "See? <em>Ignoring was never an option.</em>";
    if (dodges) return `Good call, ${shown()}. <em>We follow it.</em>`;
    return "So we did what analysts do. <em>We followed it.</em>";
  }

  /* ---------- beat 3: pick the hops (mind the honeypot) ---------- */
  async function pickHop(step, tok) {
    const wrap = $("#hops"), msg = $("#hopsMsg");
    const opts = HOPS[step];
    const order = opts.map((_, i) => i).sort(() => Math.random() - .5);
    wrap.innerHTML = order.map(i => [opts[i], i]).map(([o, i]) => `<button class="hop${o.big ? " hop--big" : ""}" data-i="${i}"><span>${esc(o.t)}</span>${o.big ? "" : `<b>${bars(o.s)}</b>`}</button>`).join("");
    msg.innerHTML = step === 2 ? "Source found. <em>Lock on.</em>" : "Pick the next hop — <em>strongest signal wins.</em>";
    wrap.classList.add("in");
    const v = await interact((done, bump) => {
      const onClick = e => {
        const b = e.target.closest(".hop"); if (!b || b.disabled) return;
        const o = opts[+b.dataset.i];
        if (o.ok) { b.classList.add("ok"); done("ok"); return; }
        bump(); b.disabled = true; b.classList.add("bad");
        msg.innerHTML = o.why;
        if (o.pot) { flash(true); Snd.alarm(); NET.mode("alert"); setTimeout(() => NET.mode("trace"), 1400); $(".scene--trace").classList.add("busted"); setTimeout(() => $(".scene--trace").classList.remove("busted"), 900); }
        else Snd.tick();
      };
      wrap.addEventListener("click", onClick);
      return () => wrap.removeEventListener("click", onClick);
    }, step === 2 ? 5000 : 8000, tok);
    if (v === "timeout") { msg.innerHTML = "auto-routing… <em>(we got bored)</em>"; const i = opts.findIndex(o => o.ok); $(`.hop[data-i="${i}"]`, wrap).classList.add("ok"); }
    Snd.ok();
    await wait(v === "timeout" ? 900 : 450, tok);
    wrap.classList.remove("in");
    await wait(250, tok);
    wrap.innerHTML = ""; msg.innerHTML = "";
  }

  /* ---------- beat 4: brute-force the payload (it "fails" once) ---------- */
  async function crack(tok) {
    const A = "IT WASN'T AN ATTACK.", B = "IT WAS AN INTRODUCTION.";
    const d1 = $("#dec1"), d2 = $("#dec2"), box = $("#brute-box"), bar = $(".brute__bar i", box), hint = $(".brute__hint", box), sc = $(".scene--decrypt");
    const G = "!<>-_\\/[]{}—=+*^?#01ABCDEF";
    let p = 0, last = performance.now(), trolled = false, frozen = false;
    const render = () => {
      const r = (t, a, b) => { const k = Math.max(0, Math.min(1, (p - a) / (b - a))); return [...t].map((c, i) => c === " " ? " " : (i / t.length < k ? c : G[(Math.random() * G.length) | 0])).join(""); };
      d1.textContent = r(A, 0, .45); d2.textContent = r(B, .45, 1);
      bar.style.width = (p * 100).toFixed(1) + "%";
    };
    box.hidden = false; box.classList.remove("fail");
    hint.innerHTML = "MASH ANY KEY · OR TAP · TO BRUTE-FORCE";
    render();
    await interact((done, bump) => {
      const hitIt = () => {
        if (frozen) return;
        last = performance.now(); p = Math.min(1, p + .045); Snd.key(); bump();
        sc.classList.remove("jolt"); void sc.offsetWidth; sc.classList.add("jolt");
      };
      const onKey = e => { if (e.key === "Escape" || e.repeat && Math.random() < .5) return; hitIt(); };
      const onTap = e => { if (!e.target.closest("button")) hitIt(); };
      const iv = setInterval(async () => {
        if (frozen) return;
        if (performance.now() - last > 2200) p = Math.min(1, p + .012);   // drifts forward on its own
        render();
        if (!trolled && p >= .62) {
          trolled = frozen = true;
          Snd.alarm(); flash(true);
          box.classList.add("fail"); sc.classList.add("busted");
          hint.innerHTML = "✖ KEY REJECTED — ALL PROGRESS LOST";
          const keep = p; p = 0; render();
          setTimeout(() => {
            if (!tok.alive) return;
            hint.innerHTML = `…just kidding, ${shown()} 😏 keep going`;
            box.classList.remove("fail"); sc.classList.remove("busted");
            p = keep; render(); Snd.ok(); frozen = false;
            setTimeout(() => { if (tok.alive && !frozen) hint.innerHTML = "MASH ANY KEY · OR TAP · TO BRUTE-FORCE"; }, 1800);
          }, 1700);
        }
        if (p >= 1) done("ok");
      }, 90);
      addEventListener("keydown", onKey); sc.addEventListener("pointerdown", onTap);
      return () => { clearInterval(iv); removeEventListener("keydown", onKey); sc.removeEventListener("pointerdown", onTap); };
    }, 0, tok);
    p = 1; render();
    hint.innerHTML = "✔ PAYLOAD DECRYPTED";
    Snd.hit(); flash();
    await wait(1900, tok);
    box.hidden = true;
  }

  function resetIntro() {
    $("#bootlog").innerHTML = ""; $("#trace").innerHTML = ""; $("#stamp").textContent = "";
    $("#decryptCmd").textContent = ""; $("#dec1").textContent = ""; $("#dec2").textContent = "";
    $("#hops").innerHTML = ""; $("#hopsMsg").innerHTML = ""; $("#hops").classList.remove("in");
    $("#choice").hidden = true; $("#choice").classList.remove("in"); $("#brute-box").hidden = true;
    $$(".busted, .jolt").forEach(el => el.classList.remove("busted", "jolt"));
    subs.innerHTML = ""; subs.classList.add("off");
    $$(".scene").forEach(s => s.classList.remove("on"));
  }

  async function playIntro() {
    if (run) run.alive = false;
    const tok = run = { alive: true };
    resetIntro();
    window.scrollTo({ top: 0, behavior: "instant" });
    body.classList.add("is-intro", "is-cine");
    $(".gate").classList.add("out");
    $(".intro__skip").hidden = false;
    try {
      Snd.whoosh();
      await wait(900, tok);

      /* boot + interactive login */
      show("boot");
      const log = $("#bootlog");
      const out = async l => {
        const line = document.createElement("div");
        if (l.startsWith("@")) line.innerHTML = `<span class="ok">[  OK  ]</span> ${esc(l.slice(1))}`;
        else if (l.startsWith("#")) line.className = "w";
        log.appendChild(line);
        if (l.startsWith("#")) await typeLine(line, l.slice(1), 28, tok);
        else if (!l.startsWith("@")) line.textContent = l || " ";
        Snd.tick();
        await wait(l.startsWith("@") ? rand(60, 130) : rand(35, 90), tok);
      };
      for (const l of BOOT_A) await out(l);
      const who = await login(log, tok);
      for (const l of BOOT_B) await out(l);
      await sub(who.sub, 2300, tok);
      hide("boot");

      /* 03:17 */
      show("stamp");
      await wait(400, tok);
      await typeLine($("#stamp"), "03:17:42 · NIGHT SHIFT · SECURITY OPERATIONS", 30, tok);
      await sub(`Everyone was asleep. <em>Except you, ${shown()}.</em>`, 2200, tok);
      await sub("And the network.", 1600, tok);

      /* anomaly → the visitor decides */
      NET.mode("alert"); flash(true); Snd.alarm(); show("alert");
      await wait(500, tok);
      await sub("One packet. No signature. No origin.", 2100, tok);
      const verdict = await decide(tok);
      await sub(verdict, 2100, tok);
      hide("alert"); hide("stamp");
      NET.mode("trace");

      /* trace: the visitor picks the hops */
      show("trace");
      const tr = $("#trace");
      for (const [c, t] of TRACE) {
        if (c === "pick") { await pickHop(t, tok); continue; }
        const ln = document.createElement("div"); if (c) ln.className = c; tr.appendChild(ln);
        if (t.startsWith("$")) await typeLine(ln, t, 32, tok);
        else { ln.textContent = t; Snd.tick(); }
        await wait(c === "d" ? 300 : 420, tok);
      }
      Snd.alarm();
      await wait(900, tok);
      hide("trace");

      /* decrypt: the visitor brute-forces it */
      NET.mode("calm");
      show("decrypt");
      await typeLine($("#decryptCmd"), "$ openssl enc -d -aes-256-gcm -in payload.bin -k ********", 22, tok);
      await wait(300, tok);
      await crack(tok);
      hide("decrypt");

      /* title */
      await wait(400, tok);
      show("title"); Snd.hit(); flash();
      glitch($(".title__name"), 900);
      await sub(`Nice work, ${shown()}. <em>Now meet the subject.</em>`, 2600, tok);
      glitch($(".title__name"), 400);
      await wait(500, tok);
      finish();
    } catch (e) { if (e !== "skip") console.error(e); }
  }

  // greet the visitor by name in the shell
  function personalize() {
    const slug = (visitor || "guest").toLowerCase().replace(/\s+/g, "-");
    const lab = $("label[for=termInput]"); if (lab) lab.textContent = `${slug}@0xasal:~$`;
    const bar = $(".win__bar span"); if (bar && /ssh /.test(bar.textContent)) bar.textContent = `ssh ${slug}@0xasal — 443`;
    const hi = $$("#termOut p").find(x => /^Welcome, /.test(x.textContent)); if (hi) hi.textContent = `Welcome, ${visitor || "guest"}. You've been tracing me for a while — go ahead, ask.`;
  }

  let introDone = false;
  function finish() {
    if (run) run.alive = false;
    $(".gate").classList.add("out");
    $(".intro__skip").hidden = true;
    body.classList.remove("is-intro", "is-cine");
    NET.mode("calm");
    resetIntro();
    window.scrollTo({ top: 0, behavior: "instant" });
    Snd.whoosh();
    personalize();
    if (!introDone) { introDone = true; openingIn(); }
    else openingIn();
  }

  $$("[data-start]").forEach(b => b.addEventListener("click", () => {
    if (b.dataset.start === "sound") Snd.set(true);
    playIntro();
  }));
  $$("[data-skip]").forEach(b => b.addEventListener("click", e => { e.preventDefault(); finish(); }));
  addEventListener("keydown", e => {
    if (!body.classList.contains("is-intro")) return;
    if (e.key === "Escape") finish();
    if (e.key === "Enter" && !$(".gate").classList.contains("out")) playIntro();
  });

  /* ---------------------------------------------------------
     OPENING
     --------------------------------------------------------- */
  function openingIn() {
    const els = $$(".opening__name .scramble");
    els.forEach((el, i) => setTimeout(() => { scramble(el, el.dataset.text, 1200); glitch(el, 700); }, 350 + i * 250));
    $$(".opening .rv").forEach((el, i) => setTimeout(() => el.classList.add("in"), 200 + i * 180));
  }

  /* ---------------------------------------------------------
     REVEALS, TYPING, CHAPTER TRACKING
     --------------------------------------------------------- */
  // stagger helpers
  $$(".mods li").forEach((li, i) => { const b = li.querySelector("b"); b.style.setProperty("--v", li.dataset.v + "%"); b.style.setProperty("--d", (i * .12) + "s"); });
  $$(".notes, .fields").forEach(c => $$(".redact", c).forEach((r, i) => r.style.setProperty("--d", (.3 + i * .25) + "s")));
  $("#nmapDate").textContent = new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC";
  $("#year").textContent = new Date().getFullYear();

  // typed blocks: blank them now, type them when seen
  const typed = new Map();
  $$("[data-type]").forEach(pre => {
    if (reduced) return;
    const nodes = [];
    const w = document.createTreeWalker(pre, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) nodes.push(w.currentNode);
    nodes.forEach(n => { n._full = n.textContent; n.textContent = ""; });
    typed.set(pre, nodes);
  });
  async function typeBlock(pre) {
    const nodes = typed.get(pre); if (!nodes) return;
    typed.delete(pre);
    pre.classList.add("caret");
    const sp = pre.id === "nmap" ? 6 : 12;
    for (const n of nodes) {
      for (const ch of n._full) {
        n.textContent += ch;
        if (ch === "\n") { Snd.tick(); await new Promise(r => setTimeout(r, sp * 10)); }
        else if (ch !== " ") await new Promise(r => setTimeout(r, sp));
      }
    }
    pre.classList.remove("caret");
  }

  const io = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const el = e.target;
      el.classList.add("in");
      if (el.classList.contains("card__title") || (el.classList.contains("scramble") && !el.closest(".opening"))) {
        const t = el.dataset.text || el.textContent;
        scramble(el, t, 1000); Snd.tick();
        if (el.classList.contains("glitch")) glitch(el, 800);
      }
      if (typed.has(el)) typeBlock(el);
      if (el.id === "ident") identIn();
      if (el.classList.contains("resume")) setTimeout(() => Snd.hit(), 500);
      io.unobserve(el);
    }
  }, { threshold: .25, rootMargin: "0px 0px -8% 0px" });
  $$(".rv, .card__title, .scramble, .redact, [data-type], #ident").forEach(el => { if (!el.closest(".opening, .brief")) io.observe(el); });

  // chapter tracking
  const navLinks = $$(".hud__nav a"), railItems = $$(".rail li");
  const chio = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const id = e.target.id;
      navLinks.forEach(a => a.classList.toggle("on", a.getAttribute("href") === "#" + id));
      railItems.forEach(li => li.classList.toggle("on", li.dataset.for === id));
    }
  }, { rootMargin: "-45% 0px -50% 0px" });
  $$("[data-chapter]").forEach(s => chio.observe(s));
  railItems.forEach(li => { li.style.cursor = "pointer"; li.addEventListener("click", () => $("#" + li.dataset.for).scrollIntoView({ behavior: "smooth" })); });

  /* ---------------------------------------------------------
     IDENT — symmetric identicon "photo"
     --------------------------------------------------------- */
  const ident = $("#ident");
  (() => {
    let seed = 0; for (const c of "asalbaharlouie.0xA5A1") seed = (seed * 31 + c.charCodeAt(0)) >>> 0;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    const N = 12, cells = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N / 2; x++) {
      const v = rnd(), dy = Math.abs(y - 5.5), dx = 5.5 - x;
      const bias = 1 - (dy + dx) / 14;
      cells[y * N + x] = cells[y * N + (N - 1 - x)] = v < bias * .75 ? (v < bias * .45 ? "on" : "dim") : "";
    }
    ident.innerHTML = cells.map(() => "<i></i>").join("");
    ident._cells = cells;
  })();
  function identIn() {
    const is = $$("i", ident), order = is.map((_, i) => i).sort(() => Math.random() - .5);
    order.forEach((idx, k) => setTimeout(() => { const c = ident._cells[idx]; if (c) is[idx].classList.add(c); if (k % 9 === 0) Snd.tick(); }, reduced ? 0 : k * 9));
  }

  /* ---------------------------------------------------------
     LIVE CAPTURE (decorative)
     --------------------------------------------------------- */
  (() => {
    const rows = $("#capRows"), pk = $("#pk"), cap = $(".cap");
    let n = 0, visible = false;
    const hosts = ["10.0.0.7", "10.0.0.12", "192.168.1.4", "172.16.4.2", "10.0.0.1", "192.168.1.1"];
    const ext = ["1.1.1.1", "140.82.112.3", "151.101.1.69", "8.8.8.8", "104.16.132.229"];
    const kinds = [
      ["TCP", "p-tcp", () => `${(rand(30000, 60000)) | 0} → 443 [SYN] Seq=0 Win=64240`],
      ["TCP", "p-tcp", () => `443 → ${(rand(30000, 60000)) | 0} [ACK] Seq=1 Ack=1`],
      ["DNS", "p-dns", () => `Standard query A ${pick(["github.com", "docker.io", "pypi.org", "asalbaharlouie.ir"])}`],
      ["TLSv1.3", "p-tls", () => pick(["Client Hello", "Server Hello", "Application Data", "Change Cipher Spec"])],
      ["SSH", "p-ssh", () => pick(["Client: Encrypted packet (len=64)", "Server: Key Exchange Init", "Server: Encrypted packet (len=48)"])],
      ["HTTP", "p-tcp", () => pick(["GET /api/users HTTP/1.1", "POST /watches HTTP/1.1", "HTTP/1.1 200 OK (application/json)"])]
    ];
    new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(cap);
    function add() {
      if (visible && !document.hidden) {
        const [p, cls, info] = pick(kinds), out = Math.random() < .5;
        const s = out ? pick(hosts) : pick(ext), d = out ? pick(ext) : pick(hosts);
        const r = document.createElement("div"); r.className = cls;
        r.innerHTML = `<span>${++n}</span><span>${s}</span><span>${d}</span><span>${p}</span><span>${esc(info())}</span>`;
        rows.appendChild(r);
        while (rows.children.length > 18) rows.firstChild.remove();
        pk.textContent = n;
      }
      setTimeout(add, rand(180, 700));
    }
    add();
  })();

  /* ---------------------------------------------------------
     SHELL
     --------------------------------------------------------- */
  (() => {
    const out = $("#termOut"), form = $("#termForm"), input = $("#termInput");
    const hist = []; let hi = 0, busy = false;
    const print = (html, cls) => { const p = document.createElement("p"); if (cls) p.className = cls; p.innerHTML = html; out.appendChild(p); out.scrollTop = out.scrollHeight; };
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    async function lines(arr, cls, gap = 45) { for (const l of arr) { print(l, cls); Snd.tick(); await sleep(gap); } }
    const go = id => setTimeout(() => $(id).scrollIntoView({ behavior: "smooth" }), 700);

    const C = {
      help: () => lines([
        "available commands:",
        "  <b>whoami</b>            who you've been tracing",
        "  <b>about</b>             field notes",
        "  <b>skills</b>            loaded modules",
        "  <b>projects</b>          operations on file",
        "  <b>journey</b>           the origin log",
        "  <b>nmap asal</b>         scan the subject",
        "  <b>cat resume.txt</b>    the declassified file",
        "  <b>contact</b>           open a channel",
        "  <b>ls</b> · <b>date</b> · <b>echo</b> · <b>history</b> · <b>clear</b> · <b>sound on|off</b> · <b>replay</b>"
      ]),
      whoami: () => lines(["<b>Asal Baharlouie</b> — aspiring cybersecurity professional.", "networking · linux · python · currently focused on <b>network security</b>."]),
      about: () => lines([
        "I started with networking courses, then studied LPIC-1 and learned Python.",
        "I've built REST APIs, deployed apps with Docker, Nginx and SSH,",
        "automated CI/CD with GitHub Actions and inspected traffic in Wireshark.",
        "Now: network security — one hands-on project at a time."
      ]),
      skills: () => lines([
        "[■■■■■■■□□□] python &amp; rest apis",
        "[■■■■■■■□□□] linux / lpic-1",
        "[■■■■■■□□□□] networking",
        "[■■■■■■□□□□] docker · nginx · ssh",
        "[■■■■■■□□□□] github actions ci/cd",
        "[■■■■■□□□□□] wireshark",
        "[■■■□□□□□□□] network security  <span class='a'>↻ loading…</span>"
      ]),
      projects: () => lines([
        "OP-01  <b>UserCraft</b>    flask rest api · docker · pytest · ci/cd   <a href='https://github.com/asalbaharlouie/UserCraft' target='_blank' rel='noopener'>repo ↗</a>",
        "OP-02  <b>SlotSentry</b>   appointment-watch rest api · postman · ruff <a href='https://github.com/asalbaharlouie/SlotSentry' target='_blank' rel='noopener'>repo ↗</a>",
        "OP-03  <b>Scrapezilla</b>  scraper + flask dashboard · pandas · csv   <a href='https://github.com/asalbaharlouie/Scrapezilla' target='_blank' rel='noopener'>repo ↗</a>",
        "OP-04  <span class='r'>████████</span>    classified — security lab, coming soon"
      ]),
      journey: () => lines(["T+01 networking", "T+02 linux / lpic-1", "T+03 python &amp; rest apis", "T+04 devops / ci-cd", "NOW  network security <span class='a'>[in progress]</span>"]),
      nmap: async () => {
        print("Starting Nmap … scanning 0xasal.local", "t-dim"); await sleep(600);
        await lines(["22/tcp    open      linux", "80/tcp    open      python / flask", "443/tcp   open      nginx · ssh", "2375/tcp  open      docker", "31337/tcp <span class='a'>filtered</span>  network-security (still compiling)"], "", 120);
        print("1 host up — subject is curious and very much alive.", "t-dim");
      },
      resume: async () => { await lines(["decrypting resume.txt …", "<b>[+]</b> file declassified. jumping there now."], "", 300); go("#declassified"); },
      contact: () => lines([
        "email     <a href='mailto:asalbaharlouie@gmail.com'>asalbaharlouie@gmail.com</a>",
        "github    <a href='https://github.com/asalbaharlouie' target='_blank' rel='noopener'>github.com/asalbaharlouie</a>",
        "linkedin  <a href='https://www.linkedin.com/in/asal-baharlouie-70854834b/' target='_blank' rel='noopener'>linkedin.com/in/asal-baharlouie</a>",
        "x         <a href='https://x.com/AsalBaharlouie' target='_blank' rel='noopener'>@AsalBaharlouie</a>"
      ]),
      ls: () => print("about.txt  projects/  resume.txt  journey.log  <span class='r'>secrets/</span>"),
      date: () => print(new Date().toString()),
      history: () => lines(hist.map((h, i) => `  ${i + 1}  ${esc(h)}`)),
      clear: () => { out.innerHTML = ""; },
      replay: () => { print("rewinding the tape…", "t-dim"); setTimeout(playIntro, 600); },
      exit: async () => { await lines(["logout", "…just kidding. there's one more scene."], "t-dim", 400); go("#epilogue"); },
      sudo: async args => {
        if (/^hire\b/.test(args)) {
          print("[sudo] password for recruiter: ********", "t-dim"); await sleep(900);
          await lines(["<b>[+]</b> authentication successful", "<b>[+]</b> escalating privileges… granted", "<b>[+]</b> next step: <a href='mailto:asalbaharlouie@gmail.com?subject=Opportunity%20for%20Asal'>send the offer ↗</a>"], "", 350);
          Snd.ok();
        } else print("guest is not in the sudoers file. This incident will be reported.", "t-err");
      }
    };

    async function exec(raw) {
      const cmd = raw.trim();
      if (!cmd) return;
      hist.push(cmd); hi = hist.length;
      print(esc(cmd), "t-cmd");
      const [name, ...rest] = cmd.split(/\s+/), args = rest.join(" ");
      const lc = name.toLowerCase();
      busy = true;
      try {
        if (lc === "cat" && /resume/.test(args)) await C.resume();
        else if (lc === "cat" && /secret/.test(args) || lc === "cd" && /secret/.test(args)) print("permission denied — nice try though.", "t-err");
        else if (lc === "cat" && /about/.test(args)) await C.about();
        else if (lc === "cat" && /journey/.test(args)) await C.journey();
        else if (lc === "cat") print(`cat: ${esc(args || "")}: No such file or directory`, "t-err");
        else if (lc === "echo") print(esc(args));
        else if (lc === "rm") print("nice try. this system is hardened.", "t-err");
        else if (lc === "sound") Snd.set(args !== "off"), print(`sound ${Snd.on ? "on" : "off"}`, "t-dim");
        else if (C[lc]) await C[lc](args);
        else print(`command not found: ${esc(name)} — type <b>help</b>`, "t-err");
      } finally { busy = false; }
    }
    form.addEventListener("submit", e => { e.preventDefault(); if (busy) return; const v = input.value; input.value = ""; exec(v); });
    input.addEventListener("keydown", e => {
      if (e.key === "ArrowUp" && hi > 0) { input.value = hist[--hi]; e.preventDefault(); }
      else if (e.key === "ArrowDown") { hi = Math.min(hist.length, hi + 1); input.value = hist[hi] || ""; e.preventDefault(); }
      else if (e.key === "Tab") {
        e.preventDefault();
        const m = Object.keys(C).filter(k => k.startsWith(input.value.toLowerCase()));
        if (m.length === 1) input.value = m[0] + " ";
      } else if (e.key.length === 1) Snd.key();
    });
    $$(".term__chips button").forEach(b => b.addEventListener("click", () => { if (!busy) exec(b.dataset.cmd); }));
    $("#term").addEventListener("click", e => { if (!e.target.closest("a,button")) input.focus({ preventScroll: true }); });
  })();

  /* ---------------------------------------------------------
     MISC: print, replay, reticle, ambient glitches
     --------------------------------------------------------- */
  $("#printBtn").addEventListener("click", () => window.print());
  $("#replayBtn").addEventListener("click", () => playIntro());

  /* ---------------------------------------------------------
     CINEMA EXTRAS: giant chapter numbers, word-by-word
     narration, chromatic warp on fast scroll
     --------------------------------------------------------- */
  $$(".card").forEach(c => {
    const n = (c.querySelector(".card__no")?.textContent.match(/\d+/) || [""])[0];
    if (!n) return;
    const big = document.createElement("span");
    big.className = "card__big"; big.setAttribute("aria-hidden", "true"); big.textContent = n;
    c.prepend(big);
  });
  $$(".narr").forEach(el => {
    const words = el.textContent.trim().split(/\s+/);
    el.innerHTML = words.map((w, i) => `<span class="w" style="--i:${i}">${esc(w)}</span>`).join(" ");
  });
  if (!reduced) {
    let lastY = scrollY, lastT = performance.now(), warpT;
    const bigs = $$(".card__big");
    addEventListener("scroll", () => {
      const now = performance.now(), v = Math.abs(scrollY - lastY) / Math.max(1, now - lastT);
      lastY = scrollY; lastT = now;
      if (v > 2.2) { body.classList.add("warp"); clearTimeout(warpT); warpT = setTimeout(() => body.classList.remove("warp"), 160); }
      for (const b of bigs) {
        const r = b.parentElement.getBoundingClientRect();
        if (r.bottom < 0 || r.top > innerHeight) continue;
        b.style.transform = `translate(-50%, calc(-50% + ${(r.top + r.height / 2 - innerHeight / 2) * -.25}px))`;
      }
    }, { passive: true });
  }


  /* ---------------------------------------------------------
     ENTRY — skip the cold open for deep links / reduced motion
     --------------------------------------------------------- */
  if (reduced || (location.hash && location.hash !== "#")) {
    const h = location.hash;
    finish();
    if (h && $(h)) setTimeout(() => $(h).scrollIntoView(), 50);
  }
})();
