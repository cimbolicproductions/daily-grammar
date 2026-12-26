// Plays the recorded voice when there is a clip, and the device's own voice when there is not.
import { clipName } from './engine.js';

let turn = 0;
// One player for everything. Phones only trust a player that a tap has already started.
const player = new Audio();

export function hush() {
  turn += 1;
  player.pause();
  globalThis.speechSynthesis?.cancel();
}

const play = (name) => new Promise((done, fail) => {
  player.onended = done;
  player.onpause = done;
  player.onerror = fail;
  player.src = `voice/${name}.mp3`;
  player.play().catch(fail);
});

const speak = (text) => new Promise((done) => {
  if (!globalThis.speechSynthesis) { done(); return; }
  const line = new SpeechSynthesisUtterance(text);
  line.lang = 'en-US';
  line.rate = 0.9;
  const voices = speechSynthesis.getVoices().filter(({ lang }) => /^en[-_]US/.test(lang));
  line.voice = voices.find(({ name }) => /natural|samantha|google/i.test(name)) ?? voices[0] ?? null;
  line.onend = done;
  line.onerror = done;
  speechSynthesis.speak(line);
});

// Says each line in order. A new call, or hush(), stops the old one. It can wait first, so a bell is heard.
export async function say(lines, clips = [], wait = 0) {
  hush();
  const mine = turn;
  if (wait) await new Promise((next) => { setTimeout(next, wait); });
  for (const text of lines) {
    if (mine !== turn) return;
    const name = clipName(text);
    try {
      if (!clips.includes(name)) throw new Error('no clip');
      await play(name);
    } catch {
      if (mine !== turn) return;
      await speak(text);
    }
    if (mine === turn) await new Promise((next) => { setTimeout(next, 260); });
  }
}
