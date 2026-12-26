// What a right answer sounds and looks like: a small bell, and the grammar symbols thrown like confetti.
// A miss makes no sound at all.
let air = null;

// Browsers only allow sound after a tap or a key, so the page calls this on every one.
export function wake() {
  const Kind = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!Kind) return;
  try { air ??= new Kind(); } catch { return; }
  if (air.state !== 'running') air.resume().catch(() => {});
}

// One small bell. The higher tones are out of step with the low one and fade first, which is what makes it ring.
function strike(pitch, wait, loud) {
  if (!air) return;
  const at = air.currentTime + wait;
  for (const [step, share, length] of [[1, 1, 0.6], [2.76, 0.42, 0.3], [5.4, 0.16, 0.12]]) {
    const tone = air.createOscillator();
    const fade = air.createGain();
    tone.frequency.value = pitch * step;
    fade.gain.setValueAtTime(0.0001, at);
    fade.gain.linearRampToValueAtTime(loud * share, at + 0.004);
    fade.gain.exponentialRampToValueAtTime(0.0001, at + length);
    tone.connect(fade).connect(air.destination);
    tone.start(at);
    tone.stop(at + length + 0.02);
  }
}

const SCALE = [1047, 1175, 1319, 1568, 1760];
// Each right word in a question rings a little higher than the last.
export const ting = (step) => strike(SCALE[Math.min(step, SCALE.length - 1)], 0, 0.07);
export const ching = () => { strike(1568, 0, 0.1); strike(2093, 0.085, 0.14); };
export const fanfare = () => [1047, 1319, 1568, 2093].forEach((pitch, spot) => strike(pitch, spot * 0.11, spot === 3 ? 0.15 : 0.1));

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const between = (low, high) => low + Math.random() * (high - low);

// Throws small pieces up from a node. They fall, fade, and are gone in about a second.
export function confetti(node, pieces, { big = false } = {}) {
  document.querySelector('.confetti')?.remove();
  if (calm() || !pieces.length) return;
  const box = node.getBoundingClientRect();
  const layer = document.createElement('div');
  layer.className = 'confetti';
  layer.setAttribute('aria-hidden', 'true');
  document.body.append(layer);
  const middle = box.left + box.width / 2;
  let last = 0;
  for (const piece of pieces) {
    const size = big ? between(16, 30) : between(12, 22);
    const x = between(box.left, box.right);
    const y = box.top + box.height * between(0.3, 0.7);
    const drift = ((x - middle) / (box.width || 1)) * 300 + between(-80, 80);
    const lift = big ? between(420, 820) : between(320, 560);
    const turn = between(-420, 420);
    const life = big ? between(1.3, 1.9) : between(0.9, 1.25);
    piece.style.cssText = `width:${size}px;height:${size}px;left:${x - size / 2}px;top:${y - size / 2}px`;
    layer.append(piece);
    const frames = Array.from({ length: 13 }, (_, step) => {
      const time = (life * step) / 12;
      return { transform: `translate(${drift * time}px, ${-lift * time + 600 * time * time}px) rotate(${turn * time}deg)`, opacity: step < 9 ? 1 : (12 - step) / 4 };
    });
    piece.animate(frames, { duration: life * 1000, fill: 'both' });
    last = Math.max(last, life);
  }
  setTimeout(() => layer.remove(), last * 1000 + 60);
}
