/*
 * print-stage.js: the live 3D scene on 3d-printing-cleveland.html.
 *
 * Two printers, drawn from scratch: a Bambu Lab X1E and a P1S, each with an AMS on top. The
 * parts are really sliced. Every model is a shape function, cut into layers, traced into
 * outlines and infill, sorted by color, and the nozzle follows that path. It runs as a time
 * lapse that slows down for a color change every few seconds, so the AMS can be seen working. It is an illustration, not a photo or
 * a simulation of print times.
 *
 * This file never touches the page, because it normally runs in a worker (print-worker.js) so
 * that building the scene cannot freeze scrolling. Use it through openStage() in print-open.js,
 * which starts the worker, or runs this on the page where a browser cannot.
 *
 * One unit is 100 mm. three-lite.min.js is a tree-shaken three.js; print/README.md says how
 * to rebuild it.
 */
import * as T from './three-lite.min.js?v=2';
import { wordRaster } from './print-text.js';

const LAYER = 0.038, WIDTH = 0.05, NOZZLE_Y = 2.9, BED = 1.28;
const { sin, cos, abs, max, min, hypot, PI, sqrt } = Math;
const clamp = (v, a = 0, b = 1) => max(a, min(b, v));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// ---------------------------------------------------------------- shapes
// d(x, y, z) is negative inside; c(x, y, z) is the color slot, 0 to 3. y is up.

const ball = (x, y, z, a, b, c, r) => hypot(x - a, y - b, z - c) - r;
const smin = (a, b, k) => { const h = clamp(0.5 + 0.5 * (b - a) / k); return b + (a - b) * h - k * h * (1 - h); };
const rod = (x, y, z, a, b, r1, r2 = r1) => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
  const h = clamp(((x - a[0]) * bx + (y - a[1]) * by + (z - a[2]) * bz) / (bx * bx + by * by + bz * bz));
  return hypot(x - a[0] - bx * h, y - a[1] - by * h, z - a[2] - bz * h) - (r1 + (r2 - r1) * h);
};
const box = (x, y, z, cx, cy, cz, w, h, d, r) => {
  const qx = abs(x - cx) - w + r, qy = abs(y - cy) - h + r, qz = abs(z - cz) - d + r;
  return hypot(max(qx, 0), max(qy, 0), max(qz, 0)) + min(max(qx, qy, qz), 0) - r;
};

const rocketR = (y) => { const t = clamp((y - 0.22) / 1.93); return y < 0.22 ? 0.2 + y * 0.55 : 0.5 * Math.pow(1 - Math.pow(t, 2.3), 0.72) * (0.74 + 0.26 * sin(PI * min(1, t * 1.5 + 0.1))); };
const SPINES = [[1.68, 0.02, 0.13], [1.42, -0.2, 0.15], [1.1, -0.4, 0.16], [0.8, -0.58, 0.15], [0.56, -0.78, 0.12]];

const MODELS = {
  rocket: {
    name: 'Rocket', height: 2.12,
    d(x, y, z) {
      let d = hypot(x, z) - rocketR(y);
      if (y < 0.95) for (let i = 0; i < 4; i++) {
        const a = PI / 4 + i * PI / 2, u = x * cos(a) + z * sin(a), v = -x * sin(a) + z * cos(a);
        const reach = 0.42 + 0.5 * Math.pow(clamp(1 - y / 0.95), 0.7) - (y < 0.12 ? 0.05 : 0);
        d = min(d, max(abs(v) - 0.055, u - reach, -u));
      }
      return min(d, ball(x, y, z, 0, 1.22, 0.4, 0.2));
    },
    c(x, y, z) {
      const w = hypot(x, y - 1.22, z - 0.4);
      if (z > 0.2 && w < 0.17) return 2;
      if (z > 0.15 && w < 0.235) return 3;
      if (hypot(x, z) > rocketR(y) + 0.02) return 1;
      return y < 0.22 ? 3 : y > 1.62 ? 1 : y > 0.62 && y < 0.72 ? 1 : 0;
    },
  },
  dino: {
    name: 'Dinosaur', height: 1.86,
    d(x, y, z) {
      const ax = abs(x);
      let d = smin(ball(x, y * 0.9, z, 0, 0.62, 0, 0.5), ball(x, y, z, 0, 1.4, 0.2, 0.36), 0.32);
      d = smin(d, ball(x, y, z, 0, 1.28, 0.5, 0.23), 0.12);
      d = smin(d, rod(x, y, z, [0, 0.42, -0.35], [0, 0.14, -1.05], 0.27, 0.07), 0.15);
      d = smin(d, rod(ax, y, z, [0.3, 0, 0.12], [0.27, 0.42, 0.02], 0.2, 0.22), 0.06);
      d = smin(d, rod(ax, y, z, [0.4, 0.92, 0.22], [0.42, 0.74, 0.55], 0.09), 0.05);
      for (const s of SPINES) d = min(d, max(ball(x * 1.7, y, z, 0, s[0], s[1], s[2]), ax - 0.09));
      return min(d, ball(ax, y, z, 0.2, 1.56, 0.44, 0.1));
    },
    c(x, y, z) {
      const ax = abs(x);
      if (ball(ax, y, z, 0.22, 1.57, 0.51, 0.06) < 0) return 2;
      if (ball(ax, y, z, 0.2, 1.56, 0.44, 0.115) < 0) return 0;
      for (const s of SPINES) if (ax < 0.1 && ball(x * 1.7, y, z, 0, s[0], s[1], s[2] + 0.02) < 0 && z < s[1] - 0.02 && y > 0.3) return 3;
      return z > 0.26 && y > 0.2 && y < 0.98 && ax < 0.31 - abs(y - 0.6) * 0.25 ? 0 : 2;
    },
  },
  robot: {
    name: 'Robot', height: 2.12,
    d(x, y, z) {
      const ax = abs(x);
      return min(
        box(ax, y, z, 0.27, 0.1, 0.06, 0.2, 0.13, 0.28, 0.06), box(ax, y, z, 0.26, 0.35, 0, 0.11, 0.2, 0.11, 0.04),
        box(x, y, z, 0, 0.86, 0, 0.5, 0.38, 0.34, 0.1), box(x, y, z, 0, 1.27, 0, 0.16, 0.08, 0.16, 0.03), box(x, y, z, 0, 1.56, 0, 0.42, 0.28, 0.33, 0.1),
        rod(ax, y, z, [0.55, 1.05, 0], [0.7, 0.62, 0.12], 0.11), ball(ax, y, z, 0.72, 0.52, 0.16, 0.16),
        rod(x, y, z, [0, 1.8, 0], [0, 1.98, 0], 0.05), ball(x, y, z, 0, 2.02, 0, 0.1),
        ball(ax, y, z, 0.17, 1.6, 0.29, 0.1), box(ax, y, z, 0.44, 1.56, 0, 0.05, 0.12, 0.12, 0.02));
    },
    c(x, y, z) {
      const ax = abs(x);
      if (y > 1.9 || (z > 0.2 && hypot(ax - 0.17, y - 1.6) < 0.115)) return 3;
      if (z > 0.24 && y > 1.33 && y < 1.42 && ax < 0.2) return 1;
      if (z > 0.24 && ax < 0.26 && y > 0.72 && y < 1.02) return y > 0.82 && y < 0.92 && ax < 0.18 ? 3 : 0;
      if (y < 0.24 || ax > 0.6 || (ax > 0.41 && y > 1.4) || y < 0.5) return 1;
      return 2;
    },
  },
  // Downtown Cleveland, left to right: Key Tower, 200 Public Square, Terminal Tower. Only a picture (engineering page).
  skyline: {
    name: 'Cleveland', height: 2.3, fine: true,
    d(x, y, z) {
      // Floors, not solids: each is flat on top, so its last layer still gets filled in.
      const at = (y0, y1, d) => (y < y0 || y > y1 ? 9 : d), b = (cx, cz, w, d, y0, y1) => at(y0, y1, max(abs(x - cx) - w, abs(z - cz) - d)), sq = (cx, cz) => max(abs(x - cx), abs(z - cz)), o = (cx, cz) => hypot(x - cx, z - cz);
      let d = at(0, 0.14, box(x, 0, z, 0, 0, 0, 1.2, 1, 0.46, 0.06));
      const k = -0.66, kz = -0.04; d = min(d, b(k, kz, 0.23, 0.23, 0.1, 1.5), b(k, kz, 0.19, 0.19, 1.4, 1.66), at(1.62, 2.02, sq(k, kz) - 0.19 * clamp((2.02 - y) / 0.36)), at(1.6, 2.28, o(k, kz) - 0.045));
      const p = 0.02, pz = -0.1; d = min(d, b(p, pz, 0.25, 0.2, 0.1, 1.2), b(p + 0.03, pz, 0.2, 0.17, 1.1, 1.36), b(p + 0.06, pz, 0.14, 0.13, 1.3, 1.48));
      const t = 0.68, tz = 0; d = min(d, b(t, tz, 0.4, 0.26, 0.1, 0.46), b(t, tz, 0.17, 0.17, 0.4, 1.12), b(t, tz, 0.135, 0.135, 1.05, 1.32), at(1.25, 1.5, o(t, tz) - 0.11), at(1.48, 1.76, o(t, tz) - 0.03 - 0.1 * clamp((1.76 - y) / 0.27)), at(1.6, 1.98, o(t, tz) - 0.045));
      return min(d, b(-1.02, 0.02, 0.12, 0.2, 0.1, 0.5), b(-0.3, 0.2, 0.12, 0.13, 0.1, 0.42), b(0.32, 0.24, 0.1, 0.12, 0.1, 0.58), b(-0.98, 0.3, 0.13, 0.1, 0.1, 0.3), b(0.02, 0.3, 0.13, 0.08, 0.1, 0.27));
    },
    c(x, y, z) {
      if (y < 0.14) return 3;
      if (x < -0.42 && x > -0.9 && z < 0.2) return y > 1.66 ? 2 : y > 1.48 ? 0 : 1;
      if (abs(x - 0.02) < 0.27 && z < 0.11) return y > 1.2 ? 0 : (y / 0.152) % 1 < 0.5 ? 0 : 3;
      if (x > 0.26 && z < 0.28) return y > 1.24 ? (y > 1.48 ? 1 : 0) : 2;
      return z > 0.05 && x < -0.5 ? 2 : 0;
    },
  },
  gear: {
    name: 'Helical gear', height: 0.8,
    d(x, y, z) {
      const r = hypot(x, z), a = Math.atan2(z, x), twist = abs(y - 0.4) * 1.1;
      const teeth = 0.9 + 0.1 * Math.tanh(2.6 * cos(14 * (a + twist)));
      let d = max(r - teeth, 0.2 - r);
      if (y > 0.5) d = max(d, -max(0.38 - r, r - 0.68));
      for (let i = 0; i < 5; i++) { const t = i * PI * 0.4; d = max(d, 0.115 - hypot(x - cos(t) * 0.53, z - sin(t) * 0.53)); }
      return d;
    },
    c(x, y, z) { const r = hypot(x, z); return r > 0.68 ? 2 : r > 0.38 ? 3 : 1; },
  },
};

