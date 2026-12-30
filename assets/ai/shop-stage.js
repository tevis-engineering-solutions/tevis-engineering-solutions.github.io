/*
 * shop-stage.js: the little business at night on ai-integration.html.
 *
 * A cutaway building with four rooms. A small gold light, the AI, goes from room to room and does
 * the busywork: books a call, files the invoices, drafts a quote, writes the reorder list. At the
 * top of the page it runs its own show; scrolling follows it through the night until morning.
 * It is an illustration of an example business, not a customer.
 *
 * One number drives everything: 1 is the front desk, 2 the office, 3 sales, 4 the stockroom, 5 is
 * morning, and 0 is the whole building from outside. Runs in a worker (shop-worker.js) through
 * openShop() in shop-open.js. Lengths are about a meter, x right, y up, z toward the viewer.
 *
 * Each room is a scene of its own, with its own ceiling lamp. All five are drawn over each other
 * into one picture, so a lamp can never shine through a wall and each room only pays for its own.
 */
import * as T from '../print/three-lite.min.js?v=2';

const { sin, cos, tan, min, max, abs, PI, exp, floor, round } = Math;
const clamp = (v, a = 0, b = 1) => max(a, min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const lin = (v, a, b) => clamp((v - a) / (b - a)), ramp = (v, a, b) => { const t = lin(v, a, b); return t * t * (3 - 2 * t); };
const pop = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2);   // overshoots a little, then settles
const sheet = (w, h) => { if (typeof document === 'undefined') return new OffscreenCanvas(w, h); const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const FONT = 'Arial, Helvetica, sans-serif';
const INK = '#0d1a12', CREAM = '#f7f1e4', RED = '#ff5a47', BLUE = '#12a5ff', YELLOW = '#ffd400', GREEN = '#2fd15a';

/** A drawing on a flat card. draw(g, W, H, state) runs again only when the state changes. */
function card(w, h, px, draw, { lit = false, both = false } = {}) {
  const W = round(w * px), H = round(h * px), c = sheet(W, H), g = c.getContext('2d'), map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4;
  const Mat = lit ? T.MeshBasicMaterial : T.MeshStandardMaterial, mat = new Mat({ map, transparent: true, side: both ? T.DoubleSide : 0, ...(lit ? { toneMapped: false } : { roughness: .8 }) });
  const m = new T.Mesh(new T.PlaneGeometry(w, h), mat); let was;
  m.say = (state) => { const k = JSON.stringify(state); if (k === was) return; was = k; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); draw(g, W, H, state); map.needsUpdate = true; };
  return m;
}
const paper = (g, W, H, r, fill) => { g.fillStyle = fill; g.beginPath(); g.moveTo(r, 0); g.arcTo(W, 0, W, H, r); g.arcTo(W, H, 0, H, r); g.arcTo(0, H, 0, 0, r); g.arcTo(0, 0, W, 0, r); g.fill(); };
const word = (g, t, x, y, px, fill = INK, align = 'left', weight = 800) => { g.fillStyle = fill; g.font = weight + ' ' + px + 'px ' + FONT; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(t, x, y); };

function dot(inner, outer) { const c = sheet(128, 128), g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, inner); r.addColorStop(.22, outer); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); }

const boxes = new Map();
/** A box with softened edges, so light catches them. */
function soft(w, h, d, r = .04) {
  const key = [w, h, d, r].join(); if (boxes.has(key)) return boxes.get(key);
  const b = min(r, w / 2.2, h / 2.2, d / 2.2), x = w / 2 - b, y = h / 2 - b, s = new T.Shape(); s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); s.lineTo(-x, -y);
  const g = new T.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 2, curveSegments: 1 }); g.translate(0, 0, -(d / 2 - b)); boxes.set(key, g); return g;
}

