/*
 * make-board.mjs: lays out and routes the circuit board drawn on engineering-services-cleveland.html.
 *   node assets/pcb/make-board.mjs      writes board-data.js
 * The page never runs this. Units are millimeters, x right, y up, the board centered on 0,0.
 * Routing is a real two-layer grid search (0.25 mm grid, 45 degree corners), so no two nets touch.
 * It is an illustration, not a design anyone should build.
 */
import { writeFileSync } from 'node:fs';
const G = 4, X0 = -52, Y0 = -40, W = 104 * G + 1, H = 76 * G + 1;                // grid cells per mm, origin, size
const F = { core: 0, radio: 1, sense: 2, power: 3, motor: 4, show: 5 };

// ---- the outline: x, y, corner radius
const outline = [
  [-44, -32, 2.5], [-37, -32, 1], [-37, -30.4, .7], [-24.5, -30.4, .7], [-24.5, -32, 1], [-14, -32, 1.4], [-14, -37.5, .8], [2.4, -37.5, .4], [2.4, -33.4, .4], [3.6, -33.4, .4], [3.6, -37.5, .4], [17, -37.5, .8], [17, -32, 1.4],
  [43, -32, 2], [43, -29, 1], [50, -29, 2.5], [50, 2.5, 1.2], [47.8, 4, 1.2], [47.8, 8, 1.2], [50, 9.5, 1.2], [50, 25, 3], [43.5, 32, 3],
  [15.4, 32, 1.2], [15.4, 30.2, .8], [6.6, 30.2, .8], [6.6, 32, 1.2], [-20, 32, 1.4], [-22.5, 28.5, 1.4], [-30, 28.5, 1.4], [-32.5, 32, 1.4], [-46, 32, 4], [-50, 28, 4],
  [-50, 23.4, .8], [-47, 23.4, .8], [-47, .6, .8], [-50, .6, .8], [-50, -26, 4], [-46, -32, 4],
];
const mounts = [[-45.4, 27.4], [45.2, 26.8], [-45.4, -27.4], [45.6, -25.6]];
const slots = [[-17.5, 28.7, -17.5, 20.5, 1], [-17.5, 20.5, -9.2, 20.5, 1], [19.6, -27.2, 35, -27.2, 1.2], [35.6, -22.6, 35.6, -13, 1.2]];

