// "Who Would Win?": two characters, tap the one you think wins. It's opinion
// only; after each pick the fan split is shown. Modes pick who fights whom
// (anyone, Jedi vs Sith, hunters vs Force users, one group only, close fights).
import * as chat from '../chat.js';
import { voteRound } from '../chatvotes.js';
import { countdown, resultsScreen, showScreen } from '../engine.js';
import { bySide, CHAR_MODES, iconsOf, iconsOnly, modePicker, popularity, rosterFor, savedMode, weightedIndex } from '../charmodes.js';
import { SIDE_IDS, SIDES, strength } from '../registry.js';
import { sfx } from '../sfx.js';
import { h, iconButton, wait } from '../ui.js';
import { record, split, splitLabel } from '../votes.js';
import { animate } from '../motion.js';
import { photo } from '../photo.js';
import { worldClass, worldPair } from '../worlds.js';

// Names are as big as fits: css gets the width, in ems, of the whole name
// (--full) and of its longest word (--len).
const NAME_FONT = "800 100px 'Saira Wide'";
const ruler = document.createElement('canvas').getContext('2d');
export function nameStyle(name) {
  ruler.font = `${NAME_FONT}, 'Arial Black', sans-serif`;
  const ems = (t) => Math.max(1.5, ruler.measureText(t.toUpperCase()).width / 100 + 0.05).toFixed(2);
  return `--full:${ems(name)};--len:${Math.max(...name.split(/\s+/).map(ems))}`;
}

const AUTO_NEXT_MS = 2600;
const MIN_CHAT_VOTES = 3; // fewer than this → show the fan estimate instead

const RANKS = [
  [80, 'Totally Normal Fan', 'You think like the rest of the galaxy.'],
  [60, 'Mostly Normal', 'A few spicy picks in there.'],
  [40, 'Hot Take Haver', 'You were born to argue in the comments.'],
  [20, 'Chaos Agent', 'The fans would like a word.'],
  [0, 'Certified Contrarian', 'Did you pick the underdog every time?'],
];

// --- modes ------------------------------------------------------------------------------

const MODE_KEY = 'scarif.wvw.mode';
function everyPair(list) {
  const out = [];
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) out.push([list[i], list[j]]);
  return out;
}
// Matchups with similar fight strength: start strict and widen until there are enough.
function closePairs(pool) {
  const all = everyPair(pool);
  const want = Math.min(12, all.length);
  for (const gap of [5, 8, 12, 18, 100]) {
    const pairs = all.filter(([a, b]) => Math.abs(strength(a) - strength(b)) <= gap);
    if (pairs.length >= want) return pairs;
  }
  return all;
}

const across = (as, bs) => as.flatMap((a) => bs.map((b) => [a, b]));
const pickStat = (picks, ids, label) => [`${ids.reduce((n, id) => n + (picks[id] || 0), 0)}`, label];

const shortName = (id) => SIDES[id].short || SIDES[id].label;
const groupsOf = (pool, ids) => pool.filter((c) => ids.includes(c.side));

// Results-screen boxes per mode; modes without one show underdog picks.
const STATS = {
  // A "picks" box for the (up to 3) most-picked groups that took part.
  mixed: (picks, pairs) => SIDE_IDS.filter((id) => pairs.some((p) => p.some((c) => c.side === id)))
    .sort((x, y) => (picks[y] || 0) - (picks[x] || 0)).slice(0, 3)
    .map((id) => pickStat(picks, [id], `${shortName(id)} picks`)),
  jvs: (picks) => [pickStat(picks, ['jedi'], 'Jedi picks'), pickStat(picks, ['sith'], 'Sith picks')],
  cvd: (picks) => [pickStat(picks, ['clone'], 'Clone picks'), pickStat(picks, ['droid'], 'Droid picks')],
  hvf: (picks) => [pickStat(picks, ['hunter'], 'Hunter picks'), pickStat(picks, ['jedi', 'sith'], 'Force user picks')],
};

// The shared character modes (js/charmodes.js) as matchups: pairs(pool) →
// [[a, b], …]. Versus modes are `fixed`: side a on top (red / 1), side b on
// the bottom (blue / 2), e.g. Sith on red and Jedi on blue; other matchups
// are flipped at random.
export const MODES = CHAR_MODES.map((m) => ({
  ...m,
  title: m.id === 'mixed' ? 'Who would win?' : m.title,
  fixed: Boolean(m.a),
  stats: STATS[m.id],
  pairs: m.a ? (pool) => across(groupsOf(pool, m.a), groupsOf(pool, m.b))
    : m.only ? (pool) => everyPair(bySide(pool, m.only))
      : m.close ? closePairs
        : (pool) => everyPair(pool),
}));