// The three material samples: a stiff rook, a tough bracket and a rubber tire.
MODELS.rook = { name: 'Rook', height: 2, c: () => 0, d(x, y, z) {
  const q = hypot(x, z), wide = y < 0.22 ? 0.72 : y < 0.34 ? 0.62 : y < 1.4 ? 0.36 + 0.2 * Math.pow(1 - (y - 0.34) / 1.06, 2) : y < 1.52 ? 0.56 : 0.5;
  let d = q - wide; if (y > 1.62) { d = max(d, 0.3 - q); const a = Math.atan2(z, x); if (y > 1.78) d = max(d, (0.32 - abs(((a / (PI / 3)) % 1 + 1) % 1 - 0.5)) * 0.5); } return d; } };
MODELS.bracket = { name: 'Bracket', height: 1.7, c: () => 0, d(x, y, z) {
  let d = min(box(x, y, z, 0, 0.1, 0.1, 0.75, 0.12, 0.85, 0.04), box(x, y, z, 0, 0.85, -0.68, 0.75, 0.85, 0.12, 0.04));
  for (const q of [-0.6, 0.6]) d = min(d, max(abs(x - q) - 0.07, y - 0.9 + (z + 0.6) * 0.75, -0.6 - z, -y));
  for (const q of [-0.33, 0.33]) d = max(d, 0.13 - hypot(x - q, z - 0.45), z < -0.4 ? 0.14 - hypot(x - q, y - 1.3) : -1); return d; } };
MODELS.tire = { name: 'Tire', height: 0.9, c: () => 0, d(x, y, z) {
  const q = hypot(x, z), a = Math.atan2(z, x), h = abs(y - 0.45); const tread = cos(16 * a + (y > 0.45 ? 1.6 : 0) + h * 5) > 0.45 ? 0.09 : 0;
  return max(q - 1.08 + tread * (h < 0.36 ? 1 : 0.4) + h * h * 0.35, 0.56 - q); } };

// The premium samples: a vented housing, a pipe clamp, a drone frame and a clamping knob.
MODELS.housing = { name: 'Housing', height: 0.86, c: () => 0, d(x, y, z) {
  const ax = abs(x), az = abs(z);
  let d = max(box(x, y, z, 0, 0.5, 0, 1.05, 0.56, 0.72, 0.12), -box(x, y, z, 0, 0.68, 0, 0.95, 0.6, 0.62, 0.06));
  d = min(d, hypot(ax - 0.86, az - 0.53) - 0.13); d = max(d, y > 0.4 ? 0.06 - hypot(ax - 0.86, az - 0.53) : -1);
  for (const q of [-0.48, -0.24, 0, 0.24, 0.48]) d = max(d, -max(abs(x - q) - 0.055, abs(y - 0.46) - 0.2, 0.3 - z));
  return max(d, -y); } };
MODELS.clamp = { name: 'Pipe clamp', height: 0.86, c: () => 0, d(x, y, z) {
  const q = hypot(x, y - 0.12), ax = abs(x);
  let d = min(max(q - 0.74, abs(z) - 0.42), box(x, y, z, 0, 0.09, 0, 1.18, 0.1, 0.42, 0.05));
  for (const k of [-0.3, 0.3]) d = min(d, max(abs(z - k) - 0.05, y - 0.62 + (ax - 0.6) * 1.05, ax - 1.1));
  return max(d, 0.52 - q, 0.11 - hypot(ax - 0.94, z), -y); } };