/** A scene with its own set of paints. Paints are never shared between scenes: three.js would rebuild them every frame. */
function place(x = 0, y = 0) {
  const scene = new T.Scene(), root = new T.Group(), paints = {}; root.position.set(x, y, 0); scene.add(root);
  const paint = (color, rough = .7, more = {}) => (paints[color + rough + JSON.stringify(more)] ||= new T.MeshStandardMaterial({ color, roughness: rough, ...more }));
  const put = (geo, mat, x = 0, y = 0, z = 0, on = root) => { const m = new T.Mesh(geo, typeof mat === 'string' ? paint(mat) : mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; on.add(m); return m; };
  const box = (w, h, d, mat, x, y, z, on, r) => put(soft(w, h, d, r), mat, x, y, z, on);
  const rod = (a, b, h, mat, x, y, z, on, n = 24) => put(new T.CylinderGeometry(a, b, h, n), mat, x, y, z, on);
  const pin = (m, x, y, z, on = root) => { m.position.set(x, y, z); on.add(m); return m; };
  const hang = () => { const g = new T.Group(); root.add(g); return g; };
  return { scene, root, paint, put, box, rod, pin, hang, dirty: true };
}

// ---------------------------------------------------------------- the rooms
const RW = 6, RH = 3, RD = 4.2, MID = 3.08, UP = 3.2;
const AT = [null, [-MID, 0], [-MID, UP], [MID, UP], [MID, 0]];   // front desk, office, sales, stockroom
const WALL = [null, '#1590e6', '#f4b91f', '#1fae58', '#f0543f'], FLOOR = [null, '#c99a63', '#6d7a72', '#c99a63', '#8b918c'];

function shell(n, lampPx, env, small) {
  const r = place(...AT[n]), { scene, box, paint, rod } = r, wall = paint(WALL[n], .92), trim = CREAM;
  box(RW, .12, RD, paint(FLOOR[n], .55), 0, -.06, 0, r.root, .01); box(RW, RH, .1, wall, 0, RH / 2, -RD / 2 - .05, r.root, .01);
  for (const s of [-1, 1]) box(.08, RH, RD, wall, s * (RW / 2 - .02), RH / 2, 0, r.root, .01);
  box(RW, .1, RD, trim, 0, RH + .05, 0, r.root, .01); box(RW - .16, .16, .05, trim, 0, .08, -RD / 2 + .03, r.root, .01);
  for (let i = 1; i < (n % 2 ? 9 : 0); i++) { const l = box(RW, .004, .012, '#8d673c', 0, .002, -RD / 2 + i * .47, r.root, .001); l.castShadow = false; }
  scene.environment = env; scene.environmentIntensity = .12;
  const LX = [0, -1.15, -.75, -.7, .5][n], sky = new T.HemisphereLight('#7f9bd0', '#1b2a20', .3), moon = new T.DirectionalLight('#9db9ff', .5), helper = new T.PointLight('#ffc44d', 0, 4.5, 1.6); moon.position.set(-4, 7, 12); scene.add(sky, moon, helper);
  const lamp = new T.SpotLight('#ffe2b0', 0, 14, 1.32, .9, 1); lamp.position.set(LX, RH - .3, 1.3); lamp.target.position.set(LX * .3, .2, -.35); lamp.castShadow = true; lamp.shadow.mapSize.set(lampPx, lampPx); lamp.shadow.bias = -.0006; lamp.shadow.normalBias = .02; lamp.shadow.radius = 5; lamp.shadow.camera.near = .2; lamp.shadow.autoUpdate = false; r.root.add(lamp, lamp.target);
  const wire = rod(.012, .012, .3, INK, LX, RH - .13, 1.3, r.root, 6), shade = rod(.09, .34, .22, INK, LX, RH - .36, 1.3), bulb = new T.Mesh(new T.SphereGeometry(.1, 16, 12), new T.MeshBasicMaterial({ color: '#000', toneMapped: false })); wire.castShadow = shade.castShadow = false; r.pin(bulb, LX, RH - .47, 1.3);
  const warm = new T.Color('#ffe9bd'), cold = new T.Color('#7f9bd0'), dawn = new T.Color('#ffc48a');
  r.light = (on, day, gold, at) => {
    lamp.intensity = 34 * on * (1 - .35 * day); bulb.material.color.copy(warm).multiplyScalar(.12 + .9 * on);
    sky.intensity = mix(.3, 1.5, day) + .75 * on; sky.color.copy(cold).lerp(warm, max(on, day)); moon.intensity = mix(.5, 1.6, day) + .55 * on * (1 - day); moon.color.set('#9db9ff').lerp(dawn, max(on * .8, day));
    helper.intensity = gold; helper.position.copy(at); lamp.shadow.needsUpdate = r.dirty; r.dirty = false;
  };
  return r;
}

/** Someone's speech or a message, floating in the room. */
const bubble = (w, h, draw) => card(w, h, 190, (g, W, H, s) => { paper(g, W, H, 34, '#fff'); draw(g, W, H, s); }, { lit: true });

function frontDesk(o) {
  const r = shell(1, ...o), { box, rod, pin, paint, hang } = r, wood = paint('#e9dcc0', .5);
  // The counter and its phone, drawn big so the ringing reads from across the street.
  box(2.7, 1, .78, wood, .55, .5, .35); box(2.86, .09, .94, INK, .55, 1.04, .35); box(2.72, .16, .8, YELLOW, .55, .62, .36);
  const phone = hang(); phone.position.set(-.15, 1.09, .38); phone.rotation.y = -.15;
  const base = box(.62, .16, .52, paint(RED, .35), 0, .08, 0, phone, .06); base.rotation.x = .12; box(.3, .02, .26, CREAM, .12, .175, .02, phone, .008); for (let i = 0; i < 12; i++) box(.055, .025, .045, INK, .03 + (i % 3) * .09, .19 - floor(i / 3) * .008, -.07 + floor(i / 3) * .065, phone, .008);
  const hand = new T.Group(); phone.add(hand); hand.position.set(-.18, .22, .0); box(.12, .09, .58, paint(RED, .35), 0, .06, 0, hand, .04); box(.16, .12, .15, paint(RED, .35), 0, 0, -.22, hand, .05); box(.16, .12, .15, paint(RED, .35), 0, 0, .22, hand, .05);
  const cord = []; for (let i = 0; i < 11; i++) cord.push(r.put(new T.TorusGeometry(.035, .011, 6, 10), RED, -.42 - i * .008, .06, .24 - i * .045, phone));
  const mon = hang(); mon.position.set(1.35, 1.09, .3); mon.rotation.y = -.3; box(.2, .28, .1, INK, 0, .14, 0, mon); box(.4, .03, .26, INK, 0, .015, 0, mon, .01); box(.86, .56, .06, INK, 0, .52, .02, mon, .03);
  const scr = card(.78, .48, 220, (g, W, H, s) => { g.fillStyle = s ? CREAM : '#12301f'; g.fillRect(0, 0, W, H); if (!s) return; g.fillStyle = GREEN; g.fillRect(0, 0, W, 26); word(g, 'Call summary', 10, 14, 15); g.fillStyle = '#b9b19d'; for (let i = 0; i < s; i++) g.fillRect(12, 40 + i * 15, [120, 96, 132, 70][i], 6); }, { lit: true }); pin(scr, 0, .52, .055, mon);
  // Door with its sign, waiting chair, plant.
  const door = hang(); door.position.set(-2.1, 0, -RD / 2 + .04); box(1.16, 2.24, .1, CREAM, 0, 1.12, 0, door, .02); box(.98, 2.08, .06, INK, 0, 1.06, .04, door, .02); const glass = box(.8, 1.62, .04, paint('#27415f', .12), 0, 1.24, .07, door, .01); rod(.025, .025, .34, YELLOW, .4, 1.02, .13, door, 10);
  const sign = card(.6, .27, 260, (g, W, H, s) => { paper(g, W, H, 14, s ? GREEN : RED); word(g, s ? 'OPEN' : 'CLOSED', W / 2, H / 2 + 2, 34, s ? INK : '#fff', 'center'); }); pin(sign, 0, 1.55, .115, door);
  const seat = hang(); seat.position.set(-2.15, 0, .35); seat.rotation.y = .5; box(.62, .1, .6, paint(YELLOW, .6), 0, .46, 0, seat); box(.62, .62, .1, paint(YELLOW, .6), 0, .82, -.27, seat); for (const [x, z] of [[-.25, -.24], [.25, -.24], [-.25, .24], [.25, .24]]) rod(.025, .02, .44, INK, x, .22, z, seat, 8);
  plant(r, 2.5, -1.45, 1.15);
  // The week on the wall, and a clock that keeps the story's time.
  const DAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI'], cal = card(2.05, 1.34, 230, (g, W, H, s) => {
    paper(g, W, H, 16, CREAM); g.fillStyle = INK; g.fillRect(0, 0, W, 56); const cw = W / 5, ch = (H - 56) / 4;
    DAYS.forEach((d, i) => word(g, d, cw * (i + .5), 30, 27, '#fff', 'center')); g.strokeStyle = '#cfc6b0'; g.lineWidth = 2; for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(cw * i, 56); g.lineTo(cw * i, H); g.stroke(); } for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(0, 56 + ch * i); g.lineTo(W, 56 + ch * i); g.stroke(); }
    [[0, 0, BLUE], [0, 2, GREEN], [1, 1, BLUE], [2, 0, GREEN], [2, 3, BLUE], [4, 1, GREEN], [3, 3, BLUE]].forEach(([d, y, c]) => { g.fillStyle = c; g.fillRect(cw * d + 7, 56 + ch * y + 7, cw - 14, ch - 14); });
  }); cal.say(1); pin(cal, .62, 2.0, -RD / 2 + .035); box(2.13, 1.42, .05, INK, .62, 2.0, -RD / 2 + .005, r.root, .02);
  const slot = card(.52, .4, 260, (g, W, H) => { paper(g, W, H, 16, YELLOW); word(g, '10:00', W / 2, H * .36, 40, INK, 'center'); word(g, 'Furnace', W / 2, H * .74, 25, INK, 'center'); }); slot.say(1); pin(slot, .62 + 2.05 * .2, 2.0 + .06, -RD / 2 + .09);
  const clock = hang(); clock.position.set(2.3, 2.3, -RD / 2 + .06); const face = rod(.3, .3, .06, CREAM, 0, 0, 0, clock, 40); face.rotation.x = PI / 2; const rim = r.put(new T.TorusGeometry(.3, .03, 8, 40), INK, 0, 0, .03, clock); rim.castShadow = false; const hands = [[.15, .035], [.23, .022]].map(([l, w]) => { const h = new T.Group(); h.position.z = .05; clock.add(h); box(w, l, .012, INK, 0, l / 2 - .02, 0, h, .004); return h; });
  const ask = bubble(2.3, .82, (g, W, H) => { word(g, 'After-hours call', 26, 32, 20, '#4b5a50', 'left', 700); word(g, '“Furnace tune-up, please.', 26, 74, 28, INK, 'left', 700); word(g, 'Is Thursday open?”', 26, 112, 28, INK, 'left', 700); }); ask.say(1); pin(ask, -1.72, 2.0, .9); ask.rotation.y = -.12;
  r.act = (a, t, move) => {
    const ring = a > .02 && a < .24, up = ramp(a, .2, .3) * (1 - ramp(a, .72, .84)), shake = ring && move ? sin(t * 55) * (sin(t * 5) > -.2 ? 1 : 0) : 0;
    phone.rotation.z = shake * .035; hand.position.y = .22 + up * .34 + (ring ? abs(shake) * .025 : 0); hand.rotation.z = up * .5 + shake * .05; cord.forEach((c, i) => { c.position.y = .06 + up * .24 * (1 - i / 11); });
    const s = pop(lin(a, .24, .36)) * (1 - ramp(a, .8, .9)); ask.visible = s > .01; ask.scale.setScalar(max(s, .01));
    const k = pop(lin(a, .62, .76)); slot.visible = k > .01; slot.scale.setScalar(max(k, .01) * (1 + .12 * (k > .99 && a < .95 ? sin((a - .76) * 16) ** 2 : 0))); scr.say(floor(lin(a, .7, 1) * 4.01));
    if (up > 0 && up < 1 || ring || (k > 0 && k < 1)) r.dirty = true;
  };
  r.time = (h) => { hands[0].rotation.z = -h / 12 * 2 * PI; hands[1].rotation.z = -h * 2 * PI; };
  r.day = (d) => { sign.say(d > .6); glass.material.color.set(d > .5 ? '#ffd3a0' : '#27415f'); glass.material.emissive.set('#ff9d4d'); glass.material.emissiveIntensity = d * .7; };
  r.path = (a) => (a < .3 ? [mix(-.9, -.15, ramp(a, 0, .16)), 1.75 + .1 * sin(a * 20), .8] : [mix(-.15, .55, ramp(a, .38, .64)), mix(1.7, 2.5, ramp(a, .38, .6)), mix(.8, -1.2, ramp(a, .38, .64))]);
  return r;
}

