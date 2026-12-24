// Every model is a small voxel volume built in code. Front of a model is -y, up is +z.
import { createVolume } from '../vendor/ply2d/index.js';
const hash = (x, y, z = 0) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
const N = { normals: true }, sh = (c, k) => c.map(v => v * k);

// ---- the giant catfish: broad flat head, tapering body, striped fins ----
const BACK = [138, 100, 62], BACK2 = [116, 80, 52], MOT = [84, 50, 40], CREAM = [240, 212, 164], CREAM2 = [224, 190, 142], PINK = [214, 142, 124], LINE = [70, 40, 34];
export const R = 12, N_SEG = 20; // R: height of the back above the spine
const skin = (a, u, x, y, z) => { // a: angle from the top, u: 0 at the head .. 1 at the tail
  const e = 1.32 + .16 * Math.sin(u * 46 + (a > 0 ? 1 : 0)) + .14 * Math.sin(u * 97 + 2) - u * .12, b = Math.abs(a);
  if (b < e) { const m = Math.sin(u * 60 + a * 2) + Math.sin(u * 31 - a * 4 + 1) + hash(x, y, z) * .7; return b < .5 + .3 * Math.sin(u * 40) && m > .55 && u > .1 ? MOT : m < -.9 ? BACK : hash(z, x, y) > .82 ? BACK2 : BACK; }
  return b > 2.35 ? PINK : hash(x, y, z + 3) > .86 ? CREAM2 : CREAM;
};
const wide = u => u < .12 ? 16.5 : 16.5 - 12.4 * ((u - .12) / .88) ** .85, high = u => 12.4 - 5.6 * u;
export const body = [...Array(N_SEG)].map((_, i) => {
  const len = 11, w = 35, h = 27, c = 17, cz = 13, v = createVolume(w, len, h);
  for (let y = 0; y < len; y++) { const u = Math.max(0, Math.min(1, (i + (y - 5) / 7.2) / (N_SEG - 1))), a0 = wide(u), b0 = high(u); for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) { const dx = (x - c) / a0, dz = (z - cz) / b0; if (dx * dx + dz * dz <= 1) v.set(x, y, z, skin(Math.atan2(dx, dz), u, x, y + i * 7, z)); } }
  return { v: v.build({ ...N, pivot: [c, 5, cz] }), dz: -(12.4 - high((i) / (N_SEG - 1))) * .55 };
});
const makeHead = open => {
  const w = 41, l = 34, h = 27, c = 20, cz = 13, v = createVolume(w, l, h);
  for (let y = 0; y < l; y++) { const t = Math.min(1, (y + 1) / 26), f = Math.sqrt(1 - (1 - t) ** 2.1), a0 = 7 + 11.5 * f - Math.max(0, y - 26) * .28, up = 3.2 + 9.2 * t ** .75, dn = 5 + 6.8 * t ** .6;
    for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) { const dx = (x - c) / a0, dz = (z - cz) / (z > cz ? up : dn), q = Math.abs(dx) ** 2.5 + Math.abs(dz) ** 2.1; if (q > 1) continue; const a = Math.atan2(dx, dz), gill = y > 24 && y < 27 && Math.abs(a) > .75;
      let col = Math.abs(a) < 1.5 + .1 * Math.sin(y) ? (hash(x, y, z) > .9 ? BACK2 : [150, 110, 68]) : Math.abs(a) > 2.4 ? PINK : CREAM; if (gill) col = LINE; else if (y > 26 && y < 29 && Math.abs(a) > .75) col = PINK;
      if (open && y < 19) { const lo = cz - 10 + y * .32, hi = cz + 4 - y * .16, edge = a0 - 2.4; if (z > lo && z < hi && Math.abs(x - c) < edge) { const tooth = y < 4 + (Math.abs(x - c) > a0 - 5 ? 9 : 0) && (z > hi - 3.6 || z < lo + 3) && (x + (y >> 1)) % 4 < 2; if (tooth) col = [255, 246, 226]; else if (y < 15) continue; else col = y > 16 ? [40, 8, 24] : [120, 24, 40]; } else if (z > lo - 1.5 && z < hi + 1.5 && y < 8) col = [150, 44, 52]; }
      else if (y < 7 && z >= cz - 3 && z <= cz) { if (Math.abs(x - c) < a0 - 3 && y < 5) { if (y < 3) continue; col = [128, 34, 40]; } } else if (y < 6 && (z === cz + 1 || z === cz - 4)) col = [236, 176, 148]; v.set(x, y, z, col); } }
  for (const s of [-1, 1]) for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) { const d = Math.hypot(a, b); if (d > 3.2) continue; const x = c + s * 12, y = 13 + a, col = d < 1.5 ? [28, 18, 26] : d < 2.7 ? [255, 246, 226] : LINE; let z = h - 1; while (z > 0 && !v.get(x + b, y, z)) z--; for (let k = 0; k < 2; k++) v.set(x + b, y, z + k, col); }
  return v.build({ ...N, pivot: [c, 24, cz] });
};
export const head = makeHead(0), roarHead = makeHead(1);
const ray = (k, pale) => k ? (pale ? [250, 226, 196] : [188, 142, 92]) : (pale ? [220, 160, 140] : [110, 72, 50]);
export const dorsal = (() => { const v = createVolume(3, 24, 19); for (let y = 0; y < 24; y++) for (let z = 0; z < 19; z++) { const b = y - z * .5, top = 17 - Math.max(0, b - 7) * .55; if (b < 0 || b > 14 - z * .12 || z > top) continue; const edge = b < 1.2 || z > top - 1.2 || b > 12.8 - z * .12; for (let x = 0; x < 3; x++) v.set(x, y, z, edge ? LINE : ray(Math.floor((b + z * .15) / 1.8) % 2)); } return v.build({ ...N, pivot: [1, 6, 1] }); })();
export const adipose = (() => { const v = createVolume(3, 11, 7); for (let y = 0; y < 11; y++) for (let z = 0; z < 7; z++) if (z <= y * .7 && z < 6 && y - z * .3 < 9) v.fillBox(0, y, z, 2, y, z, z > 4 ? LINE : BACK2); return v.build({ ...N, pivot: [1, 4, 1] }); })();
export const caudal = (() => { const v = createVolume(3, 27, 43), c = 21; for (let y = 0; y < 27; y++) for (let z = 0; z < 43; z++) { const q = Math.abs(z - c), t = y / 26, out = 5 + 15.5 * t ** .8, inn = Math.max(0, (t - .55) * 27); if (q > out || q < inn - .5) continue; const pale = z < c, e = q > out - 1.3 || (t > .55 && q < inn + .9) || y > 25; v.fillBox(0, y, z, 2, y, z, e ? LINE : ray(Math.floor((q / (out + 1)) * 7) % 2, pale && y > 7)); } return v.build({ ...N, pivot: [1, 2, 21] }); })();
const paddle = (len, wd, pale, s) => { const v = createVolume(len, len + 4, 3); for (let x = 0; x < len; x++) for (let y = 0; y < len + 4; y++) { const t = x / len, m = 3 + t * len * .62, hw = wd * (.45 + .75 * Math.sin(Math.min(1, t * 1.15) * 2.3)), d = Math.abs(y - m); if (d > hw) continue; v.fillBox(s < 0 ? len - 1 - x : x, y, 1, s < 0 ? len - 1 - x : x, y, 1 + (t < .4 ? 1 : 0), d > hw - 1.1 || x > len - 2 ? LINE : ray(Math.floor((y - m + 20) / 1.7) % 2, pale)); } return v.build({ ...N, pivot: [s < 0 ? len - 1 : 0, 3, 1] }); };
export const pectoral = [-1, 1].map(s => paddle(19, 6.5, false, s)), pelvic = [-1, 1].map(s => paddle(12, 4.5, true, s));

