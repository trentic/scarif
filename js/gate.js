// Password screen for this site. It keeps out anyone who comes across the link.
// It can't hide the files themselves: GitHub Pages serves them to everyone, and
// this repo is public. The password is never stored, only a slow one-way hash of
// it (js/gate-key.js). Change it with: node scripts/set-password.mjs
import { GATE } from './gate-key.js';

const KEY = 'scarif.gate';
const remembered = () => { try { return localStorage.getItem(KEY) === GATE.hash; } catch { return false; } };

async function matches(password) {
  const bytes = (hex) => Uint8Array.from(hex.match(/../g), (x) => parseInt(x, 16));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password.trim().toLowerCase()), 'PBKDF2', false, ['deriveBits']);
  const out = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(GATE.salt), iterations: GATE.rounds }, key, 256));
  return [...out].map((b) => b.toString(16).padStart(2, '0')).join('') === GATE.hash;
}

// Resolves once this browser has given the right password (now or before).
export function unlock() {
  if (remembered()) return Promise.resolve();
  return new Promise((resolve) => {
    const form = document.createElement('form');
    form.id = 'gate';
    form.innerHTML = `<style>
      #gate { position: fixed; inset: 0; z-index: 999; display: grid; place-content: center; gap: 14px; padding: 24px; background: linear-gradient(#050417, #141043); color: #fff; font: 600 17px system-ui, sans-serif; text-align: center; }
      #gate label { font-size: 24px; font-weight: 800; }
      #gate input, #gate button { box-sizing: border-box; width: min(320px, 84vw); height: 52px; border: 0; border-radius: 12px; font: inherit; text-align: center; }
      #gate input { background: #fff; color: #16102e; }
      #gate button { background: #ffe14a; color: #16102e; font-weight: 800; cursor: pointer; }
      #gate button:disabled { opacity: 0.6; }
      #gate p { min-height: 1.3em; margin: 0; color: #ff9aa4; }
    </style>
    <label for="gate-pw">Enter the password</label>
    <input id="gate-pw" type="password" autocomplete="current-password" autocapitalize="off" spellcheck="false" required>
    <button>Unlock</button><p role="alert"></p>`;
    const [input, button, note] = ['input', 'button', 'p'].map((s) => form.querySelector(s));
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (button.disabled) return;
      button.disabled = true;
      note.textContent = '';
      const ok = await matches(input.value).catch(() => false);
      button.disabled = false;
      if (!ok) { note.textContent = 'Wrong password'; input.select(); return; }
      try { localStorage.setItem(KEY, GATE.hash); } catch {}
      form.remove();
      resolve();
    });
    document.body.append(form);
    input.focus();
  });
}
