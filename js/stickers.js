// The sticker drawings (js/badge.js picks which one a character gets). All are
// our own plain shapes: types of saber, blaster, helmet, droid and ship, never
// a likeness of one character.
//
// Each is centred on 0,0 and about 560 across. `c` is its colour; `id` keeps
// the gradients apart when one picture holds several drawings.
// Mixes a colour with white (amount > 0) or black (amount < 0).
function tint(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const to = amount > 0 ? 255 : 0;
  return `#${[n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (to - v) * Math.abs(amount)).toString(16).padStart(2, '0')).join('')}`;
}

const metal = (id, sideways) => `<linearGradient id="m${id}" x1="0" y1="0" ${sideways ? 'x2="1" y2="0"' : 'x2="0" y2="1"'}><stop offset="0" stop-color="#8d97a5"/><stop offset="0.3" stop-color="#fff"/><stop offset="0.65" stop-color="#cfd6df"/><stop offset="1" stop-color="#6d7683"/></linearGradient>`;
const paint = (id, c) => `<linearGradient id="p${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${tint(c, -0.25)}"/><stop offset="0.35" stop-color="${tint(c, 0.2)}"/><stop offset="1" stop-color="${tint(c, -0.3)}"/></linearGradient>`;

const DARK = '#2a2f3a', BLACK = '#14161c';
const R = (x, y, w, h, fill, r = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
const O = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const P = (d, fill) => `<path d="${d}" fill="${fill}"/>`;
const L = (d, width, stroke = BLACK) => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linejoin="round"/>`;
const eye = (x, y, r, c = '#ff3b1f') => O(x, y, r * 1.7, BLACK) + O(x, y, r, c) + O(x - r * 0.35, y - r * 0.4, r * 0.35, '#fff');

// ---------- lightsabers ----------

// A blade from x to x + length, and its glow (which stays outside the sticker edge).
const blade = (c, x, length) => `<g>${R(x, -22, length, 44, c, 22)}${R(x + 4, -12, length - 12, 24, '#fff', 12)}</g>`;
const halo = (c, x, length) => `<rect x="${x}" y="-40" width="${length}" height="80" rx="40" fill="${c}" opacity="0.8" filter="url(#glow)"/>`;
// Hilts run from x = -250 to 2, where the blade starts.
const HILTS = {
  ribbed: (m) => R(-250, -26, 24, 52, m, 5) + R(-228, -21, 122, 42, m) + [0, 1, 2, 3, 4].map((i) => R(-222 + i * 23, -26, 14, 52, '#1c1f26', 3)).join('')
    + R(-108, -26, 72, 52, m, 4) + R(-94, -38, 34, 15, '#0b0c0f', 4) + P('M-38-23H-14L2-31V31L-14 23H-38Z', m),
  gold: (m) => R(-250, -24, 252, 48, m, 8) + [-236, -150, -64].map((x) => R(x, -30, 22, 60, '#e8b23a', 4)).join('') + R(-206, -24, 48, 48, '#1c1f26') + R(-120, -24, 48, 48, '#1c1f26')
    + R(-36, -38, 26, 16, '#0b0c0f', 4) + R(-14, -30, 16, 60, '#e8b23a', 3),
  dark: (m) => R(-244, -24, 246, 48, '#1c1f26', 10) + R(-250, -28, 20, 56, m, 5) + R(-170, -28, 12, 56, m, 3) + R(-84, -28, 40, 56, m, 4) + R(-76, -39, 24, 16, '#0b0c0f', 4) + R(-14, -30, 16, 60, m, 3)
    + L('M-218-10H-182M-218 10H-182M-146-10H-98M-146 10H-98', 5, '#5b6376'),
  finned: (m) => P('M-250-14L-228-32H-206V32H-228L-250 14Z', m) + R(-208, -20, 210, 40, m) + [0, 1, 2].map((i) => R(-196 + i * 30, -30, 18, 60, '#1c1f26', 4)).join('')
    + P('M-96-20L-70-42H-20L2-20ZM-96 20L-70 42H-20L2 20Z', '#8d97a5') + R(-74, -9, 44, 18, '#0b0c0f', 9),
  curved: (m) => `<path d="M-262 62Q-206 4-120 0H2" fill="none" stroke="#aeb7c4" stroke-width="50"/><path d="M-250 50Q-200 0-112-6H0" fill="none" stroke="#fff" stroke-width="14"/>${L('M-232 14L-204 56M-204-6L-180 40M-172-20L-156 30', 13, '#1c1f26')}`
    + R(-104, -30, 26, 60, '#1c1f26', 4) + R(-62, -39, 28, 16, '#0b0c0f', 4) + R(-14, -31, 16, 62, m, 3),
};
const sword = (c, id, hilt, length = 440) => [halo(c, 0, length), HILTS[hilt](`url(#m${id})`), blade(c, -4, length)];
const turned = (angle, x, y, scale, [glow, ...solid]) => `<g transform="rotate(${angle}) translate(${x} ${y}) scale(${scale})">${glow}<g filter="url(#sticker)">${solid[1]}${solid[0]}</g></g>`;

export const saber = (c, id = 0, angle = -42, hilt = 'ribbed') => metal(id) + turned(angle, -96, 0, 1.06, sword(c, id, hilt));
const shortSaber = (c, angle, hilt) => metal(0) + turned(angle, -30, 0, 1.3, sword(c, 0, hilt, 250));
const twinSabers = (c, angle, hilt) => metal(0) + turned(angle - 8, -96, -20, 0.94, sword(c, 0, hilt)) + turned(angle - 88, -96, 20, 0.94, sword(c, 0, hilt));
const doubleSaber = (c, angle) => `${metal(0)}<g transform="rotate(${angle}) scale(0.98)">${halo(c, 76, 230)}${halo(c, -306, 230)}<g filter="url(#sticker)">${blade(c, 70, 236)}${blade(c, -306, 236)}
${R(-84, -25, 168, 50, 'url(#m0)', 5)}${[-66, -44, 30, 52].map((x) => R(x, -30, 14, 60, '#1c1f26', 3)).join('')}${R(-14, -25, 28, 50, '#1c1f26')}${R(-8, -38, 16, 15, '#0b0c0f', 4)}</g></g>`;
const guardSaber = (c, angle) => `${metal(0)}<g transform="rotate(${angle}) translate(-96 0) scale(1.06)">${halo(c, 0, 430)}<g filter="url(#sticker)"><g transform="translate(-26 0) rotate(90)">${blade(c, -112, 224)}</g>${blade(c, -4, 440)}
${HILTS.dark('url(#m0)')}${R(-52, -40, 52, 80, 'url(#m0)', 6)}</g></g>`;

// `kind`: a hilt name for a normal saber, or one of these.
const SABERS = { short: shortSaber, twin: twinSabers, double: doubleSaber, guard: guardSaber };
export function drawSaber(kind, c, angle, hilt) {
  return SABERS[kind] ? SABERS[kind](c, angle, hilt) : saber(c, 0, angle, kind);
}

// ---------- droids ----------

const body = (angle, y, scale, c, id, parts) => `${metal(id, true)}${paint(id, c)}<g transform="rotate(${angle}) translate(0 ${y}) scale(${scale})" filter="url(#sticker)">${parts(`url(#m${id})`, `url(#p${id})`)}</g>`;

// Dome on a barrel.
export const droid = (c, id = 0, angle = -7) => body(angle, -254, 1.2, c, id, (m, p) => `${P('M-150 160C-150 50-80 0 0 0S150 50 150 160Z', m)}${P('M-144 116H144L150 160H-150ZM-98 44H-34V86H-112ZM58 40H92L110 82H58Z', p)}
${O(12, 74, 36, BLACK)}${O(12, 74, 20, '#ff3b1f')}${O(4, 65, 8, '#fff')}${R(-150, 158, 300, 18, BLACK)}
${P('M-150 176H150V392L122 424H-122L-150 392Z', m)}${R(-116, 204, 106, 68, p, 6)}${P('M19 204H111Q116 204 116 209V230H14V209Q14 204 19 204ZM14 246H116V272H14ZM-116 298H116V374H-116Z', DARK)}
${[0, 1, 2, 3, 4, 5].map((i) => R(-105 + i * 37, 308, 25, 56, m, 3)).join('')}`);
const DROIDS = {
  dome: (c, angle) => droid(c, 0, angle),
  // Flat-topped cylinder with two eyes and legs.
  drum: (c, angle) => body(angle, 0, 1.12, c, 0, (m, p) => `${R(-196, -40, 50, 200, m, 14)}${R(146, -40, 50, 200, m, 14)}${P('M-206 150H-130L-120 214H-216ZM130 150H206L216 214H120Z', DARK)}
${P('M-122-130L-96-214H96L122-130Z', p)}${R(-14, -244, 28, 34, DARK, 6)}${eye(-44, -168, 18, '#7fd4ff')}${eye(42, -168, 12)}${R(-140, -128, 280, 20, BLACK)}${P('M-140-108H140V130L104 176H-104L-140 130Z', m)}
${R(-108, -78, 96, 90, p, 8)}${R(14, -78, 94, 34, DARK, 6)}${R(14, -30, 94, 42, DARK, 6)}${O(0, 84, 38, DARK)}${O(0, 84, 22, p)}`),
  // Tall two-eyed head on shoulders.
  humanoid: (c, angle) => body(angle, 10, 1.1, c, 0, (m, p) => `${P('M-226 236Q-216 96-90 74H90Q216 96 226 236Z', p)}${P('M-70 80H70L44 236H-44Z', DARK)}${L('M-30 110H30M-34 140H34M-36 170H36M-38 200H38', 9, '#6d7683')}
${R(-46, 20, 92, 70, DARK, 8)}${P('M-118-90Q-118-236 0-236T118-90L88 20Q80 44 50 44H-50Q-80 44-88 20Z', m)}${P('M-22-234H22V-130H-22Z', p)}${R(-142, -112, 30, 80, p, 10)}${R(112, -112, 30, 80, p, 10)}
${eye(-48, -78, 21, '#ffd23f')}${eye(48, -78, 21, '#ffd23f')}${R(-40, -8, 80, 26, BLACK, 6)}${L('M-20-8V18M0-8V18M20-8V18', 5, '#8d97a5')}`),
  // Long narrow head on a thin neck.
  slim: (c, angle) => body(angle, 6, 1.1, c, 0, (m, p) => `${P('M-136 232L-110 88H110L136 232Z', p)}${R(-180, 92, 54, 140, m, 12)}${R(126, 92, 54, 140, m, 12)}${R(-60, 120, 120, 60, DARK, 6)}${L('M-36 136V164M-12 136V164M12 136V164M36 136V164', 9, '#cfd6df')}
${R(-20, -20, 40, 116, DARK)}${L('M-20 10H20M-20 36H20M-20 62H20', 7, '#8d97a5')}${P('M-70-240H64Q98-236 98-196L80-60Q70 6 34 8H-40Q-74 6-82-60L-104-190Q-104-236-70-240Z', p)}${P('M-76-60H76L62-6Q54 8 34 8H-40Q-58 6-64-14Z', m)}
${eye(-46, -120, 16)}${eye(46, -120, 16)}${L('M-40-196H40', 12, DARK)}`),
  // Huge shoulders, small sunken head.
  heavy: (c, angle) => body(angle, 0, 1.06, c, 0, (m, p) => `${R(-262, -92, 92, 226, m, 34)}${R(170, -92, 92, 226, m, 34)}${R(-254, 120, 76, 70, DARK, 12)}${R(178, 120, 76, 70, DARK, 12)}${R(-262, -20, 92, 30, p)}${R(170, -20, 92, 30, p)}
${P('M-66-150Q-60-222 0-222T66-150V-110H-66Z', m)}${R(-48, -178, 96, 26, BLACK, 13)}${R(-26, -172, 52, 14, '#ff3b1f', 7)}${P('M-176-130H176L196-60L128 190H-128L-196-60Z', m)}${P('M-150-104H150L160-56H-160Z', p)}
${P('M-92-20H92L64 90H-64Z', DARK)}${O(0, 32, 28, p)}${L('M-70 126H70M-62 154H62', 11, DARK)}`),
  // Hovering eye with hanging arms.
  probe: (c, angle) => body(angle, 0, 1.1, c, 0, (m, p) => `${L('M-90 60L-128 150L-92 236M-34 84L-44 180L-14 244M34 84L52 170L30 236M92 60L136 140L110 228', 17, DARK)}${L('M-60-190V-244M50-196V-230', 11, DARK)}${O(-60, -246, 11, p)}
${P('M-186-40Q-180-206 0-206T186-40Z', m)}${P('M-150-120Q-100-206 0-206T150-120Z', p)}${R(-206, -46, 412, 42, DARK, 14)}${P('M-170-4H170L108 92H-108Z', m)}${eye(0, -76, 34)}${eye(-104, -68, 13, '#7fd4ff')}${eye(104, -68, 13, '#7fd4ff')}${R(-54, 24, 108, 36, p, 8)}`),
  // Box on two legs.
  walker: (c, angle) => body(angle, 0, 1.1, c, 0, (m, p) => `${P('M-104 90H-44V170H-24V224H-136V196L-104 170ZM44 90H104V170L136 196V224H24V170H44Z', DARK)}${P('M-160-190L-124-226H124L160-190V106H-160Z', m)}${P('M-160-190L-124-226H124L160-190V-150H-160Z', p)}
${R(-124, -118, 150, 84, BLACK, 12)}${O(-82, -76, 22, '#7fd4ff')}${O(-16, -76, 22, '#7fd4ff')}${R(52, -118, 74, 84, p, 8)}${R(-124, -4, 250, 78, DARK, 8)}${[0, 1, 2, 3, 4].map((i) => R(-108 + i * 46, 8, 30, 54, m, 4)).join('')}`),
  // Low hull on treads with a gun.
  tank: (c, angle) => body(angle * 0.4, 30, 1.06, c, 0, (m, p) => `${R(20, -128, 236, 34, DARK, 6)}${R(236, -138, 30, 54, m, 6)}${P('M-126-60L-86-168H56L96-60Z', p)}${eye(-6, -112, 22)}${P('M-256 30L-190-66H190L256 30L226 76H-226Z', m)}${P('M-218-20L-190-62H190L218-20Z', p)}
${R(-250, 48, 500, 116, DARK, 58)}${[-184, -92, 0, 92, 184].map((x) => O(x, 106, 40, m) + O(x, 106, 15, DARK)).join('')}`),
};
export const drawDroid = (kind, c, angle) => DROIDS[kind](c, angle);

// ---------- helmets ----------

const SHELL = 'M0 200C-26 80 20 0 100 0S226 80 200 200L160 232H40Z';
// Painted markings, on any helmet.
const MARKS = {
  stripe: (p) => P('M80 1Q100-1 120 1V72H80ZM2 150Q-1 176 0 200L22 218V160ZM198 150Q201 176 200 200L178 218V160Z', p),
  twin: (p) => P('M54 14Q66 6 80 3V78H54ZM120 3Q134 6 146 14V78H120ZM40 206H66V232H40ZM134 206H160V232H134Z', p),
  half: (p) => P('M100 0C20 0-26 80 0 200L40 232H82V158H16V86H100Z', p),
  brow: (p) => P('M14 86Q24 36 60 14L100 52L140 14Q176 36 186 86Z', p),
  cheeks: (p) => P('M1 122H66L22 214L0 200Q-4 158 1 122ZM199 122H134L178 214L200 200Q204 158 199 122Z', p) + P('M88 0H112V40L100 56L88 40Z', p),
  crown: (p) => P('M22 60Q48 0 100 0T178 60Q100 24 22 60Z', p) + P('M88 168H112V232H88Z', p),
};
const T_VISOR = P('M16 86H184V114H118V158H82V114H16Z', BLACK) + L('M82 158 28 200M118 158 172 200', 10);
// Shapes: what's under the paint, and what goes on top.
const SHELLS = {
  classic: { top: () => T_VISOR },
  finned: { under: (m, p) => P('M84-26H116L124 30H76Z', p), top: () => T_VISOR },
  // Rounder, with cheek vents instead of the lines.
  vented: { top: (m) => P('M14 82Q100 66 186 82L180 116Q150 122 120 116V176H80V116Q50 122 20 116Z', BLACK) + L('M34 150H64M36 166H64M40 182H64M166 150H136M164 166H136M160 182H136', 7) + R(84, 190, 32, 30, m, 5) },
  // Flip-down plate over the brow.
  brim: { top: (m, p) => T_VISOR + P('M-8 66Q100 34 208 66V96Q100 70-8 96Z', p) + R(-14, 72, 26, 46, m, 6) + R(188, 72, 26, 46, m, 6) },
  // One big targeting eye and an antenna.
  scope: { under: () => L('M196 96V-14', 9, DARK), top: (m) => T_VISOR + R(124, 70, 62, 50, DARK, 10) + O(155, 95, 19, BLACK) + O(155, 95, 12, '#ff3b1f') + R(184, 76, 24, 60, m, 6) },
  // Heavy armour: a broad lit visor and a jaw guard.
  heavy: { under: (m) => R(-16, 104, 32, 74, m, 8) + R(184, 104, 32, 74, m, 8), top: (m, p, c) => P('M10 78H190L176 124H120L112 152H88L80 124H24Z', BLACK) + P('M28 90H172L166 112H112L100 134L88 112H34Z', tint(c, 0.35)) + P('M44 180H156L140 232H60Z', DARK) + L('M76 192V222M100 192V222M124 192V222', 7, '#cfd6df') },
};
export function helmet(c, id = 0, angle = 5, shape = 'classic', mark = 'stripe') {
  const { under, top } = SHELLS[shape];
  // Fins and antennas stick up, so those helmets are drawn a little smaller and lower.
  const place = shape === 'finned' || shape === 'scope' ? 'translate(-200 -212) scale(2)' : 'translate(-222 -258) scale(2.22)';
  const m = `url(#m${id})`, p = `url(#p${id})`;
  return `${metal(id, true)}${paint(id, c)}<g transform="rotate(${angle}) ${place}" filter="url(#sticker-small)">${under ? under(m, p) : ''}${P(SHELL, m)}<clipPath id="shell${id}"><path d="${SHELL}"/></clipPath><g clip-path="url(#shell${id})">${MARKS[mark](p)}</g>${top(m, p, c)}</g>`;
}
export const HELMET_SHAPES = Object.keys(SHELLS);
export const HELMET_MARKS = Object.keys(MARKS);

// ---------- blasters ----------

const gun = (c, angle, x, y, scale, shot, parts, id = 0) => `<g transform="rotate(${angle}) translate(${x} ${y}) scale(${scale})">${shot ? `<rect x="${shot[0]}" y="${shot[1]}" width="84" height="26" rx="13" fill="${c}" filter="url(#glow)"/>` : ''}<g filter="url(#sticker)">${parts(`url(#m${id})`, `url(#p${id})`)}</g></g>`;
const pistolParts = (m, p) => `${P('M-150-84H40V-20H-150Z', m)}${P('M-150-84H-176L-190-52L-150-20Z', DARK)}${R(38, -74, 150, 36, DARK, 4)}${R(186, -84, 28, 56, m, 6)}${R(-120, -72, 92, 22, p, 6)}${P('M6-66H18V-34H6ZM-12-66H0V-34H-12Z', BLACK)}
${R(-70, -120, 120, 26, DARK, 13)}${R(34, -120, 16, 26, p)}${R(-40, -96, 18, 14, BLACK)}${P('M-150-20H-68L-92 132Q-130 146-176 128Z', p)}${L('M-140 18H-84M-146 52H-90M-152 86H-96', 9)}${L('M-72-20H8V2Q8 34-24 34H-78', 15, DARK)}`;
const BLASTERS = {
  carbine: (c) => gun(c, -14, -16, 10, 1.12, [190, -66], (m, p) => `${P('M-236-78H-150V-20H-196L-236 6Z', DARK)}${P('M-160-86H70V-14H-160Z', m)}${P('M70-72H176V-34H70Z', DARK)}${P('M176-78H202V-28H176Z', m)}
${P('M-128-74H-20V-50H-128Z', p)}${P('M4-70H16V-30H4ZM26-70H38V-30H26ZM48-70H60V-30H48Z', BLACK)}${P('M-116-134H44Q56-134 56-122V-108Q56-96 44-96H-116Q-128-96-128-108V-122Q-128-134-116-134Z', DARK)}${P('M34-134H56V-96H34Z', p)}${P('M-90-96H-70V-84H-90ZM0-96H20V-84H0Z', BLACK)}
${P('M-128-14H-46L-70 146H-150Z', p)}${L('M-116 24H-58M-122 60H-64M-128 96H-68', 9)}${L('M-50-14H34V10Q34 46-4 46H-58', 16, DARK)}`),
  pistol: (c) => gun(c, -14, 0, 0, 1.32, [206, -70], pistolParts),
  twin: (c) => gun(c, -34, 30, -70, 0.92, [206, -70], pistolParts) + `<g transform="scale(-1 1)">${gun(c, -34, 10, 96, 0.92, [206, -70], pistolParts)}</g>`,
  // Long and thin, with a big sight and a stand.
  rifle: (c) => gun(c, -32, -6, 20, 1.08, [262, -45], (m, p) => `${P('M-284-54H-170V4H-206L-284 48Z', p)}${R(-180, -60, 210, 50, m, 6)}${R(26, -48, 214, 24, DARK, 4)}${R(232, -56, 38, 40, m, 6)}${R(-150, -50, 90, 18, p, 5)}
${R(-140, -116, 190, 34, DARK, 17)}${R(40, -124, 26, 50, m, 5)}${R(-152, -120, 20, 42, m, 5)}${R(-104, -84, 18, 26, BLACK)}${R(0, -84, 18, 26, BLACK)}${P('M-150-10H-96L-116 84H-170Z', DARK)}${R(-60, -10, 48, 62, p, 6)}${L('M130-22L98 74M136-22L172 74', 12, DARK)}`),
  // Crossbow.
  bow: (c) => gun(c, -24, -10, 0, 1.1, [214, -20], (m, p) => `${L('M92-206Q176-120 176 0T92 206', 30, '#8d97a5')}${L('M92-206L-60 0L92 206', 7, DARK)}${O(92, -206, 26, p)}${O(92, 206, 26, p)}${P('M-262-40H-150V34H-190L-262 74Z', p)}${R(-160, -40, 340, 66, m, 8)}${R(172, -28, 44, 42, DARK, 5)}
${R(-120, -28, 130, 22, p, 6)}${R(-90, -92, 140, 34, DARK, 17)}${R(-40, -62, 18, 26, BLACK)}${P('M-110 26H-50L-70 136H-134Z', DARK)}`),
  // Fat multi-barrel.
  heavy: (c) => gun(c, -12, -10, 10, 1.08, [250, -40], (m, p) => `${R(-256, -100, 110, 128, DARK, 14)}${R(-170, -112, 220, 146, m, 12)}${[-104, -58, -12].map((y) => R(46, y, 184, 32, DARK, 5)).join('')}${R(116, -118, 28, 150, p, 6)}${R(222, -116, 28, 146, m, 6)}${R(-140, -88, 160, 34, p, 8)}
${L('M-130-26H10M-130-2H10', 10)}${L('M-116-112V-160H10V-112', 22, DARK)}${P('M-140 34H-62L-84 156H-160Z', p)}${R(-20, 34, 78, 92, DARK, 10)}${R(-8, 52, 54, 16, p)}`),
};
export const drawBlaster = (kind, c) => `${metal(0)}${paint(0, c)}${BLASTERS[kind](c)}`;

// ---------- ships ----------

const ship = (c, angle, scale, engines, parts) => `${metal(0)}${paint(0, c)}<g transform="rotate(${angle}) scale(${scale})">${engines.map(([x, y]) => `<rect x="${x}" y="${y - 34}" width="90" height="68" rx="34" fill="#4fc3ff" filter="url(#glow)"/>`).join('')}<g filter="url(#sticker)">${parts('url(#m0)', 'url(#p0)')}</g></g>`;
const cockpit = (x) => P(`M${x}-17H${x + 92}L${x + 126} 0L${x + 92} 17H${x}Z`, BLACK) + P(`M${x + 12}-10H${x + 50}V0H${x + 12}Z`, '#7fd4ff');
const SHIPS = {
  dart: (c) => ship(c, -28, 1.02, [[-292, 0]], (m, p) => `${P('M-190-40L-60-216H-8L-40-30ZM-190 40L-60 216H-8L-40 30Z', m)}${P('M-128-124L-60-216H-8L-22-134ZM-128 124L-60 216H-8L-22 134Z', p)}${P('M-70-224H70V-208H-70ZM-70 208H70V224H-70Z', DARK)}${P('M-236-56H-120V-16H-236ZM-236 16H-120V56H-236Z', DARK)}
${P('M-206-30L90-28L276-9V9L90 28L-206 30Z', m)}${P('M120-25L200-17V17L120 25Z', p)}${cockpit(-30)}`),
  // Boxy cargo hauler.
  hauler: (c) => ship(c, -22, 1, [[-296, -70], [-296, 70]], (m, p) => `${R(-244, -112, 80, 84, DARK, 10)}${R(-244, 28, 80, 84, DARK, 10)}${P('M-190-140H40L120-96H190L262-40V40L190 96H120L40 140H-190Z', m)}${R(-150, -112, 120, 224, p, 8)}${L('M-110-112V112M-70-112V112', 8, DARK)}${R(6, -100, 66, 60, DARK, 6)}${R(6, 40, 66, 60, DARK, 6)}${R(-6, -14, 90, 28, p, 6)}${P('M150-52H188L232-22V22L188 52H150Z', BLACK)}${P('M160-40H182L206-22H160Z', '#7fd4ff')}`),
  // Wings swept forward.
  hawk: (c) => ship(c, -28, 1.02, [[-262, 0]], (m, p) => `${P('M-130-30L-90-90L150-226L176-206L60-30ZM-130 30L-90 90L150 226L176 206L60 30Z', m)}${P('M20-152L150-226L176-206L120-120ZM20 152L150 226L176 206L120 120Z', p)}${R(-206, -44, 80, 88, DARK, 12)}${P('M-150-46L40-40L250-8V8L40 40L-150 46Z', m)}${P('M-120-42L-60-40V40L-120 42Z', p)}${cockpit(10)}`),
  // Two long engine pods.
  bomber: (c) => ship(c, -28, 1.02, [[-300, -118], [-300, 118]], (m, p) => `${P('M-130-140H-60V140H-130Z', m)}${R(-250, -150, 330, 62, m, 28)}${R(-250, 88, 330, 62, m, 28)}${P('M-20-150H52Q80-150 80-119T52-88H-20ZM-20 88H52Q80 88 80 119T52 150H-20Z', p)}${L('M-190-150V-88M-160-150V-88M-190 88V150M-160 88V150', 10, DARK)}
${R(-170, -28, 250, 56, m, 6)}${R(-80, -28, 40, 56, p)}${P('M70-64H190L262-20V20L190 64H70Z', p)}${cockpit(110)}`),
};
export const drawShip = (kind, c) => SHIPS[kind](c);

// A see-through picture of `art`, which gets the white sticker edge and a
// soft shadow. `w` × `h` is the area shown, centred on 0,0.
const edge = (id, size) => `<filter id="${id}" x="-20%" y="-20%" width="140%" height="140%"><feMorphology in="SourceAlpha" operator="dilate" radius="${size}" result="d"/><feGaussianBlur in="d" stdDeviation="${size * 0.11}"/><feComponentTransfer result="shape"><feFuncA type="linear" slope="6" intercept="-2.4"/></feComponentTransfer><feFlood flood-color="#fff"/><feComposite in2="shape" operator="in" result="white"/><feOffset in="shape" dy="${size * 1.1}"/><feGaussianBlur stdDeviation="${size * 0.8}"/><feComponentTransfer result="shadow"><feFuncA type="linear" slope="0.5"/></feComponentTransfer><feMerge><feMergeNode in="shadow"/><feMergeNode in="white"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
export function sticker(art, w = 640, h = 640) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-w / 2} ${-h / 2} ${w} ${h}" width="${w}" height="${h}"><defs>${edge('sticker', 10)}${edge('sticker-small', 5)}<filter id="glow" x="-50%" y="-200%" width="200%" height="500%"><feGaussianBlur stdDeviation="16"/></filter></defs>${art}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