export const saddle = (() => { const v = createVolume(17, 11, 6); for (let y = 0; y < 11; y++) for (let x = 0; x < 17; x++) { const z = Math.round(Math.sqrt(Math.max(0, 1 - ((x - 8) / 16.5) ** 2)) * 12.4 - 9); if (z >= 0) for (let k = Math.max(0, z - 1); k <= z; k++) v.set(x, y, k, [[190, 48, 44], [34, 112, 116], [238, 190, 82], [34, 112, 116], [190, 48, 44], [246, 226, 190]][Math.floor(y / 2) % 6]); } return v.build({ ...N, pivot: [8, 5, 0] }); })();

// what the catfish grows when the dancing is good: chunky fish-skinned arms and legs, and a checked pha khao ma round the hips
const limb = (r0, r1, len, pale = 1) => { const w = Math.ceil(r0) * 2 + 1, c = (w - 1) / 2, v = createVolume(w, w, len); for (let z = 0; z < len; z++) { const t = 1 - z / (len - 1), r = (r0 + (r1 - r0) * t) * (z < 2 || z > len - 3 ? .86 : 1); for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) if (Math.hypot(x - c, y - c) <= r) v.set(x, y, z, pale && y < c - r * .35 ? (hash(x, y, z) > .86 ? CREAM2 : CREAM) : Math.sin(z * .9 + x) + hash(x, y, z) > 1.25 ? MOT : BACK); } return v.build({ ...N, pivot: [c, c, len - 2] }); };
export const grown = {
  thigh: limb(5.4, 4.2, 19), shin: limb(4.2, 3.2, 17), upper: limb(4.6, 3.8, 21, 0), fore: limb(3.9, 3.3, 20, 0),
  foot: (() => { const v = createVolume(13, 16, 5); for (let y = 0; y < 16; y++) for (let x = 0; x < 13; x++) { const t = 1 - y / 15, hw = 3.2 + 3.4 * t, d = Math.abs(x - 6); if (d > hw || (y < 3 && x % 4 === 0)) continue; const h = y > 9 ? 4 : y > 4 ? 3 : 2; v.fillBox(x, y, 0, x, y, h - 1, y < 2 ? CREAM : d > hw - 1 ? BACK2 : BACK); } return v.build({ ...N, pivot: [6, 12, 3] }); })(),
  hand: (() => { const v = createVolume(11, 6, 12).fillBox(1, 1, 5, 9, 4, 11, CREAM).fillBox(1, 4, 5, 9, 5, 11, BACK); for (const x of [1, 4, 8]) v.fillBox(x, 1, 0, x + 1, 4, 5, CREAM2); return v.fillBox(0, 1, 6, 0, 4, 9, CREAM2).build({ ...N, pivot: [5, 2, 11] }); })(),
  cloth: (() => { const v = createVolume(31, 29, 18), q = [[190, 48, 44], [246, 226, 190], [34, 112, 116]]; for (let z = 0; z < 18; z++) for (let y = 0; y < 29; y++) for (let x = 0; x < 31; x++) { const d = Math.hypot((x - 15) / 14.4, (y - 14) / 13.2); if (d > 1 || d < .74) continue; const a = Math.floor((Math.atan2(y - 14, x - 15) + 4) * 3.6), b = Math.floor(z / 3); v.set(x, y, z, z > 15 ? q[2] : (a + b) & 1 ? q[0] : b & 1 ? q[1] : [150, 34, 48]); } return v.fillBox(20, 0, 9, 24, 3, 14, q[1]).fillBox(21, 0, 3, 23, 2, 10, q[0]).build({ ...N, pivot: [15, 14, 12] }); })() };

