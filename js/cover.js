// The title screen: a pixel book cover. Dunes are painted back to front with stippled shade, the letters
// stand between them so the next dune hides their feet, and something is following the footprints.
const SKY = [13, 7, 18], RED = [196, 50, 44], ORG = [242, 94, 36], GLD = [226, 163, 72], WHT = [255, 250, 240], BLU = [139, 214, 244], INK = [28, 12, 26], MUD = [122, 82, 52], DRK = [74, 44, 40];
const rnd = (x, y) => { let h = Math.imul(x + 7, 374761393) ^ Math.imul(y + 3, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };

// letters as one line each: white along the line, blue on its inner side
const arc = (cx, cy, rx, ry, a, b) => Array.from({ length: 25 }, (_, i) => { const t = a + (b - a) * i / 24; return [cx + Math.cos(t) * rx, cy + Math.sin(t) * ry]; }), PI = Math.PI;
const flare = t => .3 * t + .7 * Math.sin(t * PI / 2) ** 1.1;
function strokes(ch, w, h, s) {
  if (ch === 'D') return [[[0, h], [0, 0], ...arc(w * .52, h / 2, w * .48, h / 2, -PI / 2, PI / 2), [0, h]]];
  if (ch === 'U') return [[[w, 0], ...arc(w / 2, h * .54, w / 2, h * .46, 0, PI), [0, 0]]];
  if (ch === 'E') return [[[w, h], ...arc(w * .5, h / 2, w * .5, h / 2, PI / 2, PI * 1.5), [w, 0]], [[s * 1.6, h / 2 - s], [w, h / 2 - s]]];
  const fin = k => Array.from({ length: 21 }, (_, i) => { const t = i / 20; return [2 * s - 1 + (w - 2 * s + 1) * t, h / 2 - k * h / 2 * flare(t)]; }); // K: a stem and a forked tail
  return [[[0, h], [0, 0]], fin(1), fin(-1).reverse()];
}
function letter(put, ch, x0, y0, w, h, s) {
  const L = strokes(ch, w, h, s);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let best = 1e9, X = x + .5, Y = y + .5;
    for (const l of L) { if (ch === 'K' && l !== L[0] && (X < 2 * s || Math.abs(Y - h / 2) > h / 2 * flare((X - 2 * s + 1) / (w - 2 * s + 1)) + .5)) continue; let d = 1e9, side = 0, cap = false; for (let i = 0; i + 1 < l.length; i++) { const [ax, ay] = l[i], [bx, by] = l[i + 1], ux = bx - ax, uy = by - ay, t = ((X - ax) * ux + (Y - ay) * uy) / (ux * ux + uy * uy), c = Math.max(0, Math.min(1, t)), e = Math.hypot(X - ax - ux * c, Y - ay - uy * c); if (e < d - 1e-6) { d = e; side = ux * (Y - ay) - uy * (X - ax); cap = i === 0 && t < -.02 || i === l.length - 2 && t > 1.02; } } if (side >= 0 && !cap && d < best) best = d; }
    if (best < 2 * s) put(x0 + x, y0 + y, best < s ? WHT : BLU); }
}

