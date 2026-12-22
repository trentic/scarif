// The places behind the characters and games: nine drawn landscapes, each with
// its own colours. They're made in the browser as SVG pictures and used as CSS
// backgrounds: give any element the classes from `worldClass(name)`.
// `draw(r, true)` leaves out whatever js/motion.js moves (rain, stars, embers…).
// `shade` is the dark tint text sits on in that world (css: --shade).

// Seeded random numbers, so a place always looks the same.
function randomizer(seed) {
  let n = seed;
  const next = () => (n = (n * 16807) % 2147483647) / 2147483647;
  return (a, b) => a + next() * (b - a);
}
const S = 1080; // the drawings are square; the sides get cropped as needed

const sky = (...stops) => `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">${stops.map(([at, c]) => `<stop offset="${at}" stop-color="${c}"/>`).join('')}</linearGradient><rect width="${S}" height="${S}" fill="url(#sky)"/>`;
const hills = (y, height, fill, phase) => {
  let d = `M0 ${S}V${y}`;
  for (let x = 0; x <= S; x += 20) d += `L${x} ${(y + Math.sin((x / S) * 5 + phase) * height + Math.sin((x / S) * 11 + phase * 2) * height * 0.3).toFixed(1)}`;
  return `<path d="${d}V${S}Z" fill="${fill}"/>`;
};
const peaks = (r, y, height, step, fill) => {
  let d = `M0 ${S}`;
  for (let x = 0; x <= S + step; x += step) d += `L${x} ${(y - r(0.15, 1) * height).toFixed(1)}`;
  return `<path d="${d}V${S}Z" fill="${fill}"/>`;
};
const stars = (r, count, below, live) => { const all = Array.from({ length: count }, () => `<circle cx="${r(0, S).toFixed(0)}" cy="${r(0, below).toFixed(0)}" r="${r(1, 3).toFixed(1)}" fill="#fff" opacity="${r(0.3, 1).toFixed(2)}"/>`).join(''); return live ? '' : all; };

