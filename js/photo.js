// Character pictures dressed as stickers. A see-through picture gets a white
// edge around the character (class `cut`); an ordinary photo gets a white
// border, like a print (class `print`). css/look.css draws both, and needs the
// picture's shape (--ar, width / height).
import { h } from './ui.js';

const known = new Map(); // picture address → { cut, ar }

function look(img) {
  const ar = (img.naturalWidth / img.naturalHeight || 1).toFixed(3);
  try {
    const n = 24;
    const c = Object.assign(document.createElement('canvas'), { width: n, height: n }).getContext('2d', { willReadFrequently: true });
    c.drawImage(img, 0, 0, n, n);
    const px = c.getImageData(0, 0, n, n).data;
    let clear = 0;
    for (let i = 3; i < px.length; i += 4) if (px[i] < 20) clear++;
    return { ar, cut: clear > n * n * 0.08 };
  } catch {
    return { ar, cut: false }; // a linked picture from another site can't be inspected
  }
}

export function photo(src) {
  const img = h('img', { alt: '', draggable: 'false' });
  const dress = () => {
    const k = known.get(src);
    img.classList.add(k.cut ? 'cut' : 'print');
    img.style.setProperty('--ar', k.ar);
  };
  if (known.has(src)) dress();
  else img.addEventListener('load', () => { known.set(src, look(img)); dress(); }, { once: true });
  img.src = src;
  return img;
}