// people: torso, head, arm, leg; joints are the pivots
export function person(coat, trim, hair, skin = [206, 140, 96], pants = [84, 104, 146]) {
  const boot = [92, 50, 36];
  const torso = createVolume(7, 5, 9).fillBox(1, 1, 0, 5, 3, 8, coat).fillBox(0, 0, 0, 6, 4, 2, sh(coat, .86)).fillBox(1, 0, 3, 5, 4, 3, trim).fillBox(3, 0, 4, 3, 0, 8, trim).fillBox(2, 4, 4, 4, 4, 7, sh(trim, .7)).build({ ...N, pivot: [3, 2, 0] });
  const hd = createVolume(6, 6, 7).fillBox(1, 1, 0, 4, 4, 5, skin).fillBox(0, 1, 3, 5, 5, 6, hair).fillBox(1, 0, 4, 4, 0, 5, hair).clear(0, 5, 6).clear(5, 5, 6).fillBox(1, 1, 2, 4, 1, 3, [54, 40, 44]).fillBox(0, 0, 0, 5, 5, 0, trim).build({ ...N, pivot: [2.5, 2.5, 0] });
  const arm = createVolume(2, 2, 8).fillBox(0, 0, 2, 1, 1, 7, sh(coat, .94)).fillBox(0, 0, 0, 1, 1, 1, skin).build({ ...N, pivot: [.5, .5, 7] });
  const leg = createVolume(3, 3, 7).fillBox(0, 0, 0, 2, 2, 6, pants).fillBox(0, 0, 0, 2, 2, 2, boot).build({ ...N, pivot: [1, 1, 6] });
  // jointed limbs for the dance: each hangs down from its pivot
  const P = (w, d, h, py = (d - 1) / 2) => ({ ...N, pivot: [(w - 1) / 2, py, h - 1] }), thigh = createVolume(3, 3, 9).fillBox(0, 0, 0, 2, 2, 8, pants).build(P(3, 3, 9)), shin = createVolume(3, 3, 9).fillBox(0, 0, 4, 2, 2, 8, sh(pants, 1.18)).fillBox(0, 0, 0, 2, 2, 3, boot).build(P(3, 3, 9)), foot = createVolume(3, 6, 2).fillBox(0, 0, 0, 2, 5, 1, boot).fillBox(0, 0, 0, 2, 0, 1, sh(boot, 1.25)).build(P(3, 6, 2, 4));
  const upper = createVolume(2, 2, 7).fillBox(0, 0, 0, 1, 1, 6, sh(coat, .94)).build(P(2, 2, 7)), fore = createVolume(2, 2, 7).fillBox(0, 0, 2, 1, 1, 6, sh(coat, .86)).fillBox(0, 0, 0, 1, 1, 1, skin).build(P(2, 2, 7)), hand = createVolume(4, 2, 4).fillBox(0, 0, 1, 3, 1, 3, skin).fillBox(0, 0, 0, 0, 1, 0, skin).fillBox(2, 0, 0, 3, 1, 0, skin).build(P(4, 2, 4));
  return { torso, head: hd, arm, leg, thigh, shin, foot, upper, fore, hand };
}
export const hero = person([204, 48, 46], [246, 236, 214], [52, 34, 36]);
export const crowd = [person([34, 122, 124], [244, 200, 96], [40, 30, 36], [168, 104, 70]), person([236, 172, 62], [176, 44, 44], [66, 40, 34]), person([232, 218, 190], [36, 104, 110], [34, 26, 32], [146, 88, 62], [120, 60, 48]), person([140, 52, 84], [240, 210, 140], [88, 52, 36])];

