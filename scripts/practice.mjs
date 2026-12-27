// The practice run: every step of the daily job except writing a lesson and publishing it. Run: npm run practice
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { addDays } from '../site/engine.js';
import { readLessons } from './check.mjs';
import { lookLive } from './live.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

/** The useful end of what a command said, without any password that sits inside a web address. */
export const said = (text) => text.trim().split('\n').filter((line) => line.trim() && !/^(hint:|Everything up-to-date)/.test(line)).slice(-3).join(' ').replace(/\/\/[^/@\s]+@/g, '//').slice(0, 300);

function run(command, ...args) {
  // Never stop to ask for a password. A missing key should fail here, not hang.
  const env = { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' };
  const { status, stdout, stderr, error } = spawnSync(command, args, { cwd: ROOT, encoding: 'utf8', timeout: 120_000, env });
  return { ok: status === 0, out: (stdout ?? '').trim(), why: said(error ? error.message : stderr || stdout || '') };
}
const git = (...args) => run('git', ...args);

const STEPS = [
  ['Node is 20 or newer', () => Number(process.versions.node.split('.')[0]) < 20 && `This is ${process.version}. Install Node 22 from https://nodejs.org`],
  ['The folder is on main, clean and current', () => {
    const branch = git('branch', '--show-current');
    if (!branch.ok) return `git did not run here: ${branch.why}`;
    if (branch.out !== 'main') return `This is "${branch.out}". Run: git switch main`;
    if (git('status', '--porcelain').out) return 'Some files are changed. Run git status and find out whose they are before you go on';
    const fetched = git('fetch', '--quiet', 'origin', 'main');
    if (!fetched.ok) return `GitHub could not be reached: ${fetched.why}`;
    if (git('rev-list', '--count', 'HEAD..FETCH_HEAD').out !== '0') return 'There is newer work on GitHub. Run: git pull --ff-only';
    return git('rev-list', '--count', 'FETCH_HEAD..HEAD').out !== '0' && 'You have a commit that is not on GitHub. Look at it with: git log origin/main..';
  }],
  ['Every lesson passes the check', () => readLessons().errors.join('\n')],
  ['The tests pass', () => !run(process.execPath, '--test').ok && 'Run npm test and read the lines that start with "not ok"'],
  ['The newest lesson is live', async () => {
    const lesson = readLessons().lessons.at(-1);
    return lesson ? (await lookLive(lesson)).wrong.slice(0, 5).join('\n') : 'There are no lessons';
  }],
  ['Commits have a name and a private address', () => {
    if (!git('config', 'user.name').out) return 'Run: git config user.name cimbolicproductions';
    return !git('config', 'user.email').out.endsWith('@users.noreply.github.com') && 'This repo is public, so use the no-reply address that git log shows. Run: git config user.email THAT_ADDRESS';
  }],
  ['You are allowed to publish', () => {
    const push = git('push', '--dry-run', 'origin', 'HEAD:main');
    // Being behind also stops a push, but only after GitHub accepts the key. The second step already says to pull.
    if (push.why.includes('[rejected]')) return undefined;
    return !push.ok && `GitHub said no: ${push.why}\nMake a deploy key for this repo and ask the owner to add it with write access. Never put a key in the repo`;
  }],
];

async function main() {
  const before = git('status', '--porcelain').out;
  let left = 0;
  for (const [name, step] of STEPS) {
    let fix;
    try { fix = await step(); } catch (error) { fix = error.message; }
    if (fix) left += 1;
    console.log(fix ? `FIX   ${name}\n      ${fix.replace(/\n/g, '\n      ')}` : `ok    ${name}`);
  }
  if (git('status', '--porcelain').out !== before) { left += 1; console.log('FIX   The practice run changed a file. Tell the owner'); }
  if (left) { console.log(`\nNOT READY: ${left} to fix. Nothing was published.`); return 1; }
  const { lessons } = readLessons();
  console.log(`\nREADY. Nothing was published. The next lesson to write is ${addDays(lessons.at(-1).date, 1)}.`);
  return 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) process.exitCode = await main();