// ---- parts
const parts = [], P = {};
const row = (n, pitch, f) => Array.from({ length: n }, (_, i) => f((i - (n - 1) / 2) * pitch, i));
const two = (d, w, h) => [[-d, 0, w, h], [d, 0, w, h]];
const kinds = {
  mcu: () => [...row(36, .5, (t) => [-10.75, -t, 1.5, .3]), ...row(36, .5, (t) => [t, -10.75, .3, 1.5]), ...row(36, .5, (t) => [10.75, t, 1.5, .3]), ...row(36, .5, (t) => [-t, 10.75, .3, 1.5])],
  radio: () => [...row(12, 1.5, (t) => [t + 2.5, -9, .9, 1.5]), ...row(9, 1.5, (t) => [12.5, t, 1.5, .9]), ...row(12, 1.5, (t) => [-t + 2.5, 9, .9, 1.5])],
  soic: () => [...row(4, 1.25, (t) => [t, -2.75, .5, 1.5]), ...row(4, 1.25, (t) => [-t, 2.75, .5, 1.5])],
  tssop: () => [...row(8, .75, (t) => [t, -2.75, .35, 1.25]), ...row(8, .75, (t) => [-t, 2.75, .35, 1.25])],
  qfn: () => [...row(5, .5, (t) => [-2, -t, .75, .28]), ...row(5, .5, (t) => [t, -2, .28, .75]), ...row(5, .5, (t) => [2, t, .75, .28]), ...row(5, .5, (t) => [-t, 2, .28, .75])],
  lga: () => [...row(4, .75, (t) => [t, -1.25, .4, .6]), ...row(4, .75, (t) => [-t, 1.25, .4, .6])],
  air: () => [...row(3, 1.25, (t) => [-2.25, -t, .8, .6]), ...row(3, 1.25, (t) => [2.25, t, .8, .6])],
  r0402: () => two(.5, .5, .6), r0603: () => two(.75, .7, .9), c0805: () => two(1, .9, 1.4),
  coil: () => two(2.25, 1.6, 4), ecap: () => two(2.5, 2.4, 1.6), diode: () => two(2, 1.4, 1.6), xtal: () => [[-1.25, -1, 1.1, .9], [1.25, -1, 1.1, .9], [1.25, 1, 1.1, .9], [-1.25, 1, 1.1, .9]],
  usb: () => [...row(12, .5, (t) => [4.25, t, 1.2, .3]), [2.5, 4.5, 2, 1.1, 1], [-1.5, 4.5, 2, 1.1, 1], [2.5, -4.5, 2, 1.1, 1], [-1.5, -4.5, 2, 1.1, 1]],
  jst: () => [[-1, 3.5, 1, 2.6], [1, 3.5, 1, 2.6], [-4.25, -2, 1.5, 3], [4.25, -2, 1.5, 3]],
  relay: () => [[-7.5, -5, 2, 2, 1], [-7.5, 5, 2, 2, 1], [5.5, 5, 2.2, 2.2, 1], [5.5, 0, 2.2, 2.2, 1], [5.5, -5, 2.2, 2.2, 1]],
  screw: () => row(4, 5, (t) => [-.5, t, 2.6, 2.6, 1]),
  oled: () => row(7, 2.5, (t) => [t, 9.5, 1.6, 1.6, 1]),
  led: () => [[-1.25, .75, .8, .8], [1.25, .75, .8, .8], [1.25, -.75, .8, .8], [-1.25, -.75, .8, .8]],
  header: () => [...row(5, 2.5, (t) => [-1.25, -t, 1.6, 1.6, 1]), ...row(5, 2.5, (t) => [1.25, -t, 1.6, 1.6, 1])],
  button: () => [[-2.25, 1.25, 1.1, .9], [2.25, 1.25, 1.1, .9], [-2.25, -1.25, 1.1, .9], [2.25, -1.25, 1.1, .9]],
  fingers: () => [...row(12, 1.25, (t) => [t - 6.25, 0, .85, 4.2]), ...row(10, 1.25, (t) => [t + 10, 0, .85, 4.2])],
  tp: () => [[0, 0, 1.1, 1.1]],
};
const body = { mcu: [20, 20], radio: [25, 18], soic: [5, 4], tssop: [6.5, 4.4], qfn: [4, 4], lga: [3, 3], air: [4, 4], coil: [5, 5], ecap: [6.3, 6.3], diode: [4.4, 2.6], xtal: [3.2, 2.5], usb: [7.4, 9], jst: [8, 6], relay: [19, 15], screw: [9, 20], oled: [27, 21], led: [3.5, 3.5], header: [5, 12.5], button: [4, 3.2], r0402: [1, .5], r0603: [1.6, .8], c0805: [2, 1.25] };
function part(ref, kind, x, y, feat = 'core', rot = 0) {
  const c = Math.round(Math.cos(rot * Math.PI / 180)), s = Math.round(Math.sin(rot * Math.PI / 180));
  const pads = kinds[kind]().map(([px, py, w, h, thru]) => ({ x: x + px * c - py * s, y: y + px * s + py * c, w: s ? h : w, h: s ? w : h, thru: !!thru, net: 0 }));
  const p = { ref, kind, x, y, rot, f: F[feat], pads }; parts.push(p); return (P[ref] = p);
}
part('U1', 'mcu', 0, 2);
part('U2', 'radio', -35.5, 12, 'radio');
part('J1', 'usb', -46.5, -11.5, 'power'); part('U3', 'qfn', -34, -11, 'power'); part('L1', 'coil', -33.5, -20, 'power'); part('J2', 'jst', -30.75, -27, 'power'); part('C1', 'ecap', -42.25, -21, 'power', 90);
part('U8', 'soic', -21, -14, 'core'); part('Y1', 'xtal', -17.5, -5.5, 'core', 90);
part('U4', 'lga', -13.25, 25, 'sense'); part('U5', 'lga', -4.75, 25.5, 'sense'); part('U6', 'air', 1.75, 25, 'sense');
part('J5', 'header', 10.75, 22, 'core');
part('DS1', 'oled', 31, 18, 'show'); row(7, 4.25, (t, i) => part('D' + (i + 1), 'led', 31.25 + t, 3, 'show'));
part('U7', 'tssop', 21, -4.5, 'motor'); part('K1', 'relay', 27.5, -17.5, 'motor'); part('J3', 'screw', 44.5, -13.5, 'motor'); part('D8', 'diode', 32, -5, 'motor'); part('C2', 'ecap', 39, 0, 'motor');
P.C2.x = 38.5; P.C2.y = -5; P.C2.pads.forEach((p, i) => { p.x = 38.5 + (i ? 2.5 : -2.5); p.y = -5; });
part('SW1', 'button', -19.5, -27.5); part('SW2', 'button', -19.5, -22.5);
part('J4', 'fingers', 1.5, -35);
// Small parts, in the tidy rows a person would place them in.
let rn = 1, cn = 3; const near = [];
const lay = (n, kind, x, y, dx, dy, feat, to, rot = 0) => { for (let i = 0; i < n; i++) { const r = /^r/.test(kind) && i % 3 !== 2; near.push([part((r ? 'R' : 'C') + (r ? rn++ : cn++), kind, x + dx * i, y + dy * i, feat, rot), to]); } };
lay(3, 'r0402', -13.75, 13, -1.5, 0, 'core', 'U1', 90); lay(3, 'r0402', 13.75, 13.5, 1.5, 0, 'core', 'U1', 90); lay(3, 'r0402', 13.5, -9.75, 1.5, 0, 'core', 'U1', 90); lay(4, 'r0402', -13.5, -10, -1.5, 0, 'core', 'U1', 90);
lay(4, 'r0402', -22, 25.25, 0, -1.5, 'radio', 'U2'); lay(5, 'r0402', -46, -.75, 1.75, 0, 'radio', 'U2', 90);
lay(3, 'r0603', -39.5, -6.25, 2, 0, 'power', 'U3', 90); lay(4, 'r0603', -28.5, -8, 0, -2, 'power', 'U3'); lay(2, 'c0805', -27.5, -18, 0, -3, 'power', 'L1', 90);
lay(3, 'r0402', -13.75, 29.25, 1.75, 0, 'sense', 'U4', 90); lay(3, 'r0402', -6.25, 29, 1.75, 0, 'sense', 'U5', 90); lay(2, 'r0402', 1, 29, 1.75, 0, 'sense', 'U6', 90);
lay(4, 'r0603', 17.5, 8.25, 2.5, 0, 'show', 'DS1', 90); lay(4, 'r0603', 30, 7, 3, 0, 'show', 'DS1');
lay(4, 'r0603', 15.5, -9.5, 2.25, 0, 'motor', 'U7', 90); lay(3, 'r0603', 27, -2, 0, -2, 'motor', 'U7');
lay(3, 'r0402', -21, -19, 1.75, 0, 'core', 'U8', 90);
[[-9, -24], [-6, -26.5], [12, -25.5], [15, -22.5]].forEach(([x, y], i) => part('TP' + (i + 1), 'tp', x, y));

