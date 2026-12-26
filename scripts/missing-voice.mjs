// Lists every line that has no recorded clip yet, as JSON. The voice step reads it.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join as path } from 'node:path';
import { allSpoken, clipName } from '../site/engine.js';
import { readLessons } from './check.mjs';

const VOICE = process.env.VOICE_DIR ?? fileURLToPath(new URL('../voice', import.meta.url));
const { lessons, errors } = readLessons();
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
const lines = new Map();
for (const lesson of lessons) {
  lesson.levels.forEach((level, at) => {
    for (const text of allSpoken(level, at + 1)) {
      const name = clipName(text);
      // Level 1 is read a little slower. A line that both use keeps the slower one.
      if (!existsSync(path(VOICE, `${name}.mp3`)) && !lines.has(name)) lines.set(name, { name, text, speed: at === 0 ? 0.88 : 0.95 });
    }
  });
}
console.log(JSON.stringify([...lines.values()]));