export function cover(cv) {
  const g = cv.getContext('2d'); let W = 0, H = 0, base, img, fish, man, still = 0, gone = -1, last = 0;
  function paint() {
    const px = Math.max(2, Math.round(Math.min(innerWidth, innerHeight * 1.2) / 200) || 2); W = cv.width = Math.ceil(innerWidth / px); H = cv.height = Math.ceil(innerHeight / px); cv.style.width = W * px + 'px'; cv.style.height = H * px + 'px';
    img = g.createImageData(W, H); const d = img.data, put = (x, y, c) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; };
    const tall = W < H * .95, U = tall ? Math.min(W, H * .55) : H; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) put(x, y, SKY);
    const ball = (cx, cy, r) => { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y < r * r) put(cx + x, cy + y, GLD); };
    for (let i = 0; i < W * H / 900; i++) { const x = rnd(i, 1) * W, y = rnd(i, 2) * H * .4; put(x, y, GLD); if (i % 4 === 0) ball(x | 0, y | 0, 2); }
    ball(W * .15 | 0, H * (tall ? .125 : .2) | 0, U * (tall ? .1 : .13) | 0); ball(W * .87 | 0, H * (tall ? .08 : .13) | 0, U * (tall ? .046 : .06) | 0);
    let n = 0; const dune = (c, y, a, p, f = 1, deep = .13) => { const k = ++n, top = []; for (let x = 0; x < W; x++) { const u = x / W * PI * 2 * f * (tall ? .72 : 1.15), t = top[x] = Math.round(H * (y + a * Math.sin(u + p) + a * .35 * Math.sin(u * 1.9 + p * 2.3))); for (let v = Math.max(0, t); v < H; v++) { const q = (v - t) / (H * deep) + .22 * Math.sin(u * 1.3 + p + 1); put(x, v, rnd(x + k * 911, v) < q * q * (3 - 2 * Math.min(1, q)) ? RED : c); } } return top; };
    const word = 'DUKE', at = []; let head;
    if (tall) { const h = Math.round(H * .15), w = Math.round(Math.min(W * .42, h * 1.5)), s = Math.max(4, Math.round(w * .062)), x = Math.round(W * .47 - w / 2), y = i => Math.round(H * (.075 + .172 * i)); for (let i = 0; i < 4; i++) at.push([x, y(i), w, h, s]);
      dune(ORG, .15, .018, 1.2); letter(put, 'D', ...at[0]); dune(GLD, .238, .022, 3.6); dune(ORG, .33, .018, .6); letter(put, 'U', ...at[1]); dune(GLD, .41, .024, 2.9); dune(ORG, .495, .018, 1.4); letter(put, 'K', ...at[2]); dune(GLD, .583, .024, 4.2); dune(ORG, .66, .016, .2); letter(put, 'E', ...at[3]); dune(GLD, .75, .02, 3.1, 1, .1); head = dune(ORG, .835, .012, 1.8, 1, .2);
    } else { const h = Math.round(H * .46), w = Math.round(Math.min(h * .74, W * .17)), s = Math.max(4, Math.round(h * .062)), gap = Math.round(w * .3), x = Math.round((W - w * 4 - gap * 3) / 2), y = Math.round(H * .15); for (let i = 0; i < 4; i++) at.push([x + i * (w + gap), y, w, h, s]);
      dune(ORG, .27, .035, 1.2); dune(GLD, .37, .035, 3.4); letter(put, 'D', ...at[0]); letter(put, 'K', ...at[2]); dune(ORG, .5, .03, .4); letter(put, 'U', ...at[1]); letter(put, 'E', ...at[3]); letter(put, 'D', ...at[0]); letter(put, 'K', ...at[2]); dune(GLD, .615, .035, 2.4, 1.3); dune(ORG, .72, .025, .9, 1.2, .16); head = dune(ORG, .84, .02, 4.4, 1, .2); }
    // the walker stands in the U; the trail runs down to the thing behind
    const [ux, uy, uw, uh] = at[1], mx = Math.round(ux + uw * .5), my = Math.round(uy + uh * (tall ? .66 : .62)), fx = mx, fy = head[Math.min(W - 1, fx)]; man = { x: mx, y: my, k: Math.max(1, Math.round(uh / 60)) }; fish = { x: fx, y: fy + (tall ? 3 : 2), r: Math.round(Math.min(W * .2, H * (tall ? .13 : .19))) };
    const steps = []; for (let y = my + 3, i = 0; y < fy - fish.r * .75; y += 6, i++) steps.push([mx - 2 + (i & 1) * 4, y]); fish.steps = steps; for (const [x, y] of steps) for (let k = 0; k < 3; k++) { put(x, y + k, [122, 30, 40]); put(x + 1, y + k, [122, 30, 40]); }
    // the head: a broad flat dome, mud on top, sinking into the sand in dots
    for (let y = -fish.r; y < fish.r * .5; y++) for (let x = -fish.r * 1.5 | 0; x <= fish.r * 1.5; x++) { const e = Math.hypot(x / (fish.r * 1.45), Math.min(0, y) / (fish.r * .72)); if (e > 1) continue; const Y = fish.y + y, q = (y + fish.r * .25) / (fish.r * .6) + Math.max(0, Math.abs(x) / (fish.r * 1.45) - .55) * .9; if (rnd(x + 501, y + 77) < q) continue; put(fish.x + x, Y, e > .93 && y < 0 ? DRK : rnd(x + 40 >> 1, y + 90 >> 1) > .78 ? DRK : MUD); }
    base = img.data.slice(); still = 1;
  }
  function draw(t) {
    if (!still) paint(); const d = img.data; d.set(base); const put = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; };
    { const { x, y, k } = man, box = (a, b, w, h, c) => { for (let i = 0; i < w * k; i++) for (let j = 0; j < h * k; j++) put(x + a * k + i, y + b * k + j, c); }; // seen from behind, scarf in the wind
      box(-2, -4, 2, 4, WHT); box(1, -4, 2, 4, BLU); for (let j = 0; j < 10 * k; j++) { const v = j / (10 * k), l = 2.6 * k + v * v * (7 + 1.6 * Math.sin(t * 3.4 - v * 3)) * k, e = 3 * k + v * k; for (let i = -l; i < e; i++) put(x + i, y - 13 * k + j + (i < 0 ? i * -.12 * Math.sin(t * 3.4) : 0), i > k * .5 - v * 4 * k && i < e - k || i < -l * .45 && i > -l * .7 && v > .4 ? BLU : WHT); }
      box(-1, -17, 4, 4, WHT); box(-1, -18, 4, 2, INK); }
    { const { x, y, r } = fish, blink = t % 5.3 < .16, ey = y - r * .34; for (const s of [-1, 1]) { const q = Math.max(2, r * .11); for (let i = -q; i <= q; i++) for (let j = -q; j <= q; j++) { const m = Math.hypot(i, j); if (m > q + .3) continue; put(x + s * r * .62 + i, ey + j, blink ? DRK : m > q - .8 ? INK : Math.hypot(i, j + q * .3) < q * .5 ? INK : [255, 226, 150]); }
        for (const [len, up, o, ph] of [[1.5, .95, .95, 0], [1.25, .2, 1.1, 1.7]]) for (let i = 0; i < r * len; i++) { const u = i / (r * len), X = x + s * (r * o + i * .92), Y = y - r * .12 - r * up * Math.sin(u * 2.1) + Math.sin(t * 1.7 + u * 4 + ph + s) * r * .1 * u; put(X, Y, INK); if (u < .7) put(X, Y + 1, INK); } } }
    if (gone >= 0) { const k = (t - gone) / .7; if (k >= 1) { cv.hidden = true; return false; } for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (rnd(x >> 1, y >> 1) * .6 + (1 - y / H) * .4 < k) d[(y * W + x) * 4 + 3] = 0; }
    g.putImageData(img, 0, 0); return true;
  }
  return { fit() { still = 0; }, leave(t) { if (gone < 0) gone = t; }, draw(t) { if (cv.hidden || gone < 0 && still && t - last < .08) return; last = t; draw(t); }, get on() { return !cv.hidden; } };
}
