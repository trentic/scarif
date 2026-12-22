// Cover art for each game (menu and lobbies): a world and a sticker in front of
// it. A new game without its own art here gets the plain blaster.
import { drawBlaster, droid, helmet, saber, sticker } from './stickers.js';

const at = (x, y, s, art) => `<g transform="translate(${x} ${y}) scale(${s})">${art}</g>`;
const text = (x, y, size, value, anchor = 'middle', fill = '#fff') => `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="Arial Black, Arial, sans-serif" font-weight="900" font-size="${size}" fill="${fill}">${value}</text>`;
const cut = (body, x = 0, y = 0, turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn})" filter="url(#sticker)">${body}</g>`;

const card = (x, y, turn, n, fill) => cut(`<rect x="-210" y="-58" width="420" height="116" rx="22" fill="${fill}"/>${text(-178, 31, 84, n, 'start')}<rect x="-60" y="-14" width="${230 - n * 26}" height="28" rx="14" fill="#fff" opacity="0.55"/>`, x, y, turn);
const tile = (x, y, letter, fill) => `<rect x="${x - 54}" y="${y - 54}" width="108" height="108" rx="18" fill="${fill}"/>${text(x, y + 29, 80, letter)}`;
const word = (letters, fills, y) => [...letters].map((ch, i) => tile((i - 2) * 118, y, ch, fills[i])).join('');
const G = '#19b14a', Y = '#eba500', X = '#5b6376', DARK = '#2a2f3a';

const waves = [90, 150, 210].map((r) => `<path d="M${r * 0.7} ${-r * 0.7}A${r} ${r} 0 0 1 ${r * 0.7} ${r * 0.7}" fill="none" stroke="#ffe14a" stroke-width="30" stroke-linecap="round"/>`).join('');
const lens = `<path d="M96 96L196 196" stroke="${DARK}" stroke-width="56" stroke-linecap="round"/><circle r="130" fill="#bfe9ff" fill-opacity="0.45" stroke="${DARK}" stroke-width="32"/><path d="M-78-30Q-60-80-10-86" fill="none" stroke="#fff" stroke-width="18" stroke-linecap="round"/>`;
const watch = `<rect x="-26" y="-178" width="52" height="50" rx="8" fill="${DARK}"/><circle r="134" fill="#fff" stroke="#ff4a55" stroke-width="34"/><path d="M0 0V-86M0 0L54 34" stroke="${DARK}" stroke-width="24" stroke-linecap="round"/><circle r="18" fill="${DARK}"/>`;
const arrow = (fill) => `<path d="M0-190L140-40H62V170H-62V-40H-140Z" fill="${fill}"/>`;

const ART = {
  'blaster-sounds': { world: 'bespin', art: () => at(-70, 40, 0.78, drawBlaster('pistol', '#ff4a55')) + cut(waves, 96, -20) },
  'blaster-pictures': { world: 'endor', art: () => drawBlaster('carbine', '#ffb02e') },
  'blaster-zoom': { world: 'kamino', art: () => at(-30, -20, 0.86, drawBlaster('heavy', '#1f8bff')) + cut(lens, 60, 40) },
  'blaster-speed': { world: 'mustafar', art: () => at(-50, 30, 0.86, drawBlaster('rifle', '#ffb02e')) + cut(watch, 110, 90, 8) },
  'higher-lower': { world: 'coruscant', art: () => cut(arrow(G), -140, -10, -4) + cut(arrow('#ff4a55'), 140, 20, 184) },
  wordle: { world: 'hyperspace', art: () => cut(word('HELLO', [Y, Y, X, X, X], -62) + word('THERE', [G, G, G, G, G], 62), 0, 0, -4) },
  'blind-rank': { world: 'hoth', art: () => card(-14, -160, -4, 1, '#eba500') + card(22, 0, 3, 2, '#1f8bff') + card(-20, 160, -3, 3, '#ff1f2d') },
  'squad-survive': { world: 'deathstar', art: () => `${at(-150, -10, 0.66, droid('#ffb02e', 1, -12))}${at(80, 20, 0.92, helmet('#ff1f2d', 2, 6))}` },
  'whos-that': { world: 'bespin', art: () => cut(`<path d="M-190 240Q-180 90-70 70Q-130 10-120-80Q-110-210 0-210T120-80Q130 10 70 70Q180 90 190 240Z" fill="#282163"/>${text(0, 60, 260, '?', 'middle', '#ffe14a')}`) },
  'who-would-win': { world: 'tatooine', other: 'coruscant', art: () => `${saber('#ff1f2d', 1, -128)}${saber('#1f8bff', 2, -52)}` },
};
const plain = { world: 'tatooine', art: () => drawBlaster('carbine', '#ffb02e') };
const made = {};
export function gameArt(id) {
  const a = ART[id] || plain;
  return (made[id] ||= { world: a.world, other: a.other || null, image: sticker(a.art()) });
}