MODELS.frame = { name: 'Drone frame', height: 0.34, c: () => 0, d(x, y, z) {
  const ax = abs(x), az = abs(z), u = (ax + az) * 0.7071, v = (ax - az) * 0.7071, m = hypot(ax - 0.86, az - 0.86);
  let d = min(box(x, y, z, 0, 0.1, 0, 0.36, 0.12, 0.5, 0.08), max(abs(v) - 0.1, u - 1.12, y - 0.18), m - 0.27);
  d = max(d, 0.13 - m, -max(abs(v) - 0.035, abs(u - 0.78) - 0.16), 0.05 - hypot(ax - 0.24, az - 0.36));
  return max(d, 0.16 - hypot(x, z * 0.7), y > 0.22 ? 0.2 - m : -1, -y); } };
MODELS.knob = { name: 'Clamping knob', height: 1.05, c: () => 0, d(x, y, z) {
  const q = hypot(x, z), a = Math.atan2(z, x);
  const top = q - (0.86 + 0.13 * cos(6 * a)) + 0.5 * Math.pow(clamp((y - 0.75) / 0.3), 2) * 0.4 + 0.3 * clamp((0.5 - y) / 0.15);
  return max(min(y > 0.36 ? top * 0.8 : 1, q - 0.46), y > 0.7 ? 0.3 - q : 0.13 - q); } };

// The worn-out original beside its replacement: the same gear with a bite out of it.
MODELS.worn = { name: 'Worn gear', height: 0.8, c: () => 0, d(x, y, z) { return max(MODELS.gear.d(x, y, z), 0.5 + 0.05 * sin(y * 23 + z * 9) - hypot(x - 0.62, z - 0.85), 0.16 - hypot(x + 0.95, z - 0.2)); } };

/** A word as raised letters on a plate, each letter the next color. The page draws the letters (print-text.js). */
function wordModel({ text, data, w, h, scale, total, up, dn, edges }) {
  const at = (x, z) => { const u = Math.round(x / scale + w / 2), v = Math.round(z / scale + h / 2); return u < 0 || v < 0 || u >= w || v >= h ? 0 : data[v * w + u] / 255; };
  // Standing up, so it reads from the front: a plate, then the letters rising out of it.
  const hw = min(1.2, total * scale / 2 + 0.07), base = 0.12, tall = max((up + dn) * scale, 0.72), inks = [1, 2, 3];
  return {
    name: '\u201c' + text + '\u201d', height: base + tall + LAYER, fine: true, flat: true,
    d(x, y, z) { return y < base ? box(x, 0, z, 0, 0, 0, hw, 9, 0.3, 0.08) : max((0.5 - at(x, (dn - (y - base) / tall * (up + dn)) * scale) - 0.16) * 0.12, abs(z) - 0.15); },
    c(x, y) { if (y < base) return 0; const u = x / scale + w / 2; let i = 0; while (i < edges.length - 1 && u > edges[i]) i++; return inks[i % 3]; },
  };
}

// ---------------------------------------------------------------- slicing

/** Cuts a model into beads in print order: geometry, a time for every bead, and where it is. */
function slice(model, grid) {
  const n = Math.round(grid * (model.fine ? 1.75 : 1)), size = 2.5, st = size / n, half = size / 2;
  const f = new Float32Array((n + 1) * (n + 1));
  const seg = [];                                  // x0, y, z0, x1, z1, color, kind (0 wall, 1 fill, 2 tower)
  const layers = Math.floor(model.height / LAYER), field = (x, z) => {
    const u = clamp((x + half) / st, 0, n - 0.001), v = clamp((z + half) / st, 0, n - 0.001), i = u | 0, j = v | 0, a = u - i, b = v - j, o = j * (n + 1) + i;
    return (f[o] * (1 - a) + f[o + 1] * a) * (1 - b) + (f[o + n + 1] * (1 - a) + f[o + n + 2] * a) * b;
  };
  const per = [];
  for (let l = 0; l < layers; l++) {
    const y = (l + 0.5) * LAYER, out = [[], [], [], []];
    for (let j = 0, o = 0; j <= n; j++) for (let i = 0; i <= n; i++) f[o++] = model.d(i * st - half, y, j * st - half) + WIDTH / 2;
    // Outlines: marching squares, joined end to end so the nozzle runs along them.
    const next = new Map(), pt = (i, j, e) => {
      const o = j * (n + 1) + i, a = f[o], b = f[o + (e ? n + 1 : 1)], t = a / (a - b);
      return e ? [i * st - half, (j + t) * st - half] : [(i + t) * st - half, j * st - half];
    };
    const key = (i, j, e) => (j * (n + 1) + i) * 2 + e;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const o = j * (n + 1) + i, k = (f[o] < 0) | (f[o + 1] < 0) << 1 | (f[o + n + 2] < 0) << 2 | (f[o + n + 1] < 0) << 3;
      if (!k || k === 15) continue;
      const E = [[i, j, 0], [i + 1, j, 1], [i, j + 1, 0], [i, j, 1]];
      const L = { 1: [3, 0], 2: [0, 1], 3: [3, 1], 4: [1, 2], 5: [3, 0, 1, 2], 6: [0, 2], 7: [3, 2], 8: [2, 3], 9: [2, 0], 10: [0, 1, 2, 3], 11: [2, 1], 12: [1, 3], 13: [1, 0], 14: [0, 3] }[k];
      for (let q = 0; q < L.length; q += 2) next.set(key(...E[L[q]]), [E[L[q]], E[L[q + 1]]]);
    }
    while (next.size) {
      let [k, s] = next.entries().next().value, guard = 0;
      while (s && guard++ < 4000) {
        next.delete(k);
        const a = pt(...s[0]), b = pt(...s[1]);
        out[model.c((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2)].push([a[0], a[1], b[0], b[1], 0]);
        k = key(...s[1]); s = next.get(k);
      }
    }
    // Infill: lines across, the other way on every other layer.
    const q = l % 2 ? PI / 4 : -PI / 4, ux = cos(q), uz = sin(q), step = st * 1.2;
    let flip = false;
    for (let v = -half * 1.42; v < half * 1.42; v += WIDTH * 0.96) {
      const runs = []; let from = null, col = 0;
      for (let u = -half * 1.42; u <= half * 1.42; u += step) {
        const x = u * ux - v * uz, z = u * uz + v * ux, inside = abs(x) < half && abs(z) < half && field(x, z) < -WIDTH * 0.7;
        const cc = inside ? model.c(x, y, z) : -1;
        if (from !== null && cc !== col) { if (u - from > step * 1.1) runs.push([from, u - step * 0.5, col]); from = null; }
        if (inside && from === null) { from = u - step * 0.5; col = cc; }
      }
      if (flip) runs.reverse();
      for (const [a, b, cc] of runs) { const [s, e] = flip ? [b, a] : [a, b]; out[cc].push([s * ux - v * uz, s * uz + v * ux, e * ux - v * uz, e * uz + v * ux, 1]); }
      flip = !flip;
    }
    per.push(out);
  }
  // The purge tower: one square per color per layer, up to the last layer that changes color.
  let top = 0; per.forEach((o, l) => { if (o.filter((x) => x.length).length > 1 || (l && o.findIndex((x) => x.length) !== per[l - 1].findIndex((x) => x.length))) top = l + 1; });
  let last = -1;
  per.forEach((o, l) => {
    const order = [0, 1, 2, 3].filter((k) => o[k].length); const at = order.indexOf(last); if (at > 0) order.unshift(order.splice(at, 1)[0]);
    order.forEach((k, i) => {
      if (l < top && !model.flat) for (let r = 0.15 - i * 0.045, m = 0; m < 4 && r > 0; m++) { const P = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]]; seg.push([-1.02 + P[m][0] * r, l, -1.02 + P[m][1] * r, -1.02 + P[m + 1][0] * r, -1.02 + P[m + 1][1] * r, k, 2]); }
      for (const s of o[k]) seg.push([s[0], l, s[1], s[2], s[3], k, s[4]]);
      last = k;
    });
  });

  // Every bead is a six-sided tube with rounded normals, so layer lines catch the light.
  const N = seg.length, pos = new Float32Array(N * 36), nor = new Int8Array(N * 36), slot = new Uint8Array(N), idx = new Uint32Array(N * 36), shelf = [];
  const start = new Float32Array(N), end = new Float32Array(N);
  const RX = [1, 0.62, -0.62, -1, -0.62, 0.62], RY = [0, 1, 1, 0, -1, -1], NX = [1, 0.45, -0.45, -1, -0.45, 0.45], NY = [0, 0.89, 0.89, 0, -0.89, -0.89];
  let t = 0;
  for (let i = 0; i < N; i++) {
    const [x0, l, z0, x1, z1, k, kind] = seg[i], len = hypot(x1 - x0, z1 - z0) || 1e-4, dx = (x1 - x0) / len, dz = (z1 - z0) / len, y = (l + 0.5) * LAYER, e = kind === 1 ? 0 : 0.006;
    for (let m = 0; m < 12; m++) {
      const q = m % 6, far = m > 5, o = (i * 12 + m) * 3, s = RX[q] * WIDTH / 2;
      pos[o] = (far ? x1 + dx * e : x0 - dx * e) - dz * s; pos[o + 1] = y + RY[q] * LAYER / 2; pos[o + 2] = (far ? z1 + dz * e : z0 - dz * e) + dx * s;
      nor[o] = -dz * NX[q] * 127; nor[o + 1] = NY[q] * 127; nor[o + 2] = dx * NX[q] * 127;
    }
    for (let q = 0; q < 6; q++) { const a = i * 12 + q, b = i * 12 + (q + 1) % 6; idx.set([a, a + 6, b, b, a + 6, b + 6], i * 36 + q * 6); }
    slot[i] = k;
    if (kind !== 2) shelf.push(i);
    start[i] = t; t += len / (kind === 1 ? 60 : 16); end[i] = t;
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3, true));
  g.setAttribute('color', new T.BufferAttribute(new Uint8Array(N * 36), 3, true)); g.setIndex(new T.BufferAttribute(idx, 1));
  const g2 = new T.BufferGeometry(); for (const a of ['position', 'normal', 'color']) g2.setAttribute(a, g.getAttribute(a));
  const i2 = new Uint32Array(shelf.length * 36); shelf.forEach((s, j) => i2.set(idx.subarray(s * 36, s * 36 + 36), j * 36)); g2.setIndex(new T.BufferAttribute(i2, 1));
  return { model, g, g2, seg, slot, start, end, total: t, layers };
}

