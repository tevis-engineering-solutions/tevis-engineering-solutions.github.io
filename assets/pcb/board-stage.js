/*
 * board-stage.js: the 3D circuit board on engineering-services-cleveland.html.
 *
 * Two scenes from one board. "hero" is the board at the top of the page: features switch on and
 * off, the layers come apart, a name goes on the screen. "story" is driven by scrolling: a sketch
 * becomes a circuit, a printed case grows, and the finished device switches on. The layout comes
 * from board-data.js, routed by make-board.mjs. It is an illustration, not a product.
 *
 * Runs in a worker (board-worker.js), so it never touches the page. Use openBoard() in
 * board-open.js. Lengths are millimeters inside the "dev" group, x right, y up the board, z out of it.
 */
import * as T from '../print/three-lite.min.js?v=2';
import DATA from './board-data.js';

const { sin, cos, min, max, abs, PI, hypot, floor, exp, pow } = Math;
const clamp = (v, a = 0, b = 1) => max(a, min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const ramp = (v, a, b) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const out3 = (t) => 1 - pow(1 - t, 3);
export const COLORS = ['#f0b84a', '#12a5ff', '#2fd15a', '#ffd400', '#ff5a47', '#f7f1e4'];   // core, radio, sense, power, motor, display
const sheet = (w, h) => { if (typeof document === 'undefined') return new OffscreenCanvas(w, h); const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/** Any closed outline with rounded corners, onto a canvas or a three.js Shape. */
function rounded(g, pts) {
  const n = pts.length; pts.forEach(([x, y, r = 0], i) => {
    const [ax, ay] = pts[(i + n - 1) % n], [bx, by] = pts[(i + 1) % n], la = hypot(ax - x, ay - y), lb = hypot(bx - x, by - y), q = min(r, la / 2, lb / 2);
    const sx = x + (ax - x) / la * q, sy = y + (ay - y) / la * q; if (i) g.lineTo(sx, sy); else g.moveTo(sx, sy);
    if (q) g.quadraticCurveTo(x, y, x + (bx - x) / lb * q, y + (by - y) / lb * q);
  }); if (g.closePath) g.closePath(); return g;
}
const rect = (w, h, r) => [[-w / 2, -h / 2, r], [w / 2, -h / 2, r], [w / 2, h / 2, r], [-w / 2, h / 2, r]];
const slotPts = ([a, b, c, d, w]) => { const l = hypot(c - a, d - b), u = (c - a) / l * w / 2, v = (d - b) / l * w / 2; return [[a - u - v, b - v + u, w * .6], [c + u - v, d + v + u, w * .6], [c + u + v, d + v - u, w * .6], [a - u + v, b - v - u, w * .6]]; };
const ringPts = (x, y, r) => Array.from({ length: 24 }, (_, i) => [x + r * cos(i * PI / 12), y + r * sin(i * PI / 12)]);

// ---------------------------------------------------------------- the artwork, as textures
const BX = -52, BY = -40, BW = 104, BH = 76;
const chip = (p) => /mcu|soic|tssop|qfn|lga|air|radio|relay|oled|screw|usb|jst|coil|ecap|xtal|button|header/.test(p[1]);
const SIZE = { mcu: [20, 20], radio: [25, 18], soic: [5, 4], tssop: [6.5, 4.4], qfn: [4, 4], lga: [3, 3], air: [4, 4], coil: [5, 5], ecap: [6.3, 6.3], diode: [4.4, 2.6], xtal: [3.2, 2.5], usb: [7.4, 9], jst: [8, 6], relay: [19, 15], screw: [9, 20], oled: [27, 21], led: [3.5, 3.5], header: [5, 12.5], button: [4, 3.2], r0402: [1, .5], r0603: [1.6, .8], c0805: [2, 1.25] };

function art(S) {
  const make = (bg) => { const c = sheet(BW * S, BH * S), g = c.getContext('2d'); if (bg) { g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); } g.setTransform(S, 0, 0, -S, -BX * S, (BY + BH) * S); g.lineCap = g.lineJoin = 'round'; return g; };
  const lines = (g, L, color, extra, scale = 1) => { g.strokeStyle = color; for (const [, w, p] of DATA.routes) { g.lineWidth = (.24 + w * .42) * scale + extra; g.beginPath(); let pen = false; p.forEach(([x, y, l], i) => { if (l !== L) { pen = false; return; } if (pen) g.lineTo(x, y); else { g.moveTo(x, y); pen = true; } if (i === 0 && p.length === 1) g.lineTo(x, y); }); g.stroke(); } };
  const pads = (g, color, grow, thruOnly) => { g.fillStyle = color; for (const p of DATA.parts) for (const [x, y, w, h, t] of p[6]) { if (thruOnly && !t) continue; if (t) { g.beginPath(); g.ellipse(x, y, w / 2 + grow, h / 2 + grow, 0, 0, 7); g.fill(); } else g.fillRect(x - w / 2 - grow, y - h / 2 - grow, w + 2 * grow, h + 2 * grow); } for (const [x, y] of DATA.mounts) { g.beginPath(); g.arc(x, y, 2.7 + grow, 0, 7); g.fill(); } };
  const dots = (g, list, r, color) => { g.fillStyle = color; for (const [x, y] of list) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } };
  const holes = (g, color) => { g.fillStyle = color; for (const p of DATA.parts) for (const [x, y, w, , t] of p[6]) if (t) { g.beginPath(); g.arc(x, y, w * .28, 0, 7); g.fill(); } };
  const antenna = (g, color) => { g.fillStyle = color; g.fillRect(-50, 2, 9.5, 20); };
  const vias = [...DATA.vias, ...DATA.stitch];

  // Solder mask over copper: the pour is a little lighter than bare board, the traces lighter again.
  const col = make('#04281a'); col.fillStyle = '#063a26'; col.fillRect(BX, BY, BW, BH); antenna(col, '#04281a');
  lines(col, 0, '#032315', .5); pads(col, '#032315', .3); lines(col, 0, '#2b8f57', 0);
  dots(col, DATA.stitch, .4, '#0f5f3c'); dots(col, DATA.vias, .42, '#2b8f57'); dots(col, vias, .17, '#021109');
  pads(col, '#e8bd63', 0); holes(col, '#15110a');
  const orm = make('rgb(0,92,0)'); lines(orm, 0, 'rgb(0,74,0)', 0); pads(orm, 'rgb(0,66,255)', 0); holes(orm, 'rgb(0,230,0)');
  const bump = make('#8a8a8a'); antenna(bump, '#5a5a5a'); lines(bump, 0, '#4a4a4a', .5); lines(bump, 0, '#d2d2d2', 0); pads(bump, '#c4c4c4', 0); dots(bump, vias, .4, '#d2d2d2'); dots(bump, vias, .18, '#222'); holes(bump, '#000');

  // White ink: part outlines, pin-one dots, reference numbers.
  const ink = (g, color) => {
    g.strokeStyle = g.fillStyle = color; g.lineWidth = .16;
    const say = (t, x, y, px, turn = 0, align = 'center') => { g.save(); g.translate(x, y); g.rotate(turn); g.scale(1, -1); g.font = '700 ' + px + 'px Arial, sans-serif'; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(t, 0, 0); g.restore(); };
    for (const p of DATA.parts) {
      const [ref, kind, x, y, rot, , pd] = p, s = SIZE[kind]; if (!s) continue; const w = rot % 180 ? s[1] : s[0], h = rot % 180 ? s[0] : s[1];
      if (chip(p)) {
        const a = w / 2 + .35, b = h / 2 + .35, c = min(1.5, a * .5, b * .5); for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.beginPath(); g.moveTo(x + u * (a - c), y + v * b); g.lineTo(x + u * a, y + v * b); g.lineTo(x + u * a, y + v * (b - c)); g.stroke(); }
        g.beginPath(); g.arc(pd[0][0] - (pd[0][2] / 2 + .5), pd[0][1] + pd[0][3] / 2 + .4, .22, 0, 7); g.fill();
        if (!/mcu|radio|relay|oled|screw/.test(kind)) say(ref, x + a + .3, y + b + .7, 1.15, 0, 'left');
      } else if (/^[rc]0/.test(kind)) rot % 180 ? say(ref, x, y + h / 2 + 1.1, .72, PI / 2) : say(ref, x + w / 2 + 1.35, y, .72);
    }
    for (let i = 1; i < 8; i++) say('D' + i, 31.25 + (i - 4) * 4.25, 5.4, .8);
    say('REV D', 37.5, 30.6, 1.3); say('TEVIS ENGINEERING', -8, -30.4 + 1.2, 1.5); say('CLEVELAND, OHIO', -8, -31 - .2, 1.05);
    ['BAT +', '-'].forEach((t, i) => say(t, -33.6 + i * 6, -23.4, .95)); ['M1', 'M2', 'COM', 'NO'].forEach((t, i) => say(t, 38.4, -21 + i * 5, .9));
    g.lineWidth = .3; g.beginPath(); g.moveTo(17.2, -8.6); g.stroke();
  };
  ink(col, '#eef3ea'); ink(orm, 'rgb(0,190,0)');

  // The same board taken apart.
  const mask = make(); mask.fillStyle = 'rgba(8,92,56,.5)'; mask.fillRect(BX, BY, BW, BH); mask.globalCompositeOperation = 'destination-out'; pads(mask, '#000', .1); mask.globalCompositeOperation = 'source-over'; ink(mask, '#ffffff');
  const plane = make('#c98a3c'); plane.globalCompositeOperation = 'destination-out'; dots(plane, DATA.vias, .7, '#000'); pads(plane, '#000', .5, true); antenna(plane, '#000');
  const tops = make(), bots = make(); for (const [g, L] of [[tops, 0], [bots, 1]]) { lines(g, L, '#f0b45c', .1); dots(g, vias, .42, '#f0b45c'); }
  pads(tops, '#ffd78a', 0); pads(bots, '#ffd78a', 0, true); for (const g of [tops, bots]) { g.globalCompositeOperation = 'destination-out'; dots(g, vias, .15, '#000'); holes(g, '#000'); }
  return { col, orm, bump, mask, tops, plane, bots };
}