const currentMode = (pool) => savedMode(MODE_KEY, MODES, (m) => m.pairs(pool).length > 0);
// Lobby / screen title, e.g. "Jedi vs Sith".
function titleFor(mode, inGame = false) {
  const icons = iconsOnly(MODE_KEY);
  if (mode.id === 'mixed') return icons ? 'Icon vs Icon' : inGame ? 'Who would win?' : 'Anyone vs anyone';
  return mode.title;
}
const fighters = (pairs) => new Set(pairs.flat().map((c) => c.id)).size;

// Uses the Rounds setting; "All" (0) means unlimited matchups here.
export function lobby({ pool: everyone, settings, refresh }) {
  const length = settings.rounds;
  const pool = rosterFor(MODE_KEY, everyone); // everyone, or just the icons
  const mode = currentMode(pool);
  const pairs = mode.pairs(pool);
  const extra = everyone.length >= 2 && modePicker({
    key: MODE_KEY, modes: MODES, current: mode, playable: (m) => m.pairs(pool).length > 0, refresh, iconCount: iconsOf(everyone).length,
  });
  return {
    ready: pairs.length > 0,
    extra,
    notReady: 'Needs 2 characters with a picture. Add pictures in debug mode → Characters.',
    facts: `${titleFor(mode)} · ${length ? `${length} matchups` : 'unlimited matchups'} · ${fighters(pairs)} fighters`,
  };
}

// Picks matchups from `pairs` on demand: popular characters come up more often
// (weighted by both fighters' popularity), no matchup repeats until every one
// has been used, and nobody fights twice in a row when it can be avoided.
export function pairer(pairs, fixed) {
  let unused = [];
  let prev = new Set();
  const weight = ([a, b]) => (prev.has(a.id) || prev.has(b.id) ? 0 : popularity(a) * popularity(b));
  return () => {
    if (!unused.length) unused = [...pairs];
    let idx = unused.some((p) => weight(p) > 0) ? weightedIndex(unused, weight) : -1;
    if (idx < 0) idx = Math.floor(Math.random() * unused.length);
    const [pair] = unused.splice(idx, 1);
    prev = new Set([pair[0].id, pair[1].id]);
    return fixed || Math.random() < 0.5 ? [pair[0], pair[1]] : [pair[1], pair[0]];
  };
}