function rock(rad, h, seed, low) {
  const w = Math.ceil(rad * 2) + 5, c = (w - 1) / 2, v = createVolume(w, w, h), bands = low ? [[214, 116, 104], [178, 82, 92], [236, 148, 116]] : [[104, 34, 70], [134, 44, 72], [82, 26, 62], [158, 56, 68]];
  for (let z = 0; z < h; z++) {
    const t = z / h, r0 = low ? rad * Math.sqrt(1 - t * t * .75) : rad * (1 - .32 * t + .1 * Math.sin(z * .55 + seed)), q = bands[Math.floor((z + seed * 3 + (seed % 2)) / 3) % bands.length];
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
      const a = Math.atan2(y - c, x - c), r = r0 * (1 + .13 * Math.sin(a * 3 + seed) + .09 * Math.sin(a * 5 + seed * 2 + z * .12)); if (Math.hypot(x - c, y - c) > r) continue;
      v.set(x, y, z, z > h - 3 ? (low ? [255, 226, 170] : [250, 138, 66]) : hash(x, y, z + seed) > .9 ? sh(q, .8) : q);
    }
  }
  return v.build(N);
}
export const rocks = [rock(11, 34, 1), rock(15, 26, 2), rock(9, 44, 5), rock(18, 38, 7)].map((v, i) => ({ v, r: [11, 15, 9, 18][i], low: 0 }));
export const lows = [rock(12, 8, 3, 1), rock(16, 9, 4, 1)].map((v, i) => ({ v, r: [12, 16][i], low: 1 }));

function rib(flip) { // a curved bone, one half of a gate, with a pennant
  const w = 26, h = 52, v = createVolume(w, 7, h);
  for (let z = 0; z < h; z++) { const t = z / h, x = 5 + 17 * t * t * t, r = 3.1 - 1.9 * t; for (let y = 0; y < 7; y++) for (let k = 0; k < w; k++) if (Math.hypot(k - x, y - 3) <= r) v.set(flip ? w - 1 - k : k, y, z, z % 13 < 1 ? [206, 168, 128] : [246, 226, 190]); }
  for (let z = 25; z < 40; z++) for (let k = 0; k < 9 - (40 - z) * .45; k++) { const x = 5 + 17 * (z / h) ** 3 - 3 - k; v.set(flip ? w - 1 - x : x, 3, z, z > 35 ? [238, 190, 82] : z > 31 ? [34, 122, 124] : [204, 48, 46]); }
  return v.build({ ...N, pivot: [flip ? w - 6 : 5, 3, 0] });
}
export const ribs = [rib(false), rib(true)];