// ---------------------------------------------------------------- the machines

function rounded(w, h, r) {
  const s = new T.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
const slab = (shape, depth, bevel = 0.03) => { const g = new T.ExtrudeGeometry(shape, { depth: depth - bevel * 2, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 10 }); g.translate(0, 0, bevel - depth / 2); return g; };

const sheet = (w, h) => { if (typeof document === 'undefined') return new OffscreenCanvas(w, h); const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
// Copied onto a canvas first: WebGL ignores "flip" for an ImageBitmap, and the name would be upside down.
function label(art) { const c = sheet(art.width, art.height); c.getContext('2d').drawImage(art, 0, 0); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }

function buildPrinter(look) {
  const root = new T.Group(), W = 3.89, D = 3.89, H = 4.5;
  const std = (color, roughness = 0.5, metalness = 0, more) => new T.MeshStandardMaterial({ color, roughness, metalness, ...more });
  const shell = std(look.shell, look.metal ? 0.38 : 0.55, look.metal ? 0.75 : 0.05), dark = std(0x15181a, 0.6, 0.2), steel = std(0xc9ced2, 0.25, 1), black = std(0x0b0d0e, 0.35, 0.3);
  const add = (geo, mat, x = 0, y = 0, z = 0, to = root) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; to.add(m); return m; };
  const bx = (w, h, d, mat, x, y, z, to) => add(new T.BoxGeometry(w, h, d), mat, x, y, z, to);

  // Shell: a front frame with a door opening, side and back walls, an open roof frame.
  const front = rounded(W, H, 0.22), door = new T.Path(), dw = 3.2, dh = 3.35, dy = 0.02;
  { const x = -dw / 2, y = -dh / 2 + dy, r = 0.12; door.moveTo(x + r, y); door.lineTo(x + dw - r, y); door.quadraticCurveTo(x + dw, y, x + dw, y + r); door.lineTo(x + dw, y + dh - r); door.quadraticCurveTo(x + dw, y + dh, x + dw - r, y + dh); door.lineTo(x + r, y + dh); door.quadraticCurveTo(x, y + dh, x, y + dh - r); door.lineTo(x, y + r); door.quadraticCurveTo(x, y, x + r, y); }
  front.holes.push(door);
  add(slab(front, 0.2), shell, 0, H / 2, D / 2);
  bx(0.12, H - 0.1, D - 0.1, shell, -W / 2 + 0.06, H / 2, 0); bx(0.12, H - 0.1, D - 0.1, shell, W / 2 - 0.06, H / 2, 0);
  bx(W - 0.1, H - 0.1, 0.1, dark, 0, H / 2, -D / 2 + 0.05); bx(W - 0.1, 0.34, D - 0.1, dark, 0, 0.17, 0);
  for (const s of [-1, 1]) { bx(0.36, 0.16, D - 0.1, shell, s * (W / 2 - 0.18), H - 0.06, 0); bx(W, 0.16, 0.42, shell, 0, H - 0.06, s * (D / 2 - 0.21)); }
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) bx(0.02, 0.07, 1.3, black, s * (W / 2 + 0.002), 1.0 + i * 0.16, -0.6);
  const glass = new T.MeshPhysicalMaterial({ color: 0xbfd4d8, transparent: true, opacity: 0.1, roughness: 0.03, metalness: 0, envMapIntensity: 1.4, depthWrite: false });
  const pane = add(new T.PlaneGeometry(dw + 0.1, dh + 0.1), glass, 0, H / 2 + dy, D / 2 + 0.12); pane.castShadow = pane.receiveShadow = false; pane.renderOrder = 5;
  bx(0.09, 0.62, 0.1, look.metal ? steel : dark, dw / 2 - 0.02, H / 2 + 0.1, D / 2 + 0.17);

  // The screen and the badge.
  const face = new T.MeshBasicMaterial({ map: label(look.badge), transparent: true });
  const sign = add(new T.PlaneGeometry(0.78, 0.29), face, 1.28, H - 0.26, D / 2 + 0.106); sign.castShadow = false;
  const screen = new T.MeshBasicMaterial({ color: 0x35e07a });
  bx(look.metal ? 0.95 : 0.8, 0.3, 0.08, black, -1.25, H - 0.27, D / 2 + 0.1);
  const bar = bx(0.5, 0.05, 0.01, screen, -1.33, H - 0.27, D / 2 + 0.146); bar.geometry.translate(0.25, 0, 0); bar.position.x = -1.6; bar.castShadow = false;

  // Inside: light bars, lead screws, rails, bed.
  const lamp = new T.MeshBasicMaterial({ color: 0xffffff });
  bx(0.05, 0.05, 2.4, lamp, -W / 2 + 0.16, H - 0.42, 0.2).castShadow = false; bx(0.05, 0.05, 2.4, lamp, W / 2 - 0.16, H - 0.42, 0.2).castShadow = false;
  for (const [x, z] of [[-1.55, 0.8], [1.55, 0.8], [0, -1.65]]) add(new T.CylinderGeometry(0.045, 0.045, 3.4, 10), steel, x, 2, z);
  for (const s of [-1, 1]) { const r = add(new T.CylinderGeometry(0.05, 0.05, 3.3, 10), steel, s * 1.62, NOZZLE_Y + 0.38, 0); r.rotation.x = PI / 2; }
  const bed = new T.Group(); root.add(bed);
  add(slab(rounded(2.72, 2.72, 0.12), 0.05, 0.015), std(0xb98a35, 0.42, 0.65), 0, -0.03, 0, bed).rotation.x = -PI / 2;
  bx(2.6, 0.1, 2.6, black, 0, -0.12, 0, bed); bx(3.1, 0.08, 0.3, dark, 0, -0.2, 0.8, bed); bx(0.3, 0.08, 1.2, dark, 0, -0.2, -1.1, bed);
  const beam = new T.Group(); root.add(beam);
  for (const y of [0.32, 0.46]) { const r = add(new T.CylinderGeometry(0.045, 0.045, 3.24, 10), black, 0, NOZZLE_Y + y, 0, beam); r.rotation.z = PI / 2; }
  for (const s of [-1, 1]) bx(0.24, 0.3, 0.34, dark, s * 1.6, NOZZLE_Y + 0.38, 0, beam);
  const head = new T.Group(); root.add(head);
  add(slab(rounded(0.62, 0.72, 0.1), 0.44, 0.04), look.metal ? std(0x24282b, 0.3, 0.6) : std(0x2b2e31, 0.5, 0.1), 0, 0.5, 0.05, head);
  const ring = add(new T.TorusGeometry(0.15, 0.018, 8, 32), new T.MeshBasicMaterial({ color: 0xffffff }), 0, 0.52, 0.28, head); ring.castShadow = false;
  const heat = add(new T.CylinderGeometry(0.02, 0.09, 0.14, 12), std(0xc98f2e, 0.3, 0.9), 0, 0.07, 0, head); heat.rotation.x = 0;
  const hot = add(new T.SphereGeometry(0.03, 10, 8), new T.MeshBasicMaterial({ color: 0xffffff }), 0, 0.012, 0, head); hot.castShadow = false;
  const glow = new T.Sprite(new T.SpriteMaterial({ map: glowMap(), color: 0xffffff, blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.85 })); glow.scale.set(0.55, 0.55, 1); glow.position.y = 0.01; head.add(glow);
  const light = new T.PointLight(0xffffff, 7, 5, 1.6); light.position.set(0, 3.7, 1.3); root.add(light);

  // The AMS: four spools side by side under a clear lid.
  const ams = new T.Group(); ams.position.y = H + 0.02; root.add(ams);
  add(slab(rounded(3.6, 2.7, 0.25), 0.72, 0.05), std(look.ams, 0.5, 0.1), 0, 0.36, -0.1, ams).rotation.x = -PI / 2;
  bx(3.3, 0.2, 0.04, black, 0, 0.34, 1.27, ams);
  const spools = [], lamps = [];
  for (let i = 0; i < 4; i++) {
    const s = new T.Group(); s.position.set(-1.23 + i * 0.82, 1.02, -0.1); ams.add(s);
    const fil = new T.MeshStandardMaterial({ roughness: 0.38 }); fil.bumpScale = 1;
    const roll = add(new T.CylinderGeometry(0.86, 0.86, 0.52, 48), fil, 0, 0, 0, s); roll.rotation.z = PI / 2;
    for (const q of [-1, 1]) {
      const rim = add(new T.CylinderGeometry(0.98, 0.98, 0.04, 48), std(0xdfe3e4, 0.4, 0.05), q * 0.28, 0, 0, s); rim.rotation.z = PI / 2;
      for (let k = 0; k < 6; k++) { const hole = add(new T.CylinderGeometry(0.15, 0.15, 0.05, 16), black, q * 0.284, cos(k * PI / 3) * 0.56, sin(k * PI / 3) * 0.56, s); hole.rotation.z = PI / 2; hole.castShadow = false; }
    }
    for (let k = 0; k < 5; k++) { const wrap = add(new T.TorusGeometry(0.862, 0.012, 5, 48), fil, -0.2 + k * 0.1, 0, 0, s); wrap.rotation.y = PI / 2; wrap.castShadow = false; }
    const mark = bx(0.5, 0.03, 0.14, std(0xffffff, 0.5), 0, 0.868, 0, s); mark.castShadow = false;
    const led = bx(0.6, 0.13, 0.02, new T.MeshBasicMaterial({ color: 0x333333 }), -1.23 + i * 0.82, 0.34, 1.3, ams); led.castShadow = false;
    const halo = new T.Sprite(new T.SpriteMaterial({ map: glowMap(), blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 })); halo.scale.set(2.3, 2.9, 1); halo.position.set(0, 0.1, 0.6); s.add(halo);
    spools.push({ s, fil, halo, on: 0 }); lamps.push(led);
  }
  const lid = new T.Mesh(new T.CylinderGeometry(1.3, 1.3, 3.5, 40, 1, true, -PI / 2, PI), new T.MeshPhysicalMaterial({ color: 0xd8e6ea, transparent: true, opacity: 0.2, roughness: 0.05, side: T.DoubleSide, depthWrite: false, envMapIntensity: 1.6 }));
  lid.rotation.set(0, 0, PI / 2); lid.rotation.order = 'YXZ'; lid.position.set(0, 0.72, -0.1); lid.renderOrder = 6;
  // The half tube has to open downward: x is the axle, so spin about it.
  const lidUp = new T.Group(); lidUp.add(lid); lid.position.set(0, 0, 0); lidUp.position.set(0, 0.72, -0.1); lidUp.scale.y = 1.02; ams.add(lidUp);
  for (const q of [-1, 1]) { const arch = add(new T.TorusGeometry(1.3, 0.045, 8, 40, PI), std(look.ams, 0.5, 0.1), q * 1.75, 0.72, -0.1, ams); arch.rotation.y = PI / 2; }

  // The feed tube, reshaped every frame between the back wall and the print head.
  const TN = 26, TR = 6, tp = new Float32Array((TN + 1) * TR * 3), tn = new Float32Array((TN + 1) * TR * 3), ti = [];
  for (let i = 0; i < TN; i++) for (let k = 0; k < TR; k++) { const a = i * TR + k, b = i * TR + (k + 1) % TR; ti.push(a, a + TR, b, b, a + TR, b + TR); }
  const tg = new T.BufferGeometry(); tg.setAttribute('position', new T.BufferAttribute(tp, 3).setUsage(T.DynamicDrawUsage)); tg.setAttribute('normal', new T.BufferAttribute(tn, 3).setUsage(T.DynamicDrawUsage)); tg.setIndex(ti);
  const tc = new Float32Array((TN + 1) * TR * 3); tg.setAttribute('color', new T.BufferAttribute(tc, 3).setUsage(T.DynamicDrawUsage));
  const tm = new T.MeshStandardMaterial({ roughness: 0.3, vertexColors: true, emissive: 0xffffff, emissiveIntensity: 0.06 }); const tube = new T.Mesh(tg, tm); tube.frustumCulled = false; tube.castShadow = true; root.add(tube);
  const empty = new T.Color(0x59636a), blob = add(new T.SphereGeometry(0.13, 14, 10), new T.MeshStandardMaterial({ roughness: 0.35 })); blob.visible = false;
  /** Fills the tube with a color from the spool end, as far as `fill` (0 to 1). */
  function charge(color, fill) { for (let i = 0; i <= TN; i++) { const c = i / TN <= fill ? color : empty; for (let k = 0; k < TR; k++) c.toArray(tc, (i * TR + k) * 3); } tg.attributes.color.needsUpdate = true; }
  function bend(hx, hz) {
    const A = [0.9, NOZZLE_Y + 0.62, -1.7], C = [hx, NOZZLE_Y + 0.86, hz], B = [A[0] * 0.75 + hx * 0.2, NOZZLE_Y + 1.02, -1.35], E = [hx, NOZZLE_Y + 1.12, hz - 0.25];
    for (let i = 0; i <= TN; i++) {
      const t = i / TN, u = 1 - t, p = [0, 1, 2].map((q) => u * u * u * A[q] + 3 * u * u * t * B[q] + 3 * u * t * t * E[q] + t * t * t * C[q]);
      const v = [0, 1, 2].map((q) => 3 * u * u * (B[q] - A[q]) + 6 * u * t * (E[q] - B[q]) + 3 * t * t * (C[q] - E[q])), m = hypot(...v) || 1; v[0] /= m; v[1] /= m; v[2] /= m;
      const sx = v[2], sz = -v[0], sm = hypot(sx, sz) || 1, S = [sx / sm, 0, sz / sm], U = [v[1] * S[2], v[2] * S[0] - v[0] * S[2], -v[1] * S[0]];
      for (let k = 0; k < TR; k++) { const a = k / TR * 2 * PI, o = (i * TR + k) * 3; for (let q = 0; q < 3; q++) { const nn = S[q] * cos(a) + U[q] * sin(a); tn[o + q] = nn; tp[o + q] = p[q] + nn * 0.055; } }
    }
    tg.attributes.position.needsUpdate = tg.attributes.normal.needsUpdate = true;
  }
  return { root, bed, beam, head, hot, glow, light, spools, lamps, charge, blob, bend, bar, ring, x: 0, z: 0, sw: null, since: 0 };
}
let glowTex; function glowMap() { if (glowTex) return glowTex; const c = sheet(64, 64), g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return (glowTex = new T.CanvasTexture(c)); }

