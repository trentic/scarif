// Moving backgrounds: stars that glisten on the menu, and
// weather, traffic, embers… in front of each world (js/worlds.js). Each place
// gets one see-through canvas over its picture. Everything is worked out from
// the clock, so nothing has to be remembered between frames.
//
// The "Moving backgrounds" setting decides when: On (always), Off (never), or
// Default: in the 4:3 layout, unless the device asks for less motion.
import { onSettingsChange, settings } from './settings.js';

const S = 1080; // same drawing size as the worlds
const FRAME_MS = 1000 / 40;
const TAU = Math.PI * 2;

// Fixed random numbers: RND[i] describes particle i.
let n = 7;
const next = () => (n = (n * 16807) % 2147483647) / 2147483647;
const RND = Array.from({ length: 170 }, () => Array.from({ length: 6 }, next));

const wrap = (v, size) => ((v % size) + size) % size;
const wave = (v) => 0.5 + 0.5 * Math.sin(v);

function dot(c, x, y, r, color, alpha) {
  c.globalAlpha = alpha; c.fillStyle = color;
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
}
function line(c, x1, y1, x2, y2, width, color, alpha) {
  c.globalAlpha = alpha; c.strokeStyle = color; c.lineWidth = width;
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
}
function glow(c, x, y, r, color, alpha) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color); g.addColorStop(1, `${color}00`);
  c.globalAlpha = alpha; c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
}

// Stars that fade up and down; the biggest flash a little cross at their peak.
function stars(c, t, count, below, hidden = () => false) {
  for (let i = 0; i < count; i++) {
    const [a, b, size, speed, phase] = RND[i];
    const x = a * S, y = b * below;
    if (hidden(x, y)) continue;
    const shine = wave(t * (0.6 + speed * 1.7) + phase * TAU) ** 3;
    dot(c, x, y, 0.8 + size * 1.5, '#ffffff', 0.22 + shine * 0.78);
    if (size > 0.8 && shine > 0.35) {
      const l = 12 * (shine - 0.35);
      line(c, x - l, y, x + l, y, 1.2, '#ffffff', shine);
      line(c, x, y - l, x, y + l, 1.2, '#ffffff', shine);
    }
  }
}
// Something that crosses the picture once every `every` seconds: 0 → 1, or null.
function passing(t, every, takes, offset = 0) {
  const at = wrap(t + offset, every);
  return at < takes ? at / takes : null;
}