// ---- the grid. top/bot hold the net number of the copper in each cell, -1 where none may go
const top = new Int16Array(W * H), bot = new Int16Array(W * H), slow = new Uint8Array(W * H), lay2 = [top, bot];
const cx = (x) => Math.round((x - X0) * G), cy = (y) => Math.round((y - Y0) * G), id = (i, j) => j * W + i;
const inside = (x, y) => { let c = false; for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) { const [xi, yi] = outline[i], [xj, yj] = outline[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
const seg = (x, y, a, b, c, d) => { const l = (c - a) ** 2 + (d - b) ** 2, t = l ? Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / l)) : 0; return Math.hypot(x - a - t * (c - a), y - b - t * (d - b)); };
const edge = (x, y) => { let m = 99; outline.forEach(([a, b], i) => { const [c, d] = outline[(i + 1) % outline.length]; m = Math.min(m, seg(x, y, a, b, c, d)); }); return m; };
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  const x = X0 + i / G, y = Y0 + j / G;
  if (!inside(x, y) || edge(x, y) < .7 || mounts.some(([a, b]) => Math.hypot(x - a, y - b) < 3.4) || slots.some((s) => seg(x, y, ...s) < 1.1) || (x < -41 && y > 2 && y < 22)) top[id(i, j)] = bot[id(i, j)] = -1;
}
for (const p of parts) if (body[p.kind]) { const s = p.rot % 180 ? 1 : 0, w = body[p.kind][s] / 2, h = body[p.kind][1 - s] / 2; for (let j = cy(p.y - h); j <= cy(p.y + h); j++) for (let i = cx(p.x - w); i <= cx(p.x + w); i++) slow[id(i, j)] = p.kind === 'mcu' ? 9 : 3; }
let nets = 0; const routes = [], vias = [];
for (const p of parts) for (const d of p.pads) {
  d.net = ++nets; d.part = p; const w = Math.max(0, d.w / 2 - .13), h = Math.max(0, d.h / 2 - .13);
  for (let j = Math.ceil((d.y - h - Y0) * G - .01); j <= Math.floor((d.y + h - Y0) * G + .01); j++) for (let i = Math.ceil((d.x - w - X0) * G - .01); i <= Math.floor((d.x + w - X0) * G + .01); i++) { top[id(i, j)] = d.net; if (d.thru) bot[id(i, j)] = d.net; }
}
const same = new Map(), find = (n) => { while (same.has(n)) n = same.get(n); return n; };
const clear = (L, i, j, n, r) => { for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const v = lay2[L][id(i + a, j + b)]; if (v && (v < 0 || find(v) !== n)) return false; } return true; };
const DIR = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];