const WORLDS = {
  tatooine: { shade: '#4a1220', draw: () => {
    const sun = (x, y, size, fill) => `<circle cx="${x}" cy="${y}" r="${size * 1.5}" fill="${fill}" opacity="0.6" filter="url(#haze)"/><circle cx="${x}" cy="${y}" r="${size}" fill="${fill}"/>`;
    return `${sky([0, '#4b1a6b'], [0.25, '#c2316b'], [0.48, '#ff7a32'], [0.66, '#ffd257'])}${sun(778, 400, 118, '#fff3c4')}${sun(930, 290, 74, '#ffd0a0')}
<path d="M0 710V590L108 584L140 640L216 646L248 710ZM648 710L691 638H842L886 710Z" fill="#b8406a" opacity="0.75"/>${hills(690, 14, '#e8752c', 1)}
<path d="M300 712A60 54 0 0 1 420 712ZM444 712V598H452V620H466V628H452V650H470V658H452V712Z" fill="#5e1f45"/>${hills(766, 20, '#f08a35', 3)}${hills(895, 24, '#b34516', 5)}`;
  } },
  coruscant: { shade: '#0b0836', draw: (r, live) => {
    let out = `${sky([0, '#0a0a3a'], [0.35, '#3420a0'], [0.62, '#a42bd1'], [0.85, '#ff5fa8'])}${stars(r, 60, 430, live)}`;
    [[0.5, '#5a2cc0', '#ff9ad6', 0.5], [0.64, '#2d1b8c', '#7fd4ff', 0.75], [0.8, '#130c4d', '#ffd45c', 0.95]].forEach(([at, fill, light, glow], n) => {
      let windows = '';
      for (let x = -20; x < S;) {
        const w = Math.round(r(44, 100) * (1 + n * 0.25));
        const top = Math.round(S * at - r(0, 260));
        out += `<path d="M${x} ${S}V${top}${r(0, 1) < 0.3 ? `L${x + w / 2} ${top - Math.round(r(60, 130))}` : `L${x + Math.round(w * 0.2)} ${top - 22}H${x + Math.round(w * 0.8)}`}L${x + w} ${top}V${S}Z" fill="${fill}"/>`;
        for (let y = top + 18; y < S; y += 26) for (let wx = x + 10; wx < x + w - 12; wx += 18) if (r(0, 1) < 0.24) windows += `M${wx} ${y}h8v12h-8z`;
        x += w + Math.round(r(0, 14));
      }
      out += `<path d="${windows}" fill="${light}" opacity="${glow}"/>`;
    });
    if (!live) for (let i = 0; i < 9; i++) out += `<rect x="${r(0, S).toFixed(0)}" y="${r(320, 750).toFixed(0)}" width="${r(50, 150).toFixed(0)}" height="5" rx="2" fill="${i % 2 ? '#ffe27a' : '#7ff0ff'}" opacity="0.9"/>`;
    return out;
  } },
  hoth: { shade: '#0c3a6e', draw: (r, live) => {
    const walker = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})" fill="#274a6e"><path d="M0 0H120L132 20V56L120 66H0L-10 50V14ZM138 14H156V6H196L204 20V44H156V36H138ZM204 28H226V34H204Z"/>${[4, 30, 82, 108].map((v, i) => `<path d="M${v} 62H${v + 12}L${v + (i % 2 ? 18 : 10)} 104L${v + 14} 158H${v + 24}V168H${v - 8}V158H${v}L${v - 2} 104Z"/>`).join('')}</g>`;
    return `${sky([0, '#1577d6'], [0.5, '#66c5ff'], [0.75, '#e4f8ff'])}${peaks(r, 740, 400, 90, '#8fd2f7')}${peaks(r, 740, 230, 80, '#c3e9fb')}${hills(740, 10, '#eefaff', 2)}${walker(430, 590, 1)}${walker(300, 668, 0.45)}${hills(850, 16, '#c9ebfb', 4)}`;
  } },
  hyperspace: { shade: '#081040', draw: (r, live) => {
    let out = `<radialGradient id="tunnel"><stop offset="0" stop-color="#e8fbff"/><stop offset="0.18" stop-color="#4fb4ff"/><stop offset="0.6" stop-color="#1240c4"/><stop offset="1" stop-color="#050a3c"/></radialGradient><rect width="${S}" height="${S}" fill="#050a3c"/><circle cx="540" cy="540" r="860" fill="url(#tunnel)"/>`;
    if (!live) for (let i = 0; i < 150; i++) {
      const a = r(0, 6.283), near = r(60, 560), far = near * r(1.3, 2.1), w = r(0.004, 0.013);
      const at = (d, angle) => `${(540 + Math.cos(angle) * d).toFixed(0)} ${(540 + Math.sin(angle) * d).toFixed(0)}`;
      out += `<path d="M${at(near, a)}L${at(far, a - w)}L${at(far, a + w)}Z" fill="${['#fff', '#bfe9ff', '#7cc8ff'][i % 3]}" opacity="${r(0.4, 1).toFixed(2)}"/>`;
    }
    return out;
  } },
  deathstar: { shade: '#2a0418', draw: (r, live) => {
    let out = `${sky([0, '#1a0420'], [0.6, '#6b0f2e'], [1, '#e0301e'])}${stars(r, 70, S, live)}<clipPath id="ball"><circle cx="690" cy="420" r="270"/></clipPath><radialGradient id="steel" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stop-color="#e6e9f0"/><stop offset="0.6" stop-color="#8b91a6"/><stop offset="1" stop-color="#3a2f4d"/></radialGradient><circle cx="690" cy="420" r="270" fill="url(#steel)"/><g clip-path="url(#ball)"><rect x="420" y="414" width="540" height="13" fill="#3b3550"/>`;
    for (let i = 0; i < 60; i++) out += `<rect x="${r(420, 940).toFixed(0)}" y="${r(150, 690).toFixed(0)}" width="${r(16, 80).toFixed(0)}" height="${r(5, 15).toFixed(0)}" fill="#4d4762" opacity="0.38"/>`;
    return `${out}</g><circle cx="600" cy="308" r="66" fill="#5b5670"/><circle cx="608" cy="313" r="47" fill="#8b91a6"/>`;
  } },
  mustafar: { shade: '#2c0505', draw: (r, live) => {
    let sparks = '';
    const out = `${sky([0, '#1c0410'], [0.35, '#7a1010'], [0.6, '#ff5a1f'], [0.72, '#ffb13d'])}`;
    for (let i = 0; i < 50; i++) sparks += `<circle cx="${r(0, S).toFixed(0)}" cy="${r(120, 760).toFixed(0)}" r="${r(2, 6).toFixed(1)}" fill="#ffd257" opacity="${r(0.3, 1).toFixed(2)}"/>`;
    return `${out}${live ? '' : sparks}${peaks(r, 720, 430, 110, '#6b1512')}${peaks(r, 760, 260, 74, '#3a0a10')}<rect y="750" width="${S}" height="330" fill="#ff7a1a"/><path d="M0 762H${S}V776Q800 792 540 776T0 790Z" fill="#ffe27a"/>
<path d="M0 806Q160 780 320 822T620 830L560 876Q300 850 0 896ZM${S} 794Q900 800 760 850T${S} 900Z" fill="#2a070c"/><path d="M0 948Q240 880 520 930T${S} 930V${S}H0Z" fill="#1c0408"/><path d="M190 990Q420 950 640 1000T1000 990" fill="none" stroke="#ff7a1a" stroke-width="12" stroke-linecap="round"/>`;
  } },
  endor: { shade: '#04260f', draw: (r, live) => {
    let out = sky([0, '#0f5c3a'], [0.4, '#4fb04a'], [0.7, '#d9f06a']);
    for (let i = 0; i < 5; i++) { const x = r(100, 900); out += `<path d="M${x.toFixed(0)} -20H${(x + 90).toFixed(0)}L${(x - 160).toFixed(0)} 900H${(x - 330).toFixed(0)}Z" fill="#f6ffb8" opacity="0.2"/>`; }
    [['#3f9a4a', 40, 9], ['#1f6b3a', 62, 6], ['#0c3f27', 96, 4]].forEach(([fill, w, count], n) => {
      for (let i = 0; i < count; i++) { const x = ((i + 0.5) / count) * S + r(-60, 60); out += `<path d="M${(x - w / 2).toFixed(0)} -10H${(x + w / 2).toFixed(0)}L${(x + w * 0.55).toFixed(0)} 800L${(x + w * 1.1).toFixed(0)} 960H${(x - w * 1.1).toFixed(0)}L${(x - w * 0.55).toFixed(0)} 800Z" fill="${fill}"/>`; }
      out += hills(760 + n * 80, 20, fill, n * 2 + 1);
    });
    for (let i = 0; i < 26; i++) { const x = r(0, S), y = r(880, 1010), k = r(0.6, 1.3); out += `<path transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) scale(${k.toFixed(2)})" d="M0 0Q-60-70-110-40Q-60-40 0 0Q-34-110-70-120Q-14-100 0 0Q10-120 40-130Q30-90 0 0Q50-80 110-60Q60-46 0 0Z" fill="${i % 2 ? '#14572f' : '#1f7a3e'}"/>`; }
    return out;
  } },
  kamino: { shade: '#04233a', draw: (r, live) => {
    const dome = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-30 60L-16 330H16L30 60Z" fill="#0c4860"/><path d="M-190 30Q0-150 190 30L150 66H-150Z" fill="#dff6fb"/><path d="M-190 30H190L150 66H-150Z" fill="#8fc6d6"/><path d="M-100 8H100V20H-100Z" fill="#2b7f98"/><path d="M-4-60H4V-130H-4Z" fill="#dff6fb"/></g>`;
    let out = `${sky([0, '#06243d'], [0.4, '#0f6a86'], [0.68, '#7fe0dc'])}<path d="M-40 190Q200 90 420 180T900 160T1140 200V-10H-40Z" fill="#052036" opacity="0.65"/><path d="M-40 300Q180 240 360 300T760 280T1140 320V180H-40Z" fill="#0a3f5c" opacity="0.5"/>${dome(250, 560, 0.5)}${dome(800, 500, 0.95)}`;
    out += `${hills(745, 14, '#1b8aa0', 1)}${hills(820, 22, '#0f6480', 4)}${hills(930, 26, '#083f5a', 2)}`;
    if (!live) for (let i = 0; i < 110; i++) { const x = r(-40, S), y = r(-40, S), l = r(30, 80); out += `<path d="M${x.toFixed(0)} ${y.toFixed(0)}l${(-l * 0.28).toFixed(0)} ${l.toFixed(0)}" stroke="#d9fbff" stroke-width="3" opacity="${r(0.15, 0.5).toFixed(2)}"/>`; }
    return out;
  } },
  bespin: { shade: '#4a1546', draw: (r, live) => {
    const clouds = (y, fill, seed) => { let d = `M0 ${S}V${y}`; for (let x = 0; x < S;) { const w = Math.round(r(90, 190)); d += `Q${x + w / 2} ${Math.round(y - r(40, 110))} ${x + w} ${Math.round(y + r(-12, 12))}`; x += w; } return `<path d="${d}V${S}Z" fill="${fill}"/>`; };
    return `${sky([0, '#5b3fb0'], [0.35, '#ff7fa3'], [0.62, '#ffd9a0'])}<circle cx="300" cy="420" r="100" fill="#fff4d6"/>${clouds(660, '#ffc2b0')}
<g fill="#8a3b7d"><path d="M560 520Q760 468 960 520L900 562Q800 604 776 760H744Q720 604 620 562Z"/><path d="M640 508V452H676V430H712V470H744V396H776V470H804V440H842V462H872V508Z"/></g><path d="M560 520Q760 540 960 520L944 534Q760 556 576 534Z" fill="#ffd9a0"/>
${clouds(760, '#ff9fae')}${clouds(860, '#e0739f')}${clouds(980, '#a94a92')}`;
  } },
};
export const WORLD_IDS = Object.keys(WORLDS);
export const worldClass = (name) => `world w-${name}`;