export const speaker = (() => { const v = createVolume(18, 11, 46); for (const [z, h] of [[0, 17], [17, 16], [33, 13]]) { v.fillBox(0, 0, z, 17, 10, z + h - 1, z === 17 ? [30, 92, 100] : [38, 54, 70]).fillBox(0, 0, z, 17, 10, z, [24, 34, 46]); const r = h * .4, cz = z + h / 2; for (let x = 0; x < 18; x++) for (let k = 0; k < h; k++) { const d = Math.hypot(x - 8.5, z + k - cz); if (d < r) v.set(x, 10, z + k, d < r * .35 ? [246, 206, 104] : d < r * .8 ? [24, 24, 34] : [204, 84, 54]); } } return v.build(N); })();
export const pole = createVolume(3, 3, 44).fillBox(1, 1, 0, 1, 1, 43, [96, 54, 44]).fillBox(0, 0, 41, 2, 2, 43, [246, 206, 104]).build(N);
export const palm = (() => {
  const v = createVolume(41, 41, 40), c = 20; for (let z = 0; z < 30; z++) { const x = c - 6 + 6 * Math.sin(z / 30 * 1.57); v.fillBox(x - 1, c - 1, z, x + 1, c + 1, z, z % 4 ? [134, 82, 54] : [104, 60, 46]); }
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + .3; for (let d = 0; d < 19; d += .5) { const z = 31 + 5 * Math.sin(d / 19 * 2.6) - d * d * .022, x = c + Math.cos(a) * d, y = c + Math.sin(a) * d, s = 2.4 * Math.sin((d + 2) / 21 * 3.1); for (let k = -s; k <= s; k += .7) v.set(x - Math.sin(a) * k, y + Math.cos(a) * k, z - Math.abs(k) * .5, i % 2 ? [58, 142, 104] : [40, 116, 100]); } }
  return v.fillSphere(c, c - 2, 29, 2, [196, 96, 50]).fillSphere(c + 3, c + 1, 29, 2, [214, 120, 58]).build(N);
})();
export const hut = (() => { const v = createVolume(32, 32, 24); for (let z = 0; z < 24; z++) { const r = z < 9 ? 14.5 : 14.5 * Math.sqrt(Math.max(0, 1 - ((z - 9) / 15) ** 2)); for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (Math.hypot(x - 15.5, y - 15.5) <= r) v.set(x, y, z, z > 7 && z < 10 ? [34, 122, 124] : z % 5 ? [246, 226, 190] : [226, 200, 164]); } return v.fillBox(12, 26, 0, 19, 31, 8, [92, 44, 44]).fillBox(13, 27, 0, 18, 31, 7, [250, 190, 84], 0, true).build(N); })();
export const plant = (() => { const v = createVolume(9, 9, 8); for (let i = 0; i < 9; i++) { const a = i * .7; for (let z = 0; z < 5 + i % 3; z++) v.set(4 + Math.cos(a) * z * .55, 4 + Math.sin(a) * z * .55, z, i % 2 ? [48, 128, 112] : [92, 158, 118]); } return v.build(N); })();
export const skull = createVolume(9, 11, 7).fillBox(1, 3, 0, 7, 9, 5, [246, 226, 190]).fillBox(2, 0, 0, 6, 3, 3, [232, 208, 170]).fillBox(1, 9, 2, 2, 10, 4, [66, 30, 38]).fillBox(6, 9, 2, 7, 10, 4, [66, 30, 38]).build(N);

// a tung: the long temple banner of the north-east, on a leaning pole; two colourings
export const tung = [[[200, 54, 47], [255, 212, 94]], [[31, 106, 116], [255, 244, 220]]].map(([a, b]) => { const v = createVolume(9, 3, 30); v.fillBox(1, 1, 0, 1, 1, 29, [74, 44, 40]); v.fillBox(1, 1, 28, 7, 1, 28, [74, 44, 40]); for (let z = 10; z < 28; z++) v.fillBox(4, 1, z, 7, 1, z, z % 6 < 2 ? b : a); v.fillBox(5, 1, 7, 6, 1, 9, b); return v.build(N); });