/** Shortest path from pad a to pad b (or, with no b, to the nearest place a via fits). */
const best = new Float32Array(W * H * 16), from = new Int32Array(W * H * 16), stamp = new Int32Array(W * H * 16); let run = 0;
function route(a, b, wide = 0) {
  if (b) { const x = find(a.net), y = find(b.net); if (x === y) return true; same.set(y, x); }
  const n = find(a.net), gi = b ? cx(b.x) : 0, gj = b ? cy(b.y) : 0, r = 1 + wide; run++;
  const heap = [], push = (f, s) => { let i = heap.length; heap.push([f, s]); while (i) { const q = (i - 1) >> 1; if (heap[q][0] <= f) break; heap[i] = heap[q]; i = q; } heap[i] = [f, s]; };
  const pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= l[0]) break; heap[i] = heap[c]; i = c; } heap[i] = l; } return t; };
  const est = (i, j) => { if (!b) return 0; const p = Math.abs(i - gi), q = Math.abs(j - gj); return Math.max(p, q) + .414 * Math.min(p, q); };
  const set = (s, g, f, h) => { if (stamp[s] === run && best[s] <= g) return; stamp[s] = run; best[s] = g; from[s] = f; push(g + h, s); };
  const si = cx(a.x), sj = cy(a.y); for (let d = 0; d < 8; d++) for (const L of a.thru ? [0, 1] : [0]) set((id(si, sj) * 2 + L) * 8 + d, 0, -1, est(si, sj));
  let end = -1, pops = 0;
  while (heap.length && pops++ < 3e6) {
    const [f, s] = pop(), d = s & 7, L = (s >> 3) & 1, c = s >> 4, i = c % W, j = (c / W) | 0, g = best[s];
    if (f > g + est(i, j) + .01) continue;
    if (b ? i === gi && j === gj && (L === 0 || b.thru) : g > 5 && clear(0, i, j, n, 2) && clear(1, i, j, n, 2)) { end = s; break; }
    for (const t of [0, 1, -1]) { const e = (d + t + 8) & 7, u = i + DIR[e][0], v = j + DIR[e][1]; if (u < 2 || v < 2 || u > W - 3 || v > H - 3 || !clear(L, u, v, n, r)) continue; const k = id(u, v); set((k * 2 + L) * 8 + e, g + (e & 1 ? 1.414 : 1) * (1 + (L ? .15 : slow[k])) + (t ? .7 : 0), s, est(u, v)); }
    if (b && g > 3 && slow[c] < 9 && clear(0, i, j, n, 2) && clear(1, i, j, n, 2)) for (const t of [0, 1, -1]) set((c * 2 + 1 - L) * 8 + ((d + t + 8) & 7), g + 11, s, est(i, j));
  }
  if (end < 0) { if (b) same.delete([...same.entries()].find(([k, v]) => v === n && k === find(k) || false)?.[0]); return false; }
  const pts = []; for (let s = end; s >= 0; s = from[s]) pts.push([(s >> 4) % W, ((s >> 4) / W) | 0, (s >> 3) & 1]); pts.reverse();
  pts.forEach(([i, j, L], q) => {
    for (let u = -wide; u <= wide; u++) for (let v = -wide; v <= wide; v++) if (!lay2[L][id(i + u, j + v)]) lay2[L][id(i + u, j + v)] = n;
    if ((q && pts[q - 1][2] !== L) || (!b && q === pts.length - 1)) { vias.push([i, j, a.part.f || (b && b.part.f) || 0]); for (const M of [0, 1]) for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) if (!lay2[M][id(i + u, j + v)]) lay2[M][id(i + u, j + v)] = n; }
  });
  const out = pts.filter((p, q) => { const o = pts[q - 1], e = pts[q + 1]; return !o || !e || o[2] !== p[2] || e[2] !== p[2] || p[0] - o[0] !== e[0] - p[0] || p[1] - o[1] !== e[1] - p[1]; });
  routes.push({ f: a.part.f || (b && b.part.f) || 0, w: wide, p: out }); a.used = true; if (b) b.used = true; return true;
}

