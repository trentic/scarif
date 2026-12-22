// "$15 Squad: Survive": draft a 5-person squad on a $15 budget, then survive
// a scenario in 3 play calls decided by dice. Built for ~30-second 9:16 runs
// with a face cam in the bottom-right corner.
//
//   Draft    5 rows (Leader, Pilot, Gunner, Bounty Hunter, Droid) × 5 options,
//            one at each price $1–$5, from the canon character archive.
//   Scenario a random file from data/squad/scenarios/.
//   Rounds   3 play calls; odds = the choice's base odds + the tier bonus of
//            the squad member in that role (data/squad/tiers.json). A failed
//            roll kills that member.
//   Outcome  SURVIVED if enough rolls succeed (the scenario's winAt), else WIPED.
//
// Power roll (lobby "Game" switch): no play calls. After the intro, each squad
// member adds power by tier (tiers.json `power`) plus a -5..+5 fight bonus from
// their Who Would Win? strength, the total sets the odds of
// surviving (vs the scenario's `powerPar`, default tiers.json `powerPar`) and
// one die roll decides it. Legends carry; a squad of rookies is doomed.
//
// Modes: Normal (prices shown) or Blind (prices and tiers hidden until each
// pick is locked). A seed makes a run repeatable: same seed + same picks and
// play calls = same grid, scenario and rolls.
import { showScreen } from '../../engine.js';
import { worldClass, worldOf } from '../../worlds.js';
import { sfx } from '../../sfx.js';
import { h, iconButton, wait } from '../../ui.js';
import { installAdmin } from './admin.js';
import { buildGrid, dieFor, eraLabel, fightBonus, loadScenarioList, loadSquadData, oddsFor, powerOf, scenarioEras, survivalOdds } from './data.js';
import { cleanSeed, makeRng, randomSeed } from './rng.js';

const MODE_KEY = 'scarif.squad.mode';
const SEED_KEY = 'scarif.squad.seed';
const SCEN_KEY = 'scarif.squad.scenario'; // scenario file, or '' for random
const LORE_KEY = 'scarif.squad.lore'; // 'on' = lore-accurate draft
const PLAY_KEY = 'scarif.squad.play'; // 'power' = power roll, else adventure
const store = {
  get(k) { try { return localStorage.getItem(k) || ''; } catch { return ''; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
};
const money = (n) => `$${n}`;
const fill = (text, vars) => String(text || '').replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));

installAdmin(); // press ~ on this game's screens

// --- lobby -----------------------------------------------------------------------------------

let lobbyScenarios = null; // [{ file, title, era }] once loaded