// ---------------------------------------------------------------- everything that lights up
/** Flat ribbons along paths. d is how far along, so light can travel and lines can draw themselves. */
function ribbons(paths, width, uniforms) {
  const pos = [], info = [], more = [], idx = [];
  for (const { pts, f = 0, dim = [] } of paths) {
    let len = 0; for (let i = 1; i < pts.length; i++) len += hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], (pts[i][2] || 0) - (pts[i - 1][2] || 0));
    let d = 0; const seed = (abs(pts[0][0] * 12.9 + pts[0][1] * 78.2) * 43.7) % 1;
    for (let i = 1; i < pts.length; i++) {
      const [a, b, c = 0] = pts[i - 1], [x, y, z = 0] = pts[i], l = hypot(x - a, y - b, z - c); if (l < .01) continue;
      const flat = hypot(x - a, y - b), u = flat > .01 ? -(y - b) / flat * width / 2 : width / 2, v = flat > .01 ? (x - a) / flat * width / 2 : 0, k = pos.length / 3, e = dim[i] ? .3 : 1;
      pos.push(a + u, b + v, c, a - u, b - v, c, x + u, y + v, z, x - u, y - v, z);
      info.push(d, 1, d, -1, d + l, 1, d + l, -1); for (let q = 0; q < 4; q++) more.push(len, seed, f, e);
      idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); d += l;
    }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('info', new T.BufferAttribute(new Float32Array(info), 2)); g.setAttribute('more', new T.BufferAttribute(new Float32Array(more), 4)); g.setIndex(idx);
  const m = new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
    vertexShader: 'attribute vec2 info; attribute vec4 more; varying vec2 vI; varying vec4 vM; uniform float uWob; void main(){ vI=info; vM=more; vec3 p=position; p.x+=uWob*(sin(p.y*.31+more.y*9.)+.5*sin(p.y*.83)); p.y+=uWob*(sin(p.x*.27+more.y*7.)+.5*sin(p.x*.71)); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }',
    fragmentShader: 'varying vec2 vI; varying vec4 vM; uniform float uT,uLine,uPulse,uDraw,uGain; uniform float uFeat[6]; uniform vec3 uCol[6]; void main(){ int f=int(vM.z+.5); float on=0.; vec3 c=vec3(1.); for(int i=0;i<6;i++) if(i==f){ on=uFeat[i]; c=uCol[i]; } float end=uDraw*1.35-vM.y*.35; if(vI.x>end*vM.x) discard; float side=1.-vI.y*vI.y; float span=vM.x+55.; float head=fract(uT*(13./span)+vM.y)*span; float x=head-vI.x; float p=smoothstep(-.5,.3,x)*exp(-max(x,0.)*.28); float tip=uDraw<.999?exp(-(end*vM.x-vI.x)*.6):0.; float a=(p*uPulse*1.5+uLine+tip*1.2)*on*vM.w*smoothstep(0.,.7,side); gl_FragColor=vec4(mix(c,vec3(1.),p*uPulse*.45+tip*.5)*a*uGain,a); }',
  });
  const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 3; return mesh;
}
const glowArt = () => { const c = sheet(64, 64), g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.22, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); };

