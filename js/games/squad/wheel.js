// The survival wheel: one green and one red slice, each exactly as big as its
// chance, spun under a pointer at the top.
//
// The result is decided before the spin: `roll` is one of `sides` equal steps
// around the wheel and the top `hits` of them are green, so what viewers see is
// the real odds, and a seed always lands in the same spot.
//
//   const wheel = makeWheel({ hits: 3, sides: 4, win: 'LIVE', lose: 'WIPED' });
//   box.append(wheel.el);
//   await wheel.spin(roll, { ms, alive, quick });   // → false if stopped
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

  async function spin(roll, { ms = 3000, hold = 600, alive = () => true, quick = () => false } = {}) {
    if (!quick()) await wait(hold);
    // Somewhere inside the rolled step, never on a line; the same roll always stops in the same place.
    const inStep = 0.2 + 0.6 * ((roll * 0.618 + sides * 0.37) % 1);
    const stop = 360 - ((roll - 1 + inStep) / sides) * 360;
    const travel = 360 * 5 + ((stop - start) % 360 + 360) % 360;
    let progress = 0;
    let last = performance.now();
    let peg = 0;
    let ticked = 0;
    while (progress < 1) {
      const now = await new Promise(requestAnimationFrame);
      if (!alive()) return false;
      progress = Math.min(1, progress + Math.max(0, now - last) / (quick() ? 350 : ms));
      last = Math.max(last, now);
      const gone = travel * (1 - (1 - progress) ** 3.2);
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
    const won = roll > sides - hits;
    el.classList.add('done', won ? 'win' : 'lose');
    el.querySelector('.sq-mark').textContent = won ? '✓' : '✗';
    return true;
  }
  return { el, spin };
}
