/* Vyadh lab sound and guide (window.VLabFX): the sound of the apparatus and a guided walkthrough for the labs.
   Sounds are synthesised in the browser with the Web Audio API (no audio files): motors, propellers, a rocket motor,
   a blowdown tunnel, blowers, flowing water, a piston engine, a testing machine, weights, cracks, bangs, instrument
   beeps and answer chimes. Sound starts only after you click something, and the speaker button turns it off for good.
   The guide highlights one part of the page at a time and waits for you to do each step. */
(function (G) {
'use strict';
if (G.VLabFX) return;
const KEY = 'vyadh_sound', reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
let on = (() => { try { return localStorage.getItem(KEY) !== 'off'; } catch (e) { return true; } })();
let ctx = null, master = null, dry = null, wet = null, nb = {};
function init() {
  if (!on) return null;
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const AC = G.AudioContext || G.webkitAudioContext; if (!AC) return null;
  ctx = new AC(); const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2; comp.connect(ctx.destination);
  master = ctx.createGain(); master.gain.value = 0.75; master.connect(comp); dry = ctx.createGain(); dry.connect(master);
  /* a small room: a stereo impulse response of decaying noise */
  const len = Math.floor(ctx.sampleRate * 0.9), ir = ctx.createBuffer(2, len, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2) * (i < 80 ? i / 80 : 1); }
  const cv = ctx.createConvolver(); cv.buffer = ir; wet = ctx.createGain(); wet.gain.value = 0.22; wet.connect(cv); cv.connect(master);
  const mk = kind => { const n = ctx.sampleRate * 3, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); let l = 0, b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (kind === 'brown') { l = (l + 0.02 * w) / 1.02; d[i] = l * 3.5; } else if (kind === 'pink') { b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898; d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926; } else d[i] = w; } return b; };
  nb = { white: mk('white'), pink: mk('pink'), brown: mk('brown') };
  return ctx;
}
const now = () => ctx.currentTime;
function noise(kind) { const s = ctx.createBufferSource(); s.buffer = nb[kind]; s.loop = true; s.loopStart = Math.random() * 2; return s; }
function filt(type, f, q) { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q != null) b.Q.value = q; return b; }
function gainN(v) { const g = ctx.createGain(); g.gain.value = v; return g; }
function out(node, rev) { node.connect(dry); if (rev) { const s = gainN(rev); node.connect(s); s.connect(wet); } }
/* an enveloped burst of filtered noise */
function burst(kind, type, f, q, peak, att, dec, rev, t0) { const t = t0 || now(), s = noise(kind), fl = filt(type, f, q), g = gainN(0); s.connect(fl); fl.connect(g); out(g, rev);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + att); g.gain.exponentialRampToValueAtTime(0.0005, t + att + dec); s.start(t); s.stop(t + att + dec + 0.05); return fl; }
function tone(type, f, peak, att, dec, rev, t0, f2) { const t = t0 || now(), o = ctx.createOscillator(), g = gainN(0); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + att + dec); o.connect(g); out(g, rev);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + att); g.gain.exponentialRampToValueAtTime(0.0005, t + att + dec); o.start(t); o.stop(t + att + dec + 0.05); }
function bell(f, peak, t0, dec) { [[1, 1], [2.76, 0.35], [5.4, 0.15], [0.5, 0.2]].forEach(([r, a]) => tone('sine', f * r, peak * a, 0.004, (dec || 0.9) / Math.sqrt(r), 0.5, t0)); }

