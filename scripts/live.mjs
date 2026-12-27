// Proves 1 lesson is on the live site: the same questions, its photos and its recordings.
// Run after pushing: npm run live -- 2027-01-02. It waits for the Publish run, up to 15 minutes.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join as path } from 'node:path';
import { clipsFor } from './build.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const SITE = 'https://cimbolicproductions.github.io/daily-grammar/';
const RUNS = 'https://api.github.com/repos/cimbolicproductions/daily-grammar/actions/workflows/publish.yml/runs';
const PAGE = ['', 'app.js', 'engine.js', 'speech.js', 'cheer.js', 'styles.css', 'photos.json'];
const EVERY = 30_000;
const WAIT = 15 * 60_000;

/** What is missing or different on the site for this lesson. No `wrong` means it is live. `silent` counts lines with no recording. */
export async function lookLive(lesson, { site = SITE, ask = fetch, rest: pause = 1500 } = {}) {
  const wrong = [];
  // A busy server or a dropped connection gets 2 more tries. A missing file does not.
  const open = async (file, method = 'GET', more = 2) => {
    const answer = await ask(`${site}${file}?now=${Date.now()}`, { method, cache: 'no-store', signal: AbortSignal.timeout(20_000) }).catch((error) => ({ status: error.message }));
    if (answer.ok) return answer;
    if (more && !(answer.status < 500)) { await new Promise((next) => setTimeout(next, pause)); return open(file, method, more - 1); }
    throw new Error(`${file || 'the page'} answered ${answer.status}`);
  };
  const loads = async (files) => {
    const left = [...files];
    // 12 at a time, so a slow connection is not flooded.
    await Promise.all(Array.from({ length: 12 }, async () => { while (left.length) await open(left.pop(), 'HEAD').catch((error) => wrong.push(error.message)); }));
  };

  const [list, live] = await Promise.all(['index.json', `lessons/${lesson.date}.json`].map((file) => open(file).then((answer) => answer.json()).catch((error) => { wrong.push(error.message); return null; })));
  const row = list?.find(({ date }) => date === lesson.date);
  if (list && !row) wrong.push(`${lesson.date} is not in the library`);
  else if (row && (row.idea !== lesson.idea || String(row.titles) !== String(lesson.levels.map(({ title }) => title)))) wrong.push('the library shows an older version of this lesson');
  const { clips = [], ...rest } = live ?? {};
  if (live && JSON.stringify(rest) !== JSON.stringify(lesson)) wrong.push('the live lesson is not the one in your file');

  const photos = new Set(lesson.levels.flatMap(({ items }) => items.map(({ photo }) => photo).filter(Boolean)));
  await loads([...PAGE, ...[...photos].map((name) => `photos/${name}.webp`), ...clips.map((name) => `voice/${name}.mp3`)]);
  const lines = [...clipsFor(lesson).keys()];
  return { wrong, lines: lines.length, silent: lines.filter((name) => !clips.includes(name)).length };
}

/** A reason to stop waiting, or nothing. `run` is the Publish run for this commit, null if GitHub has none, undefined if GitHub did not answer. */
export function hopeless(run, waited) {
  if (run === null && waited >= 2 * 60_000) return 'GitHub has no Publish run for your commit. Check that you committed the lesson and that the push reached main';
  if (['failure', 'timed_out', 'startup_failure'].includes(run?.conclusion)) return `the Publish run failed. Open it and read the step that failed: ${run.html_url}`;
  return undefined;
}

async function publishRun(commit) {
  try {
    const answer = await fetch(`${RUNS}?head_sha=${commit}&per_page=1`, { signal: AbortSignal.timeout(20_000) });
    return answer.ok ? (await answer.json()).workflow_runs[0] ?? null : undefined;
  } catch { return undefined; }
}

async function main(date) {
  let lesson;
  try {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('not a date');
    lesson = JSON.parse(readFileSync(path(ROOT, 'lessons', `${date}.json`), 'utf8'));
  } catch { console.error('Name a day that is in lessons/. Example: npm run live -- 2027-01-02'); return 1; }

  const commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim();
  const start = Date.now();
  for (;;) {
    const { wrong, lines, silent } = await lookLive(lesson);
    if (!wrong.length) {
      console.log(`LIVE: ${date}, ${lesson.idea}, at all ${lesson.levels.length} levels.\n${lines - silent} of ${lines} lines have the recorded voice.${silent ? " The device's own voice reads the rest. That is fine for a day. If it happens 2 days in a row, tell the owner." : ''}\nNow open it and do Level 5 and 1 other level: ${SITE}#/${date}`);
      return 0;
    }
    const waited = Date.now() - start;
    const stop = hopeless(await publishRun(commit), waited) ?? (waited >= WAIT ? 'it did not show up in 15 minutes. Look at the Publish run on the Actions tab' : undefined);
    if (stop) { console.error(`NOT LIVE: ${date}\n  ${wrong.slice(0, 8).join('\n  ')}\nStopped because ${stop}\nThe last good page is still up.`); return 1; }
    console.log(`Not yet: ${wrong[0]}. Looking again in 30 seconds.`);
    await new Promise((next) => setTimeout(next, EVERY));
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) process.exitCode = await main(process.argv[2]);
