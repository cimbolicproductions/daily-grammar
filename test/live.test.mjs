import test from 'node:test';
import assert from 'node:assert/strict';
import { readLessons } from '../scripts/check.mjs';
import { clipsFor } from '../scripts/build.mjs';
import { hopeless, lookLive } from '../scripts/live.mjs';
import { said } from '../scripts/practice.mjs';

const lesson = readLessons().lessons[0];
const names = [...clipsFor(lesson).keys()];
const row = { date: lesson.date, idea: lesson.idea, titles: lesson.levels.map(({ title }) => title) };

/** A pretend site. `files` are the JSON files on it, and `gone` are files that do not load. */
function look({ list = [row], live = { ...lesson, clips: names }, gone = [] } = {}) {
  const files = { 'index.json': list, [`lessons/${lesson.date}.json`]: live };
  const ask = async (url) => {
    const file = url.replace('https://site/', '').split('?')[0];
    const missing = gone.includes(file) || (file in files && !files[file]);
    return { ok: !missing, status: missing ? 404 : 200, json: async () => files[file] };
  };
  return lookLive(lesson, { site: 'https://site/', ask });
}

test('a lesson that is all there is live', async () => {
  assert.deepEqual(await look(), { wrong: [], lines: names.length, silent: 0 });
});

test('a lesson is not live until every part of it is', async () => {
  const says = async (site, pattern) => assert.match((await look(site)).wrong.join('\n'), pattern);
  await says({ list: [] }, /not in the library/);
  await says({ list: null }, /index\.json answered 404/);
  await says({ live: null }, /lessons\/2026-12-26\.json answered 404/);
  await says({ list: [{ ...row, idea: 'Old idea' }] }, /older version/);
  const old = structuredClone(lesson);
  old.levels[4].items[9].say = 'An older answer.';
  await says({ live: { ...old, clips: names } }, /not the one in your file/);
  await says({ gone: [''] }, /the page answered 404/);
  await says({ gone: ['app.js'] }, /app\.js answered 404/);
  await says({ gone: [`voice/${names[3]}.mp3`] }, /voice\/.+\.mp3 answered 404/);
  const { photo } = lesson.levels[0].items.find((item) => item.photo);
  await says({ gone: [`photos/${photo}.webp`] }, /photos\/.+\.webp answered 404/);
});

test('a line with no recording is counted, and the lesson is still live', async () => {
  assert.deepEqual(await look({ live: { ...lesson, clips: names.slice(2) } }), { wrong: [], lines: names.length, silent: 2 });
});

test('it stops waiting when the publish cannot work', () => {
  assert.match(hopeless({ conclusion: 'failure', html_url: 'https://run' }, 0), /failed.*https:\/\/run/);
  assert.match(hopeless(null, 130_000), /push reached main/);
  assert.equal(hopeless(null, 30_000), undefined);
  assert.equal(hopeless(undefined, 600_000), undefined);
  assert.equal(hopeless({ conclusion: null }, 600_000), undefined);
  // A newer push takes over from a waiting run, and publishes both.
  assert.equal(hopeless({ conclusion: 'cancelled' }, 600_000), undefined);
});

test('the practice run never repeats a password', () => {
  assert.equal(said("fatal: unable to access 'https://me:secret@github.com/a/b.git/': 403"), "fatal: unable to access 'https://github.com/a/b.git/': 403");
});