// ---------------------------------------------------------------- parts
function buildParts(dev, words) {
  const std = (color, roughness, metalness = 0, more) => new T.MeshStandardMaterial({ color, roughness, metalness, ...more });
  const M = { black: std('#17191a', .62, .1), soft: std('#0e1011', .8), tin: std('#d9dcdc', .28, 1), can: std('#c3c7c7', .33, 1), gold: std('#f0c264', .3, 1), white: std('#eeeae0', .55), blue: std('#1467c8', .38, .05), green: std('#1f9d57', .45), navy: std('#0b2036', .5, .1), coil: std('#3a3d3f', .75, .2), glass: std('#050708', .08, .2) };
  const slab = (w, h, d, r = .2, bev = .08) => { const g = new T.ExtrudeGeometry(rounded(new T.Shape(), rect(w - 2 * bev, h - 2 * bev, r)), { depth: d - 2 * bev, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: 3 }); g.translate(0, 0, bev); return g; };
  const put = (to, geo, mat, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; to.add(m); return m; };
  const many = (to, geo, mat, list) => { const m = new T.InstancedMesh(geo, mat, list.length), q = new T.Matrix4(), r = new T.Matrix4(); list.forEach(([x, y, z, a = 0], i) => { q.makeRotationZ(a); r.makeTranslation(x, y, z); m.setMatrixAt(i, r.multiply(q)); }); m.castShadow = true; m.frustumCulled = false; to.add(m); return m; };
  const post = (r, h, seg = 20) => { const g = new T.CylinderGeometry(r, r, h, seg); g.rotateX(PI / 2); g.translate(0, 0, h / 2); return g; };
  const plate = (w, h, px, draw, more) => { const c = sheet(w * px, h * px), g = c.getContext('2d'); draw(g, c.width, c.height); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: t, transparent: true, roughness: .55, ...more })); m.receiveShadow = true; m.canvas = c; m.tex = t; return m; };
  const mark = (text, w, h, size, color = '#b9c0bb') => plate(w, h, 24, (g, W, H) => { g.fillStyle = color; g.font = '700 ' + size * 24 + 'px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W / 2, H / 2); });
  const leg = (reach, w, top) => { const s = new T.Shape(); s.moveTo(-.3, top); s.lineTo(reach * .3, top); s.lineTo(reach * .55, .12); s.lineTo(reach, .12); s.lineTo(reach, 0); s.lineTo(reach * .48, 0); s.lineTo(reach * .24, top - .14); s.lineTo(-.3, top - .14); const g = new T.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }); g.translate(0, 0, -w / 2); g.rotateX(PI / 2); return g; };
  const both = (n, pitch, y) => Array.from({ length: n * 2 }, (_, i) => { const s = i < n ? -1 : 1; return [((i % n) - (n - 1) / 2) * pitch, s * y, 0, s * PI / 2]; });
  const glow = glowArt(), screens = [], leds = [], names = [];

  const make = {
    mcu(g) {
      const pins = []; for (let s = 0; s < 4; s++) for (let i = 0; i < 36; i++) { const a = s * PI / 2, t = (i - 17.5) * .5; pins.push([10 * cos(a) - t * sin(a), 10 * sin(a) + t * cos(a), 0, a]); }
      many(g, leg(1.5, .24, .85), M.tin, pins); put(g, slab(20, 20, 1.7, .5, .22), M.black, 0, 0, .15);
      const p = plate(18, 18, 28, () => {}, { roughness: .5 }); p.position.z = 1.87; g.add(p); names.push(p);
    },
    radio(g) {
      put(g, slab(25, 18, .8, .3, .02), M.navy, 0, 0, .05);
      const pins = []; for (let i = 0; i < 12; i++) for (const s of [-1, 1]) pins.push([(i - 5.5) * 1.5 + 2.5, s * 8.9, .02]); for (let i = 0; i < 9; i++) pins.push([12.4, (i - 4) * 1.5, .02]); many(g, new T.BoxGeometry(.8, .8, .95).translate(0, 0, .48), M.gold, pins);
      put(g, slab(17, 15.6, 2.3, .6, .25), M.can, 3.2, 0, .8);
      const a = plate(6.4, 17, 16, (c, W, H) => { c.strokeStyle = '#f0c264'; c.lineWidth = 11; c.lineJoin = 'miter'; c.beginPath(); c.moveTo(W, H * .06); c.lineTo(W * .14, H * .06); for (let i = 0; i < 6; i++) { const y = H * (.06 + i * .145), n = H * (.06 + (i + 1) * .145); c.lineTo(W * (i % 2 ? .14 : .14), y); c.lineTo(W * .14, y + (n - y) / 2); c.lineTo(W * .72, y + (n - y) / 2); c.lineTo(W * .72, n); c.lineTo(W * .14, n); } c.stroke(); }, { metalness: .8, roughness: .35 }); a.position.set(-9.1, 0, .87); g.add(a);
      const t = plate(15, 13, 18, (c, W, H) => { c.fillStyle = '#4b5252'; c.textAlign = 'center'; c.font = '800 46px Arial, sans-serif'; c.fillText('TES-RF', W / 2, H * .45); c.font = '600 24px Arial, sans-serif'; c.fillText('2.4 GHz Wi-Fi + BLE', W / 2, H * .65); }); t.position.set(3.2, 0, 3.12); g.add(t);
    },
    soic(g) { many(g, leg(1.4, .4, .9), M.tin, both(4, 1.25, 2)); put(g, slab(5, 4, 1.5, .15, .15), M.black, 0, 0, .15); const m = mark('MEMORY', 4.4, 1.6, .85); m.position.z = 1.67; g.add(m); },
    tssop(g) { many(g, leg(1.2, .26, .7), M.tin, both(8, .75, 2.2)); put(g, slab(6.5, 4.4, 1.1, .15, .12), M.black, 0, 0, .12); put(g, slab(3, 2, .1, .1, .02), M.tin, 0, 0, 1.18); },
    qfn(g) { put(g, slab(4, 4, .9, .12, .06), M.black); put(g, post(.18, .02, 10), M.white, -1.5, 1.5, .9); },
    lga(g) { put(g, slab(3, 3, 1, .15, .1), M.can); put(g, post(.28, .02, 12), M.soft, -.7, .7, 1); },
    air(g) { put(g, slab(4, 4, .8, .1, .04), M.black); put(g, slab(3.4, 3.4, .5, .5, .15), M.gold, 0, 0, .8); many(g, post(.24, .04, 10), M.soft, [[0, 0, 1.3], [.8, 0, 1.3], [-.8, 0, 1.3], [0, .8, 1.3], [0, -.8, 1.3]]); },
    coil(g) { put(g, slab(5, 5, 3.6, .9, .3), M.coil); const m = mark('4R7', 3.6, 1.8, 1.3, '#d8dcd8'); m.position.z = 3.63; g.add(m); },
    ecap(g) { put(g, slab(6.3, 6.3, .7, 1.2, .05), M.soft); const b = put(g, post(3, 5.6, 40), M.tin, 0, 0, .7); b.castShadow = true; const s = plate(5.6, 5.6, 14, (c, W) => { c.beginPath(); c.arc(W / 2, W / 2, W / 2, 0, 7); c.clip(); c.fillStyle = '#d5d9d9'; c.fillRect(0, 0, W, W); c.fillStyle = '#1b1d1e'; c.fillRect(0, 0, W * .26, W); c.font = '700 15px Arial, sans-serif'; c.fillText('220', W * .42, W * .48); c.fillText('16V', W * .42, W * .7); }, { roughness: .4 }); s.position.z = 6.33; g.add(s); },
    diode(g) { put(g, slab(4.4, 2.6, 2, .12, .15), M.black); put(g, new T.BoxGeometry(.5, 2.5, .02), M.white, -1.4, 0, 2.01); put(g, new T.BoxGeometry(5, 1.4, .3), M.tin, 0, 0, .15); },
    xtal(g) { put(g, slab(3.2, 2.5, .5, .2, .02), M.gold); put(g, slab(2.9, 2.2, .45, .35, .12), M.tin, 0, 0, .5); },
    usb(g) { const s = rounded(new T.Shape(), rect(9, 3.2, 1.55)); s.holes.push(rounded(new T.Path(), rect(8.3, 2.5, 1.2).reverse())); const e = new T.ExtrudeGeometry(s, { depth: 7.4, bevelEnabled: false, curveSegments: 8 }); e.rotateX(PI / 2); e.rotateZ(PI / 2); e.translate(-3.7, 0, 1.7); put(g, e, M.tin); put(g, new T.BoxGeometry(5.5, 6.6, .7), M.soft, .5, 0, 1.7); put(g, new T.BoxGeometry(.4, 8.2, 2.4), M.soft, 3.4, 0, 1.7); },
    jst(g) { put(g, new T.BoxGeometry(8, 6, 1), M.white, 0, 0, .5); put(g, new T.BoxGeometry(.8, 6, 5), M.white, -3.6, 0, 2.5); put(g, new T.BoxGeometry(.8, 6, 5), M.white, 3.6, 0, 2.5); put(g, new T.BoxGeometry(8, 1, 5), M.white, 0, 2.5, 2.5); put(g, new T.BoxGeometry(8, 6, .8), M.white, 0, 0, 5.2); many(g, new T.BoxGeometry(.5, 4.5, .5), M.gold, [[-1, 0, 2.6], [1, 0, 2.6]]); },
    relay(g) { put(g, slab(19, 15, 10, .8, .3), M.blue, 0, 0, .2); const m = plate(16, 9, 18, (c, W) => { c.fillStyle = '#e9f2ff'; c.font = '800 46px Arial, sans-serif'; c.fillText('RELAY', 20, 54); c.font = '600 26px Arial, sans-serif'; c.fillText('5 V coil', 20, 98); c.strokeStyle = '#e9f2ff'; c.lineWidth = 3; c.strokeRect(W - 96, 22, 70, 44); c.beginPath(); c.moveTo(W - 96, 66); c.lineTo(W - 26, 22); c.stroke(); }); m.position.z = 10.23; g.add(m); },
    screw(g) { put(g, slab(8, 20, 8.4, .3, .15), M.green, .5, 0, 0); put(g, slab(5.4, 20, 10, .3, .2), M.green, -.6, 0, 0); const at = [-7.5, -2.5, 2.5, 7.5]; many(g, post(1.75, .1, 20), M.soft, at.map((y) => [-.6, y, 9.98])); many(g, post(1.5, .5, 20), M.tin, at.map((y) => [-.6, y, 9.65])); many(g, new T.BoxGeometry(2.6, .4, .06), M.soft, at.map((y, i) => [-.6, y, 10.16, .5 + i])); many(g, new T.BoxGeometry(.2, 3.4, 4.2), M.soft, at.map((y) => [4.5, y, 3.4])); },
    oled(g) {
      put(g, slab(27, 21, 1.1, .8, .03), M.navy, 0, 0, 4.4); put(g, new T.BoxGeometry(18, 2.4, 2.5), M.soft, 0, 9.3, 1.6); many(g, new T.BoxGeometry(.6, .6, 6.4), M.gold, Array.from({ length: 7 }, (_, i) => [(i - 3) * 2.5, 9.3, 3.2]));
      put(g, slab(26, 15.4, 1.1, .3, .05), M.glass, 0, -1.2, 5.5); many(g, post(.9, 4.4, 12), M.gold, [[-12, -9, 0], [12, -9, 0]]);
      const c = sheet(128, 64), t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.magFilter = T.NearestFilter; const s = new T.Mesh(new T.PlaneGeometry(23.4, 11.7), new T.MeshBasicMaterial({ map: t, toneMapped: false })); s.position.set(0, -.6, 6.64); g.add(s); screens.push({ c, t, mesh: s });
    },
    led(g, p) { put(g, slab(3.5, 3.5, 1.5, .2, .06), M.white); const m = new T.MeshBasicMaterial({ color: '#000', toneMapped: false }), l = put(g, post(1.25, .06, 24), m, 0, 0, 1.48); l.castShadow = false; const h = new T.Mesh(new T.PlaneGeometry(13, 13), new T.MeshBasicMaterial({ map: glow, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false })); h.position.z = 1.8; h.renderOrder = 4; g.add(h); leds.push({ m, h, i: +p[0].slice(1) - 1 }); },
    header(g) { put(g, slab(5, 12.5, 2.5, .2, .1), M.soft); const at = []; for (let i = 0; i < 5; i++) for (const s of [-1, 1]) at.push([s * 1.25, (i - 2) * 2.5, 4]); many(g, new T.BoxGeometry(.64, .64, 8), M.gold, at); },
    button(g) { put(g, slab(4, 3.2, 1.7, .2, .06), M.can); put(g, post(1, .7, 24), M.soft, 0, 0, 1.7); many(g, new T.BoxGeometry(1, .7, .2), M.tin, [[-2.3, 1.25, .1], [2.3, 1.25, .1], [-2.3, -1.25, .1], [2.3, -1.25, .1]]); },
  };
  // Resistors and capacitors are one drawing each, stamped many times.
  const little = {}, chipGeo = (w, h, d, body, ink) => { const list = [[new T.BoxGeometry(w * .62, h, d), body], [new T.BoxGeometry(w * .22, h * 1.02, d * 1.04).translate(-w * .4, 0, 0), '#e4e6e6'], [new T.BoxGeometry(w * .22, h * 1.02, d * 1.04).translate(w * .4, 0, 0), '#e4e6e6']]; if (ink) list.push([new T.BoxGeometry(w * .3, h * .3, .02).translate(0, 0, d / 2 + .01), ink]); const pos = [], nor = [], col = [], c = new T.Color(); for (const [g, k] of list) { const n = g.toNonIndexed(); pos.push(...n.attributes.position.array); nor.push(...n.attributes.normal.array); c.set(k); for (let i = 0; i < n.attributes.position.count; i++) col.push(c.r, c.g, c.b); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(col), 3)); g.translate(0, 0, d / 2); return g; };
  const smallMat = std('#ffffff', .45, .15, { vertexColors: true }), quarter = new T.Matrix4().makeRotationZ(PI / 2), spin = new T.Matrix4(), size = new T.Matrix4();
  const groups = {}; for (const p of DATA.parts) if (/^[rc]0/.test(p[1])) (groups[p[1] + p[0][0]] ||= []).push(p);
  for (const k in groups) { const [w, h] = SIZE[k.slice(0, 5)], r = k.endsWith('R'), m = new T.InstancedMesh(chipGeo(w * 1.12, h * 1.12, r ? .45 * h + .15 : h, r ? '#16181a' : '#b98f62', r ? '#d5d8d5' : null), smallMat, groups[k].length); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; dev.add(m); little[k] = m; }

  const parts = DATA.parts.filter((p) => SIZE[p[1]]).map((p) => {
    const [ref, kind, x, y, rot, f] = p, me = { ref, f, x, y, k: 0, to: 0, wait: 0, order: hypot(x, y - 2), shown: -9 };
    if (/^[rc]0/.test(kind)) { const key = kind + ref[0], mesh = little[key], i = groups[key].indexOf(p); me.at = (z, s) => { spin.makeTranslation(x, y, z); if (rot % 180) spin.multiply(quarter); size.makeScale(s, s, s); mesh.setMatrixAt(i, spin.multiply(size)); mesh.instanceMatrix.needsUpdate = true; }; }
    else { const g = new T.Group(); make[kind](g, p); g.position.set(x, y, 0); g.rotation.z = rot * PI / 180; dev.add(g); me.at = (z, s) => { g.visible = s > .001; g.position.z = z; g.scale.setScalar(max(s, .001)); }; me.group = g; }
    return me;
  });
  const logo = words.logo;
  const setName = (text) => names.forEach(({ canvas: c, tex }) => { const g = c.getContext('2d'), W = c.width; g.clearRect(0, 0, W, W); if (logo) g.drawImage(logo, W * .2, W * .12, W * .6, W * .6); g.fillStyle = '#c9d1cb'; g.textAlign = 'center'; let px = 48; g.font = '700 48px Arial, sans-serif'; const t = text ? text + '-1' : 'TES-A1'; px *= min(1, W * .8 / g.measureText(t).width); g.font = '700 ' + px + 'px Arial, sans-serif'; g.fillText(t, W / 2, W * .87); g.beginPath(); g.arc(W * .07, W * .07, 12, 0, 7); g.fillStyle = '#2b2f30'; g.fill(); tex.needsUpdate = true; });
  setName('');
  return { parts, screens, leds };
}