export function lobby({ refresh }) {
  if (!lobbyScenarios) loadScenarioList().then((list) => { lobbyScenarios = list; refresh(); });
  const list = lobbyScenarios || [];
  const scenFile = list.some((s) => s.file === store.get(SCEN_KEY)) ? store.get(SCEN_KEY) : '';
  const scen = list.find((s) => s.file === scenFile);
  const lore = store.get(LORE_KEY) === 'on';
  const pickBtn = (key, value, current, label) => h('button', {
    'aria-pressed': String(value === current),
    onclick: () => { store.set(key, value); refresh(); },
  }, label);
  const eraNote = !lore ? 'Anyone canon can be drafted, from any era.'
    : scen ? (scen.era ? `Only characters from the ${scen.era.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())} era.` : 'This scenario has no era set, so anyone canon can be drafted.')
      : "Only characters from the era of whichever scenario comes up.";
  const mode = store.get(MODE_KEY) === 'blind' ? 'blind' : 'normal';
  const seed = cleanSeed(store.get(SEED_KEY));
  const play = store.get(PLAY_KEY) === 'power' ? 'power' : '';
  const seg = (id, label) => h('button', {
    'aria-pressed': String(id === mode),
    onclick: () => { store.set(MODE_KEY, id); refresh(); },
  }, label);
  const seedInput = h('input', {
    class: 'sq-seed-input', type: 'text', value: seed, maxlength: '12', placeholder: 'random',
    spellcheck: 'false', autocomplete: 'off', 'aria-label': 'Seed',
    onchange: () => { store.set(SEED_KEY, cleanSeed(seedInput.value)); refresh(); },
  });
  return {
    ready: true,
    extra: h('div', { class: 'hl-choose sq-lobby' },
      h('div', { class: 'sq-lobby-pair' },
        h('div', {}, h('div', { class: 'title' }, 'Game'),
          h('div', { class: 'seg' }, pickBtn(PLAY_KEY, '', play, 'Adventure'), pickBtn(PLAY_KEY, 'power', play, 'Power roll'))),
        h('div', {}, h('div', { class: 'title' }, 'Draft'),
          h('div', { class: 'seg' }, seg('normal', 'Normal'), seg('blind', 'Blind')))),
      h('div', { class: 'sq-lobby-hint' }, play ? 'No choices: squad power sets the odds, one roll decides.' : 'Three play calls, each one rolled.'),
      h('div', { class: 'title' }, 'Scenario'),
      h('div', { class: 'seg sq-scen-pick' },
        pickBtn(SCEN_KEY, '', scenFile, 'Random'),
        list.map((s) => pickBtn(SCEN_KEY, s.file, scenFile, s.title))),
      h('div', { class: 'title' }, 'Characters'),
      h('div', { class: 'seg' }, pickBtn(LORE_KEY, '', lore ? 'on' : '', 'Any era'), pickBtn(LORE_KEY, 'on', lore ? 'on' : '', 'Lore accurate')),
      h('div', { class: 'sq-lobby-hint' }, eraNote),
      h('div', { class: 'title' }, 'Seed'),
      h('div', { class: 'sq-seed-row' }, seedInput,
        seed ? h('button', { class: 'btn ghost sq-seed-clear', onclick: () => { store.set(SEED_KEY, ''); refresh(); } }, 'Random') : null),
      h('div', { class: 'sq-lobby-hint' }, seed ? 'Same seed + same picks = the same run, for re-takes.' : 'Leave empty for a new run every time. Type one to repeat a run.'),
    ),
    facts: `${play ? 'Power roll · ' : ''}${scen ? scen.title : 'Random scenario'} · ${lore ? 'lore accurate' : 'any era'} · ${mode === 'blind' ? 'blind draft' : 'normal draft'}${seed ? ` · seed ${seed}` : ''}`,
  };
}

// --- game ------------------------------------------------------------------------------------