export async function run({ stage, game, pool, settings, register, onExit, onReplay }) {
  let alive = true;
  let keyHandler = null;
  let cleanupRound = () => {};
  const onKey = (e) => keyHandler?.(e);
  document.addEventListener('keydown', onKey);
  const stop = () => {
    alive = false;
    cleanupRound();
    document.removeEventListener('keydown', onKey);
  };
  register?.(stop);
  const exit = () => { stop(); onExit(); };

  const total = settings.rounds; // 0 ("All") = unlimited
  pool = rosterFor(MODE_KEY, pool); // everyone, or just the icons
  const mode = currentMode(pool);
  const pairs = mode.pairs(pool);
  const nextPair = pairer(pairs, mode.fixed);
  let played = 0;
  let finishing = false; // "Finish" tapped in unlimited mode
  new Set(pairs.flat()).forEach((c) => { new Image().src = c.image; });

  keyHandler = (e) => e.key === 'Escape' && exit();
  const fontReady = document.fonts.load(NAME_FONT).catch(() => {}); // names are measured in it
  if (!(await countdown(stage, () => alive))) return;
  await Promise.race([fontReady, wait(1500)]);
  if (!alive) return;

  let agreed = 0;
  const picks = {}; // group → times picked
  let underdogs = 0; // picked the weaker fighter

  for (let i = 0; alive && (total === 0 || i < total) && !finishing; i++) {
    const result = await round(i, nextPair());
    if (result === 'exit') return;
  }
  if (alive) finish();

  function round(index, [a, b]) {
    return new Promise((resolve) => {
      let phase = 'picking';
      let timerRaf = 0;
      let nextTimer = 0;

      const chatOn = chat.isOn();
      const [worldA, worldB] = worldPair(a, b);
      const half = (c, pos, world) => {
        const pct = h('div', { class: 'wv-pct' });
        const n = pos === 'top' ? 1 : 2;
        const count = h('span', { class: 'n' }, '0 votes');
        const chatEl = chatOn ? h('div', { class: 'wv-chat' }, h('b', {}, `TYPE ${n}`), count) : null;
        // With chat on, the colour starts dimmed and lights up with the votes:
        // red from the left edge, blue from the right edge.
        const dim = chatOn ? h('div', { class: 'wv-dim' }) : null;
        const el = h('button', { class: `wv-half wv-${pos} ${worldClass(world)}`, style: nameStyle(c.name), 'aria-label': `${c.name} wins` },
          dim,
          h('div', { class: 'wv-img' }, photo(c.image)),
          h('div', { class: 'wv-label' },
            h('span', { class: `wv-side ${c.side}` }, SIDES[c.side]?.label || c.side),
            // one span per word, so "(C1-10P)" never breaks at its hyphen
            h('span', { class: 'wv-name' }, c.name.split(' ').flatMap((w) => [h('span', {}, w), ' '])),
          ),
          h('div', { class: 'wv-result' }, pct, h('div', { class: 'wv-pick' }, 'Your pick')),
          chatEl,
        );
        animate(el, world);
        el.addEventListener('click', () => onTap(c));
        return { el, pct, chatEl, count, dim };
      };
      const top = half(a, 'top', worldA);
      const bottom = half(b, 'bottom', worldB);

      // Chat votes: 1 / 2, red / blue, top / bottom, left / right, or the name.
      const votes = chatOn ? voteRound([
        { id: 'a', keys: ['1', 'red', 'top', 'left'], names: [a.name] },
        { id: 'b', keys: ['2', 'blue', 'bottom', 'right'], names: [b.name] },
      ], {
        onUpdate: ({ counts, total }) => {
          if (phase !== 'picking') return;
          top.count.textContent = `${counts.a} vote${counts.a === 1 ? '' : 's'}`;
          bottom.count.textContent = `${counts.b} vote${counts.b === 1 ? '' : 's'}`;
          setFill(counts.a / total, counts.b / total);
        },
      }) : null;

      // Lit share of each half (0–1): red's lit part grows from its left edge,
      // blue's from its right edge.
      function setFill(shareA, shareB) {
        if (!chatOn) return;
        top.dim.style.left = `${shareA * 100}%`;
        bottom.dim.style.right = `${shareB * 100}%`;
      }
      if (chatOn) {
        // Test chat leans towards the stronger fighter.
        const fav = strength(a) >= strength(b) ? ['1', a.name] : ['2', b.name];
        chat.setTestHint(() => (phase === 'picking' ? [...fav, ...fav, '1', '2', a.name, b.name] : []));
      }

      // Two sabers meet between the fighters.
      const verdict = h('span', { class: 'wv-or' }, 'VS');
      const clash = h('div', { class: 'wv-clash' }, h('i', { class: 'red' }), h('i', { class: 'blue' }), h('div', { class: 'wv-flash' }), verdict);
      const timerFill = h('div', { class: 'fill' });
      const timer = h('div', { class: `timer ${settings.timer ? '' : 'hidden'}` }, timerFill);
      const hostHint = h('div', { class: 'wv-host chrome' });

      const screen = h('div', { class: `screen round-screen wv-screen ${chatOn ? 'has-chat' : ''}` },
        h('div', { class: 'corner left chrome' }, iconButton('home', 'Quit to menu', () => { finish(); resolve('exit'); exit(); })),
        // Stays visible in clean mode (it sits under the app's own header strip).
        total === 0 && h('div', { class: 'corner right' },
          h('button', { class: 'btn ghost wv-finish', onclick: () => endRun() }, 'Finish'),
        ),
        h('div', { class: 'hud' },
          h('div', { class: 'wv-title' }, titleFor(mode, true)),
          h('span', { class: 'pill' }, total ? `${index + 1} / ${total}` : `#${index + 1}`),
        ),
        timer,
        chatOn && h('div', { class: 'wv-instruct' },
          `💬 ${chat.config.membersOnly ? 'Members' : 'Vote in chat'}: type `, h('b', { class: 'red' }, '1'), ' or ', h('b', { class: 'blue' }, '2'),
        ),
        h('div', { class: 'wv-panel' }, top.el, bottom.el, clash),
        hostHint,
      );
      showScreen(stage, screen);

      keyHandler = (e) => {
        if (e.repeat) return;
        const k = e.key.toLowerCase();
        if (k === 'arrowup' || k === '1' || k === 'w') onTap(a);
        else if (k === 'arrowdown' || k === '2' || k === 's') onTap(b);
        else if (k === ' ' || k === 'enter') { e.preventDefault(); if (phase === 'shown') next(); }
        else if (k === 'escape') { finish(); resolve('exit'); exit(); }
        else if (k === 'f' && total === 0) endRun();
      };

      cleanupRound = finish;
      if (settings.timer) startTimer();

      function finish() {
        cancelAnimationFrame(timerRaf);
        clearTimeout(nextTimer);
        votes?.cancel();
        cleanupRound = () => {};
      }

      function startTimer() {
        const total = settings.timer * 1000;
        const start = performance.now();
        let lastTick = null;
        const step = (now) => {
          const left = Math.max(0, total - (now - start));
          timerFill.style.transform = `scaleX(${left / total})`;
          const secs = Math.ceil(left / 1000);
          timer.classList.toggle('low', secs <= 3);
          if (secs <= 3 && secs > 0 && secs !== lastTick) { lastTick = secs; sfx.tick(); }
          if (left <= 0) return reveal(null);
          timerRaf = requestAnimationFrame(step);
        };
        timerRaf = requestAnimationFrame(step);
      }

      function onTap(c) {
        if (phase === 'picking') reveal(c);
        else if (phase === 'shown') next();
      }

      async function reveal(pick) {
        if (phase !== 'picking') return;
        phase = 'revealing';
        cancelAnimationFrame(timerRaf);
        timer.classList.add('hidden');
        if (pick) {
          (pick === a ? top : bottom).el.classList.add('picked');
          (pick === a ? bottom : top).el.classList.add('not-picked');
          picks[pick.side] = (picks[pick.side] || 0) + 1;
          const other = pick === a ? b : a;
          if (strength(pick) < strength(other)) underdogs++;
          record(a, b, pick);
          sfx.choose();
        }
        // Real chat votes win over the fan estimate when there are enough.
        const chatTally = votes?.tally();
        votes?.cancel();
        let result;
        let label;
        if (chatTally && chatTally.total >= MIN_CHAT_VOTES) {
          const pctA = Math.round((chatTally.counts.a / chatTally.total) * 100);
          result = { a: pctA, b: 100 - pctA, source: 'chat' };
          label = `Chat vote · ${chatTally.total}`;
        } else {
          result = await split(a, b);
          label = splitLabel(result.source);
        }
        if (!alive) return;
        top.chatEl?.remove();
        bottom.chatEl?.remove();
        setFill(result.a / 100, result.b / 100);
        countUp(top.pct, result.a, label);
        countUp(bottom.pct, result.b, label);
        screen.classList.add('revealed');
        played++;
        const fav = result.a >= result.b ? a : b;
        if (result.a === result.b) screen.classList.add('tie');
        (fav === a ? top : bottom).el.classList.add('fan-fav');
        verdict.textContent = result.a === result.b ? 'TIE' : 'KO';
        if (pick && (result.a === result.b || pick === fav)) agreed++;
        await wait(700);
        if (!alive) return;
        phase = 'shown';
        if (finishing) return next();
        if (settings.mode === 'host') hostHint.textContent = 'Tap to continue';
        else nextTimer = setTimeout(next, AUTO_NEXT_MS);
      }

      function next() {
        if (phase !== 'shown') return;
        phase = 'done';
        finish();
        resolve('next');
      }

      // Unlimited mode: end now (or right after this reveal) and show results.
      function endRun() {
        finishing = true;
        if (phase === 'picking') {
          phase = 'done';
          finish();
          resolve('next');
        } else if (phase === 'shown') next();
      }
    });
  }

  function countUp(el, target, label) {
    const num = h('b', {}, '0%');
    el.replaceChildren(num, h('small', {}, label));
    const t0 = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - t0) / 650);
      num.textContent = `${Math.round(target * (1 - (1 - p) ** 3))}%`;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function finish() {
    if (!played) return exit();
    const pct = (agreed / played) * 100;
    const [, rank, blurb] = RANKS.find(([min]) => pct >= min);
    const replay = () => { stop(); onReplay(); };
    keyHandler = (e) => {
      if (e.key === 'Escape') exit();
      if (e.key === 'Enter' || e.key === ' ') replay();
    };
    resultsScreen(stage, {
      title: 'Are you a normal Star Wars fan?',
      big: agreed,
      of: played,
      caption: 'picks matched the fan favourite',
      rank,
      blurb,
      // Group picks only mean something when different groups are fighting.
      stats: mode.stats?.(picks, pairs) || [[`${underdogs}`, 'Underdog picks'], [`${played}`, 'Matchups']],
      cta: 'Who would YOU pick? 👇',
      onMenu: exit,
      onReplay: replay,
    });
  }
}
