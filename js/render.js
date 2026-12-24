// Low-resolution picture on a plain 2D canvas: ground, shadows, voxels, outlines, dust. Voxels are drawn by ply2d.
import { createStage, drawVolumeInverse, applyOutlines, makeLight, packRgba, BAYER4, rotZXY, mul3, rotXYZ } from '../vendor/ply2d/index.js';
import { createFxBuffer, splatFxDiscZ, compositeFxZ } from '../vendor/ply2d/fx.js';
export const SQ = .68, PAD = 3, P = packRgba, TILE = 512;
const light = makeLight([-.55, -.12, .8], SQ), CE = light.cosE, SE = light.sinE, S = Math.sin, TAU = 6.28318;
export const rgb = h => P(h >> 16, h >> 8 & 255, h & 255);
const hz = (x, y) => { const s = S(x * 12.99 + y * 78.23) * 43758.5; return s - Math.floor(s); };
// tones from deep shade to the lit crest, at sunset, at dusk and by moonlight
const TONES = [[0x431238, 0x2c1040, 0x150d38], [0x5f1a44, 0x40164e, 0x1d1448], [0x86245c, 0x5c2064, 0x2a205e], [0xcf3f2a, 0x8a2f6c, 0x35337c], [0xf0621f, 0xb0436e, 0x434a98], [0xfd8a38, 0xce6278, 0x5a6ab4], [0xffbd68, 0xf0a08a, 0xa9b8ea]], INK = rgb(0x2b0d2c);
const mixc = (a, b, k) => { let c = 0; for (const s of [16, 8, 0]) { const p = a >> s & 255; c |= Math.round(p + ((b >> s & 255) - p) * k) << s; } return c; }, mix3 = ([a, b, c], k) => k < .5 ? mixc(a, b, k * 2) : mixc(b, c, k * 2 - 1);

