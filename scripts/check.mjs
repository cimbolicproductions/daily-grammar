// Checks every lesson before it can be published. Run: npm run check
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join as path } from 'node:path';
import {
  JOBS, STRANDS, ORDER, parse, plain, letters, tray, checkBuild, brokenIndex, checkFix, checkRecall, addDays, cannotBe,
} from '../site/engine.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const KEYS = {
  find: ['ask', 'words', 'target', 'why', 'photo'],
  paint: ['ask', 'words', 'jobs', 'why', 'photo'],
  build: ['ask', 'words', 'extra', 'also', 'why', 'photo'],
  fix: ['ask', 'wrong', 'right', 'job', 'choices', 'also', 'why', 'photo'],
  recall: ['ask', 'words', 'by', 'photo'],
  make: ['ask', 'target', 'count', 'min', 'use', 'ends', 'has', 'frame', 'bank', 'photo'],
  teach: ['ask', 'say'],
};
// Longest sentence, in words, that fits the page and the reader at each level.
const LONGEST = [8, 12, 14, 15, 18];
const HAS = [',', ';', ':', '"'];

export function checkLesson(lesson, { file, earlier, photos }) {
  const errors = [];
  const say = (where, text) => errors.push(`${file} ${where}: ${text}`);
  const text = (where, value, max) => {
    if (typeof value !== 'string' || !value.trim()) return say(where, 'is missing');
    if (value.length > max) say(where, `is ${value.length} characters. Keep it to ${max}`);
    if (/[\u2013\u2014]/.test(value)) say(where, 'has a long dash. Use a period or a comma');
    if (/[\u2018\u2019]/.test(value)) say(where, "has a curly apostrophe. Use a straight one (')");
    if (/  |^ | $/.test(value)) say(where, 'has an extra space');
    if (/[<>{}]/.test(value)) say(where, 'has a character that does not belong in a sentence');
    return undefined;
  };
  const train = (where, value, level) => {
    text(where, value, 400);
    if (typeof value !== 'string') return [];
    const words = parse(value);
    for (const { text: word, job } of words) {
      if (job && !JOBS[job]) say(where, `"${word}/${job}" has a job that does not exist`);
      if (/\//.test(word)) say(where, `"${word}" has a stray slash`);
      if (letters(word) > 16) say(where, `"${word}" is too long to fit on a phone`);
    }
    if (words.length > LONGEST[level]) say(where, `has ${words.length} words. Level ${level + 1} allows ${LONGEST[level]}`);
    return words;
  };

  if (lesson.date !== file.replace('.json', '')) say('date', `must match the file name, ${file.replace('.json', '')}`);
  text('idea', lesson.idea, 26);
  if (!STRANDS[lesson.strand]) say('strand', `must be one of ${Object.keys(STRANDS).join(', ')}`);
  if (!JOBS[lesson.paints]) say('paints', `must be one of ${Object.keys(JOBS).join(', ')}`);
  if (!Array.isArray(lesson.buildsOn)) say('buildsOn', 'must be a list of earlier lesson dates');
  else {
    if (earlier.length && !lesson.buildsOn.length) say('buildsOn', 'must name at least 1 earlier lesson');
    for (const date of lesson.buildsOn) if (!earlier.includes(date)) say('buildsOn', `${date} is not an earlier lesson`);
  }
  for (const key of Object.keys(lesson)) if (!['date', 'idea', 'strand', 'paints', 'buildsOn', 'levels'].includes(key)) say(key, 'is not a lesson field');
  if (lesson.levels?.length !== LONGEST.length) { say('levels', `must have ${LONGEST.length} levels. Level 5 is for teenagers`); return errors; }

  lesson.levels.forEach((level, at) => {
    const here = `level ${at + 1}`;
    text(`${here} title`, level.title, 44);
    text(`${here} rule`, level.rule, 190);
    const show = train(`${here} show`, level.show, at);
    if (!show.some(({ job }) => job)) say(`${here} show`, 'has no painted words');
    const types = (level.items ?? []).map((item) => item.type).join(', ');
    if (types !== ORDER.join(', ')) { say(`${here} items`, `must go in this order: ${ORDER.join(', ')}`); return; }

    const seen = new Set();
    level.items.forEach((item, number) => {
      const where = `${here} question ${number + 1} (${item.type})`;
      text(`${where} ask`, item.ask, 170);
      if (item.why !== undefined) text(`${where} why`, item.why, 170);
      if (item.photo !== undefined && !photos.includes(item.photo)) say(where, `there is no photo called "${item.photo}"`);
      for (const key of Object.keys(item)) if (key !== 'type' && !KEYS[item.type].includes(key)) say(where, `"${key}" does not belong in a ${item.type} question`);
      const line = item.words ?? item.right;
      if (line) {
        const sentence = item.words ? plain(line) : line;
        if (seen.has(sentence)) say(where, 'repeats a sentence from this level');
        seen.add(sentence);
      }

      if (item.type === 'find') {
        const words = train(where, item.words, at);
        const hits = words.filter(({ job }) => job === item.target).length;
        if (!hits) say(where, `has no ${item.target} to find`);
        if (hits === words.length) say(where, 'every word is an answer, so there is nothing to find');
        if (!item.why) say(where, 'needs a why');
      }
      if (item.type === 'paint') {
        const words = train(where, item.words, at);
        if (!(item.jobs?.length >= 2 && item.jobs.length <= 4)) say(where, 'needs 2 to 4 jobs');
        for (const job of item.jobs ?? []) if (!words.some((word) => word.job === job)) say(where, `offers ${job}, but no word has that job`);
      }
      if (item.type === 'build') {
        const words = train(where, item.words, at);
        const extra = (item.extra ?? []).flatMap(parse);
        if (extra.length > 2) say(where, 'has too many extra words. Keep it to 2');
        for (const { text: word, job } of extra) {
          if (job && !JOBS[job]) say(where, `"${word}/${job}" has a job that does not exist`);
          if (words.some((other) => other.text === word)) say(where, `the extra word "${word}" is already in the sentence`);
        }
        const have = [...words, ...extra].map((word) => word.text);
        for (const other of item.also ?? []) {
          const left = [...have];
          for (const word of other.split(' ')) {
            const spot = left.indexOf(word);
            if (spot < 0) { say(where, `the other answer "${other}" uses "${word}", which is not in the tray`); break; }
            left.splice(spot, 1);
          }
        }
        if (!checkBuild(item, words).right) say(where, 'cannot be solved');
        if (checkBuild(item, tray(item, `${lesson.date}|${at + 1}|${number}`).slice(0, words.length)).right) say(where, 'opens already solved');
      }
      if (item.type === 'fix') {
        text(`${where} wrong`, item.wrong, 160);
        text(`${where} right`, item.right, 160);
        const wrong = (item.wrong ?? '').split(' ');
        const right = (item.right ?? '').split(' ');
        if (wrong.length !== right.length || wrong.filter((word, spot) => word !== right[spot]).length !== 1) { say(where, 'wrong and right must differ in exactly 1 word'); return; }
        if (wrong.length > LONGEST[at]) say(where, `has ${wrong.length} words. Level ${at + 1} allows ${LONGEST[at]}`);
        const answer = right[brokenIndex(item)];
        if (!JOBS[item.job]) say(where, 'needs a job, so the fixed word can be painted');
        if (!checkFix(item, answer)) say(where, 'does not accept its own answer');
        if (checkFix(item, wrong[brokenIndex(item)])) say(where, 'accepts the mistake as an answer');
        if (at === 0) {
          if (item.choices?.length !== 3) say(where, 'level 1 needs 3 choices');
          else if (item.choices.filter((word) => checkFix(item, word)).length !== 1) say(where, 'exactly 1 choice must be right');
        } else if (item.choices) say(where, 'only level 1 has choices. The others type');
        if (!item.why) say(where, 'needs a why');
      }
      if (item.type === 'recall') {
        train(where, item.words, at);
        if ((item.by === 'build') !== (at === 0)) say(where, 'level 1 needs "by": "build". The others type');
        if (!checkRecall(item, plain(item.words ?? 'x')).right) say(where, 'does not accept its own answer');
      }
      if (item.type === 'make') {
        if (!JOBS[item.target]) say(where, 'needs a target job');
        if (at === 0) {
          if ((item.frame ?? '').split('___').length !== 2) say(where, 'level 1 needs a frame with 1 blank, written as ___');
          train(where, (item.frame ?? '').replace('___', 'x'), at);
          if (!(item.bank?.length >= 3 && item.bank.length <= 5)) say(where, 'needs 3 to 5 words in the bank');
          for (const word of item.bank ?? []) if (parse(word)[0].job !== item.target) say(where, `"${word}" in the bank is not a ${item.target}`);
        } else {
          if (item.frame || item.bank) say(where, 'only level 1 has a frame. The others write the whole sentence');
          if (!(item.count >= 1 && item.count <= 3)) say(where, 'count must be 1 to 3');
          if (!(item.min >= 3 && item.min <= 10)) say(where, 'min must be 3 to 10 words');
          if (item.has !== undefined && !HAS.includes(item.has)) say(where, `has must be one of ${HAS.join(' ')}`);
          if (item.ends !== undefined && !['.', '?', '!'].includes(item.ends)) say(where, 'ends must be . or ? or !');
        }
      }
      if (item.type === 'teach') text(`${where} say`, item.say, 190);

      // Catches slips such as and/verb or the/noun.
      for (const { text: word, job } of parse(item.words ?? '')) {
        const known = job && job !== 'capital' && cannotBe(word, job);
        if (known) say(where, `"${word}" is tagged ${job}, but it ${known}`);
      }
    });
  });
  return errors;
}

export function readLessons(folder = path(ROOT, 'lessons')) {
  const photos = Object.keys(JSON.parse(readFileSync(path(ROOT, 'site/photos.json'), 'utf8')));
  const errors = [];
  const lessons = [];
  const names = readdirSync(folder).sort();
  for (const file of names) {
    if (!/^\d{4}-\d{2}-\d{2}\.json$/.test(file)) { errors.push(`${file}: lesson files are named like 2027-01-02.json`); continue; }
    let lesson;
    try { lesson = JSON.parse(readFileSync(path(folder, file), 'utf8')); } catch (error) { errors.push(`${file}: is not valid JSON. ${error.message}`); continue; }
    const earlier = lessons.map(({ date }) => date);
    errors.push(...checkLesson(lesson, { file, earlier, photos }));
    const last = earlier.at(-1);
    if (last && addDays(last, 1) !== lesson.date) errors.push(`${file}: the lesson before it is ${last}. The next one must be ${addDays(last, 1)}, with no days skipped`);
    if (lessons.some(({ idea }) => idea?.toLowerCase() === lesson.idea?.toLowerCase())) errors.push(`${file} idea: "${lesson.idea}" was already taught`);
    lessons.push(lesson);
  }
  for (const name of photos) if (!existsSync(path(ROOT, `site/photos/${name}.webp`))) errors.push(`photos.json lists ${name}, but site/photos/${name}.webp is missing`);
  if (!lessons.length) errors.push('There are no lessons');
  return { lessons, errors };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { lessons, errors } = readLessons();
  if (errors.length) {
    console.error(`${errors.join('\n')}\n\n${errors.length} to fix. Nothing was published.`);
    process.exit(1);
  }
  const last = lessons.at(-1).date;
  console.log(`${lessons.length} lessons are ready, through ${last}. The next one to write is ${addDays(last, 1)}.`);
}