/* ---------- one-shot sounds ---------- */
const SHOT = {
  click() { burst('white', 'bandpass', 3200, 2.5, 0.55, 0.001, 0.025); tone('sine', 1900, 0.08, 0.001, 0.02); },
  select() { burst('white', 'bandpass', 2400, 3, 0.4, 0.001, 0.03); tone('triangle', 1250, 0.07, 0.002, 0.05); },
  tick() { burst('white', 'highpass', 4500, 0.7, 0.16, 0.0005, 0.008); },
  ok() { bell(1318.5, 0.12); },
  allok() { [1046.5, 1318.5, 1568, 2093].forEach((f, i) => bell(f, 0.11, now() + i * 0.09, 1.2)); },
  bad() { tone('sine', 210, 0.14, 0.006, 0.2, 0, null, 170); tone('triangle', 420, 0.03, 0.006, 0.12); },
  step() { const fl = burst('pink', 'bandpass', 700, 1.2, 0.28, 0.06, 0.22, 0.4); fl.frequency.exponentialRampToValueAtTime(2200, now() + 0.25); },
  beep() { const t = now(); [0, 0.13].forEach(d => { tone('square', 2050, 0.06, 0.002, 0.07, 0, t + d); }); },
  done() { tone('sine', 1568, 0.06, 0.003, 0.25, 0.3); tone('sine', 2093, 0.05, 0.003, 0.35, 0.3, now() + 0.09); },
  clunk() { tone('sine', 85, 0.5, 0.002, 0.16, 0.25, null, 60); burst('brown', 'lowpass', 500, 0.7, 0.35, 0.001, 0.09, 0.2); tone('sine', 1170, 0.05, 0.001, 0.22, 0.3); tone('sine', 1745, 0.03, 0.001, 0.16, 0.3); },
  latch() { burst('white', 'bandpass', 1800, 4, 0.75, 0.001, 0.02); burst('white', 'bandpass', 900, 4, 0.45, 0.001, 0.04, 0, now() + 0.035); },
  valve() { tone('square', 140, 0.12, 0.001, 0.03); const t = now(), s = noise('white'), f = filt('highpass', 2800, 0.7), g = gainN(0); s.connect(f); f.connect(g); out(g, 0.2); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.08, t + 0.08); g.gain.exponentialRampToValueAtTime(0.001, t + 0.9); s.start(t); s.stop(t + 1); },
  ignite() { const fl = burst('white', 'bandpass', 500, 0.8, 0.45, 0.02, 0.5, 0.4); fl.frequency.exponentialRampToValueAtTime(3000, now() + 0.4); for (let i = 0; i < 6; i++) burst('white', 'highpass', 2500, 0.8, 0.12, 0.001, 0.015, 0.2, now() + Math.random() * 0.4); },
  pop() { burst('white', 'lowpass', 2200, 0.7, 0.9, 0.001, 0.14, 0.7); tone('sine', 70, 0.7, 0.001, 0.25, 0.4, null, 40); },
  snap() { const t = now(); burst('white', 'highpass', 900, 0.6, 1.0, 0.0005, 0.035, 0.6, t); burst('white', 'bandpass', 3000, 1, 0.6, 0.0005, 0.05, 0.6, t + 0.012); tone('sine', 62, 0.5, 0.001, 0.2, 0.3, t); [2300, 3720, 5100].forEach((f, i) => tone('sine', f, 0.07 / (i + 1), 0.001, 0.45, 0.6, t)); },
  crack() { const t = now(); for (let i = 0; i < 5; i++) burst('white', 'highpass', 3000 + Math.random() * 3000, 1, 0.08 + Math.random() * 0.08, 0.0005, 0.012, 0.2, t + Math.random() * 0.35); },
  shutter() { const t = now(); burst('white', 'bandpass', 2600, 2, 0.55, 0.001, 0.03, 0.1, t); burst('white', 'bandpass', 1800, 2, 0.45, 0.001, 0.04, 0.1, t + 0.07); },
  boing() { tone('sine', 180, 0.08, 0.004, 0.5, 0.3, null, 140); }
};

/* ---------- continuous sounds: set(level 0..1, pitch 0..1), stop() ---------- */
function loopNode(build) { const g = gainN(0); out(g, 0.25); const parts = build(g); const t = now(); g.gain.setTargetAtTime(1, t, 0.08);
  return { set(v, p) { parts.set && parts.set(Math.max(0, Math.min(1.5, v)), p == null ? v : p); }, stop(fade) { const t2 = now(); g.gain.cancelScheduledValues(t2); g.gain.setValueAtTime(g.gain.value, t2); g.gain.setTargetAtTime(0, t2, (fade || 0.25) / 3); setTimeout(() => { (parts.nodes || []).forEach(n => { try { n.stop(); } catch (e) {} }); g.disconnect(); }, (fade || 0.25) * 1000 + 400); } }; }