function plant(r, x, z, s) {
  const g = r.hang(); g.position.set(x, 0, z); g.scale.setScalar(s); r.rod(.2, .15, .34, CREAM, 0, .17, 0, g); r.rod(.18, .18, .02, '#3b2a1b', 0, .335, 0, g);
  for (let i = 0; i < 9; i++) { const l = r.put(new T.SphereGeometry(.13, 10, 8), i % 2 ? '#2b9a4f' : '#1f7d3f', 0, 0, 0, g), a = i * 2.4; l.scale.set(.55, 2.5, .28); l.position.set(cos(a) * .15, .66 + (i % 3) * .13, sin(a) * .15); l.rotation.set(sin(a) * .5, -a, -cos(a) * .5); }
}
const legs = (r, w, d, h, on, c = INK) => { for (const x of [-1, 1]) for (const z of [-1, 1]) r.box(.06, h, .06, c, x * (w / 2 - .08), h / 2, z * (d / 2 - .08), on, .012); };

function office(o) {
  const r = shell(2, ...o), { box, rod, pin, paint, hang } = r, NEED = 14;
  const desk = hang(); desk.position.set(.25, 0, -.35); box(3.5, .09, 1.05, paint('#e9dcc0', .5), 0, .86, 0, desk); legs(r, 3.5, 1.05, .82, desk);
  const mon = hang(); mon.position.set(.55, .9, -.55); box(.26, .3, .1, INK, 0, .15, -.03, mon); box(.5, .03, .32, INK, 0, .015, 0, mon, .01); box(1.72, 1.06, .07, INK, 0, .8, 0, mon, .04);
  const ROWS = [['Paint', '$212.40'], ['Fasteners', '$88.15'], ['Truck repair', '$146.00'], ['Steel', '$930.75'], ['Uniforms', '$64.20'], ['Freight', '$310.00'], ['Office supplies', '$45.60']];
  const scr = card(1.62, .96, 230, (g, W, H, n) => {
    g.fillStyle = CREAM; g.fillRect(0, 0, W, H); g.fillStyle = INK; g.fillRect(0, 0, W, 34); word(g, 'Invoices', 14, 18, 20, '#fff'); word(g, n + ' of 40', W - 14, 18, 18, YELLOW, 'right');
    const from = max(0, n - 7); for (let i = 0; i < min(7, n); i++) { const [a, b] = ROWS[(from + i) % 7], y = 52 + i * 26; if (i % 2 === 0) { g.fillStyle = '#e8dfca'; g.fillRect(0, y - 13, W, 26); } word(g, a, 14, y, 17, INK, 'left', 700); word(g, b, W - 14, y, 17, INK, 'right'); }
  }, { lit: true }); pin(scr, 0, .8, .042, mon);
  box(.8, .03, .26, INK, .5, .92, .05, r.root, .01);
  // The pile, the sheets on their way, and the tray for the one it is not sure about.
  const sheets = []; const stack = []; for (let i = 0; i < 22; i++) { const s = box(.56, .018, .74, i % 5 === 3 ? '#ffe9a0' : '#fbf8ee', -1.05 + sin(i * 7.1) * .035, .915 + i * .0195, -.3 + cos(i * 5.3) * .03, r.root, .004); s.rotation.y = sin(i * 3.7) * .14; stack.push(s); }
  const bill = (g, W, H, odd) => { g.fillStyle = '#fffdf5'; g.fillRect(0, 0, W, H); g.fillStyle = odd ? RED : BLUE; g.fillRect(12, 12, 44, 14); g.fillStyle = '#9aa39c'; for (let i = 0; i < 6; i++) g.fillRect(12, 42 + i * 14, [90, 74, 96, 60, 84, 40][i], 5); word(g, odd ? '$1,?40' : '$212.40', W - 10, H - 18, 20, odd ? RED : INK, 'right'); };
  for (let i = 0; i < NEED; i++) { const s = card(.56, .74, 200, bill, { both: true }); s.say(0); s.castShadow = true; pin(s, 0, -9, 0); sheets.push(s); }
  const odd = card(.56, .74, 200, bill, { both: true }); odd.say(1); pin(odd, 0, -9, 0);
  const tray = hang(); tray.position.set(2.42, 0, .25); box(.95, .74, .72, paint('#f7f1e4', .5), 0, .37, 0, tray); box(.8, .04, .62, paint(RED, .5), 0, .78, 0, tray, .01); for (const [x, z, w, d] of [[0, -.3, .8, .04], [-.4, 0, .04, .62], [.4, 0, .04, .62]]) box(w, .16, d, paint(RED, .5), x, .85, z, tray, .01);
  const tag = card(.86, .27, 230, (g, W, H) => { paper(g, W, H, 14, RED); word(g, 'ASK A PERSON', W / 2, H / 2 + 1, 21, '#fff', 'center'); }); tag.say(1); pin(tag, 0, .56, .37, tray);
  // Filing cabinet, binders and a chair.
  const cab = hang(); cab.position.set(-2.45, 0, -1.4); box(.82, 1.5, .8, paint('#3f6b8c', .45), 0, .75, 0, cab); for (let i = 0; i < 3; i++) { box(.72, .42, .04, paint('#4d7ea3', .45), 0, .28 + i * .47, .41, cab, .015); box(.24, .05, .04, CREAM, 0, .36 + i * .47, .45, cab, .012); } plantTop(r, cab);
  box(2.4, .07, .36, CREAM, .3, 2.42, -1.88); let x = -.75; for (let i = 0; i < 13; i++) { const w = .1 + (i * 7 % 4) * .018, h = .36 + (i * 5 % 3) * .04, b = box(w, h, .26, [RED, BLUE, CREAM, GREEN, INK][i * 3 % 5], x + w / 2, 2.455 + h / 2, -1.88, r.root, .012); if (i === 9) { b.rotation.z = -.16; x += .06; } x += w + .012; }
  const ch = hang(); ch.position.set(-.35, 0, .85); ch.rotation.y = 2.7; box(.58, .1, .56, INK, 0, .5, 0, ch); box(.56, .6, .09, INK, 0, .9, -.26, ch); rod(.035, .035, .42, '#9aa39c', 0, .26, 0, ch, 10); for (let i = 0; i < 5; i++) { const l = box(.3, .04, .05, '#9aa39c', cos(i * 1.257) * .15, .06, sin(i * 1.257) * .15, ch, .01); l.rotation.y = -i * 1.257; }
  r.act = (a) => {
    const f = lin(a, .06, .74) * (NEED + 2.6); stack.forEach((s, i) => { s.visible = i < 22 - floor(clamp(f / NEED) * 21); });
    let moving = false; const top = .93 + (1 - clamp(f / NEED)) * .4;
    sheets.forEach((s, i) => { const k = lin(f, i, i + 2.6); s.visible = k > 0 && k < 1; if (!s.visible) return; moving = true; const e = k * k * (3 - 2 * k); s.position.set(mix(-1.05, .8, e), mix(top, 1.72, e) + sin(k * PI) * .62, mix(-.3, -.4, e) + sin(k * PI) * .75); s.rotation.set(mix(-PI / 2, 0, e) + sin(k * 9 + i) * .22, sin(k * 5 + i) * .4, sin(k * 4 + i * 2) * .3); s.scale.setScalar(k > .82 ? mix(1, .15, (k - .82) / .18) : 1); });
    const k = lin(a, .66, .9), e = k * k * (3 - 2 * k); odd.visible = k > 0; odd.position.set(mix(-1.05, 2.42, e), mix(.95, .84, e) + sin(k * PI) * 1.05, mix(-.3, .25, e) + sin(k * PI) * .7); odd.rotation.set(-PI / 2 + sin(k * PI) * 1.1, 0, sin(k * PI) * .3 + e * .08); tag.scale.setScalar(1 + .16 * sin(lin(a, .88, 1) * PI));
    scr.say(round(clamp((f - 2.4) / NEED) * 39)); if (moving || (k > 0 && k < 1)) r.dirty = true;
  };
  r.path = (a) => (a < .66 ? [mix(-1.05, -.15, ramp(a, .02, .25)), 2.12 + .08 * sin(a * 30), .45] : [mix(-.15, 2.0, ramp(a, .68, .88)), mix(2.12, 1.75, ramp(a, .68, .9)), mix(.45, .75, ramp(a, .68, .88))]);
  return r;
}
function plantTop(r, on) { r.rod(.13, .1, .2, YELLOW, .15, 1.6, 0, on); for (let i = 0; i < 6; i++) { const l = r.put(new T.SphereGeometry(.09, 8, 6), '#2b9a4f', .15 + cos(i) * .1, 1.8 + (i % 2) * .07, sin(i) * .1, on); l.scale.set(.7, 1.5, .7); } }

