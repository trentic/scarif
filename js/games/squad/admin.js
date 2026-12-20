// Squad: Survive admin panel: press ~ (or `) on the game's lobby or screens.
// Search characters and change their tier. Changes apply on this device at
// once; "Save to site" writes them into data/squad/tiers.json with the debug
// mode password (the same GitHub save debug mode uses), or download the file
// and commit it yourself.
import { REPO } from '../../../config.js';
import { GitHub } from '../../../debug/github.js';
import { openToken } from '../../../debug/vault.js';
import { SITE_ROOT } from '../../archive.js';
import { SIDES } from '../../registry.js';
import { h } from '../../ui.js';
import { isCanon, loadSquadData, localTiers, setLocalTiers, tierOf, TIERS } from './data.js';

const ROUTE = '#/play/squad-survive';
const CONFIG_FILE = 'data/squad/tiers.json';
let panel = null;

export function installAdmin() {
  if (installAdmin.done) return;
  installAdmin.done = true;
  document.addEventListener('keydown', (e) => {
    if (e.key !== '~' && e.key !== '`') return;
    if (!location.hash.startsWith(ROUTE) || e.target.closest?.('input, textarea')) return;
    e.preventDefault();
    if (panel) close(); else open();
  });
}

function close() {
  panel?.remove();
  panel = null;
}

async function open() {
  panel = h('div', { class: 'sq-admin', role: 'dialog', 'aria-label': 'Squad tiers' }, h('p', {}, 'Loading…'));
  document.body.append(panel);
  let data;
  try {
    data = await loadSquadData();
  } catch (err) {
    panel.replaceChildren(h('p', {}, err.message));
    return;
  }
  const { config, characters } = data;
  const roleNames = (c) => Object.values(config.roles)
    .filter((r) => !r.exclude?.includes(c.id) && (r.groups?.includes(c.side) || r.include?.includes(c.id)))
    .map((r) => r.label).join(', ');
  const list = [...characters].sort((a, b) => (isCanon(b) - isCanon(a)) || a.name.localeCompare(b.name));

  const search = h('input', { type: 'search', placeholder: 'Search characters…', autocomplete: 'off', oninput: () => render() });
  const status = h('span', { class: 'sq-admin-status' });
  const rowsEl = h('div', { class: 'sq-admin-rows' });
  const saveBtn = h('button', { class: 'sq-admin-btn primary', onclick: () => saveToSite() }, 'Save to site');

  panel.replaceChildren(
    h('div', { class: 'sq-admin-head' },
      h('h2', {}, 'Squad tiers'),
      h('span', { class: 'sq-admin-note' }, 'S $5 · A $4 · B $3 · C $2 · D $1. Characters without a tier are C. Only canon characters are drafted.'),
      h('button', { class: 'sq-admin-btn', onclick: close, 'aria-label': 'Close' }, 'Close (~)'),
    ),
    h('div', { class: 'sq-admin-tools' },
      search,
      status,
      saveBtn,
      h('button', { class: 'sq-admin-btn', onclick: download }, 'Download tiers.json'),
      h('button', { class: 'sq-admin-btn', onclick: () => { if (confirm('Discard tier changes on this device?')) { setLocalTiers({}); render(); } } }, 'Discard changes'),
    ),
    rowsEl,
  );
  search.focus();
  render();

  function render() {
    const local = localTiers();
    const changed = Object.keys(local).length;
    status.textContent = changed ? `${changed} change${changed === 1 ? '' : 's'} on this device, not saved to the site` : 'No unsaved changes';
    saveBtn.disabled = !changed;
    const q = search.value.trim().toLowerCase();
    const shown = list.filter((c) => !q || c.name.toLowerCase().includes(q)).slice(0, 80);
    rowsEl.replaceChildren(...shown.map((c) => {
      const tier = tierOf(config, c.id, local);
      return h('div', { class: `sq-admin-row ${isCanon(c) ? '' : 'noncanon'} ${local[c.id] ? 'changed' : ''}` },
        h('div', { class: 'sq-admin-name' },
          h('b', {}, c.name),
          h('small', {}, `${SIDES[c.side]?.label || c.side}${roleNames(c) ? ` · ${roleNames(c)}` : ''}${isCanon(c) ? '' : ' · not canon, never drafted'}`)),
        h('div', { class: 'sq-admin-tiers' }, TIERS.map((t) => h('button', {
          class: `tier-${t}`,
          'aria-pressed': String(t === tier),
          onclick: () => {
            const next = localTiers();
            const saved = config.entries?.[c.id]?.tier || config.defaultTier || 'C';
            if (t === saved) delete next[c.id]; else next[c.id] = t;
            setLocalTiers(next);
            render();
          },
        }, `${t} $${config.tiers[t].price}`))),
      );
    }));
  }

  function merged(cfg) {
    const out = structuredClone(cfg);
    out.entries ||= {};
    for (const [id, tier] of Object.entries(localTiers())) out.entries[id] = { ...out.entries[id], tier };
    out.entries = Object.fromEntries(Object.entries(out.entries).sort(([a], [b]) => a.localeCompare(b)));
    return out;
  }

  function download() {
    const blob = new Blob([`${JSON.stringify(merged(config), null, 2)}\n`], { type: 'application/json' });
    const a = h('a', { href: URL.createObjectURL(blob), download: 'tiers.json' });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  async function saveToSite() {
    const password = prompt('Debug mode password (saves data/squad/tiers.json to the site):');
    if (!password) return;
    saveBtn.disabled = true;
    status.textContent = 'Saving…';
    try {
      const res = await fetch(new URL(`data/vault.json?v=${Date.now()}`, SITE_ROOT), { cache: 'no-store' });
      if (!res.ok) throw new Error('Debug mode isn’t set up yet (no data/vault.json).');
      const token = await openToken(await res.json(), password);
      const gh = new GitHub(token, REPO);
      const count = Object.keys(localTiers()).length;
      await gh.commitArchive((cfg) => ({ archive: merged(cfg), message: `Squad: Survive: retune ${count} tier${count === 1 ? '' : 's'}` }), CONFIG_FILE);
      config.entries = merged(config).entries;
      setLocalTiers({});
      render();
      status.textContent = 'Saved. The site updates in about a minute.';
    } catch (err) {
      status.textContent = `Not saved: ${err.message}`;
      saveBtn.disabled = false;
    }
  }
}