const EFFECTS = {
  stars(c, t) {
    stars(c, t, 150, S);
    const p = passing(t, 8, 0.9, 5);
    if (p !== null) {
      const k = Math.floor((t + 5) / 8) % 20, x = 120 + RND[k][0] * 600 + p * 420, y = 200 + RND[k][1] * 300 + p * 170;
      line(c, x - 110, y - 45, x, y, 2.5, '#dfe8ff', Math.sin(p * Math.PI) * 0.8);
    }
  },
  tatooine(c, t) {
    glow(c, 778, 400, 290, '#fff3c4', 0.18 + 0.2 * wave(t * 0.9));
    glow(c, 930, 290, 190, '#ffd0a0', 0.15 + 0.2 * wave(t * 0.7 + 2));
    for (let i = 0; i < 60; i++) { // blowing sand
      const [a, b, size, speed, phase] = RND[i];
      const x = wrap(a * 1300 + t * (90 + speed * 200), 1300) - 110;
      const y = 660 + b * 400 + Math.sin(t * 1.3 + phase * TAU) * 14;
      line(c, x - 20 - size * 60, y + 3, x, y, 1.5 + size * 2.5, '#ffe2a8', 0.16 + 0.4 * phase);
    }
  },
  coruscant(c, t) {
    stars(c, t, 50, 260);
    for (let i = 50; i < 100; i++) { // windows switching on and off
      const [a, b, , speed, phase] = RND[i];
      if (wave(t * (0.4 + speed) + phase * TAU) > 0.6) { c.globalAlpha = 0.85; c.fillStyle = i % 2 ? '#ffd45c' : '#7fd4ff'; c.fillRect(a * S, 660 + b * 400, 8, 12); }
    }
    for (let i = 0; i < 24; i++) { // speeder lanes
      const [a, , size, speed] = RND[i];
      const way = i % 2 ? 1 : -1, x = wrap(a * 1400 + way * t * (120 + speed * 230), 1400) - 160, y = 330 + (i % 8) * 54;
      line(c, x - way * (50 + size * 80), y, x, y, 4, i % 2 ? '#ffe27a' : '#7ff0ff', 0.4);
      dot(c, x, y, 4, '#ffffff', 0.95);
    }
  },
  hoth(c, t) {
    for (let i = 0; i < 150; i++) {
      const [a, b, size, speed, phase] = RND[i];
      const y = wrap(b * 1140 + t * (50 + size * 110), 1140) - 30;
      const x = wrap(a * 1160 + t * (24 + speed * 50) + Math.sin(t * 1.1 + phase * TAU) * 24, 1160) - 40;
      dot(c, x, y, 2 + size * 5, '#ffffff', 0.45 + 0.5 * speed);
    }
  },
  hyperspace(c, t) {
    glow(c, 540, 540, 300, '#e8fbff', 0.3 + 0.25 * wave(t * 1.4));
    for (let i = 0; i < 150; i++) {
      const [a, b, size, speed] = RND[i];
      const p = wrap(b + t * (0.16 + speed * 0.22), 1), from = 40 + p ** 2.4 * 820, to = from * (1.12 + p * 0.4);
      const cos = Math.cos(a * TAU), sin = Math.sin(a * TAU);
      line(c, 540 + cos * from, 540 + sin * from, 540 + cos * to, 540 + sin * to, 1 + p * (3 + size * 6), ['#ffffff', '#bfe9ff', '#7cc8ff'][i % 3], Math.min(1, p * 3) * 0.85);
    }
  },
  deathstar(c, t) {
    stars(c, t, 110, S, (x, y) => (x - 690) ** 2 + (y - 420) ** 2 < 280 ** 2);
    const chase = passing(t, 9, 4.5); // two fighters, one shooting at the other
    if (chase !== null) {
      const low = Math.floor(t / 9) % 2 * 260;
      const ship = (p) => [-120 + p * 1400, 760 + low / 3 - p * 330 - low * p * 0.4 + Math.sin(p * 9) * 34];
      const [x1, y1] = ship(chase), [x2, y2] = ship(chase - 0.14);
      for (const [x, y, color] of [[x1, y1, '#ffb27a'], [x2, y2, '#a9c8ff']]) {
        line(c, x - 56, y + 14, x, y, 5, color, 0.5);
        c.globalAlpha = 1; c.fillStyle = '#e9edf6'; c.beginPath(); c.moveTo(x + 26, y - 7); c.lineTo(x - 10, y - 9); c.lineTo(x - 4, y + 11); c.fill();
      }
      const shot = wrap(chase * 9, 1), x = x2 + (x1 - x2) * shot, y = y2 + (y1 - y2) * shot - 5;
      line(c, x - 30, y + 7, x, y, 5, '#5dff7a', 0.95);
    }
  },
  mustafar(c, t) {
    glow(c, 540, 800, 560, '#ff7a1a', 0.12 + 0.22 * wave(t * 1.1));
    for (let i = 0; i < 100; i++) {
      const [a, b, size, speed, phase] = RND[i];
      const p = wrap(b + t * (0.05 + speed * 0.09), 1);
      const x = a * S + Math.sin(t * 0.9 + phase * TAU) * 34 + p * 60;
      dot(c, x, 1000 - p * 960, 1.5 + size * 4.5, i % 3 ? '#ffd257' : '#ff8a3a', Math.sin(p * Math.PI) * (0.5 + 0.5 * wave(t * 5 + phase * TAU)));
    }
  },
  endor(c, t) {
    for (let i = 0; i < 4; i++) { // light through the trees
      const x = 140 + i * 260 + Math.sin(t * 0.25 + i) * 40;
      c.globalAlpha = 0.05 + 0.13 * wave(t * 0.6 + i * 1.8); c.fillStyle = '#f6ffb8';
      c.beginPath(); c.moveTo(x, -20); c.lineTo(x + 90, -20); c.lineTo(x - 160, 900); c.lineTo(x - 330, 900); c.fill();
    }
    for (let i = 0; i < 46; i++) { // fireflies
      const [a, b, size, speed, phase] = RND[i];
      const x = a * S + Math.sin(t * (0.2 + speed * 0.4) + phase * TAU) * 80, y = 250 + b * 760 + Math.cos(t * (0.3 + size * 0.4) + a * TAU) * 60;
      const shine = wave(t * (0.8 + speed * 1.6) + phase * TAU) ** 2;
      dot(c, x, y, 9 + size * 9, '#eaff7a', shine * 0.25);
      dot(c, x, y, 2.5 + size * 3, '#fbffd0', shine);
    }
  },
  kamino(c, t) {
    const far = passing(t, 11, 1.6, 4); // a soft flash of lightning behind the clouds
    if (far !== null) glow(c, 250 + RND[Math.floor((t + 4) / 11) % 20][0] * 600, 160, 620, '#d9fbff', Math.sin(far * Math.PI) * 0.4);
    for (let i = 0; i < 150; i++) {
      const [a, b, size, speed] = RND[i];
      const y = wrap(b * 1240 + t * (650 + speed * 500), 1240) - 100, x = wrap(a * 1300 - y * 0.28, 1300) - 60, l = 30 + size * 55;
      line(c, x + l * 0.28, y - l, x, y, 1.5 + size * 2, '#d9fbff', 0.2 + 0.35 * speed);
    }
  },
  bespin(c, t) {
    for (let i = 0; i < 9; i++) { // clouds sliding past
      const [a, , size, speed] = RND[i];
      const x = wrap(a * 1700 + t * (12 + speed * 26), 1700) - 310, y = 590 + i * 50, w = 130 + size * 130;
      c.globalAlpha = 0.24; c.fillStyle = i % 2 ? '#ffe3d2' : '#ffc2d0';
      c.beginPath(); c.ellipse(x, y, w, 22 + size * 14, 0, 0, TAU); c.ellipse(x + w * 0.3, y - 18, w * 0.5, 24 + size * 12, 0, 0, TAU); c.fill();
    }
    for (let i = 20; i < 25; i++) { // cloud cars
      const [a, b, , speed] = RND[i];
      const way = i % 2 ? 1 : -1, x = wrap(a * 1400 + way * t * (70 + speed * 80), 1400) - 160, y = 330 + b * 260 + Math.sin(t + i) * 10;
      line(c, x - way * 60, y, x, y, 4, '#fff4d6', 0.45); dot(c, x, y, 6, '#ff7a2e', 1);
    }
  },
};

