import test from 'node:test';
import assert from 'node:assert/strict';
import * as engine from '../site/engine.js';
import { checkLesson, readLessons } from '../scripts/check.mjs';
import { clipsFor } from '../scripts/build.mjs';

const { lessons, errors } = readLessons();
const items = (type) => lessons.flatMap((lesson) => lesson.levels.flatMap((level, at) => level.items.map((item, number) => ({ item, number, level: at + 1, date: lesson.date })))).filter(({ item }) => item.type === type);

test('every lesson passes the checker', () => assert.deepEqual(errors, []));

test('the checker stops bad lessons', () => {
  const good = lessons[1];
  const photos = [good.levels[0].items.find(({ photo }) => photo).photo, 'dig', 'bake', 'kite', 'rabbit', 'hen', 'fish', 'duck', 'train', 'rain'];
  const run = (change) => { const copy = structuredClone(good); change(copy); return checkLesson(copy, { file: `${good.date}.json`, earlier: ['2026-12-26'], photos }).join('\n'); };
  assert.equal(run(() => {}), '');
  assert.match(run((l) => { l.date = '2026-12-31'; }), /must match the file name/);
  assert.match(run((l) => { l.buildsOn = []; }), /at least 1 earlier lesson/);
  assert.match(run((l) => { l.buildsOn = ['2030-01-01']; }), /not an earlier lesson/);
  assert.match(run((l) => { l.levels[0].items.pop(); }), /must go in this order/);
  assert.match(run((l) => { l.levels.pop(); }), /Level 5 is for teenagers/);
  assert.match(run((l) => { l.levels[1].items[5].right = 'The puppies are very asleep.'; }), /exactly 1 word/);
  assert.match(run((l) => { l.levels[0].items[0].words = 'The/article dog/noun digs./verbb'; }), /does not exist/);
  assert.match(run((l) => { l.levels[0].items[0].words = 'The/noun dog/noun digs./verb'; }), /tagged noun/);
  assert.match(run((l) => { l.levels[0].rule = 'A verb \u2014 a doing word.'; }), /long dash/);
  assert.match(run((l) => { l.levels[0].items[0].photo = 'dragon'; }), /no photo/);
  assert.match(run((l) => { l.levels[0].items[0].words = '<img/noun runs/verb'; }), /does not belong/);
});

test('every build opens unsolved and accepts its answers', () => {
  for (const { item, date, level, number } of items('build')) {
    const words = engine.parse(item.words);
    for (let again = 0; again < 5; again += 1) assert.equal(engine.checkBuild(item, engine.tray(item, `${date}|${level}|${number}|${again}`).slice(0, words.length)).right, false);
    assert.equal(engine.checkBuild(item, words).right, true);
    for (const other of item.also ?? []) assert.equal(engine.checkBuild(item, engine.parse(other)).right, true);
  }
});

test('a build miss keeps the part that was right', () => {
  const item = { words: 'The/article dog/noun ran/verb home./noun' };
  assert.deepEqual(engine.checkBuild(item, engine.parse('The dog home. ran')), { right: false, keep: 2 });
  assert.deepEqual(engine.checkBuild(item, engine.parse('dog The')), { right: false, keep: 0 });
});

test('a fix accepts the word with or without the mark around it, never the mistake', () => {
  for (const { item } of items('fix')) {
    const { index, wrong, right } = engine.fixParts(item);
    assert.ok(engine.checkFix(item, right), item.right);
    assert.ok(engine.checkFix(item, item.right.split(' ')[index]), item.right);
    assert.ok(engine.checkFix(item, ` ${right.replace(/[\u201c\u201d]/g, '"')} `), item.right);
    assert.ok(!engine.checkFix(item, wrong), item.wrong);
    assert.ok(!engine.checkFix(item, ''), item.wrong);
  }
  const comma = { wrong: 'It was a cold rainy night.', right: 'It was a cold, rainy night.' };
  assert.ok(engine.checkFix(comma, 'cold,'));
  assert.ok(!engine.checkFix(comma, 'cold'));
});

test('memory questions forgive phone typing but not spelling, capitals or marks', () => {
  const quote = { words: '\u201cWatch/mark your step,\u201d/mark warned/verb the guide.' };
  assert.ok(engine.checkRecall(quote, '"Watch your step," warned the guide.').right);
  assert.ok(engine.checkRecall(quote, ' \u201cWatch  your step,\u201d warned the guide. ').right);
  const plain = { words: 'Did/capital Jamal/capital see the red truck/noun ?/mark' };
  assert.ok(engine.checkRecall(plain, 'Did Jamal see the red truck?').right);
  assert.ok(engine.checkRecall(plain, 'Did Jamal see the red truck ?').right);
  for (const miss of ['did Jamal see the red truck?', 'Did Jamal see the red truck', 'Did Jamal see the truck?', 'Did Jamal see the red red truck?']) assert.ok(!engine.checkRecall(plain, miss).right, miss);
  assert.deepEqual(engine.checkRecall(plain, 'Did Jamal the red truck?').found, [true, true, false, true, true, true]);
});