// ---------------------------------------------------------------- the stage

export function createStage(canvas, opt) {
  const small = opt.small, grid = small ? 58 : 76, SECONDS = 15, SWAP = 1.7, EVERY = 3.2;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 0.98; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
  let dpr = min(opt.dpr || 1, small ? 1.5 : 1.75);
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 1, 0.5, 60);
  { const p = new T.PMREMGenerator(renderer), room = new T.RoomEnvironment(); scene.environment = p.fromScene(room, 0.03).texture; scene.environmentIntensity = 0.42; p.dispose(); }
  const key = new T.DirectionalLight(0xfffaf2, 2.5); key.position.set(-5, 11, 9); key.castShadow = true; key.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -8, right: 8, top: 8, bottom: -6, near: 1, far: 30 }); scene.add(key);
  const rimA = new T.PointLight(0xffffff, 55, 18, 1.7), rimB = new T.PointLight(0xffffff, 55, 18, 1.7); rimA.position.set(-6.2, 4, -2.5); rimB.position.set(6.2, 4, -2.5); scene.add(rimA, rimB);
  const floor = new T.Mesh(new T.PlaneGeometry(60, 60), new T.ShadowMaterial({ opacity: 0.5 })); floor.rotation.x = -PI / 2; floor.receiveShadow = true; scene.add(floor);

  const bead = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0, envMapIntensity: 1.1 });
  let colors = [], css = [];
  const cache = new Map(), words = {};
  const paint = (s) => { const a = s.g.getAttribute('color'), A = a.array; for (let i = 0; i < s.slot.length; i++) { const c = colors[s.slot[i]]; for (let v = 0, o = i * 36; v < 12; v++) { A[o++] = c[0]; A[o++] = c[1]; A[o++] = c[2]; } } a.needsUpdate = true; };
  const get = (k) => { if (!cache.has(k)) { const s = slice(k.startsWith('=') ? wordModel(words[k]) : MODELS[k], grid); s.key = k; paint(s); cache.set(k, s); } return cache.get(k); };

  const mk = (look, x, ry) => { const p = buildPrinter(look); p.name = look.name; p.root.position.x = x; p.root.rotation.y = ry; p.view = new T.BufferGeometry(); p.mesh = new T.Mesh(p.view, bead); p.mesh.castShadow = p.mesh.receiveShadow = true; p.mesh.frustumCulled = false; p.bed.add(p.mesh); scene.add(p.root); return p; };
  const P = [
    mk({ name: 'X1E', shell: 0x8b9399, metal: true, badge: opt.badges.X1E, ams: 0x3b4044 }, -2.3, 0.13),
    mk({ name: 'P1S', shell: 0x4b5257, metal: false, badge: opt.badges.P1S, ams: 0x646b70 }, 2.3, -0.13),
  ];

  // Finished parts, on the bench in front.
  const bench = [[-4.1, 3.3, 0.5], [0.4, 3.7, -0.2], [4.75, 2.75, -0.5]].map(([x, z, r]) => { const m = new T.Mesh(undefined, bead); m.position.set(x, 0.002, z); m.rotation.y = r; m.castShadow = m.receiveShadow = true; m.visible = false; scene.add(m); return { m, t: 1, size: x > -1 && x < 1 ? 0.85 : 1 }; });
  let seat = 0;
  const deliver = (s, now) => { const b = bench[seat++ % 3]; b.m.geometry = s.g2; b.m.visible = true; b.key = s.key; b.t = now ? 1 : 0; b.m.scale.setScalar(now ? b.size : 0.001); };

  const queue = ['robot', 'gear', 'rocket', 'dino']; let qi = 0;
  const nextKey = () => { for (let i = 0; i < 4; i++) { const k = queue[qi++ % 4]; if (P.every((p) => !p.job || p.job.key !== k)) return k; } return queue[0]; };
  // Each printer has its own view of the shared beads, so both can print the same part.
  function load(p, k, at = 0) { p.job = get(k); p.t = p.job.total * at; p.i = 0; p.phase = 'print'; p.wait = 0; p.sw = null; p.since = at && p === P[0] ? 1.5 : 0; while (p.i < p.job.slot.length - 1 && p.job.end[p.i] < p.t) p.i++; p.c = p.job.seg[p.i][5]; p.dirty = true; for (const a of ['position', 'normal', 'color']) p.view.setAttribute(a, p.job.g.getAttribute(a)); p.view.setIndex(p.job.g.index); p.mesh.visible = true; p.mesh.scale.setScalar(1); }

  function step(p, dt) {
    const j = p.job, N = j.slot.length;
    if (p.phase === 'done') {
      p.wait += dt;
      const show = j.model.flat ? 3.4 : 1.1;
      if (p.wait > show) { const k = clamp((p.wait - show) / 0.35); p.mesh.scale.setScalar(1 - k * k); if (k === 1) { deliver(j); load(p, nextKey()); } }
    } else if (p.sw) {
      p.sw.t += dt / SWAP; if (p.sw.t >= 1) { p.sw = null; p.since = 0; }
    } else {
      p.since += dt; p.t += dt * j.total / (j.model.flat ? 9 : SECONDS);
      while (p.i < N - 1 && j.end[p.i] < p.t) {
        p.i++;
        const to = j.slot[p.i];
        // Most color changes pass in the time lapse. Every few seconds one is shown in full.
        if (to !== p.c) { const was = p.c; p.c = to; p.dirty = true; if (p.since > (j.model.flat ? 2 : EVERY)) { p.sw = { from: was, to, t: 0 }; p.t = j.start[p.i]; onSwap(p); break; } }
      }
      if (p.t >= j.total) finish(p);
    }
    pose3(p, dt);
  }
  function finish(p) { p.phase = 'done'; p.wait = 0; p.i = p.job.slot.length - 1; p.c = p.job.slot[p.i]; p.sw = null; p.dirty = true; }
  /** Puts the machine where its state says. A dt of Infinity goes straight there. */
  function pose3(p, dt) {
    const j = p.job, N = j.slot.length, done = p.phase === 'done', s = j.seg[p.i], w = p.sw && p.sw.t, away = p.sw && w < 0.9, part = done ? 1 : p.sw ? 0 : clamp((p.t - j.start[p.i]) / (j.end[p.i] - j.start[p.i]));
    p.view.setDrawRange(0, done ? N * 36 : (p.i + (part > 0.5 ? 1 : 0)) * 36);
    const tx = done || away ? 1.12 : s[0] + (s[3] - s[0]) * part, tz = done ? -1.2 : away ? 0.9 : s[2] + (s[4] - s[2]) * part, k = 1 - Math.exp(-dt * (away || done ? 11 : 34));
    p.x += (tx - p.x) * k; p.z += (tz - p.z) * k;
    const by = NOZZLE_Y - (s[1] + 1) * LAYER - (done ? 0.5 : away ? 0.16 : 0); p.bed.position.y += (by - p.bed.position.y) * (1 - Math.exp(-dt * (done ? 3 : 12)));
    p.head.position.set(p.x, NOZZLE_Y, p.z); p.beam.position.z = p.z; p.bend(p.x, p.z);
    // The change itself: the old color pulls back, the next spool lights up, the new color runs down, then a purge.
    const back = p.sw && w < 0.3, live = back ? p.sw.from : p.c, q = css[live], fill = !p.sw ? 1 : back ? 1 - w / 0.3 : clamp((w - 0.38) / 0.32);
    if (p.dirty || p.sw || p.fill !== fill) { p.dirty = false; p.fill = fill; p.tint = p.tint || new T.Color(); p.charge(p.tint.set(q), fill); }
    if (live !== p.live || p.paint !== q) { p.live = live; p.paint = q; for (const m of [p.hot, p.glow, p.ring]) m.material.color.set(q); (p === P[0] ? rimA : rimB).color.set(q); p.lamps.forEach((l, i) => l.material.color.set(i === live ? q : '#262c30')); p.spools.forEach((o, i) => o.halo.material.color.set(css[i])); }
    p.hot.visible = p.glow.visible = fill > 0.95 && !done;
    p.blob.visible = !!p.sw && w > 0.68; if (p.blob.visible) { const g = clamp((w - 0.68) / 0.17), fall = clamp((w - 0.87) / 0.13); p.blob.material.color.set(q); p.blob.scale.setScalar(max(0.01, g)); p.blob.position.set(1.12, NOZZLE_Y - 0.1 - fall * fall * 2.4, 0.9); }
    p.spools.forEach((o, i) => {
      const on = i === live && !done, e = 1 - Math.exp(-dt * 12);
      o.on += ((on ? 1 : 0) - o.on) * e; o.v = (o.v || 0) + ((on ? (p.sw ? (back ? -13 : 13) : 4.5) : 0) - (o.v || 0)) * e; if (dt < 1) o.s.rotation.x += o.v * dt;
      o.s.scale.setScalar(0.88 + 0.12 * o.on); o.fil.color.set(css[i]).multiplyScalar(0.62 + 0.38 * o.on); o.halo.material.opacity = o.on * (p.sw ? 0.6 : 0.16);
    });
    p.swap = !!p.sw; p.layer = s[1] + 1; p.bar.scale.x = max(0.02, p.i / N);
  }

  // ---- camera: the bench, then in to a color change, down to the nozzle, and out again
  const at = (x, y, z = 0) => new T.Vector3(x, y, z);
  const SHOTS = {
    wide: () => ({ at: at(0, 3.05), from: at(-1.4, 5.9, 19.6), hold: 9 }),
    x1e: () => ({ at: at(-2.3, 3.5), from: at(-4.4, 5.1, 10.9), hold: 3 }),
    amsA: () => ({ at: at(-2.3, 4.9), from: at(-3.7, 7.8, 8.6), hold: 3 }),
    done: () => ({ at: at(-2.3, 2.55), from: at(-4, 4.1, 9.4), hold: 3 }),
    p1s: () => ({ at: at(2.3, 3.5), from: at(0.6, 5.1, 10.9), hold: 3 }),
    amsB: () => ({ at: at(2.3, 4.9), from: at(0.9, 7.8, 8.6), hold: 3 }),
    word: () => ({ at: at(-2.4, 2.75, 0.2), from: at(-2.65, 3.6, 8.1), hold: 17 }),
  };
  let turn = 1;
  function onSwap(p) {
    const i = P.indexOf(p); if (opt.still || cur.name === 'word' || (cur.name === 'wide' && shotT < 1.6) || (cur.name !== 'wide' && cur.of !== i)) return;
    if (cur.name === 'wide' && i === turn && P[1 - i].phase === 'print' && shotT < 5) return;    // take turns
    turn = i; go(i ? 'amsB' : 'amsA', true); cur.of = i; cur.follow = p.sw;
  }
  let shotT = 0, from = null, cur = SHOTS[small ? 'x1e' : 'wide'](), clock = 0, px = 0, pz = 0, pw = 0, ph = 0;
  cur.name = small ? 'x1e' : 'wide'; cur.of = small ? 0 : -1;
  const pose = { at: cur.at.clone(), from: cur.from.clone() };
  const go = (name, hard) => { from = hard ? null : { at: pose.at.clone(), from: pose.from.clone() }; cur = SHOTS[name](); cur.name = name; cur.of = name === 'x1e' || name === 'word' ? 0 : name === 'p1s' ? 1 : -1; shotT = 0; };
  let view = opt.view;
  function size() {
    const { w, h } = view; if (!w || !h) return false;
    if (w !== pw || h !== ph) { pw = w; ph = h; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); camera.aspect = w / h; }
    return true;
  }
  function frame(dt) {
    clock += dt; shotT += dt;
    if (cur.follow && cur.follow.t > 0.42) { const i = cur.of; go(i ? 'p1s' : 'x1e'); }           // ride the new color down
    else if (!opt.still && shotT > cur.hold) go('wide', true);
    const k = from ? ease(clamp(shotT / 0.75)) : 1, a = camera.aspect, far = cur.name === 'wide' ? max(1, 1.25 / max(a, 0.62)) * (a < 1 ? 0.82 : 1) : a < 0.95 ? 0.95 / max(a, 0.6) : 1;
    pose.at.copy(from ? from.at : cur.at).lerp(cur.at, k);
    const eye = cur.from.clone().sub(cur.at).multiplyScalar(far).add(cur.at); pose.from.copy(from ? from.from : eye).lerp(eye, k);
    const sway = opt.still ? 0 : sin(clock * 0.35) * 0.35;
    camera.position.set(pose.from.x + sway + px * 0.9, pose.from.y - pz * 0.5, pose.from.z); camera.lookAt(pose.at);
    const sh = view.shift; camera.setViewOffset(pw, ph, sh[0], sh[1], pw, ph);
    for (const b of bench) if (b.m.visible && b.t < 1) { b.t = min(1, b.t + dt * 2.2); const q = b.t; b.m.scale.setScalar(b.size * clamp(q * 1.6) * (1 + 0.18 * sin(q * PI))); }
    for (const p of P) step(p, dt);
    renderer.render(scene, camera);
  }

  // ---- running
  let seen = true, paused = !!opt.still, raf = 0, last = 0, slow = 0, ticks = 0, said = '';
  const loop = (now) => {
    raf = requestAnimationFrame(loop);
    const ms = now - last; last = now; if (!size()) return;
    frame(min(ms, 60) / 1000);
    if (++ticks > 20 && ms < 400) { slow = slow * 0.95 + ms * 0.05; if (slow > 42 && ticks > 80) { ticks = 0; slow = 16; if (dpr > 1) { dpr = max(1, dpr * 0.75); pw = 0; } else if (renderer.shadowMap.enabled) { renderer.shadowMap.enabled = false; bead.needsUpdate = true; scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); } } }
    report();
  };
  function report() {
    const list = P.map((p) => ({ printer: p.name, part: p.job.model.name, layer: p.layer, layers: p.job.layers, slot: p.live, done: p.phase === 'done', swap: p.sw ? [p.sw.from, p.sw.to] : null })), s = JSON.stringify(list);
    if (s !== said) { said = s; opt.onStatus && opt.onStatus(list); }
  }
  const run = () => { const on = seen && !paused; if (on && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); } else if (!on && raf) { cancelAnimationFrame(raf); raf = 0; } };
  const once = () => { if (!raf && size()) { frame(0.0001); report(); } };

  const api = {
    setColors(list) { css = list.slice(); colors = list.map((h) => { const c = new T.Color(h); return [c.r * 255, c.g * 255, c.b * 255]; }); cache.forEach(paint); P.forEach((p) => { p.dirty = true; p.paint = ''; if (p.job) pose3(p, 0); }); if (P[0].job) once(); },
    print(k) {
      const p = P[0], view = k[0] === '=' ? 'word' : 'x1e';
      if (paused) {                                   // no motion: show the finished part, already in shot
        if (p.job.key !== k) { if (p.phase === 'done') deliver(p.job, true); load(p, k); }
        finish(p); pose3(p, Infinity); go(view === 'word' ? view : 'done', true); once(); return;
      }
      if (p.job.key === k && p.phase === 'print') { go(view); return; }
      if (p.phase === 'done') deliver(p.job);
      load(p, k); go(view);
    },
    printWord(art) { const w = art.text; words['=' + w] = art; for (const k of [...cache.keys()]) if (k[0] === '=' && k !== '=' + w && !bench.some((b) => b.key === k) && P.every((p) => p.job.key !== k)) { cache.get(k).g.dispose(); cache.get(k).g2.dispose(); cache.delete(k); delete words[k]; } api.print('=' + w); },
    setPaused(v) { paused = v; run(); },
    setView(v) { view = v; once(); },
    setSeen(v) { seen = v; run(); },
    point(x, y) { px += (x - px) * 0.08; pz += (y - pz) * 0.08; },
    seek(name, seconds) { go(name, true); for (let i = 0; i < seconds * 30; i++) P.forEach((p) => step(p, 1 / 30)); cur.hold = 1e9; cur.follow = null; size(); frame(0.001); report(); },
  };
  api.setColors(opt.colors);
  load(P[0], 'rocket', 0.6); load(P[1], 'dino', opt.still ? 0.8 : 0.45); P.forEach((p) => pose3(p, Infinity));
  size(); frame(0.001); run();
  const rest = ['gear', 'robot']; const idle = globalThis.requestIdleCallback || ((f) => setTimeout(f, 300));
  (function more() { const k = rest.shift(); if (!k) return; idle(() => { deliver(get(k), true); once(); more(); }, { timeout: 1500 }); })();
  return api;
}