const LOOP = {
  /* electric motor: magnetic whine with harmonics, shaft hum and brush noise */
  motor: () => loopNode(o => { const w = ctx.createOscillator(), h = ctx.createOscillator(), wg = gainN(0), hg = gainN(0), lp = filt('lowpass', 1800, 0.8), n = noise('pink'), nf = filt('bandpass', 2400, 0.8), ng = gainN(0);
    w.type = 'sawtooth'; h.type = 'sine'; w.connect(lp); lp.connect(wg); wg.connect(o); h.connect(hg); hg.connect(o); n.connect(nf); nf.connect(ng); ng.connect(o); w.start(); h.start(); n.start();
    return { nodes: [w, h, n], set(v, p) { const t = now(), f = 40 + 260 * p; w.frequency.setTargetAtTime(f * 6, t, 0.05); h.frequency.setTargetAtTime(f, t, 0.05); wg.gain.setTargetAtTime(0.05 * v, t, 0.05); hg.gain.setTargetAtTime(0.12 * v, t, 0.05); ng.gain.setTargetAtTime(0.05 * v, t, 0.05); } }; }),
  /* propeller: buzzy blade-pass tone and broadband wash */
  prop: () => loopNode(o => { const b = ctx.createOscillator(), sh = ctx.createWaveShaper(), lp = filt('lowpass', 1200, 0.9), bg = gainN(0), n = noise('pink'), nf = filt('bandpass', 900, 0.6), ng = gainN(0), lfo = ctx.createOscillator(), lg = gainN(0);
    const curve = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 128 - 1; curve[i] = Math.tanh(3 * x); } sh.curve = curve; b.type = 'sawtooth'; b.connect(sh); sh.connect(lp); lp.connect(bg); bg.connect(o); n.connect(nf); nf.connect(ng); ng.connect(o);
    lfo.frequency.value = 7; lfo.connect(lg); lg.connect(ng.gain); b.start(); n.start(); lfo.start();
    return { nodes: [b, n, lfo], set(v, p) { const t = now(), f = 60 + 360 * p; b.frequency.setTargetAtTime(f, t, 0.06); lp.frequency.setTargetAtTime(f * 5, t, 0.06); bg.gain.setTargetAtTime(0.16 * v, t, 0.06); ng.gain.setTargetAtTime(0.32 * v, t, 0.06); lg.gain.setTargetAtTime(0.03 * v, t, 0.06); nf.frequency.setTargetAtTime(500 + 1400 * p, t, 0.06); } }; }),
  /* rocket motor: deep rumble, roar and crackle */
  rocket: () => loopNode(o => { const r = noise('brown'), rl = filt('lowpass', 180, 0.7), rg = gainN(0), w = noise('white'), wb = filt('bandpass', 1100, 0.45), wg = gainN(0), c = noise('white'), cf = filt('highpass', 3000, 0.7), cg = gainN(0), am = noise('white'), al = filt('lowpass', 30, 0.7), ag = gainN(0);
    r.connect(rl); rl.connect(rg); rg.connect(o); w.connect(wb); wb.connect(wg); wg.connect(o); c.connect(cf); cf.connect(cg); cg.connect(o); am.connect(al); al.connect(ag); ag.connect(wg.gain); [r, w, c, am].forEach(n => n.start());
    let alive = true; const pop = () => { if (!alive) return; const t = now(); cg.gain.setValueAtTime(0.25 * (o.__v || 1), t); cg.gain.exponentialRampToValueAtTime(0.001, t + 0.03); setTimeout(pop, 40 + Math.random() * 160); }; pop();
    return { nodes: [r, w, c, am, { stop: () => { alive = false; } }], set(v, p) { o.__v = v; const t = now(); rg.gain.setTargetAtTime(0.8 * v, t, 0.04); wg.gain.setTargetAtTime(0.2 * v, t, 0.04); ag.gain.setTargetAtTime(0.25 * v, t, 0.04); wb.frequency.setTargetAtTime(700 + 900 * p, t, 0.05); } }; }),
  /* blowdown wind tunnel: a broad roar with a slow swell */
  wind: () => loopNode(o => { const n = noise('pink'), bp = filt('bandpass', 600, 0.5), lp = filt('lowpass', 3500, 0.7), g = gainN(0), r = noise('brown'), rl = filt('lowpass', 140, 0.7), rg = gainN(0), lfo = ctx.createOscillator(), lg = gainN(120);
    n.connect(bp); bp.connect(lp); lp.connect(g); g.connect(o); r.connect(rl); rl.connect(rg); rg.connect(o); lfo.frequency.value = 0.35; lfo.connect(lg); lg.connect(bp.frequency); [n, r, lfo].forEach(x => x.start());
    return { nodes: [n, r, lfo], set(v, p) { const t = now(); g.gain.setTargetAtTime(0.55 * v, t, 0.1); rg.gain.setTargetAtTime(0.5 * v, t, 0.1); bp.frequency.setTargetAtTime(350 + 900 * p, t, 0.1); } }; }),
  /* centrifugal blower: airflow and blade tone */
  fan: () => loopNode(o => { const n = noise('pink'), lp = filt('lowpass', 900, 0.7), g = gainN(0), t1 = ctx.createOscillator(), tg = gainN(0); t1.type = 'triangle';
    n.connect(lp); lp.connect(g); g.connect(o); t1.connect(tg); tg.connect(o); n.start(); t1.start();
    return { nodes: [n, t1], set(v, p) { const t = now(); g.gain.setTargetAtTime(0.35 * v, t, 0.1); lp.frequency.setTargetAtTime(500 + 1200 * p, t, 0.1); t1.frequency.setTargetAtTime(90 + 140 * p, t, 0.1); tg.gain.setTargetAtTime(0.03 * v, t, 0.1); } }; }),
  /* water in pipes: flow noise with bubbling */
  water: () => loopNode(o => { const n = noise('pink'), bp = filt('bandpass', 1300, 1.2), g = gainN(0), am = noise('white'), al = filt('lowpass', 18, 0.7), ag = gainN(0), f = noise('brown'), fl = filt('lowpass', 420, 0.7), fg = gainN(0);
    n.connect(bp); bp.connect(g); g.connect(o); am.connect(al); al.connect(ag); ag.connect(g.gain); f.connect(fl); fl.connect(fg); fg.connect(o); [n, am, f].forEach(x => x.start());
    return { nodes: [n, am, f], set(v, p) { const t = now(); g.gain.setTargetAtTime(0.12 * v, t, 0.1); ag.gain.setTargetAtTime(0.6 * v, t, 0.1); fg.gain.setTargetAtTime(0.5 * v, t, 0.1); bp.frequency.setTargetAtTime(900 + 900 * p, t, 0.1); } }; }),
  /* piston engine heard from the cabin */
  engine: () => loopNode(o => { const e = ctx.createOscillator(), sh = ctx.createWaveShaper(), lp = filt('lowpass', 650, 1), eg = gainN(0), sub = ctx.createOscillator(), sg = gainN(0), n = noise('brown'), nl = filt('lowpass', 380, 0.7), ng = gainN(0);
    const c = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 128 - 1; c[i] = Math.sign(x) * Math.pow(Math.abs(x), 0.4); } sh.curve = c; e.type = 'sawtooth'; sub.type = 'sine';
    e.connect(sh); sh.connect(lp); lp.connect(eg); eg.connect(o); sub.connect(sg); sg.connect(o); n.connect(nl); nl.connect(ng); ng.connect(o); [e, sub, n].forEach(x => x.start());
    return { nodes: [e, sub, n], set(v, p) { const t = now(), f = 62 + 40 * p; e.frequency.setTargetAtTime(f, t, 0.15); sub.frequency.setTargetAtTime(f / 2, t, 0.15); eg.gain.setTargetAtTime(0.09 * v, t, 0.1); sg.gain.setTargetAtTime(0.12 * v, t, 0.1); ng.gain.setTargetAtTime(0.5 * v, t, 0.1); } }; }),
  /* universal testing machine: hydraulic hum */
  hum: () => loopNode(o => { const a = ctx.createOscillator(), b = ctx.createOscillator(), ag = gainN(0), bg = gainN(0), n = noise('pink'), nl = filt('bandpass', 400, 0.8), ng = gainN(0);
    a.frequency.value = 100; b.frequency.value = 150; a.connect(ag); b.connect(bg); ag.connect(o); bg.connect(o); n.connect(nl); nl.connect(ng); ng.connect(o); [a, b, n].forEach(x => x.start());
    return { nodes: [a, b, n], set(v, p) { const t = now(); ag.gain.setTargetAtTime(0.05 * v, t, 0.1); bg.gain.setTargetAtTime(0.02 * v, t, 0.1); ng.gain.setTargetAtTime(0.06 * v, t, 0.1); nl.frequency.setTargetAtTime(300 + 300 * p, t, 0.1); } }; }),
  /* chart recorder: drive motor and pen on paper */
  chart: () => loopNode(o => { const m = ctx.createOscillator(), mg = gainN(0), n = noise('white'), bp = filt('bandpass', 3600, 1.5), ng = gainN(0), am = noise('white'), al = filt('lowpass', 12, 0.7), ag = gainN(0); m.type = 'triangle'; m.frequency.value = 220;
    m.connect(mg); mg.connect(o); n.connect(bp); bp.connect(ng); ng.connect(o); am.connect(al); al.connect(ag); ag.connect(ng.gain); [m, n, am].forEach(x => x.start());
    return { nodes: [m, n, am], set(v) { const t = now(); mg.gain.setTargetAtTime(0.012 * v, t, 0.1); ng.gain.setTargetAtTime(0.03 * v, t, 0.1); ag.gain.setTargetAtTime(0.06 * v, t, 0.1); } }; })
};

