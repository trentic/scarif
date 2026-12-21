// Squad: Survive data: the character archive (data/characters.json, the same
// Wookieepedia-sourced archive the other character games use, canon only),
// the tier config (data/squad/tiers.json) and the scenarios
// (data/squad/scenarios/*.json, listed in index.json).
import { loadArchive, SITE_ROOT } from '../../archive.js';
import { strength } from '../../registry.js';

export const TIERS = ['S', 'A', 'B', 'C', 'D'];
export const ROW_ORDER = ['leader', 'pilot', 'gunner', 'hunter', 'droid'];
const OVERRIDES = 'scarif.squad.tiers.v1'; // admin-panel changes not yet saved to the site

async function getJson(path) {
  const res = await fetch(new URL(`${path}?v=${Date.now()}`, SITE_ROOT), { cache: 'no-store' });
  if (!res.ok) throw new Error(`Couldn't load ${path} (${res.status}).`);
  return res.json();
}

// Tier changes made in the admin panel on this device: { id: 'A', … }.
export function localTiers() {
  try { return JSON.parse(localStorage.getItem(OVERRIDES)) || {}; } catch { return {}; }
}
export function setLocalTiers(map) {
  try {
    if (Object.keys(map).length) localStorage.setItem(OVERRIDES, JSON.stringify(map));
    else localStorage.removeItem(OVERRIDES);
  } catch {}
}

// Just the scenario titles, for the lobby's picker: [{ file, title, era }].
let scenarioList = null;
export function loadScenarioList() {
  scenarioList ||= getJson('data/squad/scenarios/index.json')
    .then((index) => Promise.all(index.scenarios.map((file) => getJson(`data/squad/scenarios/${file}`)
      .then((s) => (validScenario(s) ? { file, title: s.title, era: s.era } : null))
      .catch(() => null))))
    .then((list) => list.filter(Boolean))
    .catch(() => { scenarioList = null; return []; });
  return scenarioList;
}

export async function loadSquadData() {
  const [archive, config, index] = await Promise.all([
    loadArchive('characters'),
    getJson('data/squad/tiers.json'),
    getJson('data/squad/scenarios/index.json'),
  ]);
  const scenarios = (await Promise.all(index.scenarios.map((file) => getJson(`data/squad/scenarios/${file}`)
    .then((s) => ({ ...s, file }))
    .catch(() => null)))).filter((s) => s && validScenario(s));
  return { config, scenarios, characters: archive.entries };
}

const validScenario = (s) => Array.isArray(s.rounds) && s.rounds.length > 0
  && s.rounds.every((r) => Array.isArray(r.choices) && r.choices.length > 0);

// Canon only: the archive's `canon` flag comes from Wookieepedia's "Canon
// articles" category (see debug/wookieepedia.js). Legends and non-canon
// entries, and ones never checked, are left out.
export const isCanon = (c) => c.canon === true;

export function tierOf(config, id, local = localTiers()) {
  const t = local[id] || config.entries?.[id]?.tier || config.defaultTier || 'C';
  return TIERS.includes(t) ? t : 'C';
}
export const priceOf = (config, tier) => config.tiers[tier]?.price ?? 1;
export const bonusOf = (config, tier) => config.tiers[tier]?.bonus ?? 0;

// Lore-accurate mode. A scenario's `era` (a string or a list) names the eras
// from tiers.json it is set in; a character fits if any of its `eras` match.
export const scenarioEras = (scenario) => [].concat(scenario?.era || []).filter(Boolean);
export const inEra = (config, id, eras) => (config.entries?.[id]?.eras || []).some((e) => eras.includes(e));
export const eraLabel = (config, eras) => eras.map((e) => config.eras?.[e] || e).join(' / ');

function eligible(role, c) {
  if (role.exclude?.includes(c.id)) return false;
  return role.groups?.includes(c.side) || role.include?.includes(c.id);
}