// ---- creatures from Isan legend ----
export const ghosts = [[[206, 52, 62], [246, 196, 70], [40, 132, 140]], [[88, 60, 150], [246, 132, 60], [70, 168, 110]], [[34, 122, 150], [240, 90, 110], [250, 214, 110]]].map((q, n) => { // Phi Ta Khon: patchwork robe, long-nosed painted mask, steamer-basket horns
  const v = createVolume(19, 15, 44), c = 9; for (let z = 0; z < 22; z++) { const r = 6.6 - z * .09 + (z < 3 ? 1 : 0); for (let y = 0; y < 15; y++) for (let x = 0; x < 19; x++) if (Math.hypot(x - c, (y - 7) * 1.15) <= r) v.set(x, y, z, z < 2 ? [58, 30, 60] : q[(Math.floor(z / 4) + Math.floor((x + (z % 8 > 3 ? 2 : 0)) / 4) + n) % 3]); }
  for (const s of [-1, 1]) v.fillBox(c + s * 7 - 1, 5, 9, c + s * 7 + 1, 8, 18, q[1]).fillBox(c + s * 7 - 1, 4, 7, c + s * 7 + 1, 7, 9, [240, 200, 150]);
  const F = [250, 236, 206]; for (let z = 19; z < 34; z++) { const t = (z - 19) / 14, w = 5.6 * Math.sqrt(Math.max(0, 1 - ((t - .5) * 1.7) ** 2)); v.fillBox(Math.round(c - w), 3, z, Math.round(c + w), 7, z, F); }
  v.fillBox(5, 2, 21, 13, 2, 23, [150, 24, 40]); for (let x = 5; x < 14; x += 2) v.set(x, 1, 23, F).set(x, 1, 21, F); for (const s of [-1, 1]) v.fillBox(c + s * 3 - 1, 2, 27, c + s * 3 + 1, 2, 29, [30, 16, 40]).set(c + s * 3, 1, 28, [255, 214, 90]).fillBox(c + s * 3 - 1, 2, 30, c + s * 3 + 1, 2, 30, [206, 52, 62]); for (let i = 0; i < 5; i++) v.fillBox(c - (i < 3 ? 1 : 0), 2 - Math.min(2, i), 27 - i, c + (i < 3 ? 1 : 0), 3, 27 - i, [206, 52, 62]); v.fillBox(c - 1, 0, 23, c + 1, 1, 25, [206, 52, 62]);
  for (let z = 32; z < 44; z++) { const w = 2.5 + (z - 32) * .48; for (let x = 0; x < 19; x++) for (let y = 3; y < 9; y++) if (Math.abs(x - c) <= w && (z < 36 || Math.abs(x - c) > w - 2.6)) v.set(x, y, z, z % 4 === 0 ? q[0] : (x + z) & 1 ? [226, 180, 104] : [190, 140, 80]); }
  return v.build({ ...N, pivot: [c, 7, 0] });
});
export const toad = (() => { // Phaya Khan Khak, the Toad King
  const w = 38, l = 36, h = 30, c = 18.5, v = createVolume(w, l, h), G1 = [122, 136, 58], G2 = [88, 104, 50], Y = [246, 200, 84];
  for (let z = 0; z < 22; z++) for (let y = 0; y < l; y++) for (let x = 0; x < w; x++) { const dx = (x - c) / 14, dy = (y - 18) / 16.5, dz = (z - 9) / (z > 9 ? 11 - (y > 22 ? 3 : 0) : 9.5); if (dx * dx + dy * dy + dz * dz > 1) continue; v.set(x, y, z, z < 6 ? [240, 214, 150] : y < 8 && z > 6 && z < 9 ? [120, 34, 50] : hash(x >> 1, y >> 1, z >> 1) > .84 ? [170, 160, 74] : hash(x >> 1, y >> 1, z) > .7 ? G2 : G1); }
  for (const s of [-1, 1]) { for (let z = 14; z < 24; z++) for (let y = 4; y < 14; y++) for (let x = 0; x < w; x++) { const a = x - (c + s * 8), b = y - 9, d = Math.hypot(a, b, z - 18.5); if (d < 4.8) v.set(x, y, z, b < -2.6 && Math.abs(a) < 2 ? [30, 18, 40] : b < -1.2 ? Y : G2); } const X = c + s * 15; v.fillBox(Math.round(X - 3), 20, 0, Math.round(X + 3), 33, 9, G2).fillBox(Math.round(X - 3), 15, 0, Math.round(X + 3), 20, 2, G1).fillBox(Math.round(c + s * 12 - 2), 5, 0, Math.round(c + s * 12 + 2), 9, 8, G2); }
  for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, x = Math.round(c + Math.cos(a) * 5), y = Math.round(16 + Math.sin(a) * 5); v.fillBox(x, y, 18, x, y, i % 4 < 2 ? 27 : 23, i % 8 === 0 ? [206, 52, 62] : Y); }
  return v.build({ ...N, pivot: [c, 18, 0] });
})();
export const rocket = (() => { const v = createVolume(9, 9, 58), c = 4; for (let z = 0; z < 58; z++) { const r = z < 22 ? 1 : z > 50 ? 3.6 * (58 - z) / 8 : 3.7; for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) if (Math.hypot(x - c, y - c) <= r) v.set(x, y, z, z < 22 ? [150, 92, 60] : z > 50 ? [206, 52, 62] : z % 9 < 2 ? [255, 226, 130] : (Math.floor(z / 9) & 1) ? [206, 52, 62] : [246, 184, 60]); } return v.build({ ...N, pivot: [c, c, 57] }); })(); // bang fai, nose at the top
const SC = [[24, 132, 104], [44, 168, 116], [16, 96, 92]];
export const naga = [...Array(3)].map((_, n) => { const v = createVolume(21, 11, 32), c = 10; for (let y = 0; y < 11; y++) { for (let z = 0; z < 22; z++) for (let x = 0; x < 21; x++) { const d = Math.hypot(x - c, z - 10); if (d > 9.6) continue; v.set(x, y, z, z < 6 ? (y % 4 < 1 ? [206, 140, 60] : [250, 206, 96]) : SC[(Math.floor((x + (y >> 2) * 2) / 3) + (y >> 2) + n) % 3]); } const t = 6 + 4 * Math.abs(Math.sin((y + n * 11) * .42)); for (let z = 19; z < 19 + t; z++) v.fillBox(c - 1, y, z, c + 1, y, z, z > 17 + t ? [255, 214, 96] : [214, 54, 62]); } return v.build({ ...N, pivot: [c, 5, 10] }); });
export const nagaHead = (() => { // jaws, gold beard and a flame crest
  const w = 27, l = 44, h = 50, c = 13, v = createVolume(w, l, h), Y = [255, 206, 84], RD = [214, 54, 62]; for (let y = 6; y < l; y++) { const t = Math.min(1, (y - 6) / 20), r = 5.4 + 5.8 * t; for (let z = 0; z < 32; z++) for (let x = 0; x < w; x++) { const dx = (x - c) / r, dz = (z - 14) / (r * .95); if (dx * dx + dz * dz > 1) continue; if (y < 24 && z >= 11 && z <= 13) { if (y < 9 || Math.abs(dx) > .8) continue; v.set(x, y, z, [130, 24, 48]); continue; } v.set(x, y, z, z < 11 ? Y : SC[(Math.floor(x / 3) + (y >> 2)) % 3]); } }
  for (const s of [-1, 1]) { v.fillBox(c + s * 4 - 1, 7, 9, c + s * 4, 8, 14, [255, 250, 230]); v.fillBox(c + s * 8 - 1, 20, 18, c + s * 8 + 1, 24, 22, [255, 250, 230]).fillBox(c + s * 9, 20, 19, c + s * 9, 22, 21, [40, 16, 40]); for (let i = 0; i < 13; i++) v.fillBox(c + s * 10 - 1, 26 + i, 14 + Math.floor(i * .8), c + s * 11, 28 + i, 20 + Math.floor(i * .8), i % 3 ? Y : RD); }
  for (let i = 0; i < 26; i++) { const H = 24 * Math.sin(Math.min(1, i / 15) * 1.57) * (i > 15 ? 1 - (i - 15) / 13 : 1); for (let z = 0; z < H; z++) v.fillBox(c - 1, Math.min(l - 1, 12 + i + Math.floor(z * .25)), 23 + z, c + 1, Math.min(l - 1, 12 + i + Math.floor(z * .25)), 23 + z, z > H - 3 ? RD : (i + (z >> 1)) % 5 === 0 ? [240, 150, 50] : Y); }
  return v.build({ ...N, pivot: [c, 36, 14] });
})();