const sound = {
  get on() { return on; },
  toggle(v) { on = v == null ? !on : !!v; try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) {} if (!on && ctx) ctx.suspend(); else if (on) { init(); } document.querySelectorAll('[data-vfx-snd]').forEach(b => paintBtn(b)); return on; },
  play(name, delay) { if (!on || !SHOT[name]) return; if (!init()) return; const go = () => { try { SHOT[name](); } catch (e) {} }; delay ? setTimeout(go, delay * 1000) : go(); },
  loop(name) { if (!on || !LOOP[name] || !init()) return { set() {}, stop() {} }; try { return LOOP[name](); } catch (e) { return { set() {}, stop() {} }; } },
  /* a timed run of the apparatus: sequence of one-shots, a continuous sound shaped by progress, and an end sound */
  run(spec, ms) { if (!on || !spec || !init()) return () => {}; const seq = spec.seq || [], ts = []; seq.forEach(([u, n]) => ts.push(setTimeout(() => sound.play(n), u * ms))); if (spec.start) sound.play(spec.start);
    let L = null, raf = 0, t0 = performance.now(); if (spec.loop) { L = sound.loop(spec.loop); const f = spec.shape || (() => [1, 0.5]); const tick = () => { const u = Math.min(1, (performance.now() - t0) / ms), [v, p] = f(u); L.set(v, p); if (u < 1) raf = requestAnimationFrame(tick); }; tick(); }
    return () => { ts.forEach(clearTimeout); cancelAnimationFrame(raf); if (L) L.stop(spec.fade || 0.35); if (spec.end) sound.play(spec.end); }; }
};
/* a short preview of a continuous sound while a slider moves */
const previews = {};
sound.preview = function (name, v, p) { if (!on || !LOOP[name]) return; let P = previews[name]; if (!P) { const L = sound.loop(name); P = previews[name] = { L, tm: 0 }; } P.L.set(v, p); clearTimeout(P.tm); P.tm = setTimeout(() => { P.L.stop(0.6); delete previews[name]; }, 1300); };