// ---- what connects to what. Each side of the main chip takes its targets in order around the chip.
const jobs = [], U1 = P.U1.pads, pad = (ref, ...n) => n.map((i) => P[ref].pads[i]), all = (ref) => P[ref].pads;
const around = (side, list) => {                                                 // side 0 left, 1 bottom, 2 right, 3 top
  const pins = U1.slice(side * 36, side * 36 + 36), ang = (p) => { const a = Math.atan2(p.y - 2, p.x) - [Math.PI, -Math.PI / 2, 0, Math.PI / 2][side]; return Math.atan2(Math.sin(a), Math.cos(a)); };
  list.sort((a, b) => ang(a) - ang(b)); const step = (pins.length - 1) / (list.length - 1);
  list.forEach((t, i) => jobs.push([pins[Math.round(i * step)], t]));
};
around(0, [...pad('U2', 0, 2, 4, 6, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23), ...pad('Y1', 0, 1), ...pad('U8', 4, 5, 6, 7), ...pad('U3', 11, 12, 13)]);
around(3, [...pad('U4', 0, 1, 2, 3), ...pad('U5', 0, 1, 2, 3), ...pad('U6', 0, 1, 2), ...pad('J5', 0, 1, 2, 3, 4), ...pad('U2', 24, 26)]);
around(2, [...pad('DS1', 0, 1, 2, 3, 4), ...pad('D1', 0, 3), ...pad('U7', 12, 13, 14, 15, 0, 1), ...pad('K1', 1), ...pad('D3', 3), ...pad('D5', 3)]);
around(1, [...all('J4').filter((_, i) => i !== 0 && i !== 21), ...pad('SW2', 1), ...pad('SW1', 1), ...pad('TP1', 0), ...pad('TP4', 0), ...pad('U8', 2, 3)]);
const j = (a, i, b, k, w) => jobs.push([P[a].pads[i], P[b].pads[k], w]);
for (let i = 1; i < 7; i++) j('D' + i, 1, 'D' + (i + 1), 0);
j('J1', 5, 'U3', 3); j('J1', 6, 'U3', 2); j('J1', 2, 'U3', 4); j('J1', 10, 'C1', 1, 1); j('U3', 5, 'L1', 0, 0); j('U3', 7, 'L1', 1, 0); j('L1', 1, 'J2', 1, 1); j('C1', 0, 'J2', 0, 1); j('U8', 0, 'SW2', 0);
j('K1', 2, 'J3', 3, 2); j('K1', 3, 'J3', 2, 2); j('K1', 4, 'J3', 1, 2); j('U7', 7, 'D8', 0); j('D8', 1, 'C2', 0, 1); j('U7', 8, 'D8', 0); j('U7', 5, 'K1', 0);
jobs.sort((a, b) => Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) - Math.hypot(b[0].x - b[1].x, b[0].y - b[1].y));
let miss = 0; for (const [a, b, w] of jobs) if (!route(a, b, w || 0)) { miss++; console.log('no path', a.part.ref, '->', b.part.ref); }
for (const [p, ref] of near) {
  const [a, b] = p.pads, free = P[ref].pads.slice().sort((x, y) => Math.hypot(x.x - a.x, x.y - a.y) - Math.hypot(y.x - a.x, y.y - a.y));
  let ok = false; for (const t of free.slice(0, 5)) if ((ok = route(a, t))) break;
  route(b, null);
}
for (const p of parts) if (!/mcu|fingers|tp/.test(p.kind)) for (const d of p.pads) if (!d.used && !d.thru) route(d, null);
U1.forEach((d, i) => { if (!d.used && i % 2) route(d, null); });
// Stitching vias, wherever a tidy grid has room.
const stitch = []; for (let y = -30; y <= 30; y += 2.5) for (let x = -48; x <= 48; x += 2.5) { const i = cx(x), k = cy(y); if (slow[id(i, k)] < 3 && clear(0, i, k, 0, 3) && clear(1, i, k, 0, 3)) stitch.push([i, k]); }