function sales(o) {
  const r = shell(3, ...o), { box, rod, pin, paint, hang } = r;
  const desk = hang(); desk.position.set(-1.15, 0, -.5); box(2.6, .09, 1, paint('#e9dcc0', .5), 0, .86, 0, desk); legs(r, 2.6, 1, .82, desk);
  const lap = hang(); lap.position.set(-1.45, .91, -.35); lap.rotation.y = .22; box(1.05, .04, .7, '#b9c2bc', 0, .02, 0, lap, .015); box(.9, .01, .34, INK, 0, .043, -.08, lap, .004); const lid = new T.Group(); lid.position.set(0, .04, -.35); lid.rotation.x = -.2; lap.add(lid); box(1.05, .7, .035, '#b9c2bc', 0, .36, 0, lid, .015);
  const scr = card(.97, .62, 230, (g, W, H, s) => { g.fillStyle = CREAM; g.fillRect(0, 0, W, H); g.fillStyle = BLUE; g.fillRect(0, 0, W, 28); word(g, s ? 'New request' : 'Inbox', 10, 15, 17, INK); if (!s) { g.fillStyle = '#d8cfba'; for (let i = 0; i < 4; i++) g.fillRect(12, 46 + i * 24, 150 - i * 18, 8); return; } word(g, '“How much for a', 12, 58, 20); word(g, 'new deck, 12 x 16?”', 12, 86, 20); g.fillStyle = '#b9b19d'; g.fillRect(12, 112, 120, 7); }, { lit: true }); pin(scr, 0, .36, .021, lid);
  // A printer that turns the request into a quote.
  const prn = hang(); prn.position.set(-.3, .91, -.55); box(.78, .34, .58, paint('#eef1ee', .4), 0, .17, 0, prn, .05); box(.6, .05, .12, INK, 0, .3, .27, prn, .01); box(.62, .03, .34, '#cfd6d0', 0, .06, .4, prn, .01); const led = r.put(new T.SphereGeometry(.022, 10, 8), new T.MeshBasicMaterial({ color: GREEN, toneMapped: false }), .3, .29, .3, prn); led.castShadow = false;
  const page = (g, W, H, k) => { g.fillStyle = '#fffdf5'; g.fillRect(0, 0, W, H); const s = W / 260; word(g, 'QUOTE', 20 * s, 36 * s, 36 * s); g.fillStyle = GREEN; g.fillRect(20 * s, 60 * s, 220 * s, 7 * s); [['Deck, 12 x 16', '$6,900'], ['Railing', '$1,150'], ['Permit', '$190']].forEach(([a, b], i) => { const y = (96 + i * 36) * s; word(g, a, 20 * s, y, 21 * s, '#33443a', 'left', 700); word(g, b, 240 * s, y, 21 * s, INK, 'right'); }); g.fillStyle = '#cfc6b0'; g.fillRect(20 * s, 200 * s, 220 * s, 3 * s); word(g, '$8,240', 240 * s, 232 * s, 40 * s, INK, 'right'); };
  const little = card(.5, .64, 260, page, { both: true }); little.say(1); little.castShadow = true; pin(little, 0, -9, 0);
  // The board where drafts wait for a person.
  const ease = hang(); ease.position.set(1.5, 0, -1.2); ease.rotation.y = -.2; box(1.9, 1.96, .08, '#a87542', 0, 1.62, 0, ease, .03); box(1.74, 1.8, .03, '#d9a566', 0, 1.62, .045, ease, .01); for (const s of [-1, 1]) { const l = box(.08, 1.2, .08, '#a87542', s * .7, .5, .03, ease, .02); l.rotation.z = s * .1; }
  const big = card(1.02, 1.3, 260, page); big.say(1); pin(big, -.28, 1.6, .075, ease); const tack = r.put(new T.SphereGeometry(.045, 12, 10), paint(RED, .3), -.28, 2.2, .1, ease);
  const ok = card(.74, .62, 260, (g, W, H, s) => { g.fillStyle = YELLOW; g.fillRect(0, 0, W, H); word(g, 'Needs', 18, 46, 40); word(g, 'your OK', 18, 94, 40); g.strokeStyle = INK; g.lineWidth = 7; g.strokeRect(20, 122, 26, 26); }); ok.say(1); pin(ok, .48, 1.26, .1, ease); ok.rotation.z = -.07;
  plant(r, 2.55, .5, 1.2); const ch = hang(); ch.position.set(-1.5, 0, .75); ch.rotation.y = 2.9; box(.58, .1, .56, BLUE, 0, .5, 0, ch); box(.56, .6, .09, BLUE, 0, .9, -.26, ch); for (const [x, z] of [[-.23, -.22], [.23, -.22], [-.23, .22], [.23, .22]]) rod(.025, .02, .46, INK, x, .23, z, ch, 8);
  { const p = card(1.15, .8, 200, (g, W, H) => { g.fillStyle = CREAM; g.fillRect(0, 0, W, H); [.3, .42, .38, .6, .74].forEach((v, i) => { g.fillStyle = [BLUE, YELLOW, RED, BLUE, INK][i]; g.fillRect(24 + i * 38, H - 16 - v * 120, 28, v * 120); }); }); p.say(1); pin(p, -1.5, 2.2, -RD / 2 + .04); box(1.22, .87, .04, INK, -1.5, 2.2, -RD / 2 + .01, r.root, .01); }
  r.act = (a) => {
    scr.say(a > .08 ? 1 : 0); const k = lin(a, .3, .56), f = ramp(a, .56, .76); little.visible = k > 0 && f < 1;
    little.position.set(mix(-.3, 1.2, f), mix(1.0, 1.75, f) + sin(f * PI) * .4, mix(-.2 + k * .22, -1.0, f) + sin(f * PI) * .7); little.rotation.set(mix(-PI / 2 + .1, 0, f), 0, sin(f * PI) * .25); little.scale.setScalar(mix(1, 2, f)); led.material.color.set(k > 0 && k < 1 && floor(a * 60) % 2 ? YELLOW : GREEN);
    big.visible = tack.visible = f >= 1; const s = pop(lin(a, .82, .95)); ok.visible = s > .01; ok.scale.setScalar(max(.01, s)); if ((k > 0 && f < 1) || (s > 0 && s < 1)) r.dirty = true;
  };
  r.path = (a) => { const f = ramp(a, .56, .76); return a < .56 ? [mix(-1.7, -.35, ramp(a, .16, .34)), mix(1.95, 1.7, ramp(a, .16, .34)), .2] : [mix(-.35, 2.0, f), mix(1.7, 2.35, f) + sin(f * PI) * .3, mix(.2, -.75, f)]; };
  return r;
}