// Tileable dunes as a real height field: long slopes climb to a sharp crest, then a steep slip face drops towards us.
// Tones come from the slope against a low sun behind on the left, with the shadows the crests throw.
const RISE = 40, HT = new Float32Array(TILE * TILE), sand = (() => {
  const t = new Uint8Array(TILE * TILE), F = new Float32Array(TILE * TILE), k = TAU / TILE, W = TILE - 1, h = (x, y) => HT[(y & W) * TILE + (x & W)];
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
    const warp = .62 * S(x * k + .6) + .3 * S(x * k * 2 + 2 + S(y * k) * .9) + .06 * S(x * k * 5 + y * k * 2), f = (y / TILE * 3 + warp + 9) % 1, amp = .68 + .32 * S(x * k + 1 + S(y * k * 2)) * S(y * k + 2 + S(x * k));
    F[y * TILE + x] = f; HT[y * TILE + x] = (RISE - 7) * amp * (f < .74 ? (f / .74) ** 1.45 : (1 - (f - .74) / .26) ** 1.2) + 3.5 * (1 + S(x * k * 2 + .5) * S(y * k * 2 + S(x * k)));
  }
  const L = [-.74, -.5, .45];
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
    const c = h(x, y), gx = (h(x + 2, y) - h(x - 2, y)) / 4, gy = (h(x, y + 2) - h(x, y - 2)) / 4 * SQ, d = (-gx * L[0] - gy * L[1] + L[2]) / Math.hypot(gx, gy, 1); let sh = 0; for (let q = 3; q < 74; q += 3) { const o = h(Math.round(x + L[0] * q), Math.round(y + L[1] * q * SQ)) - c - q * .4; if (o > sh) sh = o; }
    const bay = BAYER4[(y & 3) << 2 | x & 3] / 16 - .47, rip = S(y * k * 64 + S(x * k * 3) * 6 + S(x * k * 8 + y * k * 4) * 1.5 + S(x * k * 19) * .5), dark = Math.min(1, sh / 3), f = F[y * TILE + x], crest = f > .715 && f < .745 && c > 14;
    let v = 3.95 + (d - .45) * (d < .45 ? 5.4 : 4.4) + bay * 1.15 + (rip > .45 ? -.8 : rip < -.8 ? .35 : 0); v = Math.max(1.2, v); const deep = 1.75 + (d - .3) * 2.6 + bay * .8 + (rip > .82 ? -.4 : 0); v += (Math.min(2.3, deep) - v) * dark; if (gy < -.17 && !dark) v = Math.min(v, 2.2 + bay * .6 + (d - .3) * 2); if (crest) v = 6; t[y * TILE + x] = Math.max(0, Math.min(6, Math.round(v)));
  }
  return t;
})();
// the sky: banded sunset, thin cloud streaks, slanting light; mesas sit on the horizon
const SKY = [[0xcfa6bc, 0x4a2a66, 0x0e0a2c], [0xe0b0b4, 0x63306e, 0x141039], [0xf2b69c, 0x843a76, 0x1c1648], [0xfcc68c, 0xab4878, 0x271d58], [0xffcf8a, 0xcf5c74, 0x352668], [0xf99a86, 0xe47a6c, 0x4a3078], [0xee6d8c, 0xd8588a, 0x633c84]];
const MESA = (() => { // a strip of rock towers: [left, width, height, near]
  const L = 900, col = new Array(L).fill(0).map(() => ({ f: 0, fs: 0, n: 0, ns: 0 })), put = (x, w, h, near) => { for (let i = 0; i < w; i++) { const c = col[((x + i) % L + L) % L], q = i / w, e = Math.floor(3 * Math.abs(q * 2 - 1) ** 3 * h / 14) + (hz(Math.floor((x + i) / 3), h) > .6 ? 1 : 0), H = h - e, s = q < .16 ? 2 : (hz(Math.floor((x + i) / 4), 7) > .62 || q > .72) ? 0 : 1; if (near) { if (H > c.n) { c.n = H; c.ns = s; } } else if (H > c.f) { c.f = H; c.fs = s; } } };
  for (const [x, k] of [[330, 1], [760, .74]]) { for (const [a, w, h] of [[-46, 9, 10], [-36, 12, 26], [-22, 33, 40], [-4, 12, 33], [13, 21, 34], [34, 8, 12]]) put(Math.round(x + a * k), Math.round(w * k), Math.round(h * k), 1); for (let i = -70; i < 66; i += 5) put(Math.round(x + i * k), 7, Math.round((9 - Math.abs(i) * .11 + 3 * hz(i, 3)) * k), 1); }
  for (const [x, n] of [[40, 9], [180, 5], [470, 8], [640, 6]]) for (let i = 0; i < n; i++) put(x + i * 11, 13, Math.round(6 + 9 * hz(i, x)), 0); return col;
})();
// The ghost's face, R pixels from chin to brow and drawn straight into the picture: white skin, black hair, burning eyes and
// a jaw that drops (gape 0..1). look: where the pupils point, fade: how solid it is.
const GF = [0x120610, 0x2a0c1a, 0x5a2430, 0x94605a, 0xc9a08c, 0xeed8c0, 0xff3a20, 0xffd890, 0x7c0c1c].map(rgb);
function visage(buf, aw, y1, cx, cy, R, gape, look, t, fade) {
  const W = R * .7, y0 = Math.max(0, Math.floor(cy - R * 1.25)); for (let y = y0; y < y1; y++) for (let x = Math.max(0, Math.floor(cx - R * 1.35)); x < Math.min(aw, cx + R * 1.35); x++) {
    const B = BAYER4[(y & 3) << 2 | x & 3] / 16; if (B > fade) continue; const u = (x - cx) / W, v = (y - cy) / R, a = Math.abs(u), jaw = v > .1 ? 1 - (v - .1) * (.62 - .2 * gape) : 1, col = Math.floor((x - cx) / Math.max(1.5, R / 22)), h1 = hz(col, 3);
    let c = -1; const hair = Math.hypot(u / 1.38, Math.min(0, v + .1) / 1.02) + .12 * h1 + (v > 0 ? .05 * S(v * 7 + col + t * 2) : 0); if (hair < 1.02 && v < 1.15 + .5 * h1) c = h1 > .8 ? 1 : 0;
    if (a < jaw * .92 && v > -.82 && Math.hypot(u / jaw, v * (v > 0 ? .82 - .12 * gape : 1.05)) < 1 && !(a > .74 + .2 * h1 && v < .75)) { // skin, lit from below
      const k = 3.5 + v * 1.1 - a * 2.1 - (Math.abs(a - .47) < .15 && v > .02 && v < .5 ? 1.3 : 0) - (a < .09 && v > -.12 && v < .2 ? -.8 : 0); c = Math.max(1, Math.min(5, Math.round(k + B - .5)));
      const ex = a - .4, ey = v + .2 + ex * .25, e = Math.hypot(ex / .27, ey / .19); if (e < 1.25) c = e < 1 ? 0 : 2; const px = u - Math.sign(u) * .4 - look * .09, p = Math.hypot(px / .1, ey / .085); if (p < 1) c = p < .45 ? 7 : 6; if (a > .3 && a < .48 && v > .0 && v < .2 + .5 * hz(col, 8) && h1 > .45) c = 8; // eyes, and what runs from them
      const mh = .06 + .33 * gape, mv = (v - .42 - mh * .55) / mh, m = Math.hypot(u / (.42 + .06 * gape), mv); if (m < 1) { c = m > .55 && gape > .4 ? 8 : 0; const n = Math.floor((u + 9) * 13), f = ((u + 9) * 13) % 1, tooth = (.1 + .26 * hz(n, mv > 0 ? 1 : 2)) * (1 - Math.abs(2 * f - 1) * .8); if (hz(n, 7) > .18 && Math.abs(mv) > Math.sqrt(Math.max(0, 1 - (u / (.42 + .06 * gape)) ** 2)) - tooth) c = f < .2 ? 3 : 5; } else if (m < 1.13) c = 8;
      if (v < -.42 + .75 * hz(col, 12) && hz(col, 6) > .8) c = 0;
    } if (c >= 0) buf[y * aw + x] = GF[c];
  }
}
const mod = (a, n) => ((a % n) + n) % n, TOP = .27;