// --- running it --------------------------------------------------------------------

const surfaces = new Set();
const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
let layout = '';
let running = false;
let last = 0;

// Puts a moving layer on `el`, on top of its background and under its contents.
export function animate(el, world) {
  let s = [...surfaces].find((x) => x.el === el);
  if (!s) {
    const canvas = document.createElement('canvas');
    canvas.className = 'motion';
    canvas.setAttribute('aria-hidden', 'true');
    el.prepend(canvas);
    s = { el, canvas, c: canvas.getContext('2d'), added: performance.now(), measured: -1e9 };
    surfaces.add(s);
  }
  s.draw = EFFECTS[world] || EFFECTS.stars;
  el.classList.add('live');
  return el;
}

// Told the layout's name whenever it changes (js/stage.js).
export function setLayout(name) { layout = name; update(); }
function update() {
  const on = settings.motion === 'on' || (settings.motion === 'default' && layout !== 'portrait' && !calm.matches);
  document.documentElement.classList.toggle('moving', on);
  surfaces.forEach((s) => { s.measured = -1e9; });
  if (on && !running) { running = true; requestAnimationFrame(frame); }
  if (!on) running = false;
}
calm.addEventListener('change', update);
onSettingsChange((key) => { if (key === 'motion') update(); });
window.addEventListener('resize', () => surfaces.forEach((s) => { s.measured = -1e9; }));

function frame(now) {
  if (!running) return;
  requestAnimationFrame(frame);
  if (now - last < FRAME_MS - 4) return;
  last = now;
  for (const s of surfaces) {
    if (!s.el.isConnected) { if (now - s.added > 3000) surfaces.delete(s); continue; }
    if (now - s.measured > 1000) measure(s, now);
    const { c, canvas, box } = s;
    if (!box) continue;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.setTransform(box.k, 0, 0, box.k, box.x, box.y);
    c.lineCap = 'round';
    s.draw(c, now / 1000);
  }
}

// Lines the canvas up with the picture behind it (css: center 62% / cover).
function measure(s, now) {
  s.measured = now;
  const r = s.canvas.getBoundingClientRect(); // smaller than `el` with the green screen on
  const sharp = Math.min(window.devicePixelRatio || 1, 1.5);
  const w = Math.round(r.width * sharp), h = Math.round(r.height * sharp);
  if (!w || !h) { s.box = null; return; }
  if (s.canvas.width !== w) s.canvas.width = w;
  if (s.canvas.height !== h) s.canvas.height = h;
  const k = Math.max(w, h) / S;
  s.box = { k, x: (w - S * k) / 2, y: (h - S * k) * 0.62 };
}