export async function run({ stage, settings, register, onExit, onReplay }) {
  let alive = true;
  let keyHandler = null;
  const timers = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); if (alive) fn(); }, ms); timers.add(t); return t; };
  const onKey = (e) => keyHandler?.(e);
  document.addEventListener('keydown', onKey);
  const stop = () => { alive = false; timers.forEach(clearTimeout); document.removeEventListener('keydown', onKey); };
  register?.(stop);
  const exit = () => { stop(); onExit(); };
  const replay = () => { stop(); onReplay(); };

  const blind = store.get(MODE_KEY) === 'blind';
  const lore = store.get(LORE_KEY) === 'on';
  const powerMode = store.get(PLAY_KEY) === 'power';
  const seed = cleanSeed(store.get(SEED_KEY)) || randomSeed();
  const rng = makeRng(seed);

  // Every screen shares this frame: home button, seed tag, Wookieepedia credit
  // and (with the safe-zone overlay on) the face-cam area.
  const frame = (cls, ...children) => h('div', { class: `screen sq-screen ${cls}` },
    h('div', { class: 'corner left chrome' }, iconButton('home', 'Quit to menu', exit)),
    h('div', { class: 'sq-seed-tag' }, `${powerMode ? 'POWER · ' : ''}${blind ? 'BLIND · ' : ''}${lore ? 'LORE · ' : ''}SEED ${seed}`),
    ...children,
    h('div', { class: 'sq-credit' }, 'Character names: Wookieepedia (CC BY-SA)'),
    settings.safeZones ? h('div', { class: 'sq-facecam' }, 'FACE CAM') : null,
  );
  const show = (el) => { if (alive) showScreen(stage, el); };

  show(frame('sq-loading', h('div', { class: 'sq-center-msg' }, 'Assembling the squad…')));
  let data;
  try {
    data = await loadSquadData();
  } catch (err) {
    show(frame('sq-loading', h('div', { class: 'sq-center-msg' }, err.message)));
    return;
  }
  if (!alive) return;
  if (!data.scenarios.length) {
    show(frame('sq-loading', h('div', { class: 'sq-center-msg' }, 'No scenarios found in data/squad/scenarios.')));
    return;
  }
  // The scenario is picked first, so its villain can be kept out of the draft.
  // (The random pick always runs, so a seed draws the same grid either way.)
  const randomScenario = rng.pick(data.scenarios);
  const scenario = data.scenarios.find((s) => s.file === store.get(SCEN_KEY)) || randomScenario;
  const eras = lore ? scenarioEras(scenario) : [];
  const grid = buildGrid(data, rng, blind, scenario, eras.length ? eras : null);
  const short = grid.find((row) => row.options.length < 5);
  if (short) {
    show(frame('sq-loading', h('div', { class: 'sq-center-msg' }, `Not enough ${eras.length ? 'lore-accurate' : 'canon'} characters for the ${short.label} row. Tag more with this era in data/squad/tiers.json.`)));
    return;
  }
  // Warm the picture cache so each row appears complete.
  grid.forEach((row) => row.options.forEach((o) => { if (o.image) new Image().src = o.image; }));
  draft();

  // --- 1. draft ------------------------------------------------------------------------------

  function draft() {
    const budget = data.config.budget ?? 15;
    const picks = {}; // role → card
    const spent = () => Object.values(picks).reduce((s, c) => s + c.price, 0);
    const left = () => budget - spent();
    const minPrice = Math.min(...Object.values(data.config.tiers).map((t) => t.price));
    // The most a pick in an empty row may cost: leave enough for the cheapest
    // option in every other empty row.
    const maxFor = (role) => left() - (grid.filter((r) => r.role !== role && !picks[r.role]).length * minPrice);

    // One row per screen: the header and squad slots stay, the cards swap.
    let current = 0;
    let busy = false;
    const budgetEl = h('b', {}, money(budget));
    const toast = h('div', { class: 'sq-toast' });
    const hint = h('div', { class: 'sq-hint' });
    const slots = grid.map((row) => h('div', { class: 'sq-slot' }, h('small', {}, row.label), h('b', {}, '—')));
    const rowHead = h('div', { class: 'sq-row-head' });
    const board = h('div', { class: 'sq-board' });
    show(frame('sq-draft',
      h('div', { class: 'sq-head' },
        h('div', { class: 'sq-title' }, h('span', {}, '$15 SQUAD'), h('small', {}, 'SURVIVE')),
        h('div', { class: 'sq-budget' }, budgetEl, h('small', {}, 'LEFT')),
      ),
      h('div', { class: 'sq-slots' }, slots),
      rowHead,
      board,
      hint,
      toast,
    ));
    showRow();
    keyHandler = (e) => {
      if (e.key === 'Escape') return exit();
      const n = Number(e.key);
      const row = grid[current];
      if (row && n >= 1 && n <= row.options.length) pick(row, row.options[n - 1], board.children[n - 1]);
    };

    function showRow() {
      const row = grid[current];
      busy = false;
      rowHead.replaceChildren(
        h('small', {}, `PICK ${current + 1} OF ${grid.length}`),
        h('b', {}, row.label),
      );
      board.replaceChildren(...row.options.map((opt, i) => {
        const el = h('button', { class: `sq-card tier-${opt.tier} ${blind ? 'blind' : ''}`, style: `animation-delay:${i * 60}ms`, onclick: () => pick(row, opt, el) },
          h('div', { class: `sq-pic ${worldClass(worldOf(opt))}` },
            opt.image
              ? h('img', { src: opt.image, alt: '', loading: 'eager', onerror: (e) => e.target.replaceWith(initials(opt.name)) })
              : initials(opt.name)),
          h('div', { class: 'sq-name' }, opt.name),
          h('div', { class: 'sq-meta' },
            h('span', { class: 'sq-price' }, blind ? '$?' : money(opt.price)),
            h('span', { class: 'sq-tier' }, blind ? '?' : opt.tier)),
        );
        // Normal mode shows which picks the budget blocks; Blind keeps it hidden.
        if (!blind && opt.price > maxFor(row.role)) el.classList.add('locked');
        return el;
      }));
      slots.forEach((s, i) => s.classList.toggle('current', i === current));
      refresh();
    }

    function refresh() {
      budgetEl.textContent = money(left());
      budgetEl.parentElement.classList.toggle('low', left() <= 3);
      const n = Object.keys(picks).length;
      hint.textContent = n < grid.length ? `Tap a card · ${grid.length - n} to go` : 'Squad locked in';
    }

    function pick(row, opt, el) {
      if (busy || picks[row.role]) return;
      if (opt.price > maxFor(row.role)) {
        // Over budget (or it would leave too little for the other rows).
        el.classList.remove('shake');
        void el.offsetWidth;
        el.classList.add('shake');
        say(opt.price > left() ? 'Over budget!' : `Keep ${money(minPrice)} for each empty row`);
        sfx.wrong();
        return;
      }
      busy = true;
      picks[row.role] = opt;
      if (blind) {
        // Locked in: now reveal what it cost.
        el.querySelector('.sq-price').textContent = money(opt.price);
        el.querySelector('.sq-tier').textContent = opt.tier;
        el.classList.add('revealed');
      }
      el.classList.add('picked');
      for (const other of board.children) if (other !== el) other.classList.add('out');
      const slot = slots[current];
      slot.className = `sq-slot filled tier-${opt.tier}`;
      slot.replaceChildren(
        h('small', {}, row.label),
        h('b', {}, opt.name),
        h('span', {}, `${money(opt.price)} · ${opt.tier}`),
      );
      sfx.choose();
      refresh();
      if (Object.keys(picks).length === grid.length) {
        later(() => intro(grid.map((r) => picks[r.role])), 1000);
      } else {
        later(() => { current += 1; showRow(); }, blind ? 1000 : 650);
      }
    }

    function say(text) {
      toast.textContent = text;
      toast.classList.add('show');
      clearTimeout(toast.t);
      toast.t = setTimeout(() => toast.classList.remove('show'), 1300);
    }
  }

  function initials(name) {
    const letters = name.replace(/[^A-Za-z0-9 -]/g, '').split(/[\s-]+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('');
    return h('div', { class: 'sq-initials' }, letters || '?');
  }

  // --- 2. scenario intro -------------------------------------------------------------------

  function intro(squadCards) {
    const squad = squadCards.map((c) => ({ ...c, alive: true }));
    const go = () => { if (!started) { started = true; (powerMode ? powerCheck : rounds)(squad); } };
    let started = false;
    show(frame('sq-intro',
      h('div', { class: 'sq-intro-card', onclick: go },
        h('div', { class: 'sq-kicker' }, 'INCOMING'),
        scenarioEras(scenario).length ? h('div', { class: 'sq-scen-era' }, `${eraLabel(data.config, scenarioEras(scenario))} era`) : null,
        h('div', { class: 'sq-scen-title' }, scenario.title),
        h('div', { class: 'sq-scen-text' }, scenario.intro),
      ),
      squadStrip(squad),
    ));
    sfx.pew();
    keyHandler = (e) => { if (e.key === 'Escape') exit(); else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } };
    later(go, 2800);
  }

  function squadStrip(squad) {
    return h('div', { class: 'sq-strip' }, squad.map((m) => h('div', { class: `sq-chip tier-${m.tier} ${m.alive ? '' : 'dead'}` },
      h('small', {}, data.config.roles[m.role].label),
      h('b', {}, m.name),
      h('span', {}, `${money(m.price)} · ${m.tier}`),
    )));
  }

  // --- 3. play calls ---------------------------------------------------------------------------

  function rounds(squad) {
    const events = [];
    let index = 0;
    playRound();

    function playRound() {
      const round = scenario.rounds[index];
      const choices = round.choices.slice(0, 3).map((ch) => {
        const member = squad.find((m) => m.role === ch.role);
        const odds = oddsFor(data.config, ch, member);
        return { ...ch, member, odds, die: dieFor(odds) };
      });
      let chosen = false;
      const dice = h('div', { class: 'sq-dice' });
      const buttons = choices.map((ch, i) => h('button', { class: 'sq-choice', onclick: () => choose(ch, i) },
        h('span', { class: 'sq-key' }, i + 1),
        h('div', {},
          h('div', { class: 'sq-choice-label' }, ch.label),
          h('div', { class: 'sq-choice-sub' },
            ch.member?.alive ? `${data.config.roles[ch.role]?.label || ch.role}: ${ch.member.name}` : `${data.config.roles[ch.role]?.label || ch.role} down!`),
        ),
        h('div', { class: 'sq-odds' }, h('b', {}, `${ch.die.hits} in ${ch.die.sides}`), h('small', {}, 'ODDS OF SUCCEEDING')),
      ));
      show(frame('sq-round',
        squadStrip(squad),
        h('div', { class: 'sq-round-head' }, `ROUND ${index + 1}/${scenario.rounds.length}`),
        h('div', { class: 'sq-round-text' }, round.text),
        h('div', { class: 'sq-choices' }, buttons),
        dice,
      ));
      keyHandler = (e) => {
        if (e.key === 'Escape') exit();
        const n = Number(e.key);
        if (n >= 1 && n <= choices.length) choose(choices[n - 1], n - 1);
      };

      async function choose(ch, i) {
        if (chosen) return;
        chosen = true;
        buttons.forEach((b, j) => b.classList.add(j === i ? 'chosen' : 'faded'));
        const { hits, sides } = ch.die;
        const roll = rng.int(1, sides);
        const need = sides - hits + 1; // success on the top `hits` faces
        const success = roll >= need;
        // Rolling: numbers spin, then land on the roll.
        dice.replaceChildren(
          h('div', { class: 'sq-need' }, `ROLLING ${/^(8|11|18)$/.test(String(sides)) ? 'AN' : 'A'} ${sides}-SIDED DIE · NEED ${hits === 1 ? `A ${sides}` : `${need} OR MORE`}`),
          h('div', { class: 'sq-roll' }, '–'),
        );
        const rollEl = dice.querySelector('.sq-roll');
        for (let t = 0; t < 12; t++) {
          rollEl.textContent = 1 + Math.floor(Math.random() * sides);
          if (t % 3 === 0) sfx.tick();
          await wait(55 + t * 6);
          if (!alive) return;
        }
        rollEl.textContent = roll;
        rollEl.classList.add(success ? 'win' : 'lose');
        const who = ch.member;
        const hadMember = Boolean(who?.alive);
        if (!success && hadMember) who.alive = false;
        const vars = { name: hadMember ? who.name : `Your ${data.config.roles[ch.role]?.label || ch.role}`, price: hadMember ? money(who.price) : '', role: data.config.roles[ch.role]?.label || ch.role };
        dice.append(h('div', { class: `sq-result ${success ? 'win' : 'lose'}` },
          h('b', {}, success ? '✓ SUCCESS' : '✗ FAILED'),
          h('span', {}, fill(success ? ch.win : ch.lose, vars)),
          hadMember ? h('small', {}, success ? `${who.name} lives` : `${who.name} is down`) : null,
        ));
        (success ? sfx.correct : sfx.wrong)();
        events.push({ choice: ch, member: hadMember ? who : null, success });
        // Update the strip without redrawing the screen.
        const strip = document.querySelector('.sq-screen .sq-strip');
        strip?.replaceWith(squadStrip(squad));
        const next = () => {
          if (!alive || nextDone) return;
          nextDone = true;
          index++;
          if (index < scenario.rounds.length) playRound(); else outcome(squad, events);
        };
        let nextDone = false;
        keyHandler = (e) => { if (e.key === 'Escape') exit(); else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); next(); } };
        dice.onclick = next;
        later(next, 1900);
      }
    }
  }

  // --- 3b. power roll ---------------------------------------------------------------------------

  async function powerCheck(squad) {
    const members = squad.map((m) => ({ ...m, power: powerOf(data.config, m), bonus: fightBonus(m) }));
    const total = members.reduce((n, m) => n + m.power, 0);
    const percent = survivalOdds(data.config, scenario, total);
    const { hits, sides } = dieFor(percent);
    const maxPower = Math.max(30, ...members.map((m) => m.power));
    const totalEl = h('b', {}, '0');
    const oddsEl = h('div', { class: 'sq-pw-odds' }, h('b', {}, '?'), h('small', {}, 'ODDS OF SURVIVING'));
    const dice = h('div', { class: 'sq-dice sq-pw-dice' });
    const rows = members.map((m, i) => h('div', { class: `sq-pw-row tier-${m.tier}`, style: `--w:${Math.max(4, Math.round((m.power / maxPower) * 100))}%` },
      m.image ? h('img', { class: `sq-pw-pic ${worldClass(worldOf(m))}`, src: m.image, alt: '' }) : h('div', { class: 'sq-pw-pic' }, initials(m.name)),
      h('div', { class: 'sq-pw-who' },
        h('b', {}, m.name),
        h('small', {}, `${money(m.price)} ${data.config.tiers[m.tier]?.label || m.tier} · fight ${m.bonus >= 0 ? '+' : '−'}${Math.abs(m.bonus)}`),
        h('div', { class: 'sq-pw-bar' }, h('i', {}))),
      h('div', { class: 'sq-pw-pts' }, `+${m.power}`),
    ));
    let skip = false;
    const pause = async (ms) => { if (!skip) await wait(ms); return alive; };
    show(frame('sq-power',
      h('div', { class: 'sq-pw-head' }, h('small', {}, 'POWER CHECK'), h('b', {}, scenario.title)),
      h('div', { class: 'sq-pw-rows' }, rows),
      h('div', { class: 'sq-pw-sum' }, h('div', { class: 'sq-pw-total' }, h('small', {}, 'SQUAD POWER'), totalEl), oddsEl),
      dice,
    ));
    keyHandler = (e) => { if (e.key === 'Escape') exit(); else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); skip = true; } };
    // Each member's power fills in, the total counts up.
    let running = 0;
    for (const [i, m] of members.entries()) {
      if (!(await pause(i ? 380 : 250))) return;
      rows[i].classList.add('in');
      running += m.power;
      totalEl.textContent = running;
      sfx.tick();
    }
    if (!(await pause(450))) return;
    oddsEl.firstChild.textContent = `${hits} in ${sides}`;
    oddsEl.classList.add('in', percent >= 50 ? 'good' : 'bad');
    sfx.choose();
    if (!(await pause(900))) return;
    const roll = rng.int(1, sides);
    const need = sides - hits + 1;
    const survived = roll >= need;
    dice.replaceChildren(
      h('div', { class: 'sq-need' }, `ROLLING ${/^(8|11|18)$/.test(String(sides)) ? 'AN' : 'A'} ${sides}-SIDED DIE · NEED ${hits === 1 ? `A ${sides}` : `${need} OR MORE`}`),
      h('div', { class: 'sq-roll' }, '–'),
    );
    const rollEl = dice.querySelector('.sq-roll');
    for (let t = 0; t < 14; t++) {
      rollEl.textContent = 1 + Math.floor(Math.random() * sides);
      if (t % 3 === 0) sfx.tick();
      await wait(skip ? 20 : 55 + t * 7);
      if (!alive) return;
    }
    rollEl.textContent = roll;
    rollEl.classList.add(survived ? 'win' : 'lose');
    (survived ? sfx.correct : sfx.wrong)();
    let done = false;
    const next = () => { if (!alive || done) return; done = true; powerOutcome(members, total, survived, `${hits} in ${sides}`); };
    keyHandler = (e) => { if (e.key === 'Escape') exit(); else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); next(); } };
    dice.onclick = next;
    later(next, 1500);
  }

  function powerOutcome(members, total, survived, odds) {
    // Survived: the strongest pick carried it. Wiped: the weakest pick sank it.
    const byPower = [...members].sort((a, b) => b.power - a.power || b.price - a.price);
    const star = survived ? byPower[0] : byPower[byPower.length - 1];
    const tierName = (m) => `${money(m.price)} ${data.config.tiers[m.tier]?.label || m.tier}`;
    const recap = survived ? `${star.name} (${tierName(star)}) carried the squad.` : `${star.name} (${tierName(star)}) was the weak link.`;
    show(frame(`sq-outcome ${survived ? 'survived' : 'wiped'}`,
      h('div', { class: 'sq-outcome-word' }, survived ? 'SURVIVED' : 'WIPED'),
      h('div', { class: 'sq-outcome-story' }, survived ? scenario.survived : scenario.wiped),
      h('div', { class: 'sq-recap' }, recap),
      h('div', { class: 'sq-survivors' },
        members.map((m) => h('div', { class: survived ? 'alive' : 'dead' },
          h('span', {}, survived ? '✓' : '✗'), h('b', {}, m.name), h('small', {}, `+${m.power} · ${money(m.price)}`)))),
      h('div', { class: 'sq-pw-line' }, `SQUAD POWER ${total} · ODDS WERE ${odds.toUpperCase()}`),
      h('div', { class: 'sq-outcome-actions' },
        h('button', { class: 'btn sq-replay', onclick: replay }, '↻ Replay'),
      ),
    ));
    (survived ? sfx.fanfare : sfx.wrong)();
    keyHandler = (e) => {
      if (e.key === 'Escape') exit();
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); replay(); }
    };
  }

  // --- 4. outcome -------------------------------------------------------------------------------

  function outcome(squad, events) {
    const wins = events.filter((e) => e.success).length;
    const survived = wins >= (scenario.winAt ?? Math.ceil(scenario.rounds.length / 2));
    // The one-line story: the cheapest squad member's moment (a win if you
    // survived, a loss if you were wiped), using that play call's recap line.
    const pool = events.filter((e) => e.member && e.success === survived);
    const pickFrom = pool.length ? pool : events.filter((e) => e.member);
    const star = [...pickFrom].sort((a, b) => a.member.price - b.member.price)[0];
    const seconds = rng.int(2, 9);
    // `recap` is one line, or { win, lose } so it matches how the roll went.
    const recapLine = (ch, success) => (typeof ch.recap === 'object' ? ch.recap?.[success ? 'win' : 'lose'] : ch.recap) || (success ? ch.win : ch.lose);
    const recap = star
      ? fill(recapLine(star.choice, star.success), { name: star.member.name, price: money(star.member.price), seconds, role: data.config.roles[star.member.role]?.label })
      : (survived ? scenario.survived : scenario.wiped);
    show(frame(`sq-outcome ${survived ? 'survived' : 'wiped'}`,
      h('div', { class: 'sq-outcome-word' }, survived ? 'SURVIVED' : 'WIPED'),
      h('div', { class: 'sq-outcome-story' }, survived ? scenario.survived : scenario.wiped),
      h('div', { class: 'sq-recap' }, recap),
      h('div', { class: 'sq-survivors' }, squad.map((m) => h('div', { class: m.alive ? 'alive' : 'dead' },
        h('span', {}, m.alive ? '✓' : '✗'), h('b', {}, m.name), h('small', {}, `${money(m.price)} ${data.config.roles[m.role].label}`)))),
      h('div', { class: 'sq-outcome-actions' },
        h('button', { class: 'btn sq-replay', onclick: replay }, '↻ Replay'),
      ),
    ));
    (survived ? sfx.fanfare : sfx.wrong)();
    keyHandler = (e) => {
      if (e.key === 'Escape') exit();
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); replay(); }
    };
  }
}