// ---- prove it: copper of different nets never touches
let bad = 0; const seen = [new Map(), new Map()];
routes.forEach((r, n) => { for (let q = 1; q < r.p.length; q++) { const [a, b, L] = r.p[q - 1], [c, d, M] = r.p[q]; if (L !== M) continue; const s = Math.max(Math.abs(c - a), Math.abs(d - b)); for (let t = 0; t <= s; t++) { const k = id(a + (c - a) * t / s, b + (d - b) * t / s); if (lay2[L][k] <= 0) bad++; const o = seen[L].get(k); if (o !== undefined && find(o) !== find(lay2[L][k])) bad++; seen[L].set(k, lay2[L][k]); } } });
const mm = (i, o) => Math.round((o + i / G) * 100) / 100, r2 = (v) => Math.round(v * 100) / 100;
const data = {
  outline, mounts, slots,
  parts: parts.map((p) => [p.ref, p.kind, r2(p.x), r2(p.y), p.rot, p.f, p.pads.map((d) => [r2(d.x), r2(d.y), r2(d.w), r2(d.h), +d.thru])]),
  routes: routes.map((r) => [r.f, r.w, r.p.map(([i, k, L]) => [mm(i, X0), mm(k, Y0), L])]),
  vias: vias.map(([i, k, f]) => [mm(i, X0), mm(k, Y0), f]), stitch: stitch.map(([i, k]) => [mm(i, X0), mm(k, Y0)]),
};
writeFileSync(new URL('./board-data.js', import.meta.url), '/* Made by make-board.mjs. Do not edit by hand. */\nexport default ' + JSON.stringify(data) + ';\n');
console.log(parts.length + ' parts, ' + routes.length + ' routes, ' + vias.length + ' vias, ' + stitch.length + ' stitching vias, ' + miss + ' not routed, ' + bad + ' touching');
