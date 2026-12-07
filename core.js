/* =========================================================
   0xASAL — CORE · shared by every page (sound, network bg, text fx, HUD, transitions)
   no dependencies.

   ========================================================= */
(() => {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const body = document.body;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[(Math.random() * a.length) | 0];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* ---------------------------------------------------------
     SOUND — all synthesized with WebAudio, off by default
     --------------------------------------------------------- */
  const Snd = {
    ctx: null, master: null, on: false,
    init() {
      if (this.ctx) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = this.ctx = new AC();
      const comp = ctx.createDynamicsCompressor();
      comp.connect(ctx.destination);
      this.master = ctx.createGain();
      this.master.gain.value = 0;
      this.master.connect(comp);

      // low drone: two detuned saws through a breathing low-pass
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass"; lp.frequency.value = 160; lp.Q.value = 6;
      const dg = ctx.createGain(); dg.gain.value = .07;
      lp.connect(dg); dg.connect(this.master);
      [55, 55.35, 82.4].forEach((f, i) => {
        const o = ctx.createOscillator();
        o.type = i === 2 ? "triangle" : "sawtooth"; o.frequency.value = f;
        const g = ctx.createGain(); g.gain.value = i === 2 ? .25 : .5;
        o.connect(g); g.connect(lp); o.start();
      });
      const lfo = ctx.createOscillator(); lfo.frequency.value = .07;
      const lg = ctx.createGain(); lg.gain.value = 90;
      lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
      this.drone = dg;

      // shared noise buffer
      const len = ctx.sampleRate;
      this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    },
    set(on) {
      if (on) this.init();
      if (!this.ctx) return;
      this.on = on;
      if (on && this.ctx.state === "suspended") this.ctx.resume();
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setTargetAtTime(on ? .9 : 0, t, .25);
      const b = $("#soundBtn");
      b.setAttribute("aria-pressed", on); b.querySelector("b").textContent = on ? "ON" : "OFF";
    },
    env(node, t, a, peak, dur) {
      node.gain.setValueAtTime(0, t);
      node.gain.linearRampToValueAtTime(peak, t + a);
      node.gain.exponentialRampToValueAtTime(.0001, t + dur);
    },
    tone(f, dur = .15, type = "square", peak = .05, delay = 0) {
      if (!this.on) return;
      const c = this.ctx, t = c.currentTime + delay;
      const o = c.createOscillator(), g = c.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t);
      this.env(g, t, .005, peak, dur);
      o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + .05);
    },
    tick() { if (this.on && Math.random() < .7) this.tone(rand(1700, 2600), .025, "square", .012); },
    key() { this.noiseHit(.03, 3500, .05); },
    noiseHit(dur, freq, peak, delay = 0) {
      if (!this.on) return;
      const c = this.ctx, t = c.currentTime + delay;
      const s = c.createBufferSource(); s.buffer = this.noise;
      const f = c.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = freq; f.Q.value = 1.2;
      const g = c.createGain(); this.env(g, t, .003, peak, dur);
      s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random()); s.stop(t + dur + .05);
    },
    alarm() { for (let i = 0; i < 3; i++) { this.tone(880, .16, "square", .06, i * .42); this.tone(660, .16, "square", .06, i * .42 + .2); } },
    whoosh() {
      if (!this.on) return;
      const c = this.ctx, t = c.currentTime;
      const s = c.createBufferSource(); s.buffer = this.noise;
      const f = c.createBiquadFilter(); f.type = "bandpass"; f.Q.value = 2;
      f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(4000, t + .9);
      const g = c.createGain(); this.env(g, t, .4, .12, 1.1);
      s.connect(f); f.connect(g); g.connect(this.master); s.start(t); s.stop(t + 1.2);
    },
    hit() {
      if (!this.on) return;
      const c = this.ctx, t = c.currentTime;
      const o = c.createOscillator(), g = c.createGain();
      o.type = "sine"; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(38, t + .9);
      this.env(g, t, .01, .35, 1.4);
      o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 1.5);
      this.noiseHit(.5, 900, .12);
    },
    ok() { this.tone(1320, .08, "sine", .05); this.tone(1980, .12, "sine", .04, .08); }
  };
  $("#soundBtn").addEventListener("click", () => Snd.set(!Snd.on));

  /* ---------------------------------------------------------
     NETWORK BACKGROUND — drifting nodes, travelling packets
     --------------------------------------------------------- */
  const NET = (() => {
    const cv = $("#net"), cx = cv.getContext("2d");
    let W, H, DPR, nodes = [], packets = [], mode = "calm", raf, mouse = { x: -1e4, y: -1e4 }, alertT = 0, D;
    const G = [61, 255, 143], R = [255, 47, 85];

    function size() {
      DPR = Math.min(devicePixelRatio || 1, 1.5);
      W = innerWidth; H = innerHeight;
      cv.width = W * DPR; cv.height = H * DPR;
      cx.setTransform(DPR, 0, 0, DPR, 0, 0);
      D = Math.min(190, Math.max(120, Math.sqrt(W * H) / 7));
      const n = Math.round(Math.min(110, Math.max(34, W * H / 15000)));
      while (nodes.length < n) nodes.push({ x: Math.random() * W, y: Math.random() * H, vx: rand(-.12, .12), vy: rand(-.12, .12), r: rand(.8, 1.9), hot: 0 });
      nodes.length = n;
    }
    function near(a) {
      const out = [];
      for (const b of nodes) if (b !== a) { const dx = a.x - b.x, dy = a.y - b.y; if (dx * dx + dy * dy < D * D) out.push(b); }
      return out;
    }
    function spawn(red) {
      const a = pick(nodes), nb = near(a);
      if (!nb.length) return;
      packets.push({ a, b: pick(nb), t: 0, s: rand(.008, .02) * (red ? 1.8 : 1), red, hops: red ? 6 : (Math.random() * 4) | 0 });
    }
    function frame() {
      cx.clearRect(0, 0, W, H);
      const alert = mode === "alert";
      for (const n of nodes) {
        n.x += n.vx; n.y += n.vy;
        if (n.x < -20) n.x = W + 20; if (n.x > W + 20) n.x = -20;
        if (n.y < -20) n.y = H + 20; if (n.y > H + 20) n.y = -20;
        n.hot *= .95;
      }
      // edges
      cx.lineWidth = 1;
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j], dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy;
          if (d2 > D * D) continue;
          const d = Math.sqrt(d2);
          const mx = (a.x + b.x) / 2 - mouse.x, my = (a.y + b.y) / 2 - mouse.y;
          const m = Math.max(0, 1 - Math.sqrt(mx * mx + my * my) / 220);
          const al = (1 - d / D) * (.1 + m * .35) + (a.hot + b.hot) * .2;
          const c = alert ? R : G;
          cx.strokeStyle = `rgba(${c[0]},${c[1]},${c[2]},${al})`;
          cx.beginPath(); cx.moveTo(a.x, a.y); cx.lineTo(b.x, b.y); cx.stroke();
        }
      }
      // nodes
      for (const n of nodes) {
        const c = alert && Math.random() < .5 ? R : G;
        cx.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},${.35 + n.hot * .65})`;
        cx.beginPath(); cx.arc(n.x, n.y, n.r + n.hot * 2.5, 0, 6.283); cx.fill();
      }
      // packets
      const rate = alert ? .5 : mode === "trace" ? .25 : .06;
      if (Math.random() < rate && packets.length < 70) spawn(alert || (mode === "trace" && Math.random() < .4));
      for (let i = packets.length - 1; i >= 0; i--) {
        const p = packets[i];
        p.t += p.s;
        const x = p.a.x + (p.b.x - p.a.x) * p.t, y = p.a.y + (p.b.y - p.a.y) * p.t;
        const tx = p.a.x + (p.b.x - p.a.x) * Math.max(0, p.t - .25), ty = p.a.y + (p.b.y - p.a.y) * Math.max(0, p.t - .25);
        const c = p.red ? R : G;
        const gr = cx.createLinearGradient(tx, ty, x, y);
        gr.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},0)`); gr.addColorStop(1, `rgba(${c[0]},${c[1]},${c[2]},.9)`);
        cx.strokeStyle = gr; cx.lineWidth = 1.6;
        cx.beginPath(); cx.moveTo(tx, ty); cx.lineTo(x, y); cx.stroke();
        cx.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`;
        cx.beginPath(); cx.arc(x, y, 1.8, 0, 6.283); cx.fill();
        if (p.t >= 1) {
          p.b.hot = 1;
          const nb = p.hops > 0 ? near(p.b).filter(n => n !== p.a) : [];
          if (nb.length) { p.a = p.b; p.b = pick(nb); p.t = 0; p.hops--; } else packets.splice(i, 1);
        }
      }
      // alert pulse ring
      if (alert) {
        alertT += .012;
        const r = (alertT % 1) * Math.max(W, H) * .7;
        cx.strokeStyle = `rgba(255,47,85,${.35 * (1 - alertT % 1)})`; cx.lineWidth = 2;
        cx.beginPath(); cx.arc(W / 2, H / 2, r, 0, 6.283); cx.stroke();
      }
      raf = requestAnimationFrame(frame);
    }
    function start() { cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); }
    addEventListener("resize", size);
    addEventListener("pointermove", e => { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });
    document.addEventListener("visibilitychange", () => document.hidden ? cancelAnimationFrame(raf) : start());
    size();
    if (!reduced) start(); else frame(), cancelAnimationFrame(raf);
    return { mode: m => { mode = m; alertT = 0; } };
  })();

  /* ---------------------------------------------------------
     TEXT FX
     --------------------------------------------------------- */
  const GLYPHS = "!<>-_\\/[]{}=+*^?#01ABCDEFxX$%&";
  function scramble(el, text, dur = 1100) {
    return new Promise(res => {
      if (reduced) { el.textContent = text; return res(); }
      const t0 = performance.now(), L = text.length;
      const step = now => {
        const p = Math.min(1, (now - t0) / dur);
        let s = "";
        for (let i = 0; i < L; i++) {
          const ch = text[i];
          if (ch === " " || i < p * L * 1.15 - 2) s += ch;
          else s += GLYPHS[(Math.random() * GLYPHS.length) | 0];
        }
        el.textContent = p >= 1 ? text : s;
        p < 1 ? requestAnimationFrame(step) : res();
      };
      requestAnimationFrame(step);
    });
  }
  function glitch(el, ms = 450) { el.classList.add("is-glitching"); setTimeout(() => el.classList.remove("is-glitching"), ms); }


  /* ---------------------------------------------------------
     HUD clocks (if present)
     --------------------------------------------------------- */
  const t0 = Date.now(), pad = n => String(n).padStart(2, "0");
  setInterval(() => {
    const s = ((Date.now() - t0) / 1000) | 0;
    const rec = $("#rec"), clock = $("#clock");
    if (rec) rec.textContent = `${pad((s / 3600) | 0)}:${pad(((s / 60) | 0) % 60)}:${pad(s % 60)}`;
    if (clock) clock.textContent = new Date().toISOString().slice(11, 19);
  }, 1000);

  /* ---------------------------------------------------------
     RETICLE + AMBIENT GLITCHES
     --------------------------------------------------------- */
  const ret = $(".reticle");
  if (ret && matchMedia("(pointer: fine)").matches && !reduced) {
    addEventListener("pointermove", e => {
      ret.classList.add("on");
      ret.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
      ret.classList.toggle("hot", !!e.target.closest("a, button, input, .op, .vrow, [data-tilt]"));
    }, { passive: true });
    document.addEventListener("pointerleave", () => ret.classList.remove("on"));
  }
  if (!reduced) setInterval(() => {
    if (document.hidden) return;
    const vis = $$(".glitch").filter(el => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.width; });
    if (vis.length) glitch(pick(vis), rand(180, 380));
  }, 3800);

  /* ---------------------------------------------------------
     3D TILT on panels  [data-tilt]
     --------------------------------------------------------- */
  if (matchMedia("(pointer: fine)").matches && !reduced) {
    $$("[data-tilt]").forEach(el => {
      const max = +el.dataset.tilt || 5;
      el.addEventListener("pointermove", e => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
        el.style.transform = `perspective(1100px) rotateY(${x * max}deg) rotateX(${-y * max}deg)`;
        el.style.setProperty("--mx", (x + .5) * 100 + "%"); el.style.setProperty("--my", (y + .5) * 100 + "%");
      });
      el.addEventListener("pointerleave", () => { el.style.transform = ""; });
    });
  }

  /* ---------------------------------------------------------
     PAGE TRANSITIONS — glitch wipe before leaving  [data-transit]
     --------------------------------------------------------- */
  const wipe = document.createElement("div");
  wipe.className = "wipe";
  wipe.innerHTML = '<div class="wipe__bars">' + "<i></i>".repeat(12) + '</div><p class="wipe__txt mono"></p>';
  body.appendChild(wipe);
  function transit(href, label) {
    if (reduced) return (location.href = href);
    try { sessionStorage.setItem("snd", Snd.on ? "1" : "0"); } catch (e) {}
    wipe.querySelector(".wipe__txt").textContent = label || "ESTABLISHING SECURE TUNNEL";
    wipe.classList.add("on"); Snd.whoosh(); Snd.tick();
    setTimeout(() => (location.href = href), 750);
  }
  document.addEventListener("click", e => {
    const a = e.target.closest("a[data-transit]");
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault(); transit(a.getAttribute("href"), a.dataset.transit);
  });
  // arriving: play the wipe out
  if (!reduced) { wipe.classList.add("on", "instant"); requestAnimationFrame(() => requestAnimationFrame(() => { wipe.classList.remove("instant"); wipe.classList.add("out"); setTimeout(() => wipe.classList.remove("on", "out"), 900); })); }
  addEventListener("pageshow", e => { if (e.persisted) wipe.classList.remove("on", "out"); });

  // sound preference carries across pages (needs one gesture to unlock audio)
  let wantSnd = false; try { wantSnd = sessionStorage.getItem("snd") === "1"; } catch (e) {}
  if (wantSnd) {
    const unlock = () => { Snd.set(true); removeEventListener("pointerdown", unlock); removeEventListener("keydown", unlock); };
    addEventListener("pointerdown", unlock); addEventListener("keydown", unlock);
  }
  const _set = Snd.set.bind(Snd);
  Snd.set = on => { _set(on); try { sessionStorage.setItem("snd", on ? "1" : "0"); } catch (e) {} };

  window.CORE = { $, $$, body, reduced, rand, pick, esc, Snd, NET, scramble, glitch, transit };
})();