function stockroom(o) {
  const r = shell(4, ...o), { box, rod, pin, paint, hang } = r, low = [], tint = [BLUE, YELLOW, CREAM, GREEN];
  // Shelves: some bins full, three nearly out.
  const unit = hang(); unit.position.set(-1.15, 0, -1.45); for (const x of [-1.6, 0, 1.6]) for (const z of [-.3, .3]) box(.07, 2.55, .07, INK, x, 1.28, z, unit, .01); [.32, 1.02, 1.72, 2.42].forEach((y) => box(3.3, .06, .72, '#d9a566', 0, y, 0, unit, .012));
  const GAP = { '0,3': 1, '1,1': 1, '2,4': 1 };
  for (let s = 0; s < 3; s++) for (let i = 0; i < 6; i++) { const x = -1.35 + i * .54, y = .35 + s * .7, c = tint[(i * 3 + s * 5) % 4]; if (GAP[s + ',' + i]) { const b = box(.42, .13, .48, paint(c, .7), x, y + .065, .02, unit, .02), t = card(.4, .17, 200, (g, W, H, on) => { paper(g, W, H, 8, on ? RED : '#cfc6b0'); if (on) word(g, 'LOW', W / 2, H / 2 + 1, 24, '#fff', 'center'); }, { lit: true }); t.say(0); pin(t, x, y - .035, .385, unit); low.push({ x: -1.15 + x, y: y + .2, t, b }); } else { const h = .36 + ((i + s) % 3) * .07; box(.46, h, .5, paint(c, .75), x, y + h / 2, .02, unit, .02); box(.2, .1, .01, '#fff', x, y + h * .55, .275, unit, .002); } }
  const S = low.sort((a, b) => b.y - a.y);
  // The list on the wall, a workbench, a hand truck and tools.
  const tv = hang(); tv.position.set(1.75, 1.95, -RD / 2 + .1); box(1.72, 1.32, .08, INK, 0, 0, 0, tv, .04); const ITEMS = ['Filters, 16 x 20', 'Pipe tape', 'Work gloves, L'];
  const scr = card(1.62, 1.22, 230, (g, W, H, n) => { g.fillStyle = n ? CREAM : '#12301f'; g.fillRect(0, 0, W, H); if (!n) return; g.fillStyle = YELLOW; g.fillRect(0, 0, W, 56); word(g, 'Reorder list', 20, 30, 32); for (let i = 0; i < min(3, n); i++) { const y = 92 + i * 46; g.strokeStyle = INK; g.lineWidth = 4; g.strokeRect(20, y - 14, 26, 26); word(g, ITEMS[i], 62, y, 27, INK, 'left', 700); } if (n > 3) { paper(g, W, 0, 0, INK); g.fillStyle = INK; g.fillRect(0, H - 52, W, 52); word(g, 'Ready when you are', 20, H - 25, 25, YELLOW); } }, { lit: true }); pin(scr, 0, 0, .045, tv);
  const bench = hang(); bench.position.set(1.75, 0, -1.35); box(2, .1, .85, '#d9a566', 0, .9, 0, bench); legs(r, 2, .85, .86, bench, '#3f6b8c'); box(.56, .28, .3, paint(RED, .4), -.5, 1.09, .05, bench, .03); const hdl = r.put(new T.TorusGeometry(.12, .018, 8, 16, PI), INK, -.5, 1.23, .05, bench); hdl.castShadow = false; rod(.09, .09, .22, paint(BLUE, .4), .35, 1.06, .1, bench); rod(.07, .07, .16, YELLOW, .6, 1.03, -.05, bench);
  const cart = hang(); cart.position.set(.55, 0, .75); cart.rotation.y = -.35; box(1, .07, .72, '#3f6b8c', 0, .2, 0, cart, .02); for (const [x, z] of [[-.4, -.28], [.4, -.28], [-.4, .28], [.4, .28]]) { const w = rod(.09, .09, .06, INK, x, .09, z, cart, 16); w.rotation.x = PI / 2; } box(.52, .42, .5, paint('#d9a566', .8), -.18, .45, 0, cart, .02); box(.36, .3, .4, paint('#c78f4e', .8), .27, .39, .05, cart, .02); box(.4, .28, .4, paint('#d9a566', .8), -.15, .8, 0, cart, .02); for (const z of [-.3, .3]) rod(.02, .02, .8, INK, .5, .6, z, cart, 8); { const b = rod(.02, .02, .6, INK, .5, 1, 0, cart, 8); b.rotation.x = PI / 2; }
  r.act = (a) => { let n = 0; S.forEach((q, i) => { const on = a > .2 + i * .2; q.t.say(on ? 1 : 0); q.t.scale.setScalar(1 + .25 * sin(lin(a, .2 + i * .2, .32 + i * .2) * PI)); if (on) n++; }); scr.say(a > .82 ? 4 : n); };
  r.path = (a) => { const P = [[-2.6, 2.5], ...S.map((q) => [q.x, q.y + .1]), [1.7, 2.75]], u = lin(a, 0, .8) * 4, i = min(3, floor(u)), e = ramp(u - i, 0, .7); return [mix(P[i][0], P[i + 1][0], e), mix(P[i][1], P[i + 1][1], e), mix(-.62, -1.1, ramp(a, .66, .8)) + sin(e * PI) * .15]; };
  return r;
}