// ---------------------------------------------------------------- the printed case, for the story
const FLOOR = -7, WALL = 13.5;
function buildCase(dev, uniforms) {
  const g = new T.Group(); dev.add(g);
  const mat = new T.MeshStandardMaterial({ color: '#f3efe3', roughness: .62 });
  // Layer lines, stripes of the four filaments, and a cut-off that rises while it prints.
  mat.onBeforeCompile = (s) => {
    s.uniforms.uPrint = uniforms.uPrint; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vH;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvH=position.z;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH; uniform float uPrint;')
      .replace('#include <color_fragment>', '#include <color_fragment>\nif(vH>uPrint) discard; float ly=fract(vH*2.2); vec3 band=diffuseColor.rgb; if(vH>8.2&&vH<9.1) band=vec3(1.,.045,.024); else if(vH>9.1&&vH<10.) band=vec3(.006,.376,1.); else if(vH>10.&&vH<10.9) band=vec3(1.,.658,0.); diffuseColor.rgb=band*(.8+.2*smoothstep(0.,.35,ly)*smoothstep(1.,.7,ly));')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif(uPrint<13.4) totalEmissiveRadiance+=vec3(1.,.42,.06)*smoothstep(1.,0.,uPrint-vH)*.9;');
  };
  const add = (pts, a, b, hole) => { const s = rounded(new T.Shape(), pts); if (hole) s.holes.push(rounded(new T.Path(), hole.slice().reverse())); const e = new T.ExtrudeGeometry(s, { depth: b - a, bevelEnabled: false, curveSegments: 5 }); e.translate(0, 0, a); const m = new T.Mesh(e, mat); m.castShadow = m.receiveShadow = true; g.add(m); };
  const X = 57, Yb = -42, Yt = 37, w = 2.6, O = [[-X, Yb, 7], [X, Yb, 7], [X, Yt, 7], [-X, Yt, 7]], I = [[-X + w, Yb + w, 4.4], [X - w, Yb + w, 4.4], [X - w, Yt - w, 4.4], [-X + w, Yt - w, 4.4]];
  add(O, FLOOR, FLOOR + 2); add(O, FLOOR + 2, -.6, I); add(O, 11, WALL, I);
  const upper = (l, r) => [[-X, l], [-X + w, l], [-X + w, Yt - w, 4.4], [X - w, Yt - w, 4.4], [X - w, r], [X, r], [X, Yt, 7], [-X, Yt, 7]], lower = (l, r) => [[-X, l], [-X, Yb, 7], [X, Yb, 7], [X, r], [X - w, r], [X - w, Yb + w, 4.4], [-X + w, Yb + w, 4.4], [-X + w, l]];
  add(upper(-5.5, -2.5), -.6, 4.6); add(lower(-17.5, -24.5), -.6, 4.6); add(upper(-11, -2.5), 4.6, 11); add(lower(-11.01, -24.5), 4.6, 11);
  for (const [x, y] of DATA.mounts) { add(ringPts(x, y, 3), FLOOR + 2, -1.7); }
  const lid = new T.Group(); g.add(lid);
  const clear = new T.MeshPhysicalMaterial({ color: '#dfeee6', roughness: .06, transparent: true, opacity: .07, clearcoat: 1, depthWrite: false }), le = new T.ExtrudeGeometry(rounded(new T.Shape(), O), { depth: 2, bevelEnabled: true, bevelSize: .3, bevelThickness: .3, bevelSegments: 2, curveSegments: 6 });
  const lm = new T.Mesh(le, clear); lm.renderOrder = 5; lid.add(lm);
  const gold = new T.MeshStandardMaterial({ color: '#f0c264', metalness: 1, roughness: .28 }); for (const [x, y] of [[-52, -37], [52, -37], [52, 32], [-52, 32]]) { const c = new T.CylinderGeometry(2.1, 2.1, 1.2, 24); c.rotateX(PI / 2); const m = new T.Mesh(c, gold); m.position.set(x, y, 2.8); lid.add(m); const d = new T.Mesh(new T.BoxGeometry(2.8, .5, .1), new T.MeshStandardMaterial({ color: '#4a3510', roughness: .8 })); d.position.set(x, y, 3.42); d.rotation.z = x; lid.add(d); }
  // The print head: brass nozzle, heater block, cooling fins, and the filament going in.
  const nozzle = new T.Group(), turned = (a, b, h, z, m) => { const c = new T.CylinderGeometry(a, b, h, 28); c.rotateX(PI / 2); const o = new T.Mesh(c, m); o.position.z = z + h / 2; nozzle.add(o); };
  const steel = new T.MeshStandardMaterial({ color: '#c9cecf', metalness: 1, roughness: .3 }), dark = new T.MeshStandardMaterial({ color: '#2b3033', metalness: .6, roughness: .45 });
  turned(2.7, .6, 3.6, 0, gold); turned(3.2, 3.2, 1.6, 3.6, gold); { const b = new T.Mesh(new T.BoxGeometry(11, 8, 5), steel); b.position.set(1.4, 0, 7.7); nozzle.add(b); }
  turned(1.6, 1.6, 2.4, 10.2, steel); for (let i = 0; i < 6; i++) turned(5, 5, .8, 12.4 + i * 1.7, dark); turned(2.2, 2.2, 10, 12.4, steel); turned(.9, .9, 40, 22, new T.MeshStandardMaterial({ color: '#f3efe3', roughness: .5 })); g.add(nozzle);
  const loop = [[-X, Yb], [X, Yb], [X, Yt], [-X, Yt]], lens = [2 * X, Yt - Yb, 2 * X, Yt - Yb], total = 4 * X + 2 * (Yt - Yb);
  const at = (d) => { d = ((d % total) + total) % total; for (let i = 0; i < 4; i++) { if (d < lens[i]) { const a = loop[i], b = loop[(i + 1) % 4], t = d / lens[i]; return [clamp(mix(a[0], b[0], t), -X + 1.3, X - 1.3), clamp(mix(a[1], b[1], t), Yb + 1.3, Yt - 1.3)]; } d -= lens[i]; } return loop[0]; };
  return { g, lid, nozzle, at, O, uniforms };
}