const SPK = on => on ? '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>'
  : '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>';
function paintBtn(b) { b.innerHTML = SPK(on); b.setAttribute('aria-pressed', on); b.title = on ? 'Sound on: click to mute' : 'Sound off: click to turn on'; b.setAttribute('aria-label', b.title); }
sound.button = function () { const b = document.createElement('button'); b.type = 'button'; b.className = 'vfx-snd'; b.dataset.vfxSnd = '1'; paintBtn(b); b.onclick = e => { e.stopPropagation(); sound.toggle(); if (on) sound.play('select'); }; return b; };

/* ---------- small motion helpers ---------- */
const motion = {
  countUp(el, ms) { if (reduce) return; el.querySelectorAll('b').forEach(b => { const m = b.textContent.match(/^(−|-)?(\d[\d,]*\.?\d*)(.*)$/); if (!m) return; const neg = !!m[1], txt = m[2], v = parseFloat(txt.replace(/,/g, '')), dp = (txt.split('.')[1] || '').length, rest = m[3], t0 = performance.now();
    const f = () => { const u = Math.min(1, (performance.now() - t0) / (ms || 600)), e = 1 - Math.pow(1 - u, 3); b.textContent = (neg ? '−' : '') + (v * e).toFixed(dp) + rest; if (u < 1) requestAnimationFrame(f); }; f(); }); },
  reveal(rows, step) { if (reduce) return; rows.forEach((r, i) => { r.style.animation = 'none'; r.offsetWidth; r.style.animation = `vfxrow .38s ${Math.min(i * (step || 45), 900)}ms both`; }); }
};