// Five rows (one per role), each with exactly one option at every price.
// Rows with the fewest candidates are filled first so they get first pick;
// a character only appears once in the grid. If a role has nobody at some
// tier, anyone canon at that tier fills the gap.
// From the scenario: `exclude` (character ids that can't be drafted, e.g. the
// villain), `excludeGroups` (whole archive groups, e.g. clones in Order 66),
// `allow` (characters let back in from those groups) and
// `roles` (per-row overrides of tiers.json's roles, e.g. who fills Gunner).
// `eras`: lore-accurate mode, only characters tagged with one of these eras.
export function buildGrid(data, rng, blind, scenario = {}, eras = null) {
  const { config, characters } = data;
  const local = localTiers();
  const exclude = scenario.exclude || [];
  const noGroups = scenario.excludeGroups || [];
  const allow = scenario.allow || []; // exceptions to excludeGroups (e.g. Rex in Order 66)
  const canon = characters.filter((c) => isCanon(c) && !exclude.includes(c.id) && (!noGroups.includes(c.side) || allow.includes(c.id))
    && (!eras || inEra(config, c.id, eras)));
  const roleDefs = Object.fromEntries(Object.entries(config.roles).map(([r, def]) => [r, { ...def, ...scenario.roles?.[r] }]));
  const roles = ROW_ORDER.filter((r) => roleDefs[r]);
  const pools = Object.fromEntries(roles.map((r) => [r, canon.filter((c) => eligible(roleDefs[r], c))]));
  const used = new Set();
  const rows = {};
  for (const r of [...roles].sort((a, b) => pools[a].length - pools[b].length)) {
    const options = [];
    for (const tier of TIERS) {
      const fits = (c) => !used.has(c.id) && tierOf(config, c.id, local) === tier;
      const pick = rng.pick(pools[r].filter(fits)) || rng.pick(canon.filter(fits));
      if (!pick) continue;
      used.add(pick.id);
      options.push(card(config, pick, tier, r));
    }
    // Normal: cheapest first. Blind: shuffled, so position gives nothing away.
    rows[r] = blind ? rng.shuffle(options) : options.sort((a, b) => a.price - b.price);
  }
  return roles.map((r) => ({ role: r, label: roleDefs[r].label, options: rows[r] }));
}

function card(config, c, tier, role) {
  return {
    id: c.id,
    name: c.name,
    side: c.side,
    role,
    tier,
    price: priceOf(config, tier),
    bonus: bonusOf(config, tier),
    fight: strength(c), // fight strength 0–100, as in Who Would Win?
    render: config.entries?.[c.id]?.render || null, // your own artwork, optional
    // Picture shown on the card: your render if set, else the archive picture
    // (turn that off with "useArchiveImages": false in tiers.json).
    image: config.entries?.[c.id]?.render || (config.useArchiveImages !== false ? c.image || null : null),
  };
}

// Odds (0–100) of a play call: the scenario's base odds plus the tier bonus
// of the squad member in that role; a dead member's seat is a penalty.
export function oddsFor(config, choice, member) {
  const odds = member && member.alive ? choice.odds + member.bonus : choice.odds - (config.emptySeatPenalty ?? 25);
  return Math.max(5, Math.min(95, Math.round(odds)));
}

// Power roll: a squad member's power is their tier's `power` plus a fight
// bonus from -5 to +5 (their Who Would Win? strength: 50 = 0, every 10 points
// = 1), so Yoda outweighs a weaker Legend. The squad's total sets the chance
// (0–100) of surviving: at the scenario's par (powerPar, else tiers.json
// powerPar) it's a coin flip; every `powerSpread` points above or below moves
// it along an S-curve, kept between 5 and 95.
const DEFAULT_POWER = { S: 24, A: 16, B: 11, C: 7, D: 3 };
export const fightBonus = (m) => Math.max(-5, Math.min(5, Math.round(((m.fight ?? 50) - 50) / 10)));
export const powerOf = (config, m) => Math.max(1, (config.tiers?.[m.tier]?.power ?? DEFAULT_POWER[m.tier] ?? 7) + fightBonus(m));
export function survivalOdds(config, scenario, total) {
  const par = scenario?.powerPar ?? config.powerPar ?? 60;
  const spread = config.powerSpread ?? 8;
  const p = 100 / (1 + Math.exp(-(total - par) / spread));
  return Math.max(5, Math.min(95, Math.round(p)));
}

// Viewers read "1 in 3" faster than "35%", so each chance is snapped to the
// nearest friendly fraction and rolled on a die with that many sides: success
// is any of the top `hits` faces. The roll uses the same die, so the shown
// odds are the real odds.
const FRACTIONS = [[1, 20], [1, 10], [1, 8], [1, 6], [1, 5], [1, 4], [1, 3], [2, 5], [1, 2], [3, 5], [2, 3], [3, 4], [4, 5], [5, 6], [7, 8], [9, 10], [19, 20]];
export function dieFor(percent) {
  const p = Math.max(5, Math.min(95, percent)) / 100;
  let best = FRACTIONS[0];
  for (const f of FRACTIONS) if (Math.abs(f[0] / f[1] - p) < Math.abs(best[0] / best[1] - p)) best = f;
  return { hits: best[0], sides: best[1] };
}