/** One part on a clear background, for the pictures on the page. Returns a canvas. */
export function snapshot(key, { colors, progress = 1, w = 900, h = 900, yaw = -0.5, pitch = 0.32, dist = 7.4, aim = null, grid = 110 } = {}) {
  const canvas = document.createElement('canvas'), r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setSize(w, h, false); r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = 1; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(), p = new T.PMREMGenerator(r); scene.environment = p.fromScene(new T.RoomEnvironment(), 0.03).texture; scene.environmentIntensity = 0.5;
  const model = key[0] === '=' ? wordModel(wordRaster(key.slice(1))) : MODELS[key], s = slice(model, grid), a = s.g.getAttribute('color'), cs = colors.map((c) => { const q = new T.Color(c); return [q.r * 255, q.g * 255, q.b * 255]; });
  for (let i = 0; i < s.slot.length; i++) for (let v = 0; v < 12; v++) a.array.set(cs[s.slot[i]], (i * 12 + v) * 3);
  const layer = Math.ceil(s.layers * progress); let n = 0; for (const q of s.seg) if (q[6] !== 2 && q[1] < layer) n++;
  s.g2.setDrawRange(0, n * 36);
  const m = new T.Mesh(s.g2, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.42 })); m.castShadow = m.receiveShadow = true; m.rotation.y = yaw; scene.add(m);
  const key1 = new T.DirectionalLight(0xfffaf2, 2.7); key1.position.set(-4, 7, 6); key1.castShadow = true; key1.shadow.mapSize.set(2048, 2048); key1.shadow.normalBias = 0.02; Object.assign(key1.shadow.camera, { left: -2.5, right: 2.5, top: 2.5, bottom: -2.5 }); scene.add(key1);
  const cam = new T.PerspectiveCamera(20, w / h, 0.5, 40), y = aim == null ? model.height / 2 : aim; cam.position.set(0, y + dist * sin(pitch), dist * cos(pitch)); cam.lookAt(0, y, 0); r.render(scene, cam);
  return canvas;
}