/* ---------- guided walkthrough ---------- */
const CSS = `.vfx-snd{display:inline-grid;place-items:center;width:34px;height:34px;border-radius:9px;border:1px solid #3A3F46;background:#25282C;color:#BBB7B0;cursor:pointer;transition:color .2s,border-color .2s,background .2s}
.vfx-snd:hover{color:#E9E8E6;border-color:#E8A33D}.vfx-snd[aria-pressed=true]{color:#9FD3BF}
.vfx-gbtn{display:inline-flex;align-items:center;gap:8px;font:inherit;font-size:14px;font-weight:500;color:var(--accent,#F0B254);background:#1C2026;border:1px solid var(--line2,#343A42);border-radius:999px;padding:8px 15px;cursor:pointer;transition:border-color .2s,box-shadow .2s,transform .15s}
.vfx-gbtn:hover{border-color:var(--accent,#E8A33D);box-shadow:0 6px 18px -10px rgba(232,163,61,0.6)}.vfx-gbtn:active{transform:scale(.97)}
.vfx-gbtn i{width:8px;height:8px;border-radius:50%;background:#F5A623;box-shadow:0 0 0 0 rgba(245,166,35,0.6);animation:vfxpulse 1.8s infinite}.vfx-gbtn.seen i{display:none}
@keyframes vfxpulse{0%{box-shadow:0 0 0 0 rgba(245,166,35,0.55)}70%{box-shadow:0 0 0 9px rgba(245,166,35,0)}100%{box-shadow:0 0 0 0 rgba(245,166,35,0)}}
@keyframes vfxrow{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
.vfx-ring{position:fixed;z-index:9990;border-radius:14px;border:2px solid #7DE3C3;box-shadow:0 0 0 200vmax rgba(0,0,0,0.7),0 0 0 6px rgba(125,227,195,0.18);pointer-events:none;transition:left .38s cubic-bezier(.2,.8,.2,1),top .38s cubic-bezier(.2,.8,.2,1),width .38s cubic-bezier(.2,.8,.2,1),height .38s cubic-bezier(.2,.8,.2,1)}
.vfx-ring.wait{animation:vfxring 1.6s infinite}@keyframes vfxring{0%,100%{box-shadow:0 0 0 200vmax rgba(0,0,0,0.7),0 0 0 6px rgba(125,227,195,0.18)}50%{box-shadow:0 0 0 200vmax rgba(0,0,0,0.7),0 0 0 12px rgba(125,227,195,0.08)}}
.vfx-card{position:fixed;z-index:9991;width:min(360px,calc(100vw - 24px));background:#1C2026;color:var(--ink,#ECE8E1);border-radius:16px;box-shadow:0 24px 60px -20px rgba(0,0,0,0.7);padding:16px 18px 14px;transition:left .38s cubic-bezier(.2,.8,.2,1),top .38s cubic-bezier(.2,.8,.2,1),opacity .25s;font-size:14.5px;line-height:1.55}
.vfx-card .k{display:flex;justify-content:space-between;align-items:center;font-size:12.5px;color:var(--dim,#918C83);margin-bottom:4px}.vfx-card .k b{color:var(--accent,#F0B254);font-weight:500}
.vfx-card h4{font-size:17px;font-weight:500;margin:0 0 6px}.vfx-card p{margin:0;color:var(--mute,#B3AEA4)}.vfx-card p.do{margin-top:10px;padding:8px 11px;border-radius:10px;background:#1C362C;color:#83E2C3;font-size:13.5px}.vfx-card p.do.ok{background:#1C3629}
.vfx-card .bar{height:3px;background:var(--line,#252A31);border-radius:3px;margin:12px 0 10px;overflow:hidden}.vfx-card .bar i{display:block;height:100%;background:linear-gradient(90deg,#7DE3C3,#E8A33D);transition:width .4s}
.vfx-card .row{display:flex;gap:8px;align-items:center}.vfx-card .row .sp{flex:1}
.vfx-card button{font:inherit;font-size:13.5px;border-radius:9px;padding:7px 13px;cursor:pointer;border:1px solid var(--line2,#343A42);background:#1C2026;color:var(--ink,#ECE8E1)}
.vfx-card button.pri{background:var(--accent,#E8A33D);border-color:var(--accent,#E8A33D);color:#1A1408}.vfx-card button.pri:disabled{opacity:.45;cursor:default}.vfx-card button.lnk{border:0;background:none;color:var(--dim,#918C83);padding:7px 4px}
@media (max-width:640px){.vfx-card{left:12px!important;right:12px;top:auto!important;bottom:12px;width:auto}}
@media (prefers-reduced-motion:reduce){.vfx-ring,.vfx-card{transition:none}.vfx-ring.wait,.vfx-gbtn i{animation:none}}`;
function css() { if (document.getElementById('vfx-css')) return; const s = document.createElement('style'); s.id = 'vfx-css'; s.textContent = CSS; document.head.appendChild(s); }
let active = null;
const guide = {
  start(steps, opts = {}) {
    css(); if (active) active.end(true);
    const ring = document.createElement('div'), card = document.createElement('div'); ring.className = 'vfx-ring'; card.className = 'vfx-card'; card.setAttribute('role', 'dialog'); card.setAttribute('aria-live', 'polite');
    document.body.append(ring, card); let i = -1, raf = 0, poll = 0, done = false;
    const el = st => typeof st.el === 'function' ? st.el() : typeof st.el === 'string' ? document.querySelector(st.el) : st.el;
    const place = () => { const st = steps[i], e = st && el(st); if (!e) { ring.style.opacity = 0; } else { const r = e.getBoundingClientRect(), pad = st.pad != null ? st.pad : 8; ring.style.opacity = 1; ring.style.left = (r.left - pad) + 'px'; ring.style.top = (r.top - pad) + 'px'; ring.style.width = (r.width + 2 * pad) + 'px'; ring.style.height = Math.min(r.height + 2 * pad, innerHeight * 0.9) + 'px';
        if (innerWidth > 640) { const cw = card.offsetWidth, ch = card.offsetHeight; let top = r.bottom + pad + 14, left = Math.min(innerWidth - cw - 12, Math.max(12, r.left)); if (top + ch > innerHeight - 12) top = r.top - pad - ch - 14; if (top < 12) { top = Math.min(innerHeight - ch - 12, Math.max(12, r.top + 12)); left = r.right + pad + 14 + cw < innerWidth ? r.right + pad + 14 : Math.max(12, r.left - cw - pad - 14); } card.style.left = left + 'px'; card.style.top = top + 'px'; } }
      raf = requestAnimationFrame(place); };
    const show = k => { clearInterval(poll); if (k >= steps.length) return finish(); if (k < 0) k = 0; i = k; done = false; const st = steps[i], e = el(st);
      if (st.before) try { st.before(); } catch (x) {}
      if (e && e.scrollIntoView) e.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: st.block || 'center' });
      const waitTxt = st.wait ? `<p class="do">${st.doText || 'Do this now to go on.'}</p>` : '';
      card.innerHTML = `<div class="k"><b>${esc(opts.title || 'Guided walkthrough')}</b><span>Step ${i + 1} of ${steps.length}</span></div><h4>${st.title}</h4><p>${st.text}</p>${waitTxt}<div class="bar"><i style="width:${(i + 1) / steps.length * 100}%"></i></div><div class="row"><button class="lnk" data-g="x">End tour</button><span class="sp"></span>${i ? '<button data-g="b">Back</button>' : ''}<button class="pri" data-g="n">${st.wait ? 'Skip step' : i === steps.length - 1 ? 'Finish' : 'Next'}</button></div>`;
      if (st.wait) { card.querySelector('[data-g="n"]').className = ''; ring.classList.add('wait'); poll = setInterval(() => { let ok = false; try { ok = st.wait(); } catch (x) {} if (ok && !done) { done = true; ring.classList.remove('wait'); const d = card.querySelector('.do'); if (d) { d.classList.add('ok'); d.textContent = '✓ Done'; } sound.play('ok'); clearInterval(poll); setTimeout(() => { if (active && i === k) show(i + 1); }, 900); } }, 250); } else ring.classList.remove('wait');
      card.querySelector('[data-g="n"]').onclick = () => { sound.play('step'); show(i + 1); }; const bk = card.querySelector('[data-g="b"]'); if (bk) bk.onclick = () => { sound.play('step'); show(i - 1); }; card.querySelector('[data-g="x"]').onclick = () => end();
      sound.play('step'); };
    const finish = () => { clearInterval(poll); ring.style.opacity = 0; card.style.left = ''; card.style.top = ''; if (innerWidth > 640) { card.style.left = (innerWidth / 2 - 180) + 'px'; card.style.top = (innerHeight / 2 - 120) + 'px'; }
      card.innerHTML = `<div class="k"><b>${esc(opts.title || 'Guided walkthrough')}</b><span>Complete</span></div><h4>${opts.endTitle || 'You have done the whole experiment'}</h4><p>${opts.endText || 'Repeat it at other settings to fill your graphs, then make the lab record.'}</p><div class="bar"><i style="width:100%"></i></div><div class="row"><span class="sp"></span><button class="pri" data-g="x">Close</button></div>`;
      card.querySelector('[data-g="x"]').onclick = () => end(); sound.play('allok'); G.VyadhFX && G.VyadhFX.confetti && G.VyadhFX.confetti(); };
    const key = e => { if (e.key === 'Escape') end(); };
    function end(silent) { clearInterval(poll); cancelAnimationFrame(raf); document.removeEventListener('keydown', key); ring.remove(); card.remove(); active = null; if (!silent && opts.onEnd) opts.onEnd(); }
    document.addEventListener('keydown', key); active = { end }; try { localStorage.setItem('vyadh_guide_seen', '1'); } catch (x) {} show(0); place();
  },
  button(label, onClick) { css(); const b = document.createElement('button'); b.type = 'button'; b.className = 'vfx-gbtn'; let seen = false; try { seen = !!localStorage.getItem('vyadh_guide_seen'); } catch (x) {} if (seen) b.classList.add('seen');
    b.innerHTML = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/></svg>' + esc(label || 'Guide me') + '<i aria-hidden="true"></i>';
    b.onclick = () => { b.classList.add('seen'); onClick(); }; return b; }
};
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ---------- light wiring for pages that do not use the lab kit (aerodynamics and structures labs) ---------- */
function wire() {
  css();
  document.addEventListener('pointerdown', () => init(), { once: true, capture: true });
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('.seg button, .sx button, .xt button, .runs button'); if (b && !b.closest('.lk')) sound.play('select'); }, true);
  let lt = 0; document.addEventListener('input', e => { if (e.target.type === 'range' && !e.target.closest('.lk')) { const t = performance.now(); if (t - lt > 55) { lt = t; sound.play('tick'); } } }, true);
  /* answer marks turning into ticks and crosses */
  const mo = new MutationObserver(ms => { let ok = 0, bad = 0; ms.forEach(m => { const el = m.target.nodeType === 1 ? m.target : m.target.parentNode; if (el && el.classList && el.classList.contains('m') && !el.closest('.lk')) { if (el.classList.contains('ok')) ok++; else if (el.classList.contains('bad')) bad++; } }); if (ok || bad) { if (!bad) sound.play('allok'); else { sound.play(ok ? 'ok' : 'bad'); } } });
  const askEl = document.getElementById('ask'); if (askEl) mo.observe(askEl, { subtree: true, attributes: true, attributeFilter: ['class'] });
  const take = document.getElementById('take'); if (take && take.dataset.sfx) take.addEventListener('click', () => { try { const spec = JSON.parse(take.dataset.sfx); const stop = sound.run(spec, spec.ms || 1400); setTimeout(stop, spec.ms || 1400); } catch (x) {} });
  /* guide for the two flagship labs */
  const bench = document.querySelector('main > .bench, main > .mpane > .bench'); if (bench && take && document.getElementById('ob') && !document.getElementById('lk') && !document.querySelector('.vfx-gbtn')) {
    const wrap = document.createElement('div'); wrap.style.cssText = 'display:flex;gap:10px;align-items:center;justify-content:flex-end;flex-wrap:wrap;margin:0 0 12px';
    wrap.append(guide.button('Guide me through it', () => guide.start(flagshipSteps(), { title: document.title.split(':')[0].replace(/ \|.*/, '').replace(/ Online$/, ''), endText: 'Take readings at other settings and in the other experiments, then make your lab record.' })));
    bench.after(wrap);
    const tb = take.parentNode; if (tb && !tb.querySelector('.vfx-snd')) { const sb = sound.button(); sb.style.marginLeft = 'auto'; tb.insertBefore(sb, take); }
  }
}
function flagshipSteps() {
  const $ = id => document.getElementById(id), runsN = () => document.querySelectorAll('#runs button[data-i]').length; let r0 = 0;
  return [
    { el: () => $('roll'), title: 'Your roll number', text: 'Type your college roll number. It sets your own specimen and your own instrument errors, so your readings are yours alone, and your teacher can regenerate them from the same number.', pad: 10 },
    { el: () => $('xt'), title: 'Choose an experiment', text: 'These are the experiments of the university laboratory. Pick one; the aim, theory and procedure for it are further down the page.' },
    { el: () => $('ctl'), title: 'Set up the apparatus', text: 'Choose the settings for this run. The rig and its instruments on the right respond as you change them.' },
    { el: () => $('take'), title: 'Take your readings', text: 'Press the button to record a full set of readings at these settings.', wait: () => runsN() > r0 || document.querySelectorAll('#ob tr').length > 2, doText: 'Press the green button to record your readings.', before: () => { r0 = runsN(); } },
    { el: () => $('ob') && $('ob').closest('.card'), title: 'Your observation table', text: 'These are your readings. The calculated columns show a question mark until you have worked them out yourself.', block: 'start' },
    { el: () => $('ask') && $('ask').closest('.card'), title: 'Work it out', text: 'Calculate each value from your own readings and type it in, then press Check my answers. A wrong answer shows the formula to use. When all are right, the full calculation appears.', block: 'start' },
    { el: () => $('g1') && $('g1').closest('.two'), title: 'Your graphs', text: 'Your readings plotted against theory or published experimental data, the comparison a lab report asks for.', block: 'start' },
    { el: () => { const t = $('take'), sc = (t && t.closest('.mpane')) || document; return sc.querySelector('.lrp'); }, title: 'Lab record', text: 'One click makes a lab record PDF with the aim, apparatus, theory, procedure, your table, calculations, graphs, result and viva questions.' }];
}
/* test hook: render a sound offline and report its level (used by the site's own checks, not by the page) */
async function _level(kind, name, sec) { const keep = [ctx, master, dry, wet, nb, on]; on = true; ctx = null; const OAC = G.OfflineAudioContext || G.webkitOfflineAudioContext; const sr = 22050;
  const real = G.AudioContext; G.AudioContext = function () { return new OAC(2, Math.ceil(sr * sec), sr); }; try { init(); } finally { G.AudioContext = real; }
  if (kind === 'shot') SHOT[name](); else { const h = LOOP[name](); h.set(0.9, 0.6); }
  const buf = await ctx.startRendering(); const d = buf.getChannelData(0); let pk = 0, ss = 0; for (let i = 0; i < d.length; i++) { pk = Math.max(pk, Math.abs(d[i])); ss += d[i] * d[i]; }
  [ctx, master, dry, wet, nb, on] = keep; return { peak: +pk.toFixed(3), rms: +Math.sqrt(ss / d.length).toFixed(4) }; }
G.VLabFX = { sound, guide, motion, wire, _shots: Object.keys(SHOT), _loops: Object.keys(LOOP), _level };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire); else wire();
})(window);