test('a learner sentence is checked for what the question asked', () => {
  const ok = (item, text) => engine.makeChecks({ min: 4, ...item }, text).every((check) => check.ok);
  assert.ok(ok({}, 'My dog ran home.'));
  assert.ok(!ok({}, 'my dog ran home.'));
  assert.ok(!ok({}, 'My dog ran home'));
  assert.ok(!ok({}, 'My dog ran.'));
  assert.ok(ok({ ends: '?' }, 'Did my dog run?') && !ok({ ends: '?' }, 'Did my dog run.'));
  assert.ok(ok({ use: ['because', 'when'] }, 'When it rains, we nap.') && !ok({ use: ['because', 'when'] }, 'We nap all day.'));
  assert.ok(ok({ has: '"' }, '\u201cStop right there,\u201d said Mom.') && !ok({ has: '"' }, 'Stop" right there said Mom.'));
  assert.ok(ok({ has: ';' }, 'It rained; we stayed in.'));
});

test('taps that cannot be right are caught, words with 2 jobs are not', () => {
  assert.ok(engine.cannotBe('found', 'noun'));
  assert.ok(engine.cannotBe('The', 'noun'));
  assert.ok(engine.cannotBe('My', 'noun'));
  assert.ok(engine.cannotBe('dog', 'capital'));
  for (const [word, job] of [['Rosa', 'noun'], ['play', 'noun'], ['play', 'verb'], ['little', 'adjective'], ['My', 'adjective'], ['Dog', 'capital'], ['the', 'subject']]) assert.equal(engine.cannotBe(word, job), null, `${word} ${job}`);
});

test('10 units fill only with clean answers, and misses come back last', () => {
  let run = engine.startLesson();
  run = engine.answer(run, true);
  assert.equal(run.clean, 0);
  assert.equal(run.queue.length, 10);
  assert.equal(run.queue.at(-1).item, 0);
  while (run.queue.length) run = engine.answer(run, false);
  assert.equal(run.clean, engine.total(run));
});

test('old lessons come back when due, 3 at most, and spread out', () => {
  const saved = Object.fromEntries(['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23'].map((date) => [`${date}|2`, { done: true, box: 0, asked: 0, due: engine.addDays(date, 1) }]));
  saved['2026-12-19|3'] = { done: true, due: '2026-12-20' };
  assert.deepEqual(engine.dueReviews(saved, 2, '2026-12-26', '2026-12-26').map(({ date }) => date), ['2026-12-20', '2026-12-21', '2026-12-22']);
  assert.equal(engine.dueReviews(saved, 2, '2026-12-20', '').length, 0);
  const seen = new Set();
  let one = { done: true, box: 0, asked: 0, due: '2026-12-26' };
  for (let turn = 0; turn < 7; turn += 1) {
    const [due] = engine.dueReviews({ 'x|1': one }, 1, one.due, '');
    seen.add(due.item);
    one = engine.reviewed(one, one.due, false);
  }
  assert.equal(seen.size, 7, 'a different question each time');
  assert.equal(engine.reviewed({ box: 4 }, '2026-12-26', true).due, '2026-12-27');
});

test('a missed day keeps the newest lesson up', () => {
  const index = [{ date: '2026-12-26' }, { date: '2026-12-27' }];
  assert.equal(engine.lessonFor(index, '2026-12-27').date, '2026-12-27');
  assert.equal(engine.lessonFor(index, '2027-02-01').date, '2026-12-27');
  assert.equal(engine.lessonFor(index, '2026-01-01').date, '2026-12-26');
  assert.equal(engine.addDays('2026-12-31', 1), '2027-01-01');
});

test('every direction the page reads out loud gets recorded', () => {
  for (const { levels } of lessons) {
    levels.forEach((level, at) => {
      const spoken = engine.allSpoken(level, at + 1);
      for (const item of level.items) {
        assert.ok(spoken.includes(item.ask));
        if (item.type === 'teach') assert.ok(spoken.includes(engine.TEACH_CHECK));
        if (item.type === 'make' && !item.frame) assert.ok(spoken.includes(engine.tapAsk(item)));
      }
    });
  }
});

test('a hint never gives the answer away', () => {
  for (let wrong = 1; wrong < 18; wrong += 1) assert.ok(wrong - engine.fadeCount(wrong) >= 1);
  for (const lesson of lessons) {
    lesson.levels.forEach((level, at) => {
      const spoken = engine.allSpoken(level, at + 1);
      for (const item of level.items) {
        if (item.type === 'find') assert.ok(spoken.includes(engine.findHint(item, level, lesson.paints)));
        if (item.type !== 'fix' || item.choices) continue;
        const { line, start } = engine.fixHint(item);
        assert.ok(spoken.includes(line));
        if (start) assert.ok(!engine.checkFix(item, start), `${lesson.date} level ${at + 1}: the hint ${start} is already the answer`);
      }
    });
  }
});

test('a find hint explains the job, or today when the question is about today', () => {
  const level = { rule: 'A gerund is a noun that ends in ing.' };
  const about = (ask, target = 'noun') => engine.findHint({ ask, target }, level, 'noun');
  assert.equal(about('Tap every noun.'), engine.JOBS.noun.rule);
  assert.equal(about('Tap only the gerund.'), level.rule);
  assert.equal(about('Tap the noun that renames the car.'), level.rule);
  assert.equal(about('Tap the verb.', 'verb'), engine.JOBS.verb.rule);
});

test('the legend shows every job once', () => {
  assert.deepEqual(Object.values(engine.LEGEND).flatMap(Object.keys).sort(), Object.keys(engine.JOBS).sort());
});

test('recorded lines never share a file name', () => {
  const names = new Map();
  for (const lesson of lessons) for (const [name, text] of clipsFor(lesson)) { assert.ok(!names.has(name) || names.get(name) === text); names.set(name, text); }
});
