// Characters archive (data/characters.json): Jedi & Sith for character games.
// Pictures live in media/characters/.
import { SIDES } from '../js/registry.js';
import { slugify, StoreError } from './store.js';

export const CHAR_FILE = 'data/characters.json';
const rand = () => Math.random().toString(16).slice(2, 10);
const isLocal = (path) => typeof path === 'string' && path.startsWith('media/');

function checkName(archive, raw, selfId) {
  const name = String(raw ?? '').trim().replace(/\s+/g, ' ');
  if (!name) throw new StoreError('Give the character a name.');
  if (name.length > 60) throw new StoreError('Names must be 60 characters or fewer.');
  const clash = archive.entries.find((e) => e.name.toLowerCase() === name.toLowerCase() && e.id !== selfId);
  if (clash) throw new StoreError(`"${clash.name}" is already in the archive.`);
  return name;
}

function checkSide(side) {
  if (!SIDES[side]) throw new StoreError(`Pick a group: ${Object.values(SIDES).map((s) => s.label).join(', ')}.`);
  return side;
}

function checkPower(power) {
  const n = Math.round(Number(power));
  if (!Number.isFinite(n) || n < 1 || n > 100) throw new StoreError('Fan power must be between 1 and 100.');
  return n;
}

// image: { media: { ext, base64 } } | { link: 'https://…' }
function placeImage(entry, image, add, remove) {
  if (isLocal(entry.image)) remove.push(entry.image);
  if (image.link) {
    entry.image = image.link;
  } else {
    const path = `media/characters/${entry.id}-${rand()}.${image.media.ext}`;
    add.push({ path, base64: image.media.base64 });
    entry.image = path;
  }
}

const sortEntries = (archive) => archive.entries.sort((a, b) => a.name.localeCompare(b.name));

export function addCharacter(gh, { name, side, power, image, iconic }) {
  return gh.commitArchive((archive) => {
    const clean = checkName(archive, name);
    const base = slugify(clean) || 'character';
    let id = base;
    for (let n = 2; archive.entries.some((e) => e.id === id); n++) id = `${base}-${n}`;
    const now = new Date().toISOString();
    const entry = { id, name: clean, side: checkSide(side), power: checkPower(power), image: null, createdAt: now, updatedAt: now };
    if (typeof iconic === 'boolean') entry.iconic = iconic;
    const add = [];
    if (image) placeImage(entry, image, add, []);
    archive.entries.push(entry);
    sortEntries(archive);
    return { archive, add, message: `Characters: add ${clean}` };
  }, CHAR_FILE);
}

// Adds many characters in one commit. Names already in the archive are skipped
// (listed in `skipped`) rather than failing the whole batch.
// items: [{ name, side, power, image, wiki }]
export async function addCharacters(gh, items) {
  let skipped = [];
  const archive = await gh.commitArchive((archive) => {
    skipped = [];
    const add = [];
    const now = new Date().toISOString();
    for (const item of items) {
      let clean;
      try {
        clean = checkName(archive, item.name);
      } catch {
        skipped.push(item.name);
        continue;
      }
      const base = slugify(clean) || 'character';
      let id = base;
      for (let n = 2; archive.entries.some((e) => e.id === id); n++) id = `${base}-${n}`;
      const entry = { id, name: clean, side: checkSide(item.side), power: checkPower(item.power), image: null, createdAt: now, updatedAt: now };
      if (item.wiki) entry.wiki = item.wiki;
      // Disney canon? From Wookieepedia's categories (Squad: Survive only drafts canon).
      if (typeof item.canon === 'boolean') entry.canon = item.canon;
      if (item.image) placeImage(entry, item.image, add, []);
      archive.entries.push(entry);
    }
    sortEntries(archive);
    const n = items.length - skipped.length;
    return { archive, add, message: `Characters: import ${n} from Wookieepedia` };
  }, CHAR_FILE);
  return { archive, skipped };
}

export function updateCharacter(gh, id, { name, side, power, iconic, strength }) {
  return gh.commitArchive((archive) => {
    const entry = archive.entries.find((e) => e.id === id);
    if (!entry) throw new StoreError('That character no longer exists. Reload the page.');
    if (name !== undefined) entry.name = checkName(archive, name, id);
    if (side !== undefined) entry.side = checkSide(side);
    if (power !== undefined) entry.power = checkPower(power);
    if (typeof iconic === 'boolean') entry.iconic = iconic;
    // Fight strength override: a number sets it, null clears it (back to automatic).
    if (strength === null) delete entry.strength;
    else if (strength !== undefined) entry.strength = checkPower(strength);
    entry.updatedAt = new Date().toISOString();
    sortEntries(archive);
    return { archive, message: `Characters: update ${entry.name}` };
  }, CHAR_FILE);
}

export function setCharacterImage(gh, id, image) {
  return gh.commitArchive((archive) => {
    const entry = archive.entries.find((e) => e.id === id);
    if (!entry) throw new StoreError('That character no longer exists. Reload the page.');
    const add = [];
    const remove = [];
    if (image) placeImage(entry, image, add, remove);
    else {
      if (isLocal(entry.image)) remove.push(entry.image);
      entry.image = null;
    }
    entry.updatedAt = new Date().toISOString();
    return { archive, add, remove, message: `Characters: ${image ? 'set' : 'remove'} picture for ${entry.name}` };
  }, CHAR_FILE);
}

// Sets pictures for several characters in one commit (Wookieepedia "missing pictures").
// items: [{ id, image, wiki }]
export function setCharacterImages(gh, items) {
  return gh.commitArchive((archive) => {
    const add = [];
    const remove = [];
    let n = 0;
    for (const { id, image, wiki, canon } of items) {
      const entry = archive.entries.find((e) => e.id === id);
      if (!entry) continue;
      placeImage(entry, image, add, remove);
      if (wiki) entry.wiki = wiki;
      if (typeof canon === 'boolean') entry.canon = canon;
      entry.updatedAt = new Date().toISOString();
      n++;
    }
    if (!n) throw new StoreError('Those characters no longer exist. Reload the page.');
    return { archive, add, remove, message: `Characters: pictures for ${n} from Wookieepedia` };
  }, CHAR_FILE);
}

export function deleteCharacter(gh, id) {
  return gh.commitArchive((archive) => {
    const entry = archive.entries.find((e) => e.id === id);
    if (!entry) throw new StoreError('That character no longer exists. Reload the page.');
    archive.entries = archive.entries.filter((e) => e.id !== id);
    return { archive, remove: [entry.image].filter(isLocal), message: `Characters: remove ${entry.name}` };
  }, CHAR_FILE);
}