// Two places per group: a character always comes from the same one of them.
const HOME = {
  jedi: ['coruscant', 'endor'],
  sith: ['mustafar', 'deathstar'],
  hunter: ['tatooine', 'bespin'],
  clone: ['kamino', 'coruscant'],
  droid: ['tatooine', 'hoth'],
  pilot: ['hyperspace', 'hoth'],
};
export const homesOf = (side) => HOME[side] || HOME.pilot;

// The place a character always comes from.
export function worldOf(c) {
  let n = 2166136261;
  for (const ch of String(c.id || c.name)) n = Math.imul(n ^ ch.charCodeAt(0), 16777619);
  return homesOf(c.side)[((n ^ (n >>> 15)) >>> 0) % 2];
}

// Places for the two sides of a matchup: each character's own, unless both
// come from the same one; then the second moves to their other home.
export function worldPair(a, b) {
  const [wa, wb] = [worldOf(a), worldOf(b)];
  if (wa !== wb) return [wa, wb];
  return [wa, [...homesOf(b.side), ...homesOf(a.side)].find((w) => w !== wa)];
}

// Draws every place once and adds a CSS class for each.
export function installWorlds() {
  const css = Object.entries(WORLDS).map(([name, { shade, draw }], i) => {
    const picture = (live) => {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" width="${S}" height="${S}"><defs><filter id="haze" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="50"/></filter></defs>${draw(randomizer(11 + i * 97), live)}</svg>`;
      return `url("${URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))}")`;
    };
    return `.w-${name}{--shade:${shade};--world:${picture(false)}}\n.moving .live.w-${name}{--world:${picture(true)}}`;
  }).join('\n');
  document.head.append(Object.assign(document.createElement('style'), { textContent: `${css}\n.world{background:var(--world) center 62%/cover}` }));
}