// ---------------------------------------------------------------- outside
function street(env, px) {
  const r = place(), { scene, root, box, rod, pin, paint, hang } = r; scene.environment = env; scene.environmentIntensity = .15;
  const W = MID + RW / 2 + .02, TOP = UP + RH + .1, brick = paint('#7d3b2c', .9);
  for (const s of [-1, 1]) { box(.22, TOP + .5, RD + .1, brick, s * (W + .11), (TOP + .5) / 2 - .1, -.02, root, .02); for (let i = 1; i < 14; i++) { const l = box(.004, .02, RD + .12, '#5d2a1f', s * (W + .222), i * .47, -.02, root, .002); l.castShadow = false; } }
  box(.14, TOP, RD, CREAM, 0, TOP / 2, 0, root, .02); box(2 * W, UP - RH + .02, RD + .04, CREAM, 0, (UP + RH) / 2 + .0, 0, root, .02);
  box(2 * W + .5, .22, RD + .4, INK, 0, TOP + .12, 0); box(2 * W + .62, .34, .16, brick, 0, TOP + .38, RD / 2 + .1, root, .03); box(2 * W + .7, .08, .24, CREAM, 0, TOP + .58, RD / 2 + .1, root, .02);
  box(1.2, .7, 1, '#8b918c', -3.7, TOP + .6, -.7); { const f = rod(.36, .36, .06, INK, -3.7, TOP + .97, -.7, root, 28); f.castShadow = false; } rod(.16, .16, .9, '#8b918c', 5, TOP + .6, -1);
  // The sign on the roof: tubes that hum on at night.
  const NAME = 'YOUR BUSINESS', letters = (blur) => card(7.4, 1.25, 150, (g, W, H, s) => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 118px ' + FONT; const k = min(1, (W - 60) / g.measureText(NAME).width); g.font = '800 ' + 118 * k + 'px ' + FONT; if (blur) { g.shadowColor = '#ffb300'; g.shadowBlur = 34; g.fillStyle = 'rgba(255,170,0,.55)'; g.fillText(NAME, W / 2, H / 2 + 6); g.fillText(NAME, W / 2, H / 2 + 6); } else { g.fillStyle = '#ffe27a'; g.fillText(NAME, W / 2, H / 2 + 6); } }, { lit: true });
  const glow = letters(true), name = letters(false); glow.say(1); name.say(1); glow.material.depthWrite = false; pin(glow, .6, TOP + 1.62, RD / 2 - .42); pin(name, .6, TOP + 1.62, RD / 2 - .38); box(7.5, .06, .06, INK, .6, TOP + 1.02, RD / 2 - .5, root, .01); box(7.5, .06, .06, INK, .6, TOP + 2.22, RD / 2 - .5, root, .01); for (let i = 0; i < 5; i++) { box(.07, 1.5, .07, INK, -2.8 + i * 1.7, TOP + 1.5, RD / 2 - .52, root, .01); const l = box(.05, 1.5, .05, INK, -2.8 + i * 1.7, TOP + .95, RD / 2 - 1, root, .01); l.rotation.x = .7; }
  // Ground, curb, road.
  const lawn = paint('#26352c', .95), g0 = new T.Mesh(new T.PlaneGeometry(160, 130), lawn); g0.rotation.x = -PI / 2; g0.position.set(0, -.26, 38); g0.receiveShadow = true; root.add(g0); box(30, .14, 3.4, '#8f978f', 0, -.19, RD / 2 + 1.5, root, .02); for (let i = -7; i < 8; i++) { const l = box(.03, .01, 3.4, '#6d756e', i * 2, -.115, RD / 2 + 1.5, root, .002); l.castShadow = false; } box(120, .02, 9, paint('#20262a', .9), 0, -.17, RD / 2 + 7.7, root, .005); for (let i = -10; i < 11; i++) box(1.3, .012, .12, YELLOW, i * 3, -.155, RD / 2 + 7, root, .002);
  // Street lamp, tree, van.
  const lp = hang(); lp.position.set(-8.3, -.12, 3.1); rod(.05, .08, 4.4, INK, 0, 2.2, 0, lp, 12); rod(.05, .05, .9, INK, .4, 4.38, 0, lp, 10).rotation.z = PI / 2; const head = box(.5, .1, .24, INK, .85, 4.36, 0, lp, .03), bulb = r.put(new T.BoxGeometry(.4, .03, .18), new T.MeshBasicMaterial({ color: '#ffd98a', toneMapped: false }), .85, 4.3, 0, lp); bulb.castShadow = head.castShadow = false;
  const tr = hang(); tr.position.set(-9.9, -.12, -1.2); rod(.12, .17, 1.7, '#5c3f28', 0, .85, 0, tr, 10); [[0, 2.5, 0, 1.05], [.6, 2.1, .3, .7], [-.6, 2.2, .2, .74], [.1, 3.2, -.1, .7]].forEach(([x, y, z, s]) => r.put(new T.SphereGeometry(s, 18, 14), paint('#1d6b3a', .95), x, y, z, tr));
  const van = hang(); van.position.set(8.55, -.12, 2.6); van.rotation.y = -.16; const vb = paint(CREAM, .35), y0 = .34;
  box(2.9, 1.5, 1.5, vb, .3, y0 + .85, 0, van, .12); box(1.05, .86, 1.44, vb, -1.55, y0 + .52, 0, van, .14); { const w = box(.05, .56, 1.24, paint('#27415f', .12), -1.27, y0 + 1.12, 0, van, .02); w.rotation.z = -.35; } box(.62, .48, 1.52, paint('#27415f', .12), -.72, y0 + 1.12, 0, van, .03); box(2.94, .2, 1.53, GREEN, .3, y0 + .55, 0, van, .02);
  for (const [x, z] of [[-1.35, .68], [1.05, .68], [-1.35, -.68], [1.05, -.68]]) { const w = rod(.33, .33, .24, INK, x, .33, z, van, 28); w.rotation.x = PI / 2; const h = rod(.16, .16, .26, '#cfd6d0', x, .33, z, van, 20); h.rotation.x = PI / 2; }
  const beam = [-.5, .5].map((z) => { const m = r.put(new T.SphereGeometry(.09, 14, 10), new T.MeshBasicMaterial({ color: '#39402f', toneMapped: false }), -2.06, y0 + .55, z, van); m.castShadow = false; return m; });

  // Sky, stars and Cleveland.
  const U = { uDay: { value: 0 } }, sky = new T.Mesh(new T.PlaneGeometry(260, 130), new T.ShaderMaterial({ uniforms: U, depthWrite: false, depthTest: false, vertexShader: 'varying vec2 v; void main(){ v=(modelMatrix*vec4(position,1.)).xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 v; uniform float uDay;
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      void main(){ float y=clamp(v.y/34.,0.,1.); vec3 n=mix(vec3(.022,.085,.075),vec3(.003,.012,.014),smoothstep(0.,.8,y)); vec3 d=mix(vec3(1.,.42,.13),vec3(.62,.16,.17),smoothstep(0.,.24,y)); d=mix(d,vec3(.13,.09,.2),smoothstep(.2,.62,y)); d=mix(d,vec3(.03,.05,.1),smoothstep(.55,1.,y));
        d+=vec3(1.,.62,.22)*exp(-length((v-vec2(9.,1.))*vec2(.55,1.))*.16)*.8; vec2 c=floor(v*1.6),f=fract(v*1.6)-.5; float s=h(c); float st=smoothstep(.09,0.,length(f-(vec2(h(c+3.),h(c+7.))-.5)*.7))*step(.955,s)*smoothstep(4.,12.,v.y)*(.35+.65*h(c+1.)); gl_FragColor=vec4(mix(n+st*.6,d,uDay),1.); #include <colorspace_fragment>
      }`.replace('; #include', ';\n#include') })); sky.position.set(0, 20, -42); sky.renderOrder = -9; sky.frustumCulled = false; scene.add(sky);
  const SPAN = 52, SKYX = 2; const city = [false, true].map((lights) => { const W = 2400, H = 760, c = sheet(W, H), g = c.getContext('2d'); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const block = (x, w, h) => { if (!lights) g.fillRect(x, H - h, w, h); else for (let a = x + 6; a < x + w - 7; a += 11) for (let b = H - h + 9; b < H - 8; b += 14) if (rnd() > .66) { g.fillStyle = rnd() > .3 ? '#ffc965' : '#bfe0ff'; g.globalAlpha = .35 + rnd() * .6; g.fillRect(a, b, 5, 7); } };
    const poly = (p) => { if (lights) return; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, H - y) : g.moveTo(x, H - y))); g.fill(); };
    g.fillStyle = '#fff'; for (let x = -10; x < W; ) { const w = 46 + rnd() * 70, h = 60 + rnd() * 120 * (1 - abs(x - 1150) / 1500); block(x, w, h); x += w + rnd() * 12; }
    // Terminal Tower: broad base, stepped shaft, cone and spire.
    block(860, 210, 250); block(905, 120, 420); block(923, 84, 480); block(936, 58, 520); poly([[936, 520], [994, 520], [972, 582], [958, 582]]); poly([[962, 580], [968, 580], [966, 640], [964, 640]]);
    // Key Tower: tallest, with the stepped pyramid top; 200 Public Square: broad, with a slanted crown.
    block(1130, 138, 560); block(1144, 110, 590); poly([[1144, 590], [1254, 590], [1212, 668], [1186, 668]]); poly([[1196, 664], [1202, 664], [1200, 750], [1198, 750]]); block(690, 140, 455); poly([[690, 455], [830, 455], [800, 500], [720, 500]]); block(1330, 120, 330); block(1480, 96, 270); block(560, 100, 280);
    if (lights) { g.globalAlpha = 1; g.fillStyle = '#ffe6a6'; [[936, 505, 58], [923, 466, 84], [1144, 578, 110]].forEach(([x, y, w]) => g.fillRect(x, H - y, w, 4)); g.fillStyle = '#ff5a47'; g.fillRect(1196, H - 752, 7, 7); g.fillRect(961, H - 642, 7, 7); }
    const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; const m = new T.Mesh(new T.PlaneGeometry(SPAN, SPAN * H / W), new T.MeshBasicMaterial({ map, transparent: true, toneMapped: false, depthWrite: false })); m.position.set(SKYX, SPAN * H / W / 2 - .9, -30 + lights * .05); m.renderOrder = -7 + lights; scene.add(m); return m; });

  const hemi = new T.HemisphereLight('#6f8fc4', '#16211a', .55), sun = new T.DirectionalLight('#9db9ff', 1), helper = new T.PointLight('#ffc44d', 0, 6, 1.6), post = new T.PointLight('#ffcf7a', 14, 9, 1.8); post.position.set(-7.45, 4.0, 3.1); scene.add(hemi, sun, sun.target, helper, post);
  sun.castShadow = true; sun.shadow.mapSize.set(px * 2, px * 2); Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 12, bottom: -5, near: 1, far: 50 }); sun.shadow.bias = -.0005; sun.shadow.normalBias = .04; sun.shadow.radius = 4; sun.shadow.autoUpdate = false; sun.shadow.needsUpdate = true;
  const L0 = new T.Color('#26352c'), L1 = new T.Color('#5f8458'), NIGHT = new T.Color('#0a1f1b'), DAWN = new T.Color('#57283a'), cool = new T.Color('#9db9ff'), gold = new T.Color('#ffb36b'), dim = new T.Color('#39402f'), bright = new T.Color('#fff3c9'); let last = -1;
  r.light = (day, power, amount, at, hum) => {
    U.uDay.value = day; lawn.color.copy(L0).lerp(L1, day); city[0].material.color.copy(NIGHT).lerp(DAWN, day); city[1].material.opacity = 1 - .8 * day; hemi.intensity = mix(.55, 1.5, day); hemi.color.set('#6f8fc4').lerp(new T.Color('#ffd9b8'), day); sun.intensity = mix(1, 3.2, day); sun.color.copy(cool).lerp(gold, day);
    if (abs(day - last) > .02 || last < 0) { last = day; sun.position.set(mix(-8, 15, day), mix(13, 7.5, day), 13); sun.shadow.needsUpdate = true; }
    post.intensity = 14 * (1 - day); bulb.material.color.set('#ffd98a').multiplyScalar(1 - .7 * day); name.material.opacity = (.35 + .65 * power) * hum; glow.material.opacity = power * hum * (1 - .45 * day); helper.intensity = amount; helper.position.copy(at); for (const b of beam) b.material.color.copy(dim).lerp(bright, ramp(day, .75, 1));
  };
  return r;
}

// ---------------------------------------------------------------- the stage
//        looking at        yaw   pitch  how much must fit
const VIEW = [[[1.25, 3.95, 0], -.34, .13, 16.1, 9.8], [[-3.0, 1.55, -.6], -.2, .1, 6.1, 3.3], [[-2.95, 4.75, -.6], .2, .09, 6.1, 3.3], [[3.1, 4.75, -.6], -.22, .09, 6.1, 3.3], [[3.05, 1.55, -.6], .2, .1, 6.1, 3.3], [[1.35, 3.95, 0], .27, .06, 15.8, 9.6]];
const HOURS = [20.6, 21.2, 23.67, 26.08, 28.5, 30.75];
const FOV = 24, SLOPE = tan(FOV * PI / 360);

export async function createShop(canvas, { dpr = 1, view, small = false, still = false, keep = false }) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: keep }); renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1.05; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.autoClear = false;
  const env = new T.PMREMGenerator(renderer).fromScene(new T.RoomEnvironment(), .04).texture, lampPx = small ? 512 : 1024, o = [lampPx, env, small];
  const out = street(env, lampPx), rooms = [null, frontDesk(o), office(o), sales(o), stockroom(o)], camera = new T.PerspectiveCamera(FOV, 1, .5, 120);

  // The helper: a bright bead, its glow, and the trail it leaves. Drawn last, so it always reads.
  const top = new T.Scene(), core = new T.Mesh(new T.SphereGeometry(.085, 20, 16), new T.MeshBasicMaterial({ color: '#fff6d6', toneMapped: false })), haloMap = dot('rgba(255,236,170,1)', 'rgba(255,190,50,.55)'); top.add(core);
  const spark = (s, op) => { const m = new T.Sprite(new T.SpriteMaterial({ map: haloMap, transparent: true, opacity: op, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false })); m.scale.setScalar(s); top.add(m); return m; };
  const halo = spark(1.25, .85), TAIL = small ? 14 : 26, tail = Array.from({ length: TAIL }, (_, i) => spark(mix(.5, .05, i / TAIL), .5 * (1 - i / TAIL))), past = [];

  let t = 0, q = 0, qTo = 0, s = .4, clock = 0, seen = true, paused = still, raf = 0, last = 0, px = 0, py = 0, mx = 0, my = 0, fade = 1; const pos = new T.Vector3(), aim = new T.Vector3(), local = new T.Vector3(), eye = new T.Vector3();
  const lampOn = [0, 0, 0, 0, 0];
  function size() { renderer.setPixelRatio(min(dpr, small ? 1.6 : 1.75)); renderer.setSize(view.w, view.h, false); camera.aspect = view.w / view.h; const [x, y] = view.shift || [0, 0]; if (x || y) camera.setViewOffset(view.w, view.h, x, y, view.w, view.h); else camera.clearViewOffset(); camera.updateProjectionMatrix(); }

  /** Where the helper is for a given moment. Between rooms it swings out over the street and in again. */
  const doing = (n, v) => lin(v, n - .46, n + .2);
  function whereabouts(v) {
    const n = clamp(floor(v + .5), 1, 4), here = (m, a) => { const [x, y, z] = rooms[m].path(a); return [AT[m][0] + x, AT[m][1] + y, z]; };
    const a = here(n, doing(n, v)), k = lin(v, n + .2, n + .54), b = lin(v, 1 - .46, 1 - .9); if (k <= 0 && b <= 0) return a;
    if (b > 0) { const e = ramp(b, 0, 1); return [mix(a[0], -6.9, e), mix(a[1], 2.3, e), mix(a[2], 3.4, e)]; }
    const e = ramp(k, 0, 1), c = n < 4 ? here(n + 1, 0) : [6.4, 3.1, 3.4]; return [mix(a[0], c[0], e), mix(a[1], c[1], e), mix(a[2], c[2], e) + sin(e * PI) * 3.4];
  }
  const show = { hold: 0 };
  function script(dt) {
    // At the top of the page the building runs its own night, about half a minute, then starts over.
    const own = q < .3; if (own && !still) { if (clock < 4.46) clock += dt / 6.2; else if ((show.hold += dt) > 3.4) { fade = max(0, fade - dt / 1.1); if (!fade) { clock = .3; show.hold = 0; s = .3; past.length = 0; } } } else { clock = max(clock, .3); show.hold = 0; }
    if (!(own && show.hold > 3.4)) fade = min(1, fade + dt / .8);
    const goal = own ? (still ? 4.46 : clock) : still && q < 4.5 ? q + .3 : q; s = still ? goal : s + clamp(goal - s, -dt * 5, dt * 5);
  }
  function frame(dt) {
    t += dt; q += (qTo - q) * (still || paused ? 1 : 1 - exp(-dt * 5.5)); if (abs(qTo - q) < .0005) q = qTo; script(dt);
    const day = ramp(q, 4.3, 5), i = min(4, floor(q)), e = ramp(q - i, .16, .84), A = VIEW[i], B = VIEW[i + 1], tall = view.tall ?? view.w / view.h < 1.15;
    // Camera: fit what matters into the part of the screen the words leave free.
    const need = ([, , , w, h]) => { const useW = tall ? .97 : .57, useH = tall ? .46 : .88, W = tall && w > 9 ? 13.4 : w; return max(W / (2 * SLOPE * camera.aspect * useW), h / (2 * SLOPE * useH)) + (w > 9 ? 1.6 : 1.4); };
    mx += (px - mx) * (1 - exp(-dt * 4)); my += (py - my) * (1 - exp(-dt * 4)); const drift = still ? 0 : 1, yaw = mix(A[1], B[1], e) + mx * .16 + drift * .035 * sin(t * .21), pitch = mix(A[2], B[2], e) + my * .05 + drift * .012 * sin(t * .17), dist = mix(need(A), need(B), e) + sin(e * PI) * (i > 0 && i < 4 ? 3.2 : 0);
    aim.set(mix(A[0][0], B[0][0], e), mix(A[0][1], B[0][1], e), mix(A[0][2], B[0][2], e)); if (tall && i === 0) aim.x -= .9 * (1 - e); if (tall && i === 4) aim.x -= .9 * e;
    if (tall) aim.y += (i === 0 ? 1 - e : 0) * dist * SLOPE * 2 * ((view.shift ? view.shift[1] / view.h : .13) * 1.25 - .05);   // on a phone the headline is above the building, the captions are below the rooms
    camera.position.set(aim.x + sin(yaw) * cos(pitch) * dist, aim.y + sin(pitch) * dist, aim.z + cos(yaw) * cos(pitch) * dist); camera.lookAt(aim);

    const [x, y, z] = whereabouts(s); pos.set(x + sin(t * 1.7) * .05 * drift, y + sin(t * 2.3) * .06 * drift, z); const alive = fade * (1 - ramp(q, 4.75, 5)); past.unshift(pos.clone()); if (past.length > TAIL * 2) past.length = TAIL * 2;
    const now = clamp(s, 0, 5), h0 = min(4, floor(now)), hour = mix(HOURS[h0], HOURS[h0 + 1], now - h0);
    for (let n = 1; n < 5; n++) {
      const r = rooms[n], done = ramp(s, n + .45, n + .75), on = ramp(s, n - .62, n - .36) * mix(1, q < .3 ? .72 : .5, done), want = max(on * fade, day * .8); lampOn[n] = want;
      r.act(doing(n, s), t, !paused && !still); local.copy(pos); r.light(want, day, 2.1 * alive * (pos.z < 2.6 ? 1 : .4), local);
    }
    rooms[1].time(hour % 12); rooms[1].day(day); const hum = still ? 1 : .94 + .06 * sin(t * 9) * sin(t * 2.7); out.light(day, 1, 5 * alive, pos, hum);
    core.position.copy(pos); halo.position.copy(pos); core.visible = alive > .02; core.scale.setScalar(max(.01, alive)); halo.material.opacity = .85 * alive * (.92 + .08 * sin(t * 3)); tail.forEach((m, k) => { const w = past[min(past.length - 1, k * 2 + 1)]; m.position.copy(w); m.material.opacity = .5 * (1 - k / TAIL) * alive; m.visible = !still && w.distanceTo(pos) > .04; });

    renderer.clear(); renderer.render(out.scene, camera); for (let n = 1; n < 5; n++) renderer.render(rooms[n].scene, camera); renderer.render(top, camera);
  }
  let slow = 0;
  const loop = (now) => { raf = requestAnimationFrame(loop); const dt = clamp((now - last) / 1000, 0, .1); last = now; frame(dt); slow = dt > .042 ? slow + 1 : max(0, slow - .5); if (slow > 40 && dpr > .8) { dpr = max(.8, min(dpr, 1.75) * .8); slow = 0; size(); } };
  const run = () => { const on = seen && !paused; if (on && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); } else if (!on && raf) { cancelAnimationFrame(raf); raf = 0; } };
  const once = () => { if (!raf) { if (q > .3 || qTo > .3) s = max(.3, qTo); frame(.0001); } };
  const api = {
    setView(v) { view = v; size(); once(); }, setSeen(v) { seen = v; run(); }, setPaused(v) { paused = v; run(); once(); }, setProgress(v) { qTo = v; once(); }, point(x, y) { px = x; py = y; },
    pose(o) { qTo = q = o.q; clock = s = o.s ?? max(.4, o.q); t = o.t ?? 1; paused = true; run(); past.length = 0; if (o.trail) for (let k = 60; k > 0; k--) past.unshift(new T.Vector3(...whereabouts(s - k * .004))); fade = 1; frame(.0001); frame(.0001); },
  };
  size(); for (let n = 1; n < 5; n++) rooms[n].dirty = true; frame(.001); run(); return api;
}