export function makeView(canvas) {
  const ctx = canvas.getContext('2d'), off = document.createElement('canvas'), octx = off.getContext('2d');
  let st, fx, img, px, scale = 4, ox = 0, oy = 0, n = 0, zm = 1, size = null; const sh = [], cam = { x: 0, y: 0, z: 0 };
  // The ground rolls away over a horizon: above row K it bends like a drum of radius Q, and things beyond the
  // crest sink out of sight. bend() takes a flat screen row to the bent one, how far below the crest it is, and how much heights shrink there.
  let hr = 0, Q = 1, K = 0, dusk = 0, omen = 0, cave = 0, cav = null, blk = 0, hnt = null, pal = [], shade = 0, skyK = '', skyB = null, hazeC = 0, skyC = [], gy = null, lift = null, flats = [], bumps = [], firm = true;
  const bend = r => { if (r >= K) return [r, 0, 1]; const d = K - r, e = Math.max(.45, 1 - .55 * d / (Q * 1.5708)); return d < Q * 1.5708 ? [K - Q * S(d / Q), 0, e] : [hr, (d - Q * 1.5708) * .55, e]; };
  // flats: [x, y, inner radius, outer radius, height left inside, 1 = a strip right across]
  const inCave = y => cav && (cav.in || y < cav.a && y > cav.b);
  const level = (x, y) => { let m = inCave(y) ? .3 : 1; for (let i = 0; i < flats.length; i++) { const f = flats[i], b = f[3], dy = y - f[1]; if (dy >= b || dy <= -b) continue; const dx = f[5] ? 0 : x - f[0], q = dx * dx + dy * dy; if (q >= b * b) continue; const a = f[2], u = q <= a * a ? 0 : (Math.sqrt(q) - a) / (b - a); m *= f[4] + (1 - f[4]) * u * u * (3 - 2 * u); } return m; };
  // cav: { a, b, mid(y), half(y), in }. Seen from outside it is a wall of rock from a back to b with a mouth in it; from inside, a winding
  // passage between two ledges. walls() gives the rock's height at a point and how far into the rock that is.
  const RCK = 72, jag = (y, s) => 9 * hz(Math.floor(y / 19), s);
  const walls = (X, wy, c, wl, wr) => { if (!cav.in) return wy < cav.a - 9 * hz(X >> 4, 1) && wy > cav.b ? 60 + 9 * hz(X >> 5, 2) : 0; const m = Math.max(c - wl - X, X - c - wr); return m <= 0 ? 0 : (m < 7 ? 13 : 30) + 5 * hz(X >> 4, Math.floor(wy / 19)); };
  // rdg: { a, b, l(y), r(y) }, mountains along both sides of the way between y = a and y = b: everything left of l and right of r.
  // They are mesas in rows, each a sheer block with a round front, low by the way and taller behind. butte() gives the height at a
  // distance m into the rock (0 between two blocks) and leaves in BU how far across its block that is.
  let fcx = 0, rdg = null, BU = 0, RP = []; const PEAK = 100, ROW = 58, ROCK = [[0x34123e, 0x0e0826], [0x5c2150, 0x170e34], [0x86324e, 0x241848], [0xb5432f, 0x34265e], [0xdd6a3c, 0x544f92], [0xffb56c, 0x9aa6e0]];
  const cells = new Map(), cell = (k, side, i) => { const key = k * 256 + i * 2 + (side > 0 ? 1 : 0); let c = cells.get(key); if (!c) { if (cells.size > 4000) cells.clear(); // shapes are fixed, so each is worked out once: front line, back line and height at every column
      const p = i >> 1, wide = Math.floor(30 + 12 * hz(k, side * 7 + p * 2)), w = i & 1 ? 70 - wide : wide, h = hz(k * 3 + side, i + 5); c = { x: p * 70 + (i & 1 ? wide : 0), w, back: ROW - 5 - 9 * h, front: new Float32Array(w), top: new Float32Array(w), low: i ? 16 : 0 };
      for (let a = 0; a < w; a++) { const q = Math.abs(2 * (a + .5) / w - 1); c.front[a] = q > .97 ? 1e9 : 3 + 12 * q * q * q; c.top[a] = (i ? Math.min(3, i) * 9 + 42 + 34 * h : 28 + 30 * h) - Math.floor(q ** 5 * 3) * 5 - (hz(a >> 2, k + i) > .6 ? 3 : 0); } cells.set(key, c); } return c; };
  let bk = 1e9, bs = 0, bc = null; const butte = (m, k, v, side) => { if (k !== bk || side !== bs || m < bc.x || m >= bc.x + bc.w) { bk = k; bs = side; const p = Math.floor(m / 70) * 2; bc = cell(k, side, p); if (m >= bc.x + bc.w) bc = cell(k, side, p + 1); } const a = m - bc.x; BU = a / bc.w; return v < bc.front[a] || v > bc.back ? bc.low : bc.top[a]; };
  // bumps: [x, y, radius, height], sand pushed up by whatever is moving underneath; firm: things stand on it
  const swell = (x, y) => { let m = 0; for (const [a, b, c, h] of bumps) { const u = 1 - ((x - a) ** 2 + (y - b) ** 2) / (c * c); if (u > 0 && h * u * u > m) m = h * u * u; } return m; };
  const ground = (x, y) => { const X = Math.floor(x), v = y * SQ, Y = Math.floor(v), a = x - X, b = v - Y, W = TILE - 1, q = (i, j) => HT[(j & W) * TILE + (i & W)]; return ((q(X, Y) * (1 - a) + q(X + 1, Y) * a) * (1 - b) + (q(X, Y + 1) * (1 - a) + q(X + 1, Y + 1) * a) * b) * level(x, y) + (firm && bumps.length ? swell(x, y) : 0); };
  const proj = (x, y, z) => { const [r, d, e] = bend(oy + y * SQ), h = z - d + (lift ?? ground(x, y)) * e; return [r - h, (r - oy) / SQ * CE + h * SE]; };
  let specks = [];
  const V = {
    cam, lamp: null, puffs: [], get aw() { return st.aw - PAD * 2; }, get ah() { return st.ah - PAD * 2; }, get stage() { return st; }, get scale() { return scale; },
    zoom(z) { if (z !== zm && size) { zm = z; V.resize(...size); return true; } },
    resize(w, h, dpr) {
      size = [w, h, dpr];
      const W = Math.round(w * dpr), H = Math.round(h * dpr); canvas.width = W; canvas.height = H; scale = Math.max(1, Math.floor(Math.min(H / 190, W / 180))); while (W / scale * H / scale > 150000) scale++; scale = Math.round(scale * zm);
      const aw = Math.ceil(W / scale) + PAD * 2, ah = Math.ceil(H / scale) + PAD * 2; st = createStage(aw, ah); fx = createFxBuffer(aw, ah); off.width = aw; off.height = ah; img = new ImageData(new Uint8ClampedArray(st.buf32.buffer), aw, ah);
    },
    haunt(o) { hnt = o; }, cave(o) { cav = o; }, ridge(o) { rdg = o; }, black(k) { blk = k; },
    dusk(k, om = 0, cv = 0) { if (Math.abs(k - dusk) > .015 || cv !== cave || Math.abs(om - omen) > .015 || om === 0 && omen || !pal.length) { dusk = k; omen = om; cave = cv; // omen: a blood-red night
      const T = TONES.map((q, i) => mixc(mix3(q, k), [0x10030c, 0x1c0612, 0x300a1a, 0x4a1020, 0x741c28, 0xa03430, 0xe8604a][i], om * .8)).map((c, i) => cv ? [0x080a1c, 0x101a32, 0x1a2c48, 0x24485e, 0x346a72, 0x589a8c, 0xb4ecc8][i] : c), hz0 = cv ? 0x0a1024 : mixc(mix3([0xc0708c, 0x7c3a78, 0x4a3478], k), 0x64142c, om); hazeC = rgb(hz0); RP = [0, 1, 2, 3, 4, 5, 6].flatMap(l => ROCK.map(([a, b]) => rgb(mixc(mixc(mixc(a, b, k), 0x300a1a, om * .6), hz0, l / 7)))); pal = [0, 1, 2, 3, 4, 5, 6].map(l => T.map(c => rgb(mixc(c, hz0, l / 6.4)))); skyC = SKY.map((q, i) => mixc(mix3(q, k), [0x0e0310, 0x1a0514, 0x300818, 0x540e1e, 0x861c22, 0xb83426, 0x64142c][i], om)); shade = cv ? rgb(0x0a1026) : rgb(mix3([0x4e1640, 0x2c0e42, 0x130c34], k)); skyK = ''; } },
    begin(t = 0) { // ground pixels carry the depth of flat sand, so anything below it is buried
      const { aw, ah, buf32, zBuf, idBuf } = st; V.dusk(dusk, omen, cave); hr = Math.round(ah * TOP); Q = Math.round(ah * .3); K = hr + Q; ox = (aw >> 1) - Math.floor(cam.x); oy = (ah >> 1) - Math.floor(cam.y * SQ - cam.z); lift = null; idBuf.fill(0); st.emiBuf.fill(0); st._dirtyAll = true; fx.clear(); n = 0; sh.length = 0; zBuf.fill(-1e8); if (!gy || gy.length !== aw * ah) gy = new Float32Array(aw * ah); gy.fill(1e9);
      const key = [Math.floor(t * 3), Math.floor(cam.x * .07), aw, hr, cave].join(); if (key !== skyK) { skyK = key;
      const sc = skyC.map(rgb), hi = skyC.map(c => rgb(mixc(c, 0xffe3b0, .3 * (1 - dusk)))), lo = skyC.map(c => rgb(mixc(c, dusk > .5 ? 0x5a4a90 : 0xe8607c, .3))), px = Math.floor(cam.x * .07), kz = hr / 62;
      for (let y = 0; y < hr; y++) { const u = y / hr * 6.6, r = y * aw; for (let x = 0; x < aw; x++) { const b = BAYER4[(y & 3) << 2 | x & 3] / 16, i = Math.min(6, Math.floor(u + (b - .5) * .55)), q = (aw - x + y * 1.05) / aw, ray = q > .74 && q < .77 || q > .8 && q < 1.02, X = x + Math.floor(t * 1.5) + px, cl = u > .7 && S(Math.floor(y / 2) * 2.4 + S(X * .021 + y) * .9) * S(X * .013 + y * 1.7) > .74; buf32[r + x] = cl ? (y & 2 ? hi : lo)[Math.max(0, i)] : (ray ? hi : sc)[Math.max(0, i)]; } }
      if (!cave && dusk > .35) { // stars and a full moon
        const a = (dusk - .35) / .65; for (let i = 0; i < 90; i++) { const x = mod(Math.floor(hz(i, 1) * 1.2 * aw) - px, Math.ceil(aw * 1.2)), y = Math.floor(hz(i, 2) ** 1.4 * hr * .92); if (x < aw && hz(i, 3) < a * (.82 + .18 * S(t * 2 + i))) { buf32[y * aw + x] = i % 5 ? rgb(0xcfc8f4) : rgb(0xfff2d0); if (i % 17 === 0 && x > 0 && x < aw - 1 && y > 0) buf32[y * aw + x - 1] = buf32[y * aw + x + 1] = buf32[(y - 1) * aw + x] = buf32[(y + 1) * aw + x] = rgb(0x8c84cc); } }
        const R = Math.round(hr * .17), mx = Math.round(aw * .3), my = Math.round(hr * (1.05 - .68 * a)); for (let y = Math.max(0, my - R * 2); y < Math.min(hr, my + R * 2); y++) for (let x = mx - R * 2; x < mx + R * 2; x++) { if (x < 0 || x >= aw) continue; const d = Math.hypot(x - mx + .5, y - my + .5); if (d < R) buf32[y * aw + x] = hz(Math.floor((x - mx) / 3) + 40, Math.floor((y - my) / 2)) > .74 ? rgb(mixc(0xe9d3a4, 0xb02a26, omen)) : rgb(mixc(0xfff3cf, 0xff5a3c, omen)); else if (d < R * 1.8 && BAYER4[(y & 3) << 2 | x & 3] / 16 < .5 * (1.8 - d / R)) buf32[y * aw + x] = rgb(mixc(0x6a559c, 0x8a1c28, omen)); }
      }
      const F = [mixc(0xb5527e, 0x32245c, dusk), mixc(0xc9637f, 0x3b2b66, dusk), mixc(0xe88a72, 0x4a3a7c, dusk)].map(rgb), Nn = [mixc(0x642552, 0x120a2c, dusk), mixc(0x8a3450, 0x1d1240, dusk), mixc(0xd9603c, 0x4a4a8c, dusk)].map(rgb);
      if (!cave) for (let x = 0; x < aw; x++) { const g = (d, w) => MESA[mod(Math.floor((x - (aw >> 1) + d) / kz) + w, 900)], a = g(px * .5 | 0, 200), c = g(px, 262); for (let y = 1; y <= Math.floor(a.f * kz); y++) buf32[(hr - y) * aw + x] = F[a.fs]; const H = Math.floor(c.n * kz); for (let y = 1; y <= H; y++) if (y > 7 * kz || BAYER4[(y & 3) << 2 | x & 3] / 16 < .25 + y / (8 * kz)) buf32[(hr - y) * aw + x] = Nn[(Math.floor((H - y) / 5) + x) % 11 === 0 ? 0 : c.ns]; else buf32[(hr - y) * aw + x] = hazeC; }
      if (cave) { // the roof: two rows of stalactites, and glow-worms
        const C = [0x0a1024, 0x1b2f4a, 0x2c5668, 0x101832, 0x3f8a86, 0xb8f4d0].map(rgb), sp = (u, k) => { const f = u - Math.floor(u); return (.25 + .75 * hz(Math.floor(u), k)) * (1 - Math.abs(2 * f - 1)) ** 1.6; }; for (let x = 0; x < aw; x++) { const X = x - (aw >> 1) + px, a = hr * (.3 + .6 * sp(X / 13, 3)), X2 = X + px, b = hr * (.12 + .8 * sp(X2 / 27, 8)), e = (X2 / 27 % 1 + 1) % 1; for (let y = 0; y < hr; y++) { const w = hz(X, y * 3) > .988 && S(t * 2 + X * 7 + y) > -.3; buf32[y * aw + x] = y < b ? (e > .3 && e < .42 && y > b * .35 ? C[4] : w ? C[5] : C[3]) : y < a ? (w ? C[4] : (X + y) % 9 === 0 ? C[2] : C[1]) : C[0]; } }
      }
      skyB = buf32.slice(0, hr * aw); } else buf32.set(skyB);
      if (hnt && hnt.k > .05 && !cave) { const R = Math.min(hr * (.56 + .1 * hnt.close), aw * .32), tw = S(Math.floor(t * 9) * 5.3) > .8 ? 2 : 0; visage(buf32, aw, hr, fcx = Math.round(aw * (aw > ah ? .73 : .6) + 5 * S(t * .7)) + tw, Math.round(hr + R * (1 - 1.72 * hnt.k) + 2 * S(t * 1.3)), R, Math.min(1, .12 + .88 * hnt.close + hnt.jolt * .5), hnt.look, t, Math.min(1, hnt.k * 1.3)); } // she rises over the horizon, behind the dunes
      // march each column from the front to the back; a sample shows only where it rises above everything nearer
      const s0 = Math.floor(K - Q * 1.5708 - RISE * 1.1 - (rdg ? 44 : cav ? 24 : 0)), s1 = ah + RISE + (bumps.length ? 18 : 0) + (cav || rdg ? RCK + 4 : 0), cnt = s1 - s0, R0 = new Float32Array(cnt), E = new Float32Array(cnt), D = new Float32Array(cnt), Z = new Float32Array(cnt), near = new Uint8Array(cnt);
      for (let i = 0; i < cnt; i++) { const q = s0 + i, [r, d, e] = bend(q), y = (q - oy) / SQ; R0[i] = r + d; E[i] = e; D[i] = (r - oy) / SQ * CE - d * SE - .4; Z[i] = q < K ? Math.min(1, (K - q) / (Q * 1.5708)) ** 1.6 * 5.6 : 0; near[i] = flats.some(f => Math.abs(y - f[1]) < f[3]) ? 1 : 0; }
      const W = TILE - 1, lv = new Float32Array(aw), bm = new Float32Array(aw), bt = new Float32Array(aw), tops = new Int16Array(aw).fill(ah), P32 = new Uint32Array(49); pal.forEach((q, a) => q.forEach((c, b) => P32[a * 7 + b] = c)); const B16 = BAYER4;
      let ek = 1e9, xl = 0, xr = 0; for (let i = cnt - 1; i >= 0; i--) { const q = s0 + i, tr = (q - oy & W) * TILE, e = E[i], r0 = R0[i], z0 = Z[i], d0 = D[i], wy = (q - oy) / SQ, ic = inCave(wy), nr = near[i] || ic, cc = ic ? cav.in ? cav.mid(wy) : cav.mid(cav.a) : 0, hw = ic ? cav.half(wy) : 0, wl = hw + (ic ? jag(wy, 5) : 0), wr = hw + (ic ? jag(wy, 6) : 0); const rg = rdg && !ic && wy < rdg.a && wy > rdg.b, rk = rg ? Math.floor(wy / ROW) : 0, rv = (rk + 1) * ROW - wy; if (rg && rk !== ek) { ek = rk; const kc = Math.min(rdg.a, (rk + .5) * ROW); xl = Math.floor(Math.min(rdg.l(kc - 26), rdg.l(kc + 26))); xr = Math.ceil(Math.max(rdg.r(kc - 26), rdg.r(kc + 26))); } if (r0 - (RISE + 18 + (ic || rg ? PEAK + 8 : 0)) * e >= ah) continue; let hump = false;
        for (const [bx, by, c, H] of bumps) { const dy = wy - by, w2 = c * c - dy * dy; if (w2 <= 0) continue; if (!hump) { hump = true; bm.fill(0); bt.fill(0); } const w = Math.sqrt(w2), X0 = bx + ox, xb = Math.min(aw, Math.ceil(X0 + w)); for (let x = Math.max(0, Math.floor(X0 - w)); x < xb; x++) { const dx = x - X0, u = 1 - (dx * dx + dy * dy) / (c * c), h = H * u * u; if (h > bm[x]) { bm[x] = h; bt[x] = -4 * H * u / (c * c) * (dx * .8 + dy * .55) * 3.4; } } }
        if (nr) { lv.fill(e); for (const f of flats) { const b = f[3], a = f[2], dy = wy - f[1], w2 = b * b - dy * dy; if (w2 <= 0) continue; const w = f[5] ? 1e6 : Math.sqrt(w2), X0 = f[0] + ox, xb = Math.min(aw, Math.ceil(X0 + w)); for (let x = Math.max(0, Math.floor(X0 - w)); x < xb; x++) { const dx = f[5] ? 0 : x - X0, q = dx * dx + dy * dy; if (q >= b * b) continue; const u = q <= a * a ? 0 : (Math.sqrt(q) - a) / (b - a); lv[x] *= f[4] + (1 - f[4]) * u * u * (3 - 2 * u); } } if (ic) for (let x = 0; x < aw; x++) lv[x] *= .3; } for (let x = 0; x < aw; x++) {
        const top = tops[x], t = tr + (x - ox & W); const mr = rg ? x - ox < xl ? xl - x + ox - 1 : x - ox >= xr ? x - ox - xr : -1 : -1; if (mr >= 0 && r0 - (RISE + PEAK) * e >= top) continue; const wh = ic ? walls(x - ox, wy, cc, wl, wr) * e : mr >= 0 ? butte(mr, rk, rv, x - ox < xl ? -1 : 1) * e : 0, h = HT[t] * (nr ? lv[x] : e) + (hump ? bm[x] * e : 0) + wh; let y = Math.ceil(r0 - h); if (y >= top) continue; if (y < 0) y = 0; const de = d0 + h * SE, tone = ic && !(hump && bm[x] > .3) ? Math.max(1, Math.min(5, Math.round(sand[t] * .45 + 1.7 + (hz(x - ox >> 1, q >> 1) > .93 ? 1 : 0)))) : hump && bm[x] > .3 ? Math.max(0, Math.min(6, Math.round(sand[t] * .55 + 1.6 + bt[x] + BAYER4[(q & 3) << 2 | x & 3] / 16 - .5))) : sand[t]; if (wh && !ic) { // a mesa: sun on its left flank, the right one in shade, streaked faces, a pale rim
            const X = x - ox, u = X < xl ? 1 - BU : BU, base = u < .17 ? 4 : u > .7 ? 1 : 2; for (let p = top - 1; p >= y; p--) { const o = p * aw + x, f = p - y, z = (wh - f) / e, B = B16[(p & 3) << 2 | x & 3] / 16, l = z0 ? Math.min(6, z0 + B | 0) : 0, face = top - y > 2; const tn = !face ? (wh / e < 17 ? 1 : sand[t] > 3 ? B < .5 ? 4 : 3 : 3) : f < 2 ? base === 1 ? 4 : 5 : hz(X >> 1, 21) > .84 ? base - 1 : Math.floor(z / 9 + hz(X >> 4, 4)) % 3 === 0 && B < .55 ? base + 1 : z < 9 && B < .5 ? Math.max(0, base - 1) : base; buf32[o] = RP[l * 6 + tn]; zBuf[o] = de - f * SE; gy[o] = 1e9; } tops[x] = y; continue; }
          if (wh) { // rock: a lit rim, a rough top, banded faces
            const X = x - ox, dm = (X - cc) / 62, mouth = !cav.in && Math.abs(dm) < 1 ? 50 * Math.sqrt(1 - dm * dm) + 4 * hz(X >> 2, 9) : 0, l = z0 ? Math.min(6, z0 | 0) : 0; for (let p = top - 1; p >= y; p--) { const o = p * aw + x, f = p - y, z = wh - f, n = hz(X >> 3, Math.floor(z / 5)), tn = f < 2 && top - y > 3 ? 5 : top - y < 4 ? (hz(X >> 2, q >> 2) > .8 ? 2 : cav.in ? 1 : 2 + (hz(X >> 3, q >> 3) > .6 ? 1 : 0)) : n > .82 ? 1 : Math.floor(z / 5 + hz(X >> 4, 4) * 2) & 1 ? 3 : 2; buf32[o] = z < mouth ? z > mouth - 4 ? P32[l * 7 + 5] : INK : P32[l * 7 + tn]; zBuf[o] = de - f * SE; gy[o] = 1e9; } tops[x] = y; continue; }
        for (let p = top - 1; p >= y; p--) { const o = p * aw + x, l = z0 ? Math.min(6, z0 + B16[(p & 3) << 2 | x & 3] / 16 | 0) : 0; buf32[o] = P32[l * 7 + tone]; zBuf[o] = de; gy[o] = q; } tops[x] = y; } }
    },
    bolt(u, seed) { // lightning, from the top of the sky to the horizon
      const { aw, buf32 } = st; let x = Math.round(u * aw), W = rgb(0xfff4e8), Y = rgb(0xffa890), fork = 0; for (let y = 0; y < hr; y++) { x += Math.round((hz(y >> 1, seed) - .5) * 5); const w = y < hr * .6 ? 2 : 1; for (let k = -w; k <= w; k++) if (x + k >= 0 && x + k < aw) buf32[y * aw + x + k] = Math.abs(k) < w ? W : Y; if (y > hr * .35 && y < hr * .8) { fork += hz(y, seed + 3) > .4 ? 2 : 1; const X = x + fork * (seed & 1 ? 1 : -1); if (X >= 0 && X < aw) buf32[y * aw + X] = Y; } }
    },
    ground, lift(h) { lift = h; }, flat(l) { flats = l; }, mound(l, f = true) { bumps = l; firm = f; }, on(x, y, f) { const o = lift; lift = ground(x, y); f(); lift = o; }, // on(): everything drawn inside f stands on the ground at (x, y)
    screen: (x, y, z) => [ox + x, proj(x, y, z)[0]], seen: (x, y, r) => { const a = ox + x, [b, d] = bend(oy + y * SQ); return a > -r && a < st.aw + r && d < r + 24 && b < st.ah + r * 1.5 + RISE; },
    disc(cx, cy, r, fn) { // paint on the ground; fn(distance, angle, x, y) gives a colour or 0
      const { aw, ah, buf32 } = st, X = ox + cx, Y = oy + cy * SQ, e = r * SQ; if (Y + e < K - Q * 1.6 || Y - e > ah + RISE) return; for (let y = Math.max(0, Math.floor(bend(Y - e)[0] - RISE)); y < Math.min(ah, Y + e + 2); y++) for (let x = Math.max(0, Math.floor(X - r)); x < Math.min(aw, X + r); x++) { const i = y * aw + x, dy = (gy[i] - Y) / SQ; if (dy > r || dy < -r) continue; const dx = x - X, d = Math.hypot(dx, dy); if (d < r) { const c = fn(d, Math.atan2(dy, dx), dx, dy); if (c) buf32[i] = c; } }
    },
    add(vol, x, y, z = 0, yaw = 0, pitch = 0, roll = 0, id = 0, local = null, shadow = true, spread = 1) { // queue a model by its pivot point
      let M = rotZXY(yaw, pitch, roll); if (local) M = mul3(M, rotXYZ(local[0], local[1], local[2])); const [a, b, c] = vol.pivot; const wy = y, base = lift ?? ground(x, y); { const [r, d, e] = bend(oy + y * SQ); y = (r - oy) / SQ; z += base * e - d; if (d > 0) shadow = false; }
      const q = { vol, M, bx: x - (M[0] * a + M[1] * b + M[2] * c), by: y - (M[3] * a + M[4] * b + M[5] * c), bz: z - (M[6] * a + M[7] * b + M[8] * c), partId: id || 1 + n % 500, sliceSpread: spread, shadow, wy: wy - y, gz: base * bend(oy + wy * SQ)[2] }; n++; sh.push(q); return q;
    },
    solids() {
const { aw, ah, buf32, zBuf } = st; for (const q of sh) if (q.shadow) { // shadows follow the lie of the land
        const { count, x: ux, y: uy, z: uz } = q.vol.surf, [m0, m1, m2, m3, m4, m5, m6, m7, m8] = q.M, st2 = count > 700 ? 2 : 1, B = q.bz - q.gz, Y0 = q.by + q.wy, W = TILE - 1, nr = flats.some(f => Math.abs(Y0 - f[1]) < f[3] + 60);
        for (let k = 0; k < count; k += st2) { const a = ux[k], b = uy[k], c = uz[k]; let g = B + m6 * a + m7 * b + m8 * c; if (g < 0) g = 0; const X = q.bx + m0 * a + m1 * b + m2 * c + g * 1.15, sx = Math.round(ox + X); if (sx < 0 || sx >= aw - 1) continue; const Y = Y0 + m3 * a + m4 * b + m5 * c + g * .34, fl = oy + Y * SQ; let r0 = fl, e = 1; if (fl < K) { const d = K - fl; if (d > Q * 1.57) continue; r0 = K - Q * S(d / Q); e = Math.max(.45, 1 - .55 * d / (Q * 1.5708)); }
          const py = Math.round(r0 - HT[(Math.floor(Y * SQ) & W) * TILE + (Math.floor(X) & W)] * (nr ? level(X, Y) : 1) * e); if (py < 0 || py >= ah - 1) continue; const i = py * aw + sx; if (Math.abs(gy[i] - fl) < 5) buf32[i] = shade; if (Math.abs(gy[i + 1] - fl) < 5) buf32[i + 1] = shade; if (Math.abs(gy[i + aw] - fl) < 5) buf32[i + aw] = shade; }
      }
      const c = { originX: ox, originY: oy, squash: SQ, lift: 1, light, planeHysteresis: 0 }; for (const q of sh) drawVolumeInverse(st, q.vol, q, c);
    },
    dot(x, y, z, col, id = 501, bias = .5) { st.setPixel(Math.round(ox + x), Math.round(proj(x, y, z)[0]), col, proj(x, y, z)[1] + bias, id << 7, 0); },
    speck(x, y, z, col, big) { const [r, d] = proj(x, y, z); specks.push(Math.round(ox + x), Math.round(r), d + 3, col, big ? 2 : 1); }, // loose grains: no outline, drawn last
    glow(x, y, z, col) { const [r, d] = proj(x, y, z); for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) st.setPixel(Math.round(ox + x) + a, Math.round(r) + b, col, d + 3, 502 << 7, 1); },
    outline() { applyOutlines(st, { outlineCol: INK, creaseCol: rgb(0x4a1840), creaseDepth: 4 }); },
    puff(x, y, z, r, a, k = 1) { const [, d] = bend(oy + y * SQ); if (d < 4) splatFxDiscZ(fx, st, ox + x, proj(x, y, z)[0], r, a, k, proj(x, y, z)[1]); },
    storm(y, t, seed) { // rolling wall of dust with its front edge at world y
      const e = oy + y * SQ; if (e > st.ah + 34) return; const { aw, ah } = st, wx = Math.floor(cam.x);
      for (let i = -1; i < aw / 13 + 2; i++) { const g = Math.floor(wx / 13) + i, X = g * 13 - wx + (aw >> 1) % 13 - 13, h = hz(g, 1), r = 13 + 9 * h + 3 * S(t * 3 + g); for (let k = 0; k < 3; k++) splatFxDiscZ(fx, st, X, e + 6 + k * 13 + 7 * S(t * 1.7 + g * 1.9 + k), r + k * 4, 235 - k * 50 - 40 * hz(g, k + 4), 3, 1e7); }
      const y0 = Math.max(0, Math.floor(e + 14)); for (let q = y0; q < ah; q++) for (let x = 0; x < aw; x++) { const i = q * aw + x; if (fx.kind[i] !== 3) { fx.kind[i] = 3; fx.z[i] = 1e7; fx.val[i] = 0; } const v = 46 + 34 * S((x + wx) * .07 + t * 2 + S(q * .11 - t * 3)) + (BAYER4[(q & 3) << 2 | x & 3] - 8) * 2.4; if (v > fx.val[i]) fx.val[i] = v; }
    },
    dust(k, t) { // a passing gust: dithered streaks, thickest at the edges
      const { aw, ah, buf32 } = st, wx = Math.floor(cam.x), wy = Math.floor(cam.y * SQ), A = rgb(0xffb070), B = rgb(0xe4705a);
      for (let y = 0; y < ah; y++) for (let x = 0; x < aw; x++) { const X = x + wx + t * 210, Y = y + wy, e = Math.hypot((x / aw - .5) * 1.5, (y / ah - .6) * 1.5), d = (.5 + .5 * S(Y * .06 + S(X * .013) * 2.2) * S(X * .021 + Y * .03 + t)) * .62 + e * .72 - .12, b = BAYER4[(Y & 3) << 2 | X & 3] / 16; if (d * k > b * .9 + .08) buf32[y * aw + x] = d * k > b * .8 + .4 ? A : B; }
    },
    finish(shx = 0, shy = 0, gust = 0, t = 0) {
      { const { aw, ah, buf32, zBuf, idBuf } = st; for (let i = 0; i < specks.length; i += 5) { const X = specks[i], Y = specks[i + 1], z = specks[i + 2], n = specks[i + 4]; for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { const x = X + a, y = Y + b; if (x < 0 || y < 0 || x >= aw || y >= ah) continue; const o = y * aw + x; if (zBuf[o] > z) continue; buf32[o] = specks[i + 3]; idBuf[o] = 501 << 7; } } specks = []; }
      compositeFxZ(fx, st, { 1: [0xc8503c, 0xec7440, 0xfb9c58, 0xffc98a].map(rgb), 2: [0x2a7f84, 0x6fc0b8, 0xe8f6ee].map(rgb), 3: [0x35103a, 0x521a48, 0x7c2852, 0xb23c4c, 0xec6a40].map(rgb) }, { outlineCol: rgb(mixc(0x7c2450, 0x1c1448, dusk)) });
      if (dusk > .02) { // moonlight on everything that stands up, with a lantern's warm circle round the rider
        const { aw, ah, buf32, idBuf } = st; for (let y = 0; y < ah; y++) for (let x = 0; x < aw; x++) { const i = y * aw + x, id = idBuf[i]; if (!(id || fx.kind[i]) || id >> 7 === 502) continue; const lg = id >> 7 >= 440 && id >> 7 < 448, k = dusk * (lg ? .4 : 1) * (V.lamp ? Math.min(1, Math.max(.12, Math.hypot(x - V.lamp[0], (y - V.lamp[1]) * 1.3) / 62)) : 1), c = buf32[i], m = Math.round(((c & 255) * (1 - .5 * k)) + 8 * k), g = Math.round((c >> 8 & 255) * (1 - .42 * k) + 8 * k), b = Math.min(255, Math.round((c >> 16 & 255) * (1 - .1 * k) + 34 * k)); buf32[i] = P(m, g, b); }
      }
      if (gust > .02) V.dust(gust, t);
      if (hnt && hnt.k > .02) { // darkness closes in like wet hair, tighter the nearer she crawls
        const { aw, ah, buf32 } = st, k = hnt.k, lim = 1.3 - k * (.3 + .2 * hnt.close + .03 * S(t * 7)), D = [rgb(0x0a0208), rgb(0x24060e)]; for (let x = 0; x < aw; x++) { const c = x >> 1, h = hz(c, 5), len = ah * k * (.05 + .13 * h * h + (.3 + .2 * hnt.close) * Math.abs(x / aw * 2 - 1) ** 5 * (.4 + h)) + 3 * S(t * 2 + c * .3), dx = (x / aw - .5) * 1.7, ed = .1 * h, gap = cave ? 0 : Math.max(0, 1 - Math.max(0, Math.abs(x - fcx) - hr * .5) / 12); for (let y = 0; y < ah; y++) { const dy = (y / ah - .54) * 1.6, d = Math.sqrt(dx * dx + dy * dy) + ed; if (gap > 0 && y < hr && gap > BAYER4[(y & 3) << 2 | x & 3] / 16) continue; if (y < len || d > lim + (BAYER4[(y & 3) << 2 | x & 3] / 16 - .5) * .3) buf32[y * aw + x] = D[h > .8 ? 1 : 0]; } }
      }
      if (hnt && hnt.bite > 0) { const { aw, ah, buf32 } = st, q = hnt.bite; visage(buf32, aw, ah, aw / 2 + 5 * S(t * 90), ah * .5, Math.min(ah * .5, aw * .8) * (1.35 - .5 * q), 1, 0, t, q > .3 ? 1 : q / .3); } // the bite: her face, right in yours
      if (blk > .02) { const { aw, ah, buf32 } = st, D = rgb(0x07040f); for (let y = 0; y < ah; y++) for (let x = 0; x < aw; x++) if (BAYER4[(y & 3) << 2 | x & 3] / 16 < blk * 1.05) buf32[y * aw + x] = D; }
      octx.putImageData(img, 0, 0); ctx.imageSmoothingEnabled = false; ctx.drawImage(off, Math.round((-PAD + shx) * scale), Math.round((-PAD + shy) * scale), off.width * scale, off.height * scale);
    },
  };
  return V;
}
