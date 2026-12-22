// The survival wheel: one green and one red slice, each exactly as big as its
// chance, spun under a pointer at the top.
//
// The result is decided before the spin: `roll` is one of `sides` equal chances
// and the top `hits` of them are green, so the slices are the real odds. A second
// hidden roll (`luck`) only picks how the wheel stops: see FINISHES.
//
//   const wheel = makeWheel({ hits: 3, sides: 4, win: 'LIVE', lose: 'WIPED' });
//   box.append(wheel.el);
//   await wheel.spin(roll, { luck, ms, alive, quick });   // → false if stopped
import { sfx } from '../../sfx.js';
import { wait } from '../../ui.js';

const at = (deg, r) => { const a = ((deg - 90) * Math.PI) / 180; return `${(Math.cos(a) * r).toFixed(2)} ${(Math.sin(a) * r).toFixed(2)}`; };
const slice = (from, to, cls) => `<path class="${cls}" d="M0 0L${at(from, 92)}A92 92 0 ${to - from > 180 ? 1 : 0} 1 ${at(to, 92)}Z"/>`;

// Big slices are labelled across, thin ones along their length.
function label(from, to, text) {
  const mid = (from + to) / 2;
  const wide = to - from >= 100;
  const size = wide ? 21 : to - from < 30 ? 11 : 15;
  return `<text transform="rotate(${mid}) translate(0 -58)${wide ? '' : ' rotate(-90)'}" font-size="${size}" y="${size * 0.36}">${text}</text>`;
}

// How the wheel stops, and how often. None of them changes the result.
//   safe    well inside the slice, no doubt about it
//   almost  crawls right up to the next slice and stops just short of it
//   over    looks like the other slice has it, then creeps just past the line
const FINISHES = [['safe', 0.4], ['almost', 0.3], ['over', 0.3]];
const EDGE = [2.5, 5]; // degrees from the line on a close one

const PEG = 15; // degrees between the pegs on the rim

export function makeWheel({ hits, sides, win, lose }) {
  const red = ((sides - hits) / sides) * 360; // red runs from 0 to here, green the rest of the way
  const el = document.createElement('div');
  el.className = 'sq-wheel';
  el.setAttribute('role', 'img');
  el.setAttribute('aria-label', `Wheel: ${win} ${hits} in ${sides}`);
  el.innerHTML = `<svg viewBox="-100 -100 200 200">
    <circle r="99" fill="#fff"/>
    <g class="spin">${slice(0, red, 'lose')}${slice(red, 360, 'win')}
      <path class="edge" d="M0 0L${at(0, 92)}M0 0L${at(red, 92)}"/>
      ${label(0, red, lose)}${label(red, 360, win)}
      ${Array.from({ length: 360 / PEG }, (_, i) => `<circle class="peg" r="1.7" transform="translate(${at(i * PEG + PEG / 2, 95.5)})"/>`).join('')}
    </g>
    <circle class="hub" r="15"/>
  </svg><i class="sq-pointer"></i><b class="sq-mark"></b>`;
  const disc = el.querySelector('.spin');
  const pointer = el.querySelector('.sq-pointer');
  const turn = (deg) => disc.setAttribute('transform', `rotate(${deg})`);
  const start = 360 - (red + 360) / 2; // green on top, so it reads before it spins
  turn(start);

  // `luck` gives numbers from 0 to 1; pass a seeded one to repeat a spin exactly.
  async function spin(roll, { luck = Math.random, ms = 3000, hold = 600, alive = () => true, quick = () => false } = {}) {
    if (!quick()) await wait(hold);
    const won = roll > sides - hits;
    const [from, to] = won ? [red, 360] : [0, red];
    let pick = luck();
    const [finish] = FINISHES.find(([, share]) => (pick -= share) < 0) || FINISHES[0];
    const close = EDGE[0] + (EDGE[1] - EDGE[0]) * luck();
    // The pointer enters a slice at its far end (`to`) and leaves it at `from`.
    const land = { safe: from + (to - from) * (0.3 + 0.4 * luck()), almost: from + close, over: to - close }[finish];
    el.dataset.finish = finish;
    // Close ones take longer and crawl at the end, so the line is worth watching.
    const tense = finish !== 'safe';
    const time = tense ? ms * 1.3 : ms;
    const slow = tense ? 4 : 3.2;
    const stop = 360 - land;
    const travel = 360 * 5 + ((stop - start) % 360 + 360) % 360;
    let progress = 0;
    let last = performance.now();
    let peg = 0;
    let ticked = 0;
    while (progress < 1) {
      const now = await new Promise(requestAnimationFrame);
      if (!alive()) return false;
      progress = Math.min(1, progress + Math.max(0, now - last) / (quick() ? 350 : time));
      last = Math.max(last, now);
      const gone = travel * (1 - (1 - progress) ** slow);
      turn(start + gone);
      const passed = Math.floor(gone / PEG);
      if (passed !== peg) {
        peg = passed;
        if (now - ticked > 70) {
          ticked = now;
          sfx.tick();
          pointer.animate([{ rotate: '-16deg' }, { rotate: '0deg' }], { duration: 110 });
        }
      }
    }
    if (tense && !quick()) await wait(250);
    if (!alive()) return false;
    el.classList.add('done', won ? 'win' : 'lose');
    el.querySelector('.sq-mark').textContent = won ? '✓' : '✗';
    return true;
  }
  return { el, spin };
}
