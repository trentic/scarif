// "Blind Rank": five characters appear one at a time and each one has to go
// into a slot (1-5) before you see the next. No moving them later. At the end
// your ranking is compared with the archive's (fight strength or fan
// popularity), with your biggest regret called out. Built for ~30-second 9:16
// Shorts; the bottom-right corner stays clear for a face cam.
//
//   Lobby   rank by (Strongest / Most popular / Your call), who (anyone or one
//           group, ⭐ icons only) and an optional seed (same seed = same five).
//   Round   a big picture card; tap a slot or press 1-5.
//   Result  your ranking, the archive's, and how many you got spot on.
import { modePicker, CHAR_MODES, iconsOf, popularity, rosterFor, savedMode } from '../charmodes.js';
import { showScreen } from '../engine.js';
import { strength } from '../registry.js';
import { sfx } from '../sfx.js';
import { h, iconButton } from '../ui.js';
import { worldClass, worldOf } from '../worlds.js';
import { cleanSeed, makeRng, randomSeed } from './squad/rng.js';

const SLOTS = 5;
const WHO_KEY = 'scarif.blindrank.who';
const BY_KEY = 'scarif.blindrank.by';
const SEED_KEY = 'scarif.blindrank.seed';
const store = {
  get(k) { try { return localStorage.getItem(k) || ''; } catch { return ''; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
};

// What you're ranking by. `score` (higher = better) gives the archive's answer;
// "Your call" has none, so the end screen just shows your ranking.
const CRITERIA = [
  { id: 'strong', label: 'Strongest', prompt: 'STRONGEST', score: (c) => strength(c), archive: 'Fight strength' },
  { id: 'popular', label: 'Most popular', prompt: 'MOST POPULAR', score: (c) => popularity(c), archive: 'Fan popularity' },
  { id: 'yours', label: 'Your call', prompt: 'YOUR FAVOURITE', score: null },
];
const criterion = () => CRITERIA.find((c) => c.id === store.get(BY_KEY)) || CRITERIA[0];

// Who can show up: anyone, or one group (the shared character modes).
const WHO = CHAR_MODES.filter((m) => m.id === 'mixed' || m.row === 'only');
const whoPool = (m, pool) => (m.only ? pool.filter((c) => c.side === m.only) : pool);
const currentWho = (pool) => savedMode(WHO_KEY, WHO, (m) => whoPool(m, pool).length >= SLOTS);

// --- lobby -----------------------------------------------------------------------------------

export function lobby({ pool: everyone, refresh }) {
  const pool = rosterFor(WHO_KEY, everyone);
  const who = currentWho(pool);
  const by = criterion();
  const seed = cleanSeed(store.get(SEED_KEY));
  const seg = (key, id, current, label) => h('button', {
    'aria-pressed': String(id === current), onclick: () => { store.set(key, id); refresh(); },
  }, label);
  const seedInput = h('input', {
    class: 'sq-seed-input', type: 'text', value: seed, maxlength: '12', placeholder: 'random',
    spellcheck: 'false', autocomplete: 'off', 'aria-label': 'Seed',
    onchange: () => { store.set(SEED_KEY, cleanSeed(seedInput.value)); refresh(); },
  });
  const count = whoPool(who, pool).length;
  return {
    ready: count >= SLOTS,
    notReady: `Needs ${SLOTS} characters with a picture for this choice.`,
    extra: h('div', { class: 'br-lobby' },
      h('div', { class: 'hl-choose' },
        h('div', { class: 'title' }, 'Rank by'),
        h('div', { class: 'seg' }, CRITERIA.map((c) => seg(BY_KEY, c.id, by.id, c.label))),
      ),
      modePicker({
        key: WHO_KEY, modes: WHO, current: who, title: 'Who',
        playable: (m) => whoPool(m, pool).length >= SLOTS, refresh, iconCount: iconsOf(everyone).length,
      }),
      h('div', { class: 'hl-choose' },
        h('div', { class: 'title' }, 'Seed'),
        h('div', { class: 'sq-seed-row' }, seedInput,
          seed ? h('button', { class: 'btn ghost sq-seed-clear', onclick: () => { store.set(SEED_KEY, ''); refresh(); } }, 'Random') : null),
      ),
    ),
    facts: `Rank ${SLOTS} by ${by.prompt.toLowerCase()} · ${who.id === 'mixed' ? 'anyone' : who.label.toLowerCase()} · ${count} characters${seed ? ` · seed ${seed}` : ''}`,
  };
}

// --- game ------------------------------------------------------------------------------------

export function run({ stage, pool: everyone, settings, register, onExit, onReplay }) {
  let alive = true;
  let keyHandler = null;
  const timers = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); if (alive) fn(); }, ms); timers.add(t); };
  const onKey = (e) => keyHandler?.(e);
  document.addEventListener('keydown', onKey);
  const stop = () => { alive = false; timers.forEach(clearTimeout); document.removeEventListener('keydown', onKey); };
  register?.(stop);
  const exit = () => { stop(); onExit(); };
  const replay = () => { stop(); onReplay(); };

  const by = criterion();
  const pool = whoPool(currentWho(rosterFor(WHO_KEY, everyone)), rosterFor(WHO_KEY, everyone));
  const seed = cleanSeed(store.get(SEED_KEY)) || randomSeed();
  const rng = makeRng(seed);
  // Five characters, popular ones more likely (same idea as the other character
  // games, but from the seeded RNG so a seed repeats the run).
  const five = pool
    .map((c) => [rng.next() ** (1 / popularity(c)), c])
    .sort((a, b) => b[0] - a[0] || a[1].id.localeCompare(b[1].id))
    .slice(0, SLOTS)
    .map(([, c]) => c);
  five.forEach((c) => { new Image().src = c.image; });

  const frame = (cls, ...children) => h('div', { class: `screen br-screen ${cls}` },
    h('div', { class: 'corner left chrome' }, iconButton('home', 'Quit to menu', exit)),
    ...children,
    h('div', { class: 'br-seed' }, `SEED ${seed}`),
    h('div', { class: 'br-credit' }, 'Character names: Wookieepedia (CC BY-SA)'),
    settings.safeZones ? h('div', { class: 'sq-facecam' }, 'FACE CAM') : null,
  );
  const show = (el) => { if (alive) showScreen(stage, el); };

  // --- placing ---
  const slots = Array(SLOTS).fill(null); // slot index → character
  let index = 0;
  let busy = false;
  const slotEls = slots.map((_, i) => h('button', { class: 'br-slot', onclick: () => place(i) },
    h('span', { class: 'br-num' }, i + 1),
    h('span', { class: 'br-thumb' }),
    h('span', { class: 'br-slot-name' }, ''),
  ));
  const cardEl = h('div', { class: 'br-card' });
  const leftEl = h('div', { class: 'br-left' });
  show(frame('br-play',
    h('div', { class: 'br-head' },
      h('div', { class: 'br-title' }, 'BLIND RANK'),
      h('div', { class: 'br-by' }, h('small', {}, 'RANK BY'), h('b', {}, by.prompt)),
    ),
    cardEl,
    h('div', { class: 'br-slots' }, slotEls),
    leftEl,
  ));
  keyHandler = (e) => {
    if (e.key === 'Escape') return exit();
    const n = Number(e.key);
    if (n >= 1 && n <= SLOTS) place(n - 1);
  };
  showCard();

  function showCard() {
    const c = five[index];
    busy = false;
    cardEl.replaceChildren(h('div', { class: 'br-card-in' },
      h('div', { class: `br-pic ${worldClass(worldOf(c))}` }, h('img', { src: c.image, alt: '', draggable: 'false' })),
      h('div', { class: 'br-name' }, c.name),
    ));
    leftEl.textContent = index === SLOTS - 1 ? 'Last one!' : `${SLOTS - index - 1} more to come…`;
    sfx.tick?.();
  }

  function place(i) {
    if (busy || slots[i] || index >= SLOTS) {
      if (slots[i] && !busy) { slotEls[i].classList.remove('shake'); void slotEls[i].offsetWidth; slotEls[i].classList.add('shake'); }
      return;
    }
    busy = true;
    const c = five[index];
    slots[i] = c;
    const el = slotEls[i];
    el.classList.add('filled');
    el.querySelector('.br-thumb').className = `br-thumb ${worldClass(worldOf(c))}`;
    el.querySelector('.br-thumb').replaceChildren(h('img', { src: c.image, alt: '' }));
    el.querySelector('.br-slot-name').textContent = c.name;
    cardEl.firstChild?.classList.add('gone');
    sfx.choose();
    index++;
    if (index < SLOTS) later(showCard, 380);
    else { leftEl.textContent = 'Locked in.'; later(results, 1100); }
  }

  // --- results ---
  function results() {
    const archiveOrder = by.score ? [...five].sort((a, b) => by.score(b) - by.score(a)) : null;
    const archiveRank = (c) => archiveOrder.indexOf(c) + 1;
    const exact = archiveOrder ? slots.filter((c, i) => archiveRank(c) === i + 1).length : 0;
    // Biggest regret: the furthest from where the archive puts them.
    let regret = null;
    if (archiveOrder) {
      for (const [i, c] of slots.entries()) {
        const off = Math.abs(archiveRank(c) - (i + 1));
        if (off >= 2 && (!regret || off > regret.off)) regret = { c, yours: i + 1, theirs: archiveRank(c), off };
      }
    }
    const verdict = !archiveOrder ? 'YOUR RANKING'
      : exact === SLOTS ? 'PERFECT RANKING' : exact >= 3 ? `${exact}/${SLOTS} SPOT ON` : exact >= 1 ? `${exact}/${SLOTS} SPOT ON` : 'NOT ONE MATCH';
    show(frame(`br-result ${archiveOrder ? (exact >= 3 ? 'good' : 'bad') : ''}`,
      h('div', { class: 'br-head' },
        h('div', { class: 'br-title' }, 'BLIND RANK'),
        h('div', { class: 'br-by' }, h('small', {}, 'RANK BY'), h('b', {}, by.prompt)),
      ),
      h('div', { class: 'br-verdict' }, verdict),
      h('div', { class: 'br-final' }, slots.map((c, i) => {
        const theirs = archiveOrder ? archiveRank(c) : null;
        return h('div', { class: `br-row ${theirs === null ? '' : theirs === i + 1 ? 'hit' : 'miss'}`, style: `animation-delay:${i * 90}ms` },
          h('span', { class: 'br-num' }, i + 1),
          h('span', { class: `br-thumb ${worldClass(worldOf(c))}` }, h('img', { src: c.image, alt: '' })),
          h('span', { class: 'br-slot-name' }, c.name),
          theirs === null ? null : h('span', { class: 'br-theirs' }, theirs === i + 1 ? '✓' : `#${theirs}`),
        );
      })),
      archiveOrder ? h('div', { class: 'br-note' }, regret
        ? `Biggest regret: ${regret.c.name} at #${regret.yours}. ${by.archive} says #${regret.theirs}.`
        : `${by.archive} agrees with you almost exactly.`) : null,
      h('div', { class: 'br-actions' }, h('button', { class: 'btn primary br-replay', onclick: replay }, '↻ Replay')),
    ));
    (archiveOrder && exact < 2 ? sfx.wrong : sfx.correct)();
    keyHandler = (e) => { if (e.key === 'Escape') exit(); else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); replay(); } };
  }
}
