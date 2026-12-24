// Sets the site's password: PASSWORD='…' node scripts/set-password.mjs
// Saves only a salted hash (js/gate-key.js). Every browser has to log in again.
import crypto from 'node:crypto';
import fs from 'node:fs';

const password = (process.env.PASSWORD || '').trim().toLowerCase();
if (password.length < 12) { console.error('Set PASSWORD to at least 12 characters. The hash is public, so a short one can be guessed.'); process.exit(1); }
const salt = crypto.randomBytes(16);
const rounds = 600000;
const hash = crypto.pbkdf2Sync(password, salt, rounds, 32, 'sha256').toString('hex');
fs.writeFileSync(new URL('../js/gate-key.js', import.meta.url), `// Made by scripts/set-password.mjs. A one-way hash, not the password.\nexport const GATE = { salt: '${salt.toString('hex')}', rounds: ${rounds}, hash: '${hash}' };\n`);
console.log('js/gate-key.js written. Now run: node scripts/stamp-version.mjs');