// ---- the cave, and Phi Pop ----
export const beam = (() => { // a low lintel of rock with roots and teeth hanging from it; it clears a buried fish, not a rider
  const w = 188, v = createVolume(w, 11, 30); for (let x = 0; x < w; x++) { const lo = 9 + 3 * Math.sin(x * .13) + 2 * Math.sin(x * .41), hi = 22 + 4 * Math.sin(x * .07 + 1) + 2 * Math.sin(x * .3), drop = hash(x >> 2, 4) > .6 ? 6 * hash(x >> 2, 9) : 0; for (let y = 0; y < 11; y++) for (let z = Math.round(lo - (y > 2 && y < 8 ? drop : 0)); z < hi; z++) v.set(x, y, z, z > hi - 2.2 ? [126, 214, 186] : z < lo ? [150, 112, 92] : hash(x >> 2, z >> 1) > .82 ? [52, 74, 104] : (z >> 2) & 1 ? [84, 112, 136] : [68, 92, 120]); }
  return v.build({ ...N, pivot: [w / 2, 5, 3] });
})();
export const spike = (() => { const w = 19, h = 46, c = 9, v = createVolume(w, w, h); for (let z = 0; z < h; z++) { const r = .6 + 8 * (z / h) ** .8 + .7 * Math.sin(z * .9); for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) if (Math.hypot(x - c, y - c) <= r) v.set(x, y, z, z < 6 ? [206, 244, 220] : (z + (hash(x >> 1, y >> 1) > .6 ? 2 : 0)) % 9 < 2 ? [126, 170, 176] : hash(x, y, z) > .86 ? [74, 104, 128] : [98, 134, 152]); } return v.build({ ...N, pivot: [c, c, 0] }); })();
export const crystals = [[[255, 120, 190], [255, 206, 232], [186, 56, 150]], [[120, 240, 220], [226, 255, 244], [44, 150, 160]]].map((q, n) => { const v = createVolume(23, 15, 24); for (const [x, y, h, a] of [[11, 7, 23, 0], [6, 8, 14, -.35], [16, 6, 16, .35], [9, 11, 9, -.2], [19, 9, 8, .5]]) for (let z = 0; z < h; z++) { const r = z > h - 5 ? (h - z) * .5 : 2.5; for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) if (Math.abs(i) + Math.abs(j) <= r + .5) v.set(Math.round(x + a * z) + i, y + j, z, i < 0 ? q[2] : i + j > 1 ? q[1] : q[0]); } return v.build({ ...N, pivot: [11, 7, 0] }); });
export const pob = (() => { // Phi Pop in an old woman's body: torn sabai, sarong, hair to the waist, long arms and claws. k: size against a person
  const HR = [30, 20, 38], HR2 = [58, 42, 70], SK = [168, 178, 142], SK2 = [132, 144, 116], RD = [190, 40, 48], P = (w, d, h, z) => ({ ...N, pivot: [(w - 1) / 2, (d - 1) / 2, z] });
  const torso = createVolume(11, 7, 14).fillBox(1, 1, 0, 9, 5, 13, SK2).fillBox(1, 1, 0, 9, 5, 8, [228, 214, 190]).fillBox(0, 0, 0, 10, 6, 2, RD); for (let i = 0; i < 12; i++) torso.fillBox(Math.max(0, i - 2), 0, i + 1, Math.min(10, i), 6, i + 2, RD);
  const leg = createVolume(5, 5, 11); for (let z = 0; z < 11; z++) leg.fillBox(0, 0, z, 4, 4, z, z < 2 ? SK : z === 3 || z === 4 ? [240, 190, 80] : z % 3 ? [96, 36, 70] : [60, 26, 56]);
  const arm = createVolume(3, 3, 17).fillBox(0, 0, 4, 2, 2, 16, SK).fillBox(0, 0, 3, 2, 2, 5, SK2); for (const x of [0, 2]) arm.fillBox(x, 0, 0, x, 0, 3, [250, 236, 206]).fillBox(x, 2, 1, x, 2, 3, [250, 236, 206]);
  const head = createVolume(17, 15, 27); for (let z = 0; z < 27; z++) for (let y = 0; y < 15; y++) for (let x = 0; x < 17; x++) { const dx = (x - 8) / (z < 12 ? 6.5 - (12 - z) * .12 + 1.4 * Math.sin(z * .9 + x) * (hash(x, y) > .5 ? 1 : 0) : 7.2), dy = (y - 8) / 6.4, dz = z > 18 ? (z - 18) / 8 : 0; if (dx * dx + dy * dy + dz * dz > 1) continue; if (z < 12 && y < 7 && Math.abs(x - 8) < 5) continue; if (z < 9 && hash(x, y) < z * -.06 + .5) continue; head.set(x, y, z, hash(x, y >> 1) > .7 ? HR2 : HR); }
  head.fillBox(4, 2, 12, 12, 5, 22, SK).fillBox(4, 1, 20, 5, 2, 24, HR).fillBox(11, 1, 19, 12, 2, 24, HR).fillBox(7, 1, 21, 9, 2, 24, HR); for (const s of [-1, 1]) head.fillBox(8 + s * 2.5 - 1, 1, 17, 8 + s * 2.5 + 1, 2, 19, [24, 12, 26]).set(Math.round(8 + s * 2.5), 1, 18, [255, 80, 50]); head.fillBox(5, 1, 12, 11, 2, 15, [120, 14, 34]); for (const x of [5, 7, 9, 11]) head.set(x, 1, 15, [255, 246, 226]).set(x, 1, 12, [255, 246, 226]); head.fillBox(6, 1, 10, 7, 2, 11, RD);
  return { k: 1.5, torso: torso.build(P(11, 7, 14, 0)), leg: leg.build(P(5, 5, 11, 9)), arm: arm.build(P(3, 3, 17, 15)), head: head.build({ ...N, pivot: [8, 8, 11] }) };
})();
export const claw = (() => { // a dead arm reaching up out of the sand
  const v = createVolume(19, 9, 44), SK = [168, 178, 142], SK2 = [118, 130, 108], ball = (x, y, z, r, c) => { for (let k = -2; k <= 2; k++) for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (i * i + j * j + k * k <= r * r) v.set(Math.round(x) + i, Math.round(y) + j, Math.round(z) + k, c); };
  for (let z = 0; z < 27; z++) ball(9 + 1.2 * Math.sin(z * .16), 4, z + 1, z < 20 ? 2.3 : 1.8, z % 7 === 0 ? SK2 : SK); for (let i = -3; i <= 3; i++) ball(9 + i, 4, 28 + (i & 1), 1.8, SK);
  for (const [a, l, w] of [[-4, 8, -.55], [-1.6, 12, -.2], [1.2, 13, .12], [3.8, 10, .45]]) for (let q = 0; q <= l; q++) { const u = q / l, x = 9 + a + w * q * .6, y = 4 - 3 * u * u; ball(x, y, 29 + q * (1 - .15 * u), u > .8 ? .5 : 1, u > .8 ? [250, 236, 206] : q % 4 === 3 ? SK2 : SK); } for (let q = 0; q < 7; q++) ball(4 - q * .5, 3, 26 + q, .9, q > 5 ? [250, 236, 206] : SK);
  return v.build({ ...N, pivot: [9, 4, 0] });
})();
