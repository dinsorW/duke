// The score is the player's own song, audio/khi-non-yai.mp3. Until it has loaded (or if it
// cannot), a synthesised mor lam band stands in: khaen, electric phin, bass, drum kit, ching and a
// lam singer. A free khaen prelude on foot, a full lam sing band on the ride.
import { makeVoices, BT } from './voice.js';
export function makeAudio(low) {
  // the song's grid, measured from the file: 155.06 bpm, first bar line at 1.636 s
  // (checked with a trained downbeat tracker; the kick alone is syncopated and misleads), first chorus at bar 32
  const SB = 60 / 155.06, S0 = 1.636, BAR = SB * 4, CHORUS = S0 + 32 * BAR, END = S0 + 112 * BAR;
  let told = () => { }; const tell = (s, k) => { state = [s, k]; told(s, k); }; let state = ['load', 0]; // load progress, shown on the title card
  async function pull() { // three tries, reporting progress
    for (let n = 0; n < 3; n++) try {
      const r = await fetch('audio/khi-non-yai.mp3', n ? { cache: 'reload' } : {}); if (!r.ok) throw r.status; if (!r.body) return await r.arrayBuffer();
      const rd = r.body.getReader(), parts = []; let got = 0; for (; ;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; tell('load', Math.min(1, got / 4310247)); }
      if (got < 4e6) throw 'short'; return await new Blob(parts).arrayBuffer();
    } catch { await new Promise(r => setTimeout(r, 700 * (n + 1))); }
    tell('fail'); return null;
  }
  const bytes = pull().then(b => { if (b) tell('ok'); return b; });
  let song = null, got = null, cur = null, sLp, sG, tr = 1; // tr: effects move from A minor to the song's B minor
  function cue(at, off, fade) { // start the song at a given place, on the audio clock
    if (cur) { cur.g.gain.setValueAtTime(1, at); cur.g.gain.linearRampToValueAtTime(0, at + .04); cur.s.stop(at + .06); }
    const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = song; s.loop = true; s.loopStart = S0; s.loopEnd = END; g.gain.setValueAtTime(fade ? 0 : 1, at); if (fade) g.gain.linearRampToValueAtTime(1, at + fade); s.connect(g).connect(sLp); s.start(at, off); cur = { s, g, t0: at - (off - S0) };
  }
  // Dread, in the song's own key: a low drone with a tritone, two strings a semitone apart that creep upwards, a heartbeat
  // that quickens, and a swell of air. hush: when it all stops dead; end: when the song comes back.
  let dreadG = null, dreadOff = -9; const dreadN = [];
  function dread(hush, end) {
    if (!ac) return; undread(); const t = ac.currentTime + .02, m = dreadG = ac.createGain(); m.gain.setValueAtTime(0, t); m.gain.linearRampToValueAtTime(1, t + 1.6); m.gain.setValueAtTime(1, t + hush - .12); m.gain.linearRampToValueAtTime(.16, t + hush); m.gain.setValueAtTime(.16, t + end - 2.4); m.gain.linearRampToValueAtTime(.9, t + end - 2.25); m.gain.linearRampToValueAtTime(0, t + end); m.connect(out); const w = ac.createGain(); w.gain.value = .5; m.connect(w).connect(rev);
    const osc = (type, f, v, cut, to) => { const o = ac.createOscillator(), g = ac.createGain(), q = ac.createBiquadFilter(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.linearRampToValueAtTime(to, t + end); q.type = 'lowpass'; q.frequency.setValueAtTime(cut, t); q.frequency.linearRampToValueAtTime(cut * 2.6, t + hush); g.gain.value = v; o.connect(q).connect(g).connect(m); o.start(t); o.stop(t + end + .1); dreadN.push(o); return g; };
    osc('sawtooth', 61.74, .2, 240); osc('sawtooth', 62.6, .2, 240); osc('sawtooth', 87.31, .13, 300); osc('triangle', 123.47, .12, 400); osc('sawtooth', 246.94, .055, 700); osc('sawtooth', 349.23, .05, 700, 370); osc('sawtooth', 351.8, .04, 700, 366); for (const [f, k] of [[987.8, 1.12], [1046.5, 1.19], [1480, 1.06]]) { const g = osc('sawtooth', f, .03, 1700, f * k), l = ac.createOscillator(), a = ac.createGain(); l.frequency.value = 7 + f % 3; a.gain.value = .018; l.connect(a).connect(g.gain); l.start(t); l.stop(t + end); dreadN.push(l); }
    for (let x = .5, d = 1.05; x < hush - .3; x += d, d = Math.max(.42, d * .87)) for (const [o, v] of [[0, 1], [.17, .7]]) { const q = ac.createOscillator(), T = t + x + o; q.frequency.setValueAtTime(115, T); q.frequency.exponentialRampToValueAtTime(46, T + .09); q.connect(env(T, v, .3, [m])); q.start(T); q.stop(T + .32); dreadN.push(q); }
    const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; q.type = 'bandpass'; q.Q.value = 1.2; q.frequency.setValueAtTime(180, t); q.frequency.exponentialRampToValueAtTime(1800, t + hush); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.5, t + hush); s.connect(q).connect(g).connect(m); s.start(t); s.stop(t + hush); dreadN.push(s);
  }
  function undread() { if (!dreadG) return; const t = ac.currentTime; dreadG.gain.cancelScheduledValues(t); dreadG.gain.setTargetAtTime(0, t, .04); for (const o of dreadN.splice(0)) try { o.stop(t + .3); } catch { } dreadG = null; dreadOff = t; }
  function roar() { // a throat full of gravel: two growls through a drive, falling
    if (!ac) return; const t = ac.currentTime, sh = ac.createWaveShaper(), c = new Float32Array(256), g = ac.createGain(); for (let i = 0; i < 256; i++) c[i] = Math.tanh((i / 128 - 1) * 5); sh.curve = c; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.5, t + .12); g.gain.setValueAtTime(.5, t + .9); g.gain.exponentialRampToValueAtTime(.001, t + 2.1); sh.connect(g); for (const [f, q, v] of [[320, 3, 1.2], [780, 4, .7], [130, 1, .9]]) { const b = ac.createBiquadFilter(), a = ac.createGain(); b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f * 1.5, t); b.frequency.exponentialRampToValueAtTime(f * .7, t + 1.8); a.gain.value = v; g.connect(b).connect(a); a.connect(out); a.connect(rev); }
    for (const [f, e] of [[92, 40], [97, 43]]) { const o = ac.createOscillator(), l = ac.createOscillator(), a = ac.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(e, t + 2); l.frequency.value = 23; a.gain.value = 16; l.connect(a).connect(o.frequency); o.connect(sh); o.start(t); l.start(t); o.stop(t + 2.2); l.stop(t + 2.2); } const n = ac.createBufferSource(), a = ac.createGain(); n.buffer = noise; a.gain.value = .5; n.connect(a).connect(sh); n.start(t); n.stop(t + 2.2);
  }
  // The haunting, for as long as the ghost holds on. The song warps like a worn tape (a delay that breathes, so it never loses its place)
  // and over it, on the song's own beat and in its key: a khaen dirge that leans on the flat second and the tritone, the lam singer
  // backwards, strings that climb as she crawls nearer, a heartbeat, and whispering.
  let dly, wob, hG = null, hStr = [], hAir, hN = [], hB = 0, back = null; const DIRGE = [59, 0, 60, 59, 0, 65, 0, 66, 62, 0, 60, 0, 59, 0, 0, 0], DEEPK = [35, 35, 36, 41];
  function haunting(now) {
    const k = st.haunt, c = st.near2; wob.gain.setTargetAtTime(k > .02 ? .009 * k : 0, now, .2); dly.delayTime.setTargetAtTime(k > .02 ? .024 * k : 0, now, .25);
    if (k <= .02) { if (hG) { const g = hG; g.gain.setTargetAtTime(0, now, .12); for (const o of hN) o.stop(now + 1); setTimeout(() => g.disconnect(), 1500); hG = null; hN = []; hStr = []; } return; }
    if (!hG) { hG = ac.createGain(); hG.gain.value = 0; hG.connect(out); const w = ac.createGain(); w.gain.value = .8; hG.connect(w).connect(rev);
      const osc = (type, f, v, cut) => { const o = ac.createOscillator(), g = ac.createGain(), q = ac.createBiquadFilter(); o.type = type; o.frequency.value = f; q.type = 'lowpass'; q.frequency.value = cut; g.gain.value = v; o.connect(q).connect(g).connect(hG); o.start(); hN.push(o); return [o, g, f]; }; osc('sawtooth', 61.74, .12, 260); osc('sawtooth', 62.3, .12, 260); osc('triangle', 87.31, .1, 400);
      hStr = [[493.9, .022], [523.3, .02], [698.5, .014], [987.8, .012]].map(([f, v], i) => { const q = osc('sawtooth', f, 0, 2200), l = ac.createOscillator(), a = ac.createGain(); l.frequency.value = 9 + i; a.gain.value = v * .5; l.connect(a).connect(q[1].gain); l.start(); hN.push(l); return [...q, v]; });
      const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; hAir = ac.createGain(); hAir.gain.value = 0; for (const [f, v] of [[1500, .5], [2700, .4], [5200, .22]]) { const b = ac.createBiquadFilter(), g = ac.createGain(); b.type = 'bandpass'; b.Q.value = 5; b.frequency.value = f; g.gain.value = v; s.connect(b).connect(g).connect(hAir); } hAir.connect(hG); s.start(); hN.push(s);
      if (!back && V.pre2) { const a = V.pre2, r = ac.createBuffer(a.numberOfChannels, a.length, a.sampleRate); for (let i = 0; i < a.numberOfChannels; i++) r.getChannelData(i).set(a.getChannelData(i).slice().reverse()); back = r; } hB = Math.ceil(((cur ? now - cur.t0 : now) + .05) / SB); hS = hB; }
    hG.gain.setTargetAtTime(k > .5 ? .6 : k * .5, now, .2); hStr.forEach(([o, g, f, v], i) => { o.frequency.setTargetAtTime(f * (1 + c * (.12 + .05 * i)), now, .3); g.gain.setTargetAtTime(v * (.25 + 1.5 * c), now, .3); });
    const t0 = cur ? cur.t0 : 0; for (; t0 + hB * SB < now + .16; hB++) { const t = Math.max(now, t0 + hB * SB), n = hB - hS;
      if (n % 2 === 0 || c > .55) for (const [o, v] of [[0, .9], [.15, .6]]) { const q = ac.createOscillator(); q.frequency.setValueAtTime(105, t + o); q.frequency.exponentialRampToValueAtTime(42, t + o + .09); q.connect(env(t + o, v, .28, [hG])); q.start(t + o); q.stop(t + o + .3); }
      if (k > .5) { const m = DIRGE[n % 16]; if (m) khaen(t, [m, m + 12], .05, SB * (DIRGE[(n + 1) % 16] ? .95 : 1.9), 1.2); if (n % 8 === 0) khaen(t, [DEEPK[(n >> 3) % 4] + 12, DEEPK[(n >> 3) % 4] + 24], .04, SB * 7, 1.1); if (n % 16 === 2 && back) { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = back; s.playbackRate.value = tr * .5; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.55, t + 1); s.connect(g).connect(hG); s.start(t); s.stop(t + 7); hN.push(s); } }
      hAir.gain.setValueAtTime(hAir.gain.value, t); for (let i = 0, a = t; i < 3; i++, a += SB / 3) hAir.gain.linearRampToValueAtTime((Math.random() > .4 ? .35 + .4 * Math.random() : .02) * k, a + SB / 6); // whispering
    }
  }
  let hS = 0;
  const barAfter = t => cur.t0 + Math.ceil((t - cur.t0) / BAR) * BAR;
  const loud = L => L === 6 || L === 4 && st.party ? .85 : L === 0 ? .2 + .3 * st.near : L === 5 ? .16 : .25; // full volume belongs to the dancing; everywhere else the song sits in the background
  function follow(L, now) { // on foot it drifts over from the dancing ground; the dance opens it up; the ride drops into the chorus
    if (L !== was) { if (L === 0 || !cur) cue(now + .05, L === 3 ? CHORUS : S0 - .7, .02); else if (L === 3) cue(barAfter(now + .06), CHORUS); }
    const n = st.near, f = L === 0 ? 1500 + 9000 * n * n : L === 5 ? 380 : L === 3 && st.gust > .1 ? 18000 - 16200 * Math.min(1, st.gust) : 18000;
    const sc = st.scare, out0 = sc > .02 ? .45 : dreadOff > now - .6 ? .03 : 0; if (sc > .02 || out0) { sLp.frequency.setTargetAtTime(sc > .02 ? 170 + 17800 * (1 - sc) ** 4 : f, now, out0); sG.gain.setTargetAtTime(loud(L) * (1 - .86 * sc), now, out0); return; } // the scary scene pushes the song far away, then lets it back in at once
    sLp.frequency.setTargetAtTime(f, now, L === 0 ? .4 : .18); sG.gain.setTargetAtTime(loud(L), now, L === 6 ? .25 : .7);
  }
  // seconds since a bar line two beats or more ahead of `lead`, as heard at the speakers; null when the song is not playing
  const heard = () => cur && song ? ac.currentTime - cur.t0 - (ac.outputLatency || ac.baseLatency || 0) : null, anchor = lead => { const h = heard(); return h === null ? null : Math.ceil((h + lead) / BAR) * BAR; };
  const PH = {}; let reed, khB; let ac, out, rev, wind, windG, rumG, drone, dgain, vox, next = 0, step = 0, muted = false, noise; const st = { near: 0, level: 0, speed: 0, rumble: 0, gust: 0, scare: 0, haunt: 0, near2: 0, party: 0, power: 0, tension: 0 }, V = {}; let was = -1, turn = 0, held = [];
  const mtof = m => 440 * 2 ** ((m - 69) / 12);
  function graph(ctx) {
    ac = ctx; out = ac.createGain(); out.gain.value = muted ? 0 : .48; const cp = ac.createDynamicsCompressor(); cp.threshold.value = -16; cp.ratio.value = 4; cp.attack.value = .006; cp.release.value = .22; out.connect(cp).connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ir = ac.createBuffer(2, ac.sampleRate * 4.5, ac.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); let l = 0; for (let i = 0; i < q.length; i++) { const e = i / q.length; l += ((Math.random() * 2 - 1) - l) * (.75 - .6 * e); q[i] = l * (1 - e) ** 3.4 * Math.min(1, i / 900); } }
    rev = ac.createConvolver(); rev.buffer = ir; const rg = ac.createGain(); rg.gain.value = .75; rev.connect(rg).connect(out);
    vox = ac.createBiquadFilter(); vox.type = 'highpass'; vox.frequency.value = 95; const air = ac.createBiquadFilter(), pres = ac.createBiquadFilter(); air.type = 'highshelf'; air.frequency.value = 1500; air.gain.value = 11; pres.type = 'peaking'; pres.frequency.value = 1100; pres.Q.value = .8; pres.gain.value = 5; vox.connect(pres).connect(air); // voices cut through on small speakers
    const vo = ac.createGain(); air.connect(vo); vo.connect(out);
    { const h = [0, 1, .85, .75, .8, .5, .5, .34, .3, .22, .2, .13, .1, .07, .05], z = new Float32Array(h.length); reed = ac.createPeriodicWave(z, new Float32Array(h)); }
    khB = ac.createBiquadFilter(); khB.type = 'peaking'; khB.frequency.value = 1500; khB.Q.value = .8; khB.gain.value = 5; khB.connect(out); const kw = ac.createGain(); kw.gain.value = .3; khB.connect(kw).connect(rev);
    for (const m of [45, 52, 57, 60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84]) { // phin: plucked steel string, a little overdriven
      const sr = ac.sampleRate, n = sr * 1.1 | 0, b = ac.createBuffer(1, n, sr), d = b.getChannelData(0), P = sr / mtof(m) - .28 / .9, L = Math.ceil(P), fr = L - P, w = new Float32Array(L); let lp = 0; for (let i = 0; i < w.length; i++) { lp += ((Math.random() * 2 - 1) - lp) * .75; w[i] = lp; } const pick = L * .13 | 0, src = w.slice(); for (let i = 0; i < w.length; i++) w[i] = src[i] - src[(i + pick) % w.length];
      let k = 0, y1 = 0; const N = w.length, damp = .9965 ** (220 / mtof(m)); for (let i = 0; i < n; i++) { const a = w[k], c = w[(k + 1) % N], x = a + (c - a) * fr; const y = (x * .72 + y1 * .28) * damp; y1 = x; w[k] = y; k = (k + 1) % N; d[i] = Math.tanh(x * 2.6) * Math.min(1, (n - i) / 4000); } PH[m] = b; }
    const loop = (type, f, q) => { const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = ac.createGain(); g.gain.value = 0; s.connect(b).connect(g).connect(out); s.start(); return [b, g]; };
    [wind, windG] = loop('bandpass', 500, .8); [, rumG] = loop('lowpass', 85, 1.2);
    drone = ac.createBiquadFilter(); drone.type = 'lowpass'; drone.frequency.value = 200; drone.Q.value = 2; const dg = dgain = ac.createGain(); dg.gain.value = .04; drone.connect(dg); dg.connect(out); dg.connect(rev);
    for (const [m, t, dt] of [[33, 'triangle', 0], [45, 'triangle', 4], [21, 'sine', 0]]) { const o = ac.createOscillator(); o.type = t; o.frequency.value = mtof(m); o.detune.value = dt; o.connect(drone); o.start(); }
  }
  let held0 = false;
  function init() { held0 = false; try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { } /* play even with the iPhone silent switch on */ if (ac) { ac.resume(); return; } graph(new (window.AudioContext || window.webkitAudioContext)()); makeVoices(ac, low, V); next = ac.currentTime + .1; setInterval(tick, 40);
    sLp = ac.createBiquadFilter(); sLp.type = 'lowpass'; sLp.frequency.value = 1500; sG = ac.createGain(); sG.gain.value = .2; dly = ac.createDelay(.2); dly.delayTime.value = 0; { const l = ac.createOscillator(); wob = ac.createGain(); wob.gain.value = 0; l.frequency.value = .8; l.connect(wob).connect(dly.delayTime); l.start(); } sLp.connect(dly).connect(sG).connect(out);
    bytes.then(b => b && ac.decodeAudioData(b)).then(b => { if (b) got = b; }).catch(() => tell('fail'));
    // phones stop the sound when you switch apps or take a call: bring it back on return or on the next touch
    for (const [o, e] of [[document, 'visibilitychange'], [window, 'focus'], [window, 'pageshow'], [window, 'pointerdown'], [window, 'touchend'], [window, 'keydown']]) o.addEventListener(e, wake, true); ac.onstatechange = wake; }
  function wake() { if (ac && !held0 && !document.hidden && ac.state !== 'running' && ac.state !== 'closed') ac.resume().catch(() => { }); }
  const env = (t, pk, len, dest) => { const g = ac.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(pk, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + len); for (const d of dest) g.connect(d); return g; };
  function drum(t, f, v, len) { const o = ac.createOscillator(); o.frequency.setValueAtTime(f * 2.1, t); o.frequency.exponentialRampToValueAtTime(f, t + .07); o.connect(env(t, v, len, [out, rev])); o.start(t); o.stop(t + len); }
  function hit(t, f, v, len, type = 'bandpass') { const s = ac.createBufferSource(); s.buffer = noise; const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = 1.4; s.connect(b).connect(env(t, v, len, [out, rev])); s.start(t, Math.random() * 2); s.stop(t + len); }
  function pluck(t, m, v, len) { for (const [k, a] of [[1, 1], [2.003, .4], [3.01, .16]]) { const o = ac.createOscillator(); o.type = k === 1 ? 'triangle' : 'sine'; o.frequency.value = mtof(m) * k; o.connect(env(t, v * a, len / k, [out, rev])); o.start(t); o.stop(t + len); } }
  function pad(t, m, v, len) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + len * .4); g.gain.linearRampToValueAtTime(0, t + len); f.connect(g); g.connect(rev); g.connect(out); for (const d of [-7, 7]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.detune.value = d; o.frequency.value = mtof(m); o.connect(f); o.start(t); o.stop(t + len); } }
  function say(t, name, vol, wet = .5, keep = 0) { // play a rendered voice; keep: fade it out when the scene changes
    if (!V[name]) return; const s = ac.createBufferSource(); s.buffer = V[name]; s.playbackRate.value = tr; const g = ac.createGain(), w = ac.createGain(); g.gain.value = vol; w.gain.value = wet; s.connect(g); g.connect(vox); g.connect(w).connect(rev); s.start(t); if (keep) held.push(g);
  }
  // ---- the band ----
  function phin(t, m, v, grace = 0) { const s = ac.createBufferSource(); s.buffer = PH[m] || PH[69]; s.playbackRate.value = tr * (PH[m] ? 1 : 2 ** ((m - 69) / 12)); if (grace) { const r = s.playbackRate.value; s.playbackRate.setValueAtTime(r * 2 ** (-grace / 12), t); s.playbackRate.linearRampToValueAtTime(r, t + .055); } const g = ac.createGain(), w = ac.createGain(); g.gain.value = v; w.gain.value = .22; s.connect(g); g.connect(out); g.connect(w).connect(rev); s.start(t); }
  function khaen(t, ms, v, len, acc = 1) { const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * acc, t + .018); g.gain.linearRampToValueAtTime(v * .72, t + Math.min(.09, len * .5)); g.gain.setValueAtTime(v * .72, t + Math.max(.09, len - .03)); g.gain.linearRampToValueAtTime(0, t + len + .015); g.connect(khB); for (const m of ms) for (const d of len > .6 ? [-4, 5] : [3]) { const o = ac.createOscillator(); o.setPeriodicWave(reed); o.frequency.value = mtof(m); o.detune.value = d + (m % 3) * 2; o.connect(g); o.start(t); o.stop(t + len + .03); } }
  function bass(t, m, v, len) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(1100, t); f.frequency.exponentialRampToValueAtTime(260, t + len); f.connect(env(t, v, len * 1.15, [out])); for (const [w, k] of [['sawtooth', 1], ['triangle', 1]]) { const o = ac.createOscillator(); o.type = w; o.frequency.value = mtof(m) * k; o.connect(f); o.start(t); o.stop(t + len * 1.2); } }
  const dry = (t, f, v, len, type = 'bandpass') => { const s = ac.createBufferSource(); s.buffer = noise; const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = .8; s.connect(b).connect(env(t, v, len, [out])); s.start(t, Math.random() * 2); s.stop(t + len); };
  const kick = (t, v) => { drum(t, 50, v, .24); dry(t, 1800, v * .35, .02); }, snare = (t, v) => { drum(t, 185, v * .4, .12); dry(t, 2600, v * 1.1, .15, 'highpass'); dry(t, 1300, v * .7, .08); }, hat = (t, v, o) => dry(t, 8200, v, o ? .17 : .045, 'highpass'), glong = (t, f, v) => { drum(t, f, v, .26); dry(t, 700, v * .7, .05); };
  const ching = (t, open, v) => { for (const f of [3150, 4720, 7010]) { const o = ac.createOscillator(); o.frequency.value = f; o.connect(env(t, v * (f > 4000 ? .5 : 1), open ? .7 : .07, [out, rev])); o.start(t); o.stop(t + .75); } };
  // two bars of sixteenths each; 0 is a rest, a negative number is slid into
  const RA = [69, 0, 72, 69, 67, 69, 0, 64, 67, 0, 69, 67, 64, 62, 64, 0, -69, 0, 72, 74, 76, 74, 72, 69, 72, 0, 69, 67, 69, 0, 69, 0], RB = [-76, 0, 76, 74, 72, 74, 76, 0, 79, 76, 74, 72, 74, 0, 72, 69, 72, 74, 72, 69, 67, 64, 67, 69, 67, 0, 64, 62, 64, 67, 69, 0], RC = [57, 0, 64, 57, 60, 62, 64, 0, 62, 60, 57, 0, 60, 62, 57, 0, 57, 0, 64, 67, 69, 67, 64, 62, 64, 0, 62, 60, 57, 0, 57, 0];
  const BS = [45, 0, 0, 45, 0, 0, 48, 0, 50, 0, 48, 0, 45, 0, 43, 0, 45, 0, 0, 45, 0, 0, 52, 0, 50, 0, 48, 0, 43, 0, 43, 0];
  const lead = (R, b, t, v, f) => { const m = R[b]; if (m) f(t, Math.abs(m), v * (b % 4 ? .82 : 1), m < 0 ? 2 : 0); }, khLead = (t, m, v) => khaen(t, [m, m - 12], v, .15);
  function kit(b, t, st16, k = 1) { const q = b % 16; if (q === 0 || q === 6 || q === 8 || (b === 30 && k > .8)) kick(t, .8 * k); if (q === 4 || q === 12) snare(t, .34 * k); if (q === 15 && k > .8) snare(t, .12); hat(t, (q % 4 === 2 ? .15 : q % 2 ? .045 : .08) * k, q % 4 === 2); if (q % 8 === 0) ching(t, 0, .022); if (q % 8 === 4) ching(t, 1, .03); }
  const chop = (b, t, v) => { const q = b % 8; if (q === 2 || q === 3 || q === 6) khaen(t, b % 32 > 23 ? [55, 62, 67] : [57, 64, 69], v, q === 3 ? .07 : .12, 1.25); };
  const low16 = (b, t, len, v = .34) => { if (BS[b]) bass(t, BS[b] - 12, v, len * (BS[b + 1] ? 1 : 1.9)); };
  const dur = L => L === 3 || L === 4 ? BT / 4 : L === 2 ? .14 : L === 1 ? .14 : .25; let kn = 5; const PEN = [57, 60, 62, 64, 67, 69, 72, 74, 76];
  function free(n, t, v) { // khaen alone, breathing over a drone
    if (n % 6 === 0) khaen(t, [57, 64], .03 * v, 1.42, 1.5); const q = n % 24; if (q < 17 && (q % 3 !== 1 || Math.random() < .45)) { kn = Math.max(1, Math.min(8, kn + [-2, -1, -1, 1, 1, 2][Math.random() * 6 | 0])); const m = PEN[q === 16 ? 0 : kn]; khaen(t, [m, m + 12], .032 * v, q === 16 ? 1.3 : .22); if (Math.random() < .25) khaen(t + .125, [PEN[kn - 1], PEN[kn - 1] + 12], .028 * v, .1); }
  }
  function play(L, n, t) { // n: step inside the scene
    if (L === 0) { // on foot: prelude
      const q = n % 88; if (q >= 42) free(n, t, 1.5); else if (n % 6 === 0) khaen(t, [57, 64], .042, 1.45, 1.3); if (q === 6) say(t, 'pre' + (1 + turn++ % 2), .5, .7, 1); if (q > 37 && q < 42 || q < 5) phin(t, PEN[(n * 2) % 5 + 2], .13, 0);
    } else if (L === 1) { // it is coming
      const b = n % 16; if (b % 4 === 0) kick(t, .7); if ([0, 3, 6, 8, 11, 12, 14].includes(b)) glong(t, [92, 120, 92, 0, 120, 0, 92, 0, 92, 0, 0, 120, 140, 0, 160][b] || 100, .3); if (b % 8 === 4) ching(t, 1, .03); if (b === 0) khaen(t, [45, 57, 64], .045, 1.05, 1.6); if (b === 8) khaen(t, [43, 55, 62], .045, 1.05, 1.6); if (n % 32 === 28) say(t, 'ao', .6);
    } else if (L === 2) { // holding on
      const b = n % 32; kit(b, t, .14, .9); low16(b, t, .14); chop(b, t, .05); lead(RC, b, t, .24, phin); if (b === 28) say(t, 'ao', .7); if (b > 27) glong(t, 80 + (b - 28) * 22, .3);
    } else if (L === 3 || L === 4) { // lam sing: riffs, verses, crowd
      const b = n % 32, c = (n >> 5) % 10, d = BT / 4, T = L === 4 ? 0 : st.tension, sung = [0, 0, 'v1', 'v2', 0, 0, 'v1', 'v3', 0, 0][c], brk = c === 8;
      if (b === 0 && sung) say(t, sung, .68, .35, 1); kit(b, t, d, brk ? .75 : 1); if (!brk || b >= 16) low16(b, t, d); if (!brk) chop(b, t, sung ? .055 : .07);
      if (c < 2) lead(RA, b, t, .3, phin); else if (c === 4) lead(RB, b, t, .05, khLead); else if (c === 5) lead(RB, b, t, .3, phin); else if (c === 9) { lead(RA, b, t, .27, phin); lead(RA, b, t, .04, khLead); } else if (sung && b > 23) lead(RC, b, t, .22, phin);
      if (brk) { if (b % 16 === 0) say(t, 'hiu', .9, .5); if (b % 16 === 8) say(t, 'ao', .8, .4); if (b % 4 !== 1) glong(t, [92, 0, 120, 140][b % 4] || 92, .34); } if ((c === 1 || c === 5 || c === 7) && b === 28) say(t, 'hiu', .7, .5); if (c === 3 && b >= 28) glong(t, 90 + (b - 28) * 26, .4);
      if (T > .5 && b % 4 === 3) glong(t, 130, .1 + T * .16);
    } else if (n < 60) free(n, t, 1.4);
  }
  function beat(bt, len, power, at) { // the dance: the game calls each beat, so the band and the arrows share one clock
    if (!ac || song) return; const t0 = (at ?? ac.currentTime) + .005, d = len / 4; for (let i = 0; i < 4; i++) { const b = ((bt * 4 + i) % 32 + 32) % 32, t = t0 + i * d; kit(b, t, d, .85); low16(b, t, d, .3); if (bt >= 0) chop(b, t, .045 + power * .012); if (bt >= 0 && power < .45) lead(RC, b, t, .22, phin); if (power >= .45) lead(bt % 16 < 8 ? RA : RB, b, t, .27, phin); } if (power > .6 && bt % 8 === 7) say(t0 + d * 2, 'hiu', .7, .4);
  }
  function tick() {
    const now = ac.currentTime, L = st.level; if (next < now - .5) next = now;
    if (got && !song && L !== 6) { song = got; tr = 2 ** (2 / 12); was = L === 0 || L === 3 ? -1 : was; for (const g of held) g.gain.setTargetAtTime(0, now, .3); held = []; } // never swap mid-dance
    if (song) follow(L, now); if (sLp) haunting(now);
    if (L !== was) { if (was >= 0 && !(was === 0 && L === 1)) { for (const g of held) g.gain.setTargetAtTime(0, now, .25); held = []; } was = L; step = 0; next = Math.max(now + .03, Math.min(next, now + .1)); }
    if (held.length > 6) held.splice(0, held.length - 6);
    windG.gain.setTargetAtTime(.03 + st.speed * .10 + st.gust * .26, now, .3); wind.frequency.setTargetAtTime(380 + st.speed * 900 + st.gust * 500 + 160 * Math.sin(now * .5), now, .3); rumG.gain.setTargetAtTime(st.rumble * (L === 3 ? .55 : .9), now, .15); drone.frequency.setTargetAtTime([300, 380, 200, 200, 200, 260, 200][L], now, 1); dgain.gain.setTargetAtTime(song ? 0 : [.05, .09, .02, 0, .0, .06, 0][L], now, .6);
    while (!song && L !== 6 && next < now + .14) { play(L, step++, next); next += dur(L); }
  }
  async function preview(plan) { // offline render of [[level, seconds, tension]...], used for checking the mix
    const len = plan.reduce((a, q) => a + q[1], 0) + 4, C = window.OfflineAudioContext, c = new C(2, len * 44100, 44100); graph(c); await makeVoices(c, low, V); windG.gain.value = .035; let t0 = 0; for (const [L, d, T = 0] of plan) { st.tension = T; if (L === 6) for (let n = 0, t = t0 + .02; t < t0 + d; n++, t += .56) beat(n - 2, .56, n * .56 / d, t); else for (let n = 0, t = t0 + .02; t < t0 + d; n++, t += dur(L)) play(L, n, t); drone.frequency.setTargetAtTime([300, 380, 200, 200, 200, 260, 200][L], t0, 1); t0 += d; if (L !== 0) { for (const g of held) g.gain.setTargetAtTime(0, t0, .25); held = []; } } return c.startRendering();
  }
  return {
    st, init, preview, V, beat, get haunted() { return !!hG; }, heard, anchor, dread, undread, roar, get cur() { return cur; }, get song() { return song; }, get out() { return out; }, get ac() { return ac; }, phinTest() { graph(new OfflineAudioContext(2, 44100, 44100)); return PH; }, mute() { muted = !muted; if (out) out.gain.setTargetAtTime(muted ? 0 : .48, ac.currentTime, .05); return muted; }, onLoad(f) { told = f; f(...state); }, pause(p) { held0 = p; ac && (p ? ac.suspend() : ac.resume()); },
    fx(k) { // only sounds without a pitch, so nothing fights the song; pressing an arrow and collecting are silent
      if (!ac) return; const t = ac.currentTime;
      if (k === 'hit') { drum(t, 38, 1, .8); hit(t, 300, .8, .5, 'lowpass'); } if (k === 'jump') hit(t, 700, .25, .3); if (k === 'dash') hit(t, 900, .5, .35); if (k === 'land') { drum(t, 34, .9, .6); hit(t, 240, .6, .7, 'lowpass'); }
      if (k === 'pob') for (const [d, f] of [[0, 1700], [.16, 900], [.36, 420]]) hit(t + d, f, .34, .34);
      if (k === 'thunder') { hit(t, 1400, .5, .25); hit(t + .05, 110, 1, 2.4, 'lowpass'); drum(t + .06, 32, .6, 1.2); }
      if (k === 'call') hit(t, 130, .9, 2.6, 'lowpass'); // it breaks out of the sand
    }
  };
}