// ---------------------------------------------------------------- the stage
export async function createBoard(canvas, opt) {
  const small = opt.small, story = opt.mode === 'story', still = opt.still;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!opt.keep });
  renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1.05; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(26, 1, 1, 120), dev = new T.Group(); dev.scale.setScalar(.1); dev.rotation.x = -PI / 2; scene.add(dev);
  { const p = new T.PMREMGenerator(renderer), room = new T.RoomEnvironment(); scene.environment = p.fromScene(room, .03).texture; scene.environmentIntensity = .62; p.dispose(); }
  const key = new T.DirectionalLight('#fff3dc', 2.5); key.position.set(-6, 13, 5); key.castShadow = true; key.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048); Object.assign(key.shadow.camera, { left: -7.5, right: 7.5, top: 6.5, bottom: -6.5, near: 4, far: 26 }); key.shadow.bias = -.0006; key.shadow.normalBias = .012; key.shadow.radius = 3; scene.add(key);
  const rim = new T.DirectionalLight('#6fd0ff', 1.1); rim.position.set(9, 4, -8); scene.add(rim);
  const ground = new T.Mesh(new T.PlaneGeometry(60, 60), new T.ShadowMaterial({ opacity: .42 })); ground.rotation.x = -PI / 2; ground.position.y = story ? -.9 : -1.1; ground.receiveShadow = true; scene.add(ground);

  // The board, whole and in layers.
  const S = small ? 13 : 20, A = art(S), tex = (g, color) => { const t = new T.CanvasTexture(g.canvas); if (color) t.colorSpace = T.SRGBColorSpace; t.anisotropy = small ? 4 : 12; return t; };
  const shape = () => { const s = rounded(new T.Shape(), DATA.outline); for (const [x, y] of DATA.mounts) s.holes.push(rounded(new T.Path(), ringPts(x, y, 1.6).reverse())); for (const q of DATA.slots) s.holes.push(rounded(new T.Path(), slotPts(q))); return s; };
  const slab = (depth, z) => { const g = new T.ExtrudeGeometry(shape(), { depth, bevelEnabled: false, curveSegments: 5 }), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, (p.getX(i) - BX) / BW, (p.getY(i) - BY) / BH); g.translate(0, 0, z); return g; };
  const U = { uT: { value: 0 }, uLine: { value: 0 }, uPulse: { value: 1 }, uDraw: { value: 1 }, uGain: { value: 1 }, uWob: { value: 0 }, uFeat: { value: [1, 1, 1, 1, 1, 1] }, uCol: { value: COLORS.map((c) => new T.Color(c)) }, uPrint: { value: FLOOR }, uSweep: { value: 99 } };
  const orm = tex(A.orm), face = new T.MeshStandardMaterial({ map: tex(A.col, true), roughnessMap: orm, metalnessMap: orm, metalness: 1, roughness: 1, bumpMap: tex(A.bump), bumpScale: small ? 1.2 : 1.6 }), sideMat = new T.MeshStandardMaterial({ color: '#a8a35a', roughness: .7 });
  if (story) for (const m of [face, sideMat]) m.onBeforeCompile = (s) => { s.uniforms.uSweep = U.uSweep; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vX;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvX=position.x;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vX; uniform float uSweep;').replace('#include <color_fragment>', '#include <color_fragment>\nif(vX>uSweep) discard;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif(uSweep<54.) totalEmissiveRadiance+=vec3(1.,.72,.2)*exp((vX-uSweep)*.9)*1.6;'); };
  const board = new T.Mesh(slab(1.6, -1.6), [face, sideMat]); board.castShadow = board.receiveShadow = true; dev.add(board);
  const stack = [], sheetOf = (depth, mats, gap) => { const m = new T.Mesh(slab(depth, -depth), mats); m.visible = false; m.receiveShadow = true; m.castShadow = true; dev.add(m); stack.push({ m, gap }); };
  if (!story) {
    const cut = (g, more) => new T.MeshStandardMaterial({ map: tex(g, true), transparent: true, side: T.DoubleSide, ...more }), cu = { metalness: .85, roughness: .32, alphaTest: .4, transparent: false }, fr4 = new T.MeshStandardMaterial({ color: '#b9b069', roughness: .6, transparent: true, opacity: .3, depthWrite: false }), none = new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
    // Four layers of copper: parts side, ground, power, solder side, with fiberglass between them.
    const inner = [cut(A.plane, cu), none];
    sheetOf(.1, [cut(A.mask, { roughness: .3, depthWrite: false }), none], 18); sheetOf(.1, [cut(A.tops, cu), none], 8); sheetOf(.4, [fr4, fr4], 1); sheetOf(.1, inner, -6); sheetOf(.8, [fr4, fr4], -13); sheetOf(.1, inner, -20); sheetOf(.4, [fr4, fr4], -27); sheetOf(.1, [cut(A.bots, cu), none], -34);
    stack.forEach(({ m }, i) => { m.renderOrder = 8 - i; if (i === 0) m.castShadow = false; });
  }
  const traces = ribbons(DATA.routes.map(([f, , p]) => ({ f, pts: p.map(([x, y]) => [x, y, .06]), dim: p.map(([, , L], i) => L || (i && p[i - 1][2])) })), .62, U); dev.add(traces);

  const words = {}; try { const r = await fetch(opt.logo); if (r.ok) words.logo = await createImageBitmap(await r.blob()); } catch (e) { /* the chip goes without the logo */ }
  const { parts, screens, leds } = buildParts(dev, words);
  let kase, sketch, K;
  if (story) {
    kase = buildCase(dev, U);
    const box = (z) => ({ pts: [...kase.O, kase.O[0]].map(([x, y]) => [x, y, z]) }), loop = (pts, z = .06) => ({ pts: [...pts, pts[0]].map(([x, y]) => [x, y, z]) }), lines = [loop(DATA.outline.map(([x, y]) => [x, y])), box(FLOOR), box(WALL), ...kase.O.map(([x, y]) => ({ pts: [[x, y, FLOOR], [x, y, WALL]] }))];
    for (const [x, y] of DATA.mounts) lines.push(loop(ringPts(x, y, 1.6))); for (const q of DATA.slots) lines.push(loop(slotPts(q)));
    for (const [, k, x, y, rot] of DATA.parts) if (SIZE[k] && SIZE[k][0] > 2.6) { const [w, h] = SIZE[k], a = (rot % 180 ? h : w) / 2, b = (rot % 180 ? w : h) / 2; lines.push(loop([[x - a, y - b], [x + a, y - b], [x + a, y + b], [x - a, y + b]])); }
    K = { ...U, uLine: { value: .8 }, uPulse: { value: 0 }, uDraw: { value: 0 }, uFeat: { value: [1, 1, 1, 1, 1, 1] }, uCol: { value: COLORS.map(() => new T.Color('#e9f3e6')) }, uGain: { value: 1 }, uWob: { value: .5 } };
    sketch = ribbons(lines, .62, K); dev.add(sketch);
  }

  // ---- state
  let view = opt.view, paused = !!still, seen = true, raf = 0, last = 0, t = 0, dirty = true, tick = 0, page = 'works', since = 0, clock = 0, cue = 0, zoom = 0, zoomTo = 0, spinUp = 0;
  let peel = 0, peelTo = 0, px = 0, py = 0, mx = 0, my = 0, turn = 0, spin = 0, p = opt.p || 0, pTo = p, power = story ? 0 : 1; const feat = [1, 1, 1, 1, 1, 1], C = COLORS.map((c) => new T.Color(c)), ink = new T.Color(), at = new T.Vector3();
  const EYE = DATA.parts.find((q) => q[1] === 'oled').slice(2, 4);   // the camera leans in on the screen
  const line = (list, on, step) => list.sort((a, b) => a.order - b.order).forEach((q, i) => { q.to = on; q.wait = i * step; });
  if (!story) line(parts.slice(), 1, .032);
  let dpr = min(opt.dpr || 1, small ? 1.6 : 1.75);
  function size() { const { w, h } = view; if (!w || !h) return; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); camera.aspect = w / h; const [sx, sy] = view.shift; camera.setViewOffset(w, h, sx, sy, w, h); }

  // What the little screen shows. Each page draws in 128 x 64 pixels, u is seconds since it came up.
  const PAGES = {
    boot(g, u) { big(g, 'TES', 26, 28); g.strokeStyle = '#dff4ff'; g.lineWidth = 1; g.strokeRect(14.5, 47.5, 99, 9); g.fillStyle = '#ffd400'; g.fillRect(17, 50, 94 * clamp(u / 2.8), 5); },
    works(g) { bar(g, 'TES'); big(g, 'IT WORKS', 32, 30); g.fillStyle = '#12a5ff'; for (let i = 0; i < 32; i++) { const h = 5 + 4 * sin(i * .55 + t * 2.2) * cos(i * .21 - t * .9); g.fillRect(i * 4, 63 - h, 3, h); } },
    layers(g, u) { bar(g, 'LAYERS'); for (let i = 0; i < 4; i++) { const y = 26 + i * 9 * ramp(u, .2, 1.4), x = 64; g.fillStyle = ['#2fd15a', '#ffb84a', '#dff4ff', '#ffb84a'][3 - i]; g.beginPath(); g.moveTo(x, y - 7); g.lineTo(x + 34, y); g.lineTo(x, y + 7); g.lineTo(x - 34, y); g.fill(); g.strokeStyle = '#030607'; g.lineWidth = 1.5; g.stroke(); } },
    temp(g, u) { bar(g, 'SENSOR'); g.fillStyle = '#dff4ff'; g.textAlign = 'left'; g.font = '700 21px Arial, sans-serif'; g.fillText((71.5 + 1.4 * sin(t * .5)).toFixed(1) + '\u00b0F', 5, 27); g.strokeStyle = '#2fd15a'; g.lineWidth = 2; g.beginPath(); const n = 124 * clamp(u / 2.2); for (let x = 0; x <= n; x += 2) { const y = 51 - 7 * sin(x * .07 + t * .7) - 3 * sin(x * .19 - t * .4); if (x) g.lineTo(x + 2, y); else g.moveTo(2, y); } g.stroke(); },
    cle(g, u) { const up = (d) => 42 * (1 - out3(clamp((u - d) / 1.1))); g.save(); g.beginPath(); g.rect(0, 0, 128, 51); g.clip();
      g.fillStyle = '#12a5ff'; let y = up(0); g.fillRect(24, 19 + y, 16, 34); g.beginPath(); g.moveTo(24, 19 + y); g.lineTo(32, 8 + y); g.lineTo(40, 19 + y); g.fill(); g.fillRect(31, 3 + y, 2, 7);
      g.fillStyle = '#dff4ff'; y = up(.25); g.fillRect(52, 23 + y, 20, 30); g.fillRect(56, 18 + y, 14, 6);
      g.fillStyle = '#ffd400'; y = up(.5); g.fillRect(80, 37 + y, 32, 16); g.fillRect(89, 21 + y, 14, 20); g.fillRect(92, 14 + y, 8, 8); g.beginPath(); g.moveTo(92, 14 + y); g.lineTo(96, 5 + y); g.lineTo(100, 14 + y); g.fill(); g.fillRect(95.5, 2 + y, 1.5, 6); g.restore();
      g.fillStyle = '#dff4ff'; g.font = '700 10px Arial, sans-serif'; g.textAlign = 'center'; g.fillText('CLEVELAND', 64, 58); },
    hello(g, u) { const blink = (u + 2.2) % 3 < .16 ? .12 : 1, look = 5 * sin(u * 1.1); g.fillStyle = '#12a5ff'; for (const x of [42, 86]) { g.beginPath(); g.ellipse(x + look, 26, 9, 13 * blink, 0, 0, 7); g.fill(); } g.strokeStyle = '#ffd400'; g.lineWidth = 3.5; g.lineCap = 'round'; g.beginPath(); g.arc(64 + look * .6, 38, 14, .35, PI - .35); g.stroke(); },
    lost(g) { bar(g, 'RADIO'); big(g, 'NO WI-FI', 39, 25); },
    found(g, u) { bar(g, 'RADIO'); for (let i = 0; i < 4; i++) { g.fillStyle = u > .5 + i * .35 ? '#2fd15a' : '#2b3a40'; g.fillRect(34 + i * 16, 54 - i * 9, 11, 7 + i * 9); } },
    motor(g) { bar(g, 'MOTOR'); const f = feat[4]; g.save(); g.translate(30, 39); g.rotate(-spinUp); g.fillStyle = '#ff5a47'; for (let i = 0; i < 3; i++) { g.rotate(PI * 2 / 3); g.beginPath(); g.ellipse(10, 0, 10, 5, .35, 0, 7); g.fill(); } g.restore(); g.fillStyle = '#dff4ff'; g.beginPath(); g.arc(30, 39, 3.5, 0, 7); g.fill(); g.textAlign = 'center'; g.font = '700 25px Arial, sans-serif'; g.fillText(f > .6 ? 'ON' : 'OFF', 90, 40); },
  };
  const bar = (g, word) => { g.fillStyle = '#ffd400'; g.fillRect(0, 0, 128, 13); g.fillStyle = '#030607'; g.font = '700 10px Arial, sans-serif'; g.textAlign = 'left'; g.fillText(word, 4, 7); if (feat[1] > .5) for (let i = 0; i < 4; i++) g.fillRect(104 + i * 5, 10 - i * 2, 3, 1 + i * 2); };
  const big = (g, word, y, px) => { g.fillStyle = '#dff4ff'; g.textAlign = 'center'; g.font = '700 ' + px + 'px Arial, sans-serif'; g.font = '700 ' + min(px, px * 118 / g.measureText(word).width) + 'px Arial, sans-serif'; g.fillText(word, 64, y); };
  function screen() {
    for (const { c, t: tx, mesh } of screens) {
      const g = c.getContext('2d'); g.fillStyle = '#030607'; g.fillRect(0, 0, 128, 64); mesh.material.color.setScalar(power); g.textBaseline = 'middle'; g.lineCap = 'butt';
      PAGES[page](g, t - since);
      const d = g.getImageData(0, 0, 128, 64), q = d.data; for (let i = 0; i < q.length; i += 4) { const v = q[i] + q[i + 1] + q[i + 2]; if (v < 190) q[i] = q[i + 1] = q[i + 2] = 4; } g.putImageData(d, 0, 0); tx.needsUpdate = true;
    }
  }
  // The board's own show, over and over: it builds itself, opens into layers, shows off the screen,
  // loses and regains its radio and its motor parts, then comes apart and starts again.
  const show = (name) => { page = name; since = t; tick = 0; }, group = (f, on) => line(parts.filter((q) => q.f === f), on, .05);
  const SHOW = [
    [0, () => show('boot')], [3.4, () => show('works')],
    [7, () => { peelTo = 1; show('layers'); }], [14, () => { peelTo = 0; }], [15.2, () => show('works')],
    [17.5, () => { zoomTo = 1; }], [18.5, () => show('temp')], [23.5, () => show('cle')], [28.5, () => show('hello')], [32.5, () => { zoomTo = 0; }],
    [34, () => { group(1, 0); show('lost'); }], [38, () => { group(1, 1); }], [38.8, () => show('found')],
    [42.5, () => show('motor')], [44.5, () => group(4, 0)], [47.5, () => group(4, 1)],
    [52.5, () => line(parts.slice().reverse(), 0, .012)], [54.6, () => { line(parts.slice(), 1, .032); }], [55.4, () => show('boot')], [58.8, () => { clock = 3.4; cue = 2; show('works'); }],
  ];
  function lights() {
    for (const { m, h, i } of leds) { const u = t * .32 + i * .5, a = floor(u) % 5 + 1, b = (floor(u) + 1) % 5 + 1, on = feat[5] * power * (1 - peel); ink.copy(C[a]).lerp(C[b], ramp(u % 1, .55, 1)); m.color.copy(ink).multiplyScalar(.25 + .95 * on); h.material.color.copy(ink).multiplyScalar(.5 * on); h.visible = on > .02; }
  }
  /** Where a part is: k is 0 off the board, 1 soldered down. */
  const seat = (q, lift) => { const e = out3(q.k), z = (1 - e) * 16 + lift, s = ramp(q.k, 0, .3), key2 = z + s * 100; if (abs(key2 - q.shown) > .0005) { q.shown = key2; q.at(z, s); dirty = true; } };

  function hero(dt) {
    if (!still) { clock += dt; while (cue < SHOW.length && clock >= SHOW[cue][0]) { const go = SHOW[cue++][1]; go(); } }
    zoom += (zoomTo - zoom) * (1 - exp(-dt * 1.7)); spinUp = (spinUp + dt * 7 * feat[4]) % (PI * 2);
    peel += (peelTo - peel) * (1 - exp(-dt * 3)); if (abs(peelTo - peel) < .001) peel = peelTo;
    for (const q of parts) { if (q.wait > 0) q.wait -= dt; else q.k = q.to ? min(1, q.k + dt / .75) : max(0, q.k - dt / .5); seat(q, peel * 27); }
    for (let f = 1; f < 6; f++) { const on = parts.some((q) => q.f === f && q.to) ? 1 : 0; feat[f] += (on - feat[f]) * (1 - exp(-dt * 3)); U.uFeat.value[f] = feat[f]; }
    const apart = peel > .002; board.visible = !apart; for (const { m, gap } of stack) { m.visible = apart; const z = gap * peel; if (abs(m.position.z - z) > .001) { m.position.z = z; dirty = true; } }
    traces.position.z = apart ? 8 * peel + .1 : 0; U.uT.value = t;
    mx += (px - mx) * (1 - exp(-dt * 4)); my += (py - my) * (1 - exp(-dt * 4)); turn += spin; spin *= exp(-dt * 4); turn *= exp(-dt * .25);
    const tall = view.w / view.h < 1.1, yaw = -.42 + turn + mx * .32 + (still ? 0 : .07 * sin(t * .28)), pitch = .86 + my * .16 - peel * .42 + (still ? 0 : .025 * sin(t * .23)), dist = (tall ? 31 / max(.62, view.w / view.h * .93) * .72 : 26.5) * (1 - .24 * zoom) + peel * 7;
    camera.position.set(sin(yaw) * cos(pitch) * dist, sin(pitch) * dist, cos(yaw) * cos(pitch) * dist); at.set(EYE[0] * .1 * zoom * .35, peel * -.25, EYE[1] * -.1 * zoom * .6); camera.lookAt(at);
  }
  function tell(dt) {
    p += (pTo - p) * (still || paused ? 1 : 1 - exp(-dt * 6)); if (abs(pTo - p) < .0004) p = pTo;
    // 0 a sketch, .25 a circuit, .5 parts and a printed case, .78 together and on
    const draw = ramp(p, -.12, .2), wire = ramp(p, .2, .46), solid = ramp(p, .46, .58), prnt = ramp(p, .5, .78), shut = ramp(p, .76, .88), lid = ramp(p, .84, .95); power = ramp(p, .92, .99);
    const lift = 26 * ramp(p, .44, .54) * (1 - shut), fade = 1 - ramp(p, .5, .64);
    K.uDraw.value = draw; K.uWob.value = 1.1 * (1 - ramp(p, .18, .34)); K.uLine.value = .85 * fade; sketch.visible = fade > .01; sketch.position.z = 0;
    traces.visible = wire > .001 && (solid < 1 || power > .01 || p > .5); U.uDraw.value = p > .47 ? 1 : wire; U.uLine.value = .75 * (1 - solid); U.uPulse.value = max(power, .0); U.uT.value = t; traces.position.z = lift;
    U.uSweep.value = mix(-54, 56, solid); board.visible = solid > .001; board.position.z = lift;
    for (const q of parts) { q.k = ramp(p, .52 + (q.order / 60) * .16, .58 + (q.order / 60) * .16); seat(q, lift); }
    U.uPrint.value = mix(FLOOR - .1, WALL + .05, prnt); kase.g.visible = prnt > .001; const nz = prnt > .002 && prnt < .998; kase.nozzle.visible = nz; if (nz) { const [x, y] = kase.at(still ? 90 : t * 95); kase.nozzle.position.set(x, y, U.uPrint.value); }
    kase.lid.visible = lid > .001; kase.lid.position.z = WALL + .3 + (1 - out3(lid)) * 34; if (p > .43 && p < .97) dirty = true;
    const tall = view.w / view.h < 1.1, yaw = mix(-.1, -.62, ramp(p, .1, .8)) + mx * .2 + .25 * ramp(p, .8, 1), pitch = mix(1.32, .72, ramp(p, .18, .6)) + .06 * ramp(p, .85, 1); mx += (px - mx) * (1 - exp(-dt * 4));
    const dist = (tall ? 31 / max(.46, view.w / view.h) * .84 : 31) - 2.5 * ramp(p, .82, 1); camera.position.set(sin(yaw) * cos(pitch) * dist, sin(pitch) * dist, cos(yaw) * cos(pitch) * dist); at.set(0, .3 + lift * .035, 0); camera.lookAt(at);
  }
  function frame(dt) { t += dt; (story ? tell : hero)(dt); lights(); if (tick++ % 4 === 0) screen(); if (dirty || tick < 4) { renderer.shadowMap.needsUpdate = true; dirty = false; } renderer.render(scene, camera); }
  // Settles any change at once, for a paused or reduced-motion page.
  const settle = () => { for (const q of parts) if (!story) { q.wait = 0; q.k = q.to; } peel = peelTo; mx = px; my = py; if (!story) for (let f = 1; f < 6; f++) feat[f] = parts.some((q) => q.f === f && q.to) ? 1 : 0; tick = 0; frame(.0001); };
  let slow = 0;
  const loop = (now) => { raf = requestAnimationFrame(loop); const dt = min(.1, (now - last) / 1000); last = now; frame(dt); slow = dt > .042 ? slow + 1 : max(0, slow - .5); if (slow > 45 && dpr > 1) { dpr = max(1, dpr * .8); slow = 0; size(); } };
  const run = () => { const on = seen && !paused; if (on && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); } else if (!on && raf) { cancelAnimationFrame(raf); raf = 0; } };
  const once = () => { if (raf) return; if (still) settle(); else frame(.0001); };

  const api = {
    setView(v) { view = v; size(); once(); },
    setSeen(v) { seen = v; run(); },
    setPaused(v) { paused = v; run(); once(); },
    setProgress(v) { pTo = v; once(); },
    point(x, y) { px = x; py = y; }, spin(v) { spin = v; },
    pose(o) { Object.assign(opt, o); if ('peel' in o) peelTo = peel = o.peel; if ('p' in o) pTo = p = o.p; if ('t' in o) t = o.t; settle(); settle(); },
  };
  size(); if (still) settle(); else frame(.001); run(); return api;
}
