// Synthesised singing: glottal pulse through moving formants. No recordings.
const F = { i: [300, 2200, 2950, 3600], x: [620, 1650, 2450, 3400], n: [260, 1450, 2350, 3200], a: [700, 1150, 2500, 3400], e: [470, 1720, 2450, 3400], o: [440, 830, 2400, 3300], u: [320, 720, 2250, 3200], m: [240, 950, 2150, 3100], l: [350, 1080, 2600, 3300], v: [260, 1100, 2100, 3100] };
const G = { i: [1, .42, .3, .16], x: [1, .55, .28, .15], n: [.55, .12, .06, .03], a: [1, .62, .26, .14], e: [1, .5, .3, .16], o: [1, .55, .12, .07], u: [1, .3, .06, .04], m: [1, .1, .035, .015], l: [.6, .22, .1, .05], v: [.5, .12, .06, .03] }, BW = [75, 95, 130, 190];
// notes: [consonant, vowel, midi, start, length] in seconds; v: per-singer settings
export function* sing(L, R, sr, notes, v) {
  const N = L.length, x = v.scale || 1, f = F.m.slice(), g = G.m.slice(), y1 = [0, 0, 0, 0], y2 = [0, 0, 0, 0], c1 = [0, 0, 0, 0], c2 = [0, 0, 0, 0], b0 = [0, 0, 0, 0], pl = Math.cos((v.pan + 1) * Math.PI / 4) * v.gain, pr = Math.sin((v.pan + 1) * Math.PI / 4) * v.gain;
  let k = 0, ph = Math.random(), lm = notes[0][2] - 2, amp = 0, flow0 = 0, i1 = 0, i2 = 0, drift = 0, tgt = lm, on = 0, hz = 100, nz = .5, br = 0, asp = 0;
  for (let i = 0; i < N; i++) {
    if (i && i % 8192 === 0) yield;
    if (i % 32 === 0) {
      const t = i / sr - v.late; while (k < notes.length - 1 && t >= notes[k + 1][3]) k++;
      const [co, vo, m, s, d] = notes[k], u = t - s, live = u >= 0 && u < d, next = notes[k + 1], tied = next && next[3] - s - d < .02 && !next[0];
      on = live ? (tied ? 1 : Math.min(1, (d - u) / v.rel)) * Math.min(1, u / v.att + (co || !k ? 0 : 1)) : 0; tgt = m + v.tune;
      let A = F[vo], B = G[vo], w = 32 / sr / .035; asp = 0;
      if (co && u >= 0 && u < .085) { if (co === 'h') { asp = 1 - u / .085; on *= u / .085; } else if (co === 'r') on *= .55 + .45 * Math.cos(u * 165); else { A = F[co]; B = G[co]; on *= .62; w *= 2; } }
      for (let q = 0; q < 4; q++) { f[q] += (A[q] * x - f[q]) * w; g[q] += (B[q] - g[q]) * w; const r = Math.exp(-Math.PI * BW[q] * v.bw / sr); c1[q] = 2 * r * Math.cos(2 * Math.PI * f[q] / sr); c2[q] = -r * r; b0[q] = (1 - r * r) * .5 * g[q]; }
      drift += (Math.random() - .5) * .05 - drift * .02; const vib = v.vib * Math.min(1, Math.max(0, u - .25) * 2) * Math.sin(t * 32 + v.pan * 9);
      lm += (tgt - lm) * Math.min(1, 32 / sr / v.slide); if (v.shout && u > d - .16 && !tied) lm -= .09; hz = 440 * 2 ** ((lm + vib + drift * v.wob - 69) / 12); nz = v.breath * (vo === 'm' ? .5 : 1);
    }
    amp += (on - amp) * .004 * 22050 / sr; br += (asp - br) * .01; if (amp < 1e-4 && br < 1e-3) { ph += .01; continue; }
    ph += hz / sr; if (ph >= 1) ph -= 1; const fl = ph < .42 ? .5 - .5 * Math.cos(Math.PI * ph / .42) : ph < .58 ? Math.cos(Math.PI * (ph - .42) / .32) : 0, no = Math.random() * 2 - 1;
    const s = ((fl - flow0) * sr / hz * .16 + no * nz * (.3 + fl)) * amp + no * br * .35; flow0 = fl; let o = 0;
    for (let q = 0; q < 4; q++) { const y = b0[q] * (s - i2) + c1[q] * y1[q] + c2[q] * y2[q]; y2[q] = y1[q]; y1[q] = y; o += q & 1 ? -y : y; }
    i2 = i1; i1 = s; L[i] += o * pl; R[i] += o * pr;
  }
}
// Lam-style lines written for this game, A minor pentatonic. [consonant+vowel, midi, beats]; a bare vowel slides on from the last note.
export const BT = .476;
const seq = (q, b) => { let t = .04; return q.reduce((o, [w, m, d]) => { if (w !== '-') o.push([w.length > 1 ? w[0] : '', w[w.length - 1], m, t, d * b]); t += d * b; return o; }, []); };
const PRE1 = seq([['ho', 64, 1.5], ['o', 67, .3], ['o', 69, 1.5], ['o', 67, .22], ['o', 69, .18], ['o', 67, .2], ['o', 64, 1.1], ['la', 62, .45], ['a', 64, .2], ['a', 62, .2], ['no', 60, .5], ['o', 57, 2.6]], 1), PRE2 = seq([['ve', 69, .5], ['la', 72, 1.3], ['a', 69, .22], ['a', 67, .22], ['a', 69, .9], ['e', 67, .3], ['i', 64, 1.1], ['-', 0, .5], ['ma', 62, .4], ['lx', 64, .35], ['o', 62, .3], ['no', 60, .3], ['o', 62, .18], ['o', 60, .18], ['o', 57, 2.4]], 1);
const V1 = seq([['ve', 64, .5], ['la', 69, .75], ['a', 67, .25], ['e', 69, .25], ['i', 67, .25], ['i', 64, .75], ['-', 0, .75], ['ma', 62, .5], ['lx', 64, .35], ['o', 67, .4], ['no', 64, .25], ['o', 62, .25], ['o', 60, .25], ['o', 57, 1.5]], BT), V2 = seq([['ho', 69, .75], ['la', 72, .25], ['no', 69, .5], ['o', 67, .25], ['o', 64, .75], ['-', 0, .5], ['la', 64, .25], ['no', 67, .25], ['o', 69, .25], ['a', 67, .25], ['la', 64, .5], ['no', 62, .5], ['no', 60, .25], ['o', 62, .25], ['o', 60, .25], ['o', 57, 1.25]], BT), V3 = seq([['ve', 72, .5], ['la', 72, .5], ['ma', 69, .5], ['lx', 72, .25], ['o', 74, .75], ['-', 0, .5], ['ve', 69, .5], ['la', 69, .5], ['ma', 67, .5], ['lx', 64, .25], ['o', 67, .25], ['no', 69, 2.2]], BT);
const HIU = [['h', 'i', 69, .02, .16], ['', 'u', 76, .18, .34]], AO = [['h', 'a', 64, .02, .14], ['', 'o', 60, .16, .16]], SHOT = [['no', 57], ['la', 64], ['ve', 60], ['ho', 52]].map(([w, m]) => [[w[0], w[1], m, .02, .3]]);
const solo = o => [{ gain: 1, pan: 0, late: 0, tune: 0, scale: 1, att: .12, rel: .3, slide: .07, vib: .22, wob: 1, breath: .05, bw: 1, ...o }];
const crowd = (n, o = {}) => [...Array(n)].map((_, i) => { const low = i % 2 === 1, hi = 0; return { gain: (low ? .9 : hi ? .35 : .7) / Math.sqrt(n), pan: Math.sin(i * 2.4) * .9, late: Math.random() * .045, tune: (low ? -12 : hi ? 7 : 0) + (Math.random() - .5) * .34, scale: .93 + Math.random() * .16, att: .02, rel: .09, slide: .03 + Math.random() * .03, vib: .08, wob: 2.5, breath: .1 + Math.random() * .1, bw: 1.25, shout: 1, ...o }; });
// one entry per sample; each singer is rendered in its own time slice so the game never stalls
export async function makeVoices(ac, low, got) {
  let t0 = performance.now(); const sr = 22050, n = low ? 9 : 16, lam = o => solo({ scale: 1.08, att: .03, rel: .09, slide: .028, vib: .34, breath: .07, bw: .95, ...o }), list = [['pre1', PRE1, lam({ slide: .045 })], ['hiu', HIU, crowd(9, { scale: 1.08 })], ['ao', AO, crowd(8)], ...SHOT.map((q, i) => ['shot' + i, q, crowd(6)]), ['v1', V1, lam()], ['v2', V2, lam()], ['v3', V3, [...lam(), ...crowd(low ? 5 : 9)]], ['pre2', PRE2, lam({ slide: .04 })]];
  for (const [name, notes, who] of list) {
    const e = notes[notes.length - 1], len = Math.ceil((e[3] + e[4] + .35) * sr), b = ac.createBuffer(2, len, sr), L = b.getChannelData(0), R = b.getChannelData(1);
    for (const v of who) for (const _ of sing(L, R, sr, notes, v)) if (performance.now() - t0 > 5) { await new Promise(r => setTimeout(r, 12)); t0 = performance.now(); }
    let pk = 1e-6; for (let i = 0; i < len; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i])); for (let i = 0; i < len; i++) { L[i] *= .9 / pk; R[i] *= .9 / pk; } got[name] = b;
  }
  return got;
}
