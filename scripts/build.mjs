// Checks every lesson, then puts the finished site in dist/. A bad lesson stops the build, so the last good site stays up.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join as path } from 'node:path';
import { allSpoken, clipName } from '../site/engine.js';
import { readLessons } from './check.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = path(ROOT, 'dist');
const VOICE = process.env.VOICE_DIR ?? path(ROOT, 'voice');
const safe = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

export function clipsFor(lesson) {
  const lines = new Map();
  lesson.levels.forEach((level, at) => allSpoken(level, at + 1).forEach((text) => lines.set(clipName(text), text)));
  return lines;
}

export function build() {
  const { lessons, errors } = readLessons();
  if (errors.length) throw new Error(`${errors.join('\n')}\n\n${errors.length} to fix. Nothing was published.`);
  const have = new Set(existsSync(VOICE) ? readdirSync(VOICE).filter((name) => name.endsWith('.mp3')).map((name) => name.slice(0, -4)) : []);

  rmSync(DIST, { recursive: true, force: true });
  cpSync(path(ROOT, 'site'), DIST, { recursive: true });
  mkdirSync(path(DIST, 'lessons'));
  mkdirSync(path(DIST, 'voice'));
  const wanted = new Set();
  const used = new Set();
  for (const lesson of lessons) {
    const names = [...clipsFor(lesson).keys()];
    const clips = names.filter((name) => have.has(name));
    names.forEach((name) => wanted.add(name));
    clips.forEach((name) => used.add(name));
    writeFileSync(path(DIST, `lessons/${lesson.date}.json`), JSON.stringify({ ...lesson, clips }));
  }
  for (const name of used) cpSync(path(VOICE, `${name}.mp3`), path(DIST, `voice/${name}.mp3`));
  writeFileSync(path(DIST, 'index.json'), JSON.stringify(lessons.map(({ date, idea, strand, paints, levels }) => ({ date, idea, strand, paints, titles: levels.map(({ title }) => title) }))));

  const photos = JSON.parse(readFileSync(path(ROOT, 'site/photos.json'), 'utf8'));
  const rows = Object.values(photos).map(({ alt, by, url, license, licenseUrl }) => `<li>${safe(alt)} <a href="${safe(url)}">${safe(by)}</a>, <a href="${safe(licenseUrl)}">${safe(license)}</a></li>`).join('\n      ');
  writeFileSync(path(DIST, 'credits.html'), readFileSync(path(ROOT, 'site/credits.html'), 'utf8').replace('<!-- photos -->', rows));
  return { lessons: lessons.length, voiced: used.size, wanted: wanted.size, last: lessons.at(-1).date };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    const { lessons, voiced, wanted, last } = build();
    console.log(`Built ${lessons} lessons, through ${last}. ${voiced} of ${wanted} lines have the recorded voice.`);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
