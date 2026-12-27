import {
  JOBS, LEGEND, STRANDS, ORDER, PARTS, HINTS, findHint, fadeCount, fixHint, shuffle, tidy, parse, join, plain, letters, tray, checkBuild, checkFix, fixParts, checkRecall, makeChecks,
  cannotBe, paintSteps, dayKey, toDate, addDays, lessonFor, startLesson, total, answer, dueReviews, reviewed, spokenLines, tapAsk, TEACH_CHECK, REVIEW_DAYS,
} from './engine.js';
import { say, hush } from './speech.js';
import { wake, ting, ching, fanfare, confetti, calm } from './cheer.js';

const GRADES = [['K and', '1st'], ['2nd and', '3rd'], ['4th and', '5th'], ['6th to', '8th'], ['9th to', '12th']];
const SHAPES = {
  noun: '<path d="M12 2 23 21H1z"/>',
  verb: '<circle cx="12" cy="12" r="10.5"/>',
  adjective: '<path d="M12 6.5 20.5 21h-17z"/>',
  article: '<path d="M12 11l6 10H6z"/>',
  pronoun: '<path d="M12 1l6 20H6z"/>',
  adverb: '<circle cx="12" cy="15" r="6"/>',
  preposition: '<path d="M1.5 8C2.5 15 6.7 20 12 20s9.5-5 10.5-12C20 11.5 16.5 13.5 12 13.5S4 11.5 1.5 8z"/>',
  conjunction: '<rect x="1.5" y="13" width="21" height="7" rx="1"/>',
  interjection: '<path d="M12 1.5a6 6 0 0 1 3.2 11L18 21H6l2.8-8.5A6 6 0 0 1 12 1.5z"/>',
  subject: '<circle cx="12" cy="12" r="10.5"/>',
  predicate: '<path fill-rule="evenodd" d="M12 1.5a10.5 10.5 0 1 0 0 21 10.5 10.5 0 0 0 0-21zm0 5.5a5 5 0 1 1 0 10 5 5 0 0 1 0-10z"/>',
  capital: '<path fill-rule="evenodd" d="M9.7 3h4.6L22 21h-4.8l-1.3-3.4H8.1L6.8 21H2zm2.3 5.3L9.6 14h4.8z"/>',
  mark: '<path d="M12 3a3.2 3.2 0 1 1 0 6.4A3.2 3.2 0 0 1 12 3zm-.2 9.6c2.3 0 3.7 1.5 3.7 3.6 0 2.7-2 5-5.2 5.8l-.8-1.9c1.3-.5 2.1-1.2 2.3-2-1.7-.1-2.9-1.2-2.9-2.7 0-1.6 1.2-2.8 2.9-2.8z"/>',
  clause: '<rect x="7" y="2" width="10" height="20" rx="1"/>',
  dependent: '<path d="M13 2h9L11 22H2z"/>',
};

// ---------- small helpers ----------

const $ = (id) => document.getElementById(id);
const view = $('view');

// Everything else is a plain attribute. autocorrect = 'off' as a property would turn it on.
const LIVE = ['value', 'checked', 'disabled', 'tabIndex'];

function el(tag, props = {}, ...kids) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (LIVE.includes(key)) node[key] = value;
    else node.setAttribute(key, value === true ? '' : value);
  }
  node.append(...kids.flat().filter((kid) => kid !== null && kid !== undefined && kid !== false));
  return node;
}

function symbol(job, hollow = false) {
  const box = el('span', { class: `symbol${hollow ? ' hollow' : ''}`, 'data-job': job, 'aria-hidden': 'true' });
  box.innerHTML = `<svg viewBox="0 0 24 24">${SHAPES[job]}</svg>`;
  return box;
}

const pill = (label, onclick, kind = 'quiet') => el('button', { type: 'button', class: `pill ${kind}`, onclick }, label);
const longDate = (key) => toDate(key).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
const shortDate = (key) => toDate(key).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const count = (number, one, many = `${one}s`) => `${number} ${number === 1 ? one : many}`;
const today = () => dayKey(new Date());

// A word. Bare wood until it is painted with its job.
function rod(word, { tag = 'span', onclick } = {}) {
  const node = el(tag, { class: 'rod', type: tag === 'button' ? 'button' : undefined, onclick },
    el('span', { class: 'word' }, word.text),
    el('span', { class: 'coat', 'aria-hidden': 'true' }, word.text));
  node.style.setProperty('--n', letters(word.text));
  if (/^[.,!?;:]+$/.test(word.text)) node.classList.add('tiny');
  return node;
}

function paint(node, job, wait = 0) {
  if (!job) return;
  node.querySelector('.symbol')?.remove();
  node.style.setProperty('--wait', `${wait}ms`);
  node.dataset.job = job;
  node.append(symbol(job), el('span', { class: 'quiet-text job-name' }, `, ${JOBS[job].name.toLowerCase()}`));
}

function strip(node) {
  delete node.dataset.job;
  node.querySelectorAll('.symbol, .job-name').forEach((part) => part.remove());
}

function shake(node) {
  node.classList.remove('shake');
  void node.offsetWidth;
  node.classList.add('shake');
}

const line = (words, options) => {
  const rods = words.map((word) => rod(word, options));
  return { rods, node: el('div', { class: 'line' }, rods) };
};

// ---------- what this device remembers ----------

const KEY = 'daily-grammar';
let saved = { level: 1, lessons: {} };
try { saved = { ...saved, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { /* Private windows can refuse. The lesson still works. */ }
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* same */ } };
const entry = (date, level = saved.level) => saved.lessons[`${date}|${level}`] ?? {};
// Directions read themselves, and right answers ring, unless the sound is off. Hear it always works.
let awake = false;
const read = (lines, clips, wait) => { if (awake && !saved.mute) say(lines, clips, wait); };
const ring = (sound, step) => { if (awake && !saved.mute) sound(step); };
const update = (date, change, level = saved.level) => { saved.lessons[`${date}|${level}`] = { ...entry(date, level), ...change }; keep(); };

// ---------- lessons ----------

let index = [];
const files = new Map();
async function getLesson(date) {
  if (!files.has(date)) {
    files.set(date, fetch(`lessons/${date}.json`, { cache: 'no-cache' }).then((reply) => {
      if (!reply.ok) throw new Error(`Lesson ${date}: ${reply.status}`);
      return reply.json();
    }));
    files.get(date).catch(() => files.delete(date));
  }
  return files.get(date);
}

// ---------- the lesson screen ----------

let photos = {};
let stage = null;

function buildStage() {
  const head = el('h1', { class: 'ask', tabIndex: -1 });
  const hint = el('p', { class: 'hint', role: 'status' });
  const sub = el('p', { class: 'sub' });
  const from = el('p', { class: 'from' });
  const goal = el('div', { class: 'goal' });
  const mat = el('div', { class: 'mat-in' });
  const note = el('p', { class: 'note', role: 'status' });
  const side = el('div', { class: 'side' });
  const go = el('button', { type: 'button', class: 'pill go' });
  const train = el('div', { class: 'train', role: 'progressbar', 'aria-label': 'Finished questions', 'aria-valuemin': 0 });
  view.replaceChildren(el('div', { class: 'lesson' },
    el('div', { class: 'head' }, train, el('div', { class: 'ask-row' }, head, goal), sub, from, hint),
    el('div', { class: 'mat' }, mat),
    el('div', { class: 'foot' }, el('div', { class: 'foot-in' }, note, el('div', { class: 'buttons' }, side, go)))));
  stage = { head, hint, sub, from, goal, mat, note, side, go, train };
}

function setGo(label, onclick, ready = true) {
  stage.go.textContent = label;
  stage.go.onclick = onclick;
  stage.go.disabled = !ready;
  stage.go.hidden = !label;
}

function setNote(text, mood = '') {
  stage.note.textContent = text;
  stage.note.dataset.mood = mood;
}

// ---------- stuck ----------

// Nobody sees a clock. Hint shows up after a quiet spell, or after a long try, and never in the middle of a tap.
const QUIET = 20000;
const LONG = 45000;
let clock = 0;
let limit = 0;
let onStuck = null;
const tick = () => { clearTimeout(clock); if (onStuck) clock = setTimeout(onStuck, Math.max(600, Math.min(QUIET, limit - Date.now()))); };
const startClock = (then) => { onStuck = then; limit = Date.now() + LONG; tick(); };
const stopClock = () => { onStuck = null; clearTimeout(clock); };
['pointerdown', 'keydown'].forEach((kind) => document.addEventListener(kind, tick, true));

// Fades most of the wrong pieces. The ones already tried go first.
function fade(wrong, tried, seed) {
  const order = [...wrong.filter((piece) => tried.has(piece)), ...shuffle(wrong.filter((piece) => !tried.has(piece)), seed)];
  order.slice(0, fadeCount(wrong.length)).forEach((piece) => { piece.classList.add('dim'); piece.disabled = true; });
}
const unfade = (pieces) => pieces.forEach((piece) => { if (piece.classList.contains('dim')) { piece.classList.remove('dim'); piece.disabled = false; } });

function screen({ ask, sub = '', from = '', mode }) {
  hush();
  stopClock();
  stage.hint.textContent = '';
  stage.hint.style.minHeight = '';
  view.firstElementChild.dataset.mode = mode;
  stage.head.textContent = ask;
  stage.sub.textContent = sub;
  stage.sub.hidden = !sub;
  stage.from.textContent = from;
  stage.from.hidden = !from;
  stage.goal.replaceChildren();
  stage.side.replaceChildren();
  stage.mat.replaceChildren();
  stage.mat.className = 'mat-in';
  setNote('');
}

function drawTrain(run, paints) {
  const all = total(run);
  stage.train.hidden = !run.started;
  stage.train.setAttribute('aria-valuemax', all);
  stage.train.setAttribute('aria-valuenow', run.clean);
  stage.train.setAttribute('aria-valuetext', `${run.clean} of ${all}`);
  stage.train.dataset.job = paints;
  if (stage.train.childElementCount !== all) stage.train.replaceChildren(...Array.from({ length: all }, () => el('span')));
  const had = stage.train.querySelectorAll('.full').length;
  [...stage.train.children].forEach((unit, spot) => unit.classList.toggle('full', spot < run.clean));
  if (had && run.clean > had && !calm()) stage.train.animate([{ transform: 'none' }, { transform: 'scaleY(1.7)' }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
}

// The 9 kinds of word, each in its own color and shape.
const PARTY = Object.keys(JOBS).slice(0, 9);
const party = (many) => Array.from({ length: many }, (_, spot) => symbol(PARTY[spot % PARTY.length]));

function photo(name) {
  if (!name || !photos[name]) return null;
  return el('img', { class: 'photo', src: `photos/${name}.webp`, alt: photos[name].alt, width: 760, height: 550 });
}

// ---------- intro ----------

function legend(job) {
  return el('p', { class: 'legend' }, symbol(job), JOBS[job].rule);
}

function intro(lesson) {
  const level = lesson.levels[saved.level - 1];
  const mine = entry(lesson.date);
  const words = parse(level.show);
  screen({ ask: level.title, sub: level.rule, mode: 'intro' });
  drawTrain({ reviews: 0, clean: 0 }, lesson.paints);

  const jobs = [...new Set(words.map(({ job }) => job).filter(Boolean))];
  const key = el('div', { class: 'key' });
  const tell = (job) => key.replaceChildren(legend(job));
  const { rods, node } = line(words, { tag: 'button' });
  rods.forEach((item, spot) => {
    const { job } = words[spot];
    if (!job) { item.disabled = true; return; }
    item.onclick = () => tell(job);
    paint(item, job, 200 + spot * 110);
  });
  tell(jobs.includes(lesson.paints) ? lesson.paints : jobs[0]);
  stage.mat.append(node, key);

  stage.side.append(pill('Hear it', () => say([level.rule, plain(level.show)], lesson.clips)));
  read([level.rule], lesson.clips);
  if (mine.done) setNote('You made 10 on this one.', 'good');
  setGo(mine.run ? 'Keep going' : mine.done ? 'Do it again' : 'Start', () => start(lesson));
}

// ---------- questions ----------

async function start(lesson) {
  const mine = entry(lesson.date);
  if (!mine.run) {
    const due = mine.done ? [] : dueReviews(saved.lessons, saved.level, today(), lesson.date).filter(({ date }) => index.some((other) => other.date === date));
    update(lesson.date, { run: { ...startLesson(due), started: true } });
  }
  await next(lesson);
}

async function next(lesson) {
  const level = saved.level;
  const { run } = entry(lesson.date);
  if (!run.queue.length) { finish(lesson); return; }
  const [now] = run.queue;
  let source = lesson;
  if (now.ref) {
    try { source = await getLesson(now.ref.date); } catch { source = null; }
    if (level !== saved.level || entry(lesson.date).run !== run) return;
    if (!source) { update(lesson.date, { run: { ...run, queue: run.queue.slice(1), reviews: run.reviews - 1 } }); next(lesson); return; }
  }
  const number = now.ref ? now.ref.item : now.item;
  const item = source.levels[level - 1].items[number];
  drawTrain(run, lesson.paints);
  screen({ ask: item.ask, from: now.ref ? `From before: ${source.idea}` : now.again ? 'One more time' : '', mode: item.type });

  const here = source.levels[level - 1];
  let missed = false;
  let closed = false;
  let hint = null;
  let used = false;
  const task = {
    rule: item.type === 'find' ? findHint(item, here, source.paints) : JOBS[item.target ?? item.job]?.rule,
    show: plain(here.show),
    item,
    lesson: source,
    seed: `${source.date}|${level}|${number}|${now.again ?? 0}`,
    miss(text) { missed = true; setNote(text, 'miss'); offerHelp(); },
    // Called once, when the answer is right.
    right(text = item.why ?? '', cheer = true) {
      if (closed) return;
      closed = true;
      stopClock();
      stage.side.querySelectorAll('.help, .choice').forEach((button) => button.remove());
      const back = missed ? ' This one comes back at the end.' : '';
      setNote(`${missed ? 'Got it.' : 'Yes.'} ${text}${back}`.replace(/\s+/g, ' '), 'good');
      const done = answer(run, missed);
      if (now.ref && !now.again) update(now.ref.date, reviewed(entry(now.ref.date), today(), missed));
      update(lesson.date, { run: done });
      drawTrain(done, lesson.paints);
      hush();
      if (cheer) {
        ring(ching);
        // A clean answer gets the bigger throw.
        confetti(work.querySelector('.line') ?? work, party(missed ? 9 : 27));
      }
      if (level === 1 && text) read([text], source.clips, cheer ? 650 : 0);
      setGo('Next', () => next(lesson));
      stage.go.focus({ preventScroll: true });
    },
    later() { missed = true; },
    // Each new step of a question can have its own hint. The words must not jump when the old one goes.
    stage(next) {
      hint = next;
      used = false;
      if (stage.hint.textContent) stage.hint.style.minHeight = `${stage.hint.offsetHeight}px`;
      stage.hint.textContent = '';
      stage.side.querySelector('.help')?.remove();
      if (hint) startClock(stuck); else stopClock();
    },
    help: null,
    spoken: spokenLines(item),
  };
  // One button. Hint first, and Show me once the hint is used.
  function offerHelp() {
    stopClock();
    const kind = hint && !used ? 'Hint' : task.help ? 'Show me' : '';
    const old = stage.side.querySelector('.help');
    if (closed || old?.textContent === kind) return;
    if (!kind) { old?.remove(); return; }
    const born = performance.now();
    // A double tap on Hint must not land on Show me.
    const button = pill(kind, () => { if (kind === 'Hint') giveHint(); else if (performance.now() - born > 700) { missed = true; task.help(); } }, 'quiet help');
    if (kind === 'Hint') button.insertAdjacentHTML('afterbegin', BULB);
    const focused = old && old === document.activeElement;
    if (old) old.replaceWith(button); else stage.side.prepend(button);
    if (focused) button.focus({ preventScroll: true });
  }
  function giveHint() {
    used = true;
    // Help with the answer means it comes back once without help. An example to follow does not.
    if (!['make', 'teach'].includes(item.type)) missed = true;
    setNote('');
    const lines = hint();
    stage.hint.textContent = lines.map((text) => (text === task.show ? `“${text}”` : text)).join(' ');
    read(lines, source.clips);
    offerHelp();
    // The hint takes a line, which can push the ringed word under the buttons.
    requestAnimationFrame(() => document.querySelector('.tray .now')?.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' }));
  }
  function stuck() {
    offerHelp();
    if (stage.note.textContent || !stage.side.querySelector('.help')) return;
    setNote(HINTS.stuck);
    if (level === 1) read([HINTS.stuck], source.clips);
  }
  stage.side.append(pill('Hear it', () => say(task.spoken, source.clips)));
  const picture = photo(item.photo);
  if (picture) { stage.mat.classList.add('has-photo'); stage.mat.append(picture); }
  const work = el('div', { class: 'work' });
  stage.mat.append(work);
  PLAY[item.type](task, work);
  if (!stage.keepFocus) stage.head.focus({ preventScroll: true });
  window.scrollTo({ top: 0 });
  // Level 1 hears the sentence too, because they may not read it yet.
  read(level === 1 ? task.spoken : [item.ask], source.clips);
}

const BULB = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 17.5c0-2.6-3-4-3-8a6 6 0 0 1 12 0c0 4-3 5.4-3 8zM9.8 21.5h4.4"/></svg>';

// Shows the answer, then takes it away so the learner makes it.
function showThenClear(show, clear) {
  const before = { label: stage.go.textContent, click: stage.go.onclick, off: stage.go.disabled };
  stage.side.querySelector('.help')?.setAttribute('disabled', '');
  show();
  setNote('Look at it. Then you do it.');
  setGo('My turn', () => {
    clear();
    setNote('');
    stage.side.querySelector('.help')?.removeAttribute('disabled');
    setGo(before.label, before.click, !before.off);
  });
}

function goalMarks(job, number) {
  stage.goal.replaceChildren(...Array.from({ length: number }, () => symbol(job, true)));
  stage.goal.setAttribute('role', 'img');
  const tell = (found) => stage.goal.setAttribute('aria-label', `${found} of ${number} found`);
  tell(0);
  return (found) => { [...stage.goal.children].forEach((mark, spot) => mark.classList.toggle('hollow', spot >= found)); tell(found); };
}

const an = (word) => (/^[aeiou]/i.test(word) ? 'an' : 'a');
const bare = (text) => text.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '') || text;

const PLAY = {
  find(task, work) {
    const { item } = task;
    const words = parse(item.words);
    const goal = words.filter(({ job }) => job === item.target).length;
    const mark = goalMarks(item.target, goal);
    let found = 0;
    let showing = false;
    const tried = new Set();
    const { rods, node } = line(words, { tag: 'button' });
    rods.forEach((piece, spot) => {
      const { text, job } = words[spot];
      piece.onclick = () => {
        if (showing || piece.dataset.job || found === goal) return;
        if (job !== item.target) {
          tried.add(piece);
          shake(piece);
          task.miss(`Try again. ${job && !PARTS.includes(job) && job !== 'capital' && job !== 'mark' ? `“${bare(text)}” is ${an(JOBS[job].name)} ${JOBS[job].name.toLowerCase()}. ${JOBS[job].rule}` : 'That is not the one.'}`);
          return;
        }
        found += 1;
        paint(piece, item.target);
        mark(found);
        if (found === goal) { unfade(rods); task.right(); } else ring(ting, found - 1);
        if (found < goal) setNote(`${count(goal - found, 'more', 'more')} to find.`);
      };
    });
    work.append(node);
    setGo('');
    task.help = () => showThenClear(
      () => { showing = true; rods.forEach((piece, spot) => { if (words[spot].job === item.target) paint(piece, item.target, spot * 40); else strip(piece); }); },
      () => { showing = false; found = 0; mark(0); rods.forEach(strip); setGo(''); },
    );
    task.stage(() => { fade(rods.filter((_, spot) => words[spot].job !== item.target), tried, task.seed); return [task.rule]; });
  },

  paint(task, work) {
    const { item } = task;
    const words = parse(item.words);
    const steps = paintSteps(item);
    const { rods, node } = line(words);
    let at = 0;
    const tried = new Set();
    const point = () => rods.forEach((piece, spot) => piece.classList.toggle('now', Boolean(steps[at]?.at.includes(spot))));
    const choose = (job, button) => {
      const step = steps[at];
      if (!step) return;
      if (step.job !== job) {
        tried.add(button);
        shake(button);
        task.miss(`Try again. ${JOBS[job].rule}`);
        return;
      }
      step.at.forEach((spot, order) => paint(rods[spot], job, order * 60));
      at += 1;
      point();
      tried.clear();
      unfade([...picks.children]);
      task.stage(hint);
      if (at === steps.length) { picks.querySelectorAll('button').forEach((other) => { other.disabled = true; }); task.right(); } else { ring(ting, at - 1); setNote(''); }
    };
    const picks = el('div', { class: 'picks' }, item.jobs.map((job) => {
      const button = el('button', { type: 'button', class: 'pick', onclick: () => choose(job, button) }, symbol(job), el('b', {}, JOBS[job].name), el('span', {}, JOBS[job].gloss));
      return button;
    }));
    // The right job and 1 other stay, with what each one does.
    const hint = () => {
      const wrong = [...picks.children].filter((_, spot) => item.jobs[spot] !== steps[at].job);
      shuffle(wrong, `${task.seed}${at}`).sort((a, b) => tried.has(b) - tried.has(a)).slice(0, -1).forEach((button) => { button.classList.add('dim'); button.disabled = true; });
      return item.jobs.filter((_, spot) => !picks.children[spot].disabled).map((job) => JOBS[job].rule);
    };
    work.append(node, picks);
    point();
    setGo('');
    task.stage(hint);
    task.help = () => showThenClear(
      () => { picks.inert = true; steps.forEach((step) => step.at.forEach((spot) => paint(rods[spot], step.job, spot * 40))); rods.forEach((piece) => piece.classList.remove('now')); },
      () => { picks.inert = false; at = 0; rods.forEach(strip); point(); setGo(''); },
    );
  },

  build(task, work) { builder(task, work, () => task.right()); },

  fix(task, work) {
    const { item } = task;
    const parts = fixParts(item);
    const words = item.wrong.split(' ').map((text) => ({ text }));
    const { rods, node } = line(words, { tag: 'button' });
    const tried = new Set();
    work.append(node);
    setGo('');
    task.stage(() => { fade(rods.filter((_, spot) => spot !== parts.index), tried, task.seed); return [HINTS.bright]; });
    const settle = () => {
      const fresh = rod({ text: item.right.split(' ')[parts.index] });
      node.children[parts.index].replaceWith(fresh);
      paint(fresh, item.job, 60);
      return fresh;
    };
    const pickWord = () => {
      const tries = new Set();
      const bank = el('div', { class: 'tray' }, item.choices.map((text) => {
        const piece = rod({ text }, { tag: 'button', onclick: () => {
          if (!checkFix(item, text)) { tries.add(piece); shake(piece); task.miss('Try again. Pick another word.'); return; }
          bank.remove();
          settle();
          task.right();
        } });
        return piece;
      }));
      work.append(bank);
      task.stage(() => { fade([...bank.children].filter((_, spot) => !checkFix(item, item.choices[spot])), tries, task.seed); return [HINTS.bright]; });
      setNote('That is the one. Now pick a better word.');
      bank.querySelector('button').focus({ preventScroll: true });
    };
    const typeWord = () => {
      const input = el('input', { type: 'text', value: parts.wrong, 'aria-label': 'Type the word the right way', ...PLAIN_TYPING });
      const size = () => { input.style.width = `${Math.max(input.value.length, 3) + 1.5}ch`; };
      const box = el('span', { class: 'rod typing' }, parts.lead, input, parts.tail);
      const check = () => {
        if (!checkFix(item, input.value)) {
          shake(box);
          task.miss(input.value.trim() === parts.wrong ? 'Try again. Change this word.' : 'Try again. Spell it another way.');
          input.focus();
          input.select();
          return;
        }
        const typed = input.value.trim();
        const fresh = settle();
        const text = typed.startsWith(parts.lead) && parts.lead ? typed : `${parts.lead}${typed}`;
        const whole = parts.tail && !text.endsWith(parts.tail) ? text + parts.tail : text;
        fresh.querySelectorAll('.word, .coat').forEach((part) => { part.textContent = whole; });
        task.right();
      };
      input.oninput = size;
      input.onkeydown = (event) => { if (event.key === 'Enter') { event.preventDefault(); check(); } };
      node.children[parts.index].replaceWith(box);
      size();
      task.stage(() => {
        const { line: text, start } = fixHint(item);
        if (start) { input.value = start; size(); }
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
        return [text];
      });
      setNote('That is the one. Now type it the right way.');
      setGo('Check', check);
      input.focus();
      input.select();
    };
    let open = false;
    rods.forEach((piece, spot) => {
      piece.onclick = () => {
        if (open) return;
        if (spot !== parts.index) { tried.add(piece); shake(piece); task.miss(`Try again. “${bare(words[spot].text)}” is fine.`); return; }
        open = true;
        unfade(rods);
        ring(ting, 0);
        piece.classList.add('now');
        rods.forEach((other) => { if (other !== piece) other.disabled = true; });
        if (item.choices) pickWord(); else typeWord();
      };
    });
    task.help = () => {
      const kept = [...work.childNodes];
      showThenClear(
        () => {
          const { rods: good, node: answerLine } = line(item.right.split(' ').map((text) => ({ text })));
          paint(good[parts.index], item.job, 60);
          work.replaceChildren(answerLine);
        },
        () => { work.replaceChildren(...kept); work.querySelector('input')?.focus(); },
      );
    };
  },

  recall(task, work) {
    const { item } = task;
    const words = parse(item.words);
    const { rods, node } = line(words);
    rods.forEach((piece, spot) => paint(piece, words[spot].job, spot * 50));
    work.append(node);
    // Once it is covered, hearing it would give it away.
    const quiet = () => { hush(); task.spoken = [item.ask]; };
    if (item.by === 'build') {
      setGo('Cover it', () => {
        quiet();
        work.replaceChildren();
        builder(task, work, () => task.right('You made it from memory.'));
        task.help = () => showThenClear(() => work.replaceChildren(node), () => { work.replaceChildren(); builder(task, work, () => task.right('You made it from memory.')); });
      });
      return;
    }
    const cover = (found = []) => rods.forEach((piece, spot) => {
      const hide = !found[spot];
      piece.classList.toggle('covered', hide);
      piece.toggleAttribute('aria-hidden', hide);
    });
    const units = rodsPerWord(words);
    const given = new Set();
    let good = [];
    const look = () => cover(units.map((unit) => good[unit] || given.has(unit)));
    setGo('Cover it', () => {
      quiet();
      rods.forEach(strip);
      cover();
      setNote('');
      const box = el('textarea', { rows: 2, 'aria-label': 'Write the sentence from memory', placeholder: 'Write it here', ...PLAIN_TYPING });
      const check = () => {
        if (!box.value.trim()) { box.focus(); return; }
        const { right, found, extra } = checkRecall(item, box.value);
        if (right) {
          cover(words.map(() => true));
          rods.forEach((piece, spot) => paint(piece, words[spot].job, spot * 50));
          box.remove();
          task.right('You wrote it from memory.');
          return;
        }
        good = found;
        const missing = found.filter((ok, unit) => !ok && !given.has(unit)).length;
        look();
        task.stage(hint);
        shake(box);
        rods.filter((piece) => piece.classList.contains('covered')).forEach(shake);
        task.miss(missing ? `Try again. ${count(missing, 'word')} still covered. Check spelling, capitals and marks.` : extra ? 'Try again. There is an extra word.' : 'Try again. Check spelling, capitals and marks.');
        box.focus();
      };
      const hint = () => {
        const { found } = checkRecall(item, box.value);
        const unit = found.findIndex((ok, spot) => !ok && !given.has(spot));
        box.focus();
        if (unit < 0) return [HINTS.check];
        given.add(unit);
        look();
        return [HINTS.showing];
      };
      box.onkeydown = (event) => { if (event.key === 'Enter') { event.preventDefault(); check(); } };
      work.append(box);
      setGo('Check', check);
      box.focus();
      task.help = () => showThenClear(() => { cover(words.map(() => true)); box.hidden = true; }, () => { given.clear(); good = []; cover(); box.hidden = false; box.focus(); });
      task.stage(hint);
    });
  },

  make(task, work) {
    const { item } = task;
    if (item.frame) { pickOne(task, work); return; }
    const box = el('textarea', { rows: 2, 'aria-label': 'Write your sentence', placeholder: 'Write your sentence here', maxlength: 180, autocomplete: 'off' });
    const list = el('ul', { class: 'checks' });
    const look = () => {
      const checks = makeChecks(item, box.value);
      list.replaceChildren(...checks.map(({ label, ok }) => el('li', { class: ok ? 'ok' : '' }, label, el('span', { class: 'quiet-text' }, ok ? ', done' : ', not yet'))));
      const ready = checks.every(({ ok }) => ok);
      stage.go.disabled = !ready;
      return ready;
    };
    const model = () => [HINTS.like, task.show];
    const tap = () => {
      if (!look()) return;
      if (tidy(box.value) === task.show) { shake(box); setNote('Try again. Change it so it is yours.', 'miss'); return; }
      const words = box.value.trim().split(/\s+/).map((text) => ({ text }));
      const { rods, node } = line(words, { tag: 'button' });
      stage.head.textContent = tapAsk(item);
      read([tapAsk(item)], task.lesson.clips);
      const chosen = () => rods.filter((piece) => piece.dataset.job).length;
      rods.forEach((piece, spot) => {
        piece.onclick = () => {
          if (piece.dataset.job) strip(piece);
          else {
            const other = cannotBe(words[spot].text, item.target);
            if (other) { shake(piece); setNote(`Try again. “${bare(words[spot].text)}” ${other}.`, 'miss'); return; }
            paint(piece, item.target);
          }
          setNote('');
          stage.go.disabled = chosen() < item.count;
        };
      });
      work.replaceChildren(node);
      setNote('');
      setGo('Done', () => {
        update(task.lesson.date, { sentence: rods.map((piece, spot) => [words[spot].text, piece.dataset.job ?? '']) });
        rods.forEach((piece) => { piece.classList.remove('dim'); piece.disabled = true; });
        task.right('You made that sentence yourself.');
      }, false);
      stage.side.replaceChildren(pill('Change it', () => { work.replaceChildren(box, list); stage.head.textContent = item.ask; stage.side.replaceChildren(); setNote(''); setGo('Use this sentence', tap); look(); task.stage(model); box.focus(); }, 'quiet choice'));
      task.stage(() => {
        rods.forEach((piece, spot) => { if (!piece.dataset.job && cannotBe(words[spot].text, item.target)) { piece.classList.add('dim'); piece.disabled = true; } });
        return [task.rule];
      });
      stage.head.focus({ preventScroll: true });
    };
    box.oninput = look;
    box.onkeydown = (event) => { if (event.key === 'Enter') { event.preventDefault(); tap(); } };
    work.append(box, list);
    setGo('Use this sentence', tap, false);
    look();
    task.stage(model);
  },

  teach(task, work) {
    task.stage(() => [HINTS.explain, task.show]);
    setGo('I said it', () => {
      task.stage(null);
      work.append(el('p', { class: 'answer' }, task.item.say));
      stage.head.textContent = TEACH_CHECK;
      stage.side.replaceChildren(pill('Not yet', () => { task.later(); task.right('Say this one out loud.', false); }, 'quiet choice'), pill('Hear it', () => say([task.item.say], task.lesson.clips)));
      setGo('Yes, I did', () => task.right('You taught it.'));
      read(saved.level === 1 ? [TEACH_CHECK, task.item.say] : [TEACH_CHECK], task.lesson.clips);
    });
    work.append(el('p', { class: 'aloud' }, saved.level === GRADES.length ? 'Say it to someone, or say it to yourself.' : 'Say it to a person, a pet or a toy.'));
  },
};

const PLAIN_TYPING = { autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false' };

// Written words and rods can differ when a mark has its own rod. Maps each rod to its written word.
function rodsPerWord(words) {
  let unit = -1;
  return words.map(({ text }) => { if (!/^[.,!?;:]+$/.test(text) || unit < 0) unit += 1; return unit; });
}

// ---------- pick one word for a frame ----------

function pickOne({ item, lesson, right, stage: step }, work) {
  const parts = item.frame.trim().split(/\s+/);
  const slot = el('span', { class: 'slot' });
  const row = el('div', { class: 'line' }, parts.map((part) => (part === '___' ? slot : rod(parse(part)[0]))));
  const words = item.bank.map((part) => parse(part)[0]);
  const bank = el('div', { class: 'tray' }, words.map((word) => rod(word, { tag: 'button', onclick: () => {
    const full = parts.map((part) => (part === '___' ? word : parse(part)[0]));
    const { rods, node } = line(full);
    row.replaceWith(node);
    bank.remove();
    rods.forEach((piece, spot) => paint(piece, full[spot].job, spot * 60));
    update(lesson.date, { sentence: full.map(({ text, job }) => [text, job ?? '']) });
    right('You made that sentence yourself.');
  } })));
  work.append(row, bank);
  setGo('');
  step(() => [HINTS.any]);
}

// ---------- build a sentence by tap or drag ----------

function builder(task, work, done) {
  const { item } = task;
  const goal = parse(item.words);
  const pieces = tray(item, task.seed).map((word) => ({ word, node: rod(word, { tag: 'button' }) }));
  const top = el('div', { class: 'line build', 'aria-label': 'Your sentence', role: 'group' });
  const bottom = el('div', { class: 'tray', 'aria-label': 'Words to use', role: 'group' });
  const inLine = () => [...top.querySelectorAll('.rod')].map((node) => pieces.find((piece) => piece.node === node));
  let over = false;
  let ringed = null;
  // Keeps the part that is right, and rings the word that comes after it.
  const hint = () => {
    const placed = inLine();
    const { right, keep: good } = checkBuild(item, placed.map(({ word }) => word));
    if (right) return [HINTS.check];
    if (placed.length > good) move(() => placed.slice(good).forEach(({ node }) => bottom.append(node)));
    if (!goal[good]) return [HINTS.check];
    ringed = pieces.find(({ word, node }) => word.text === goal[good].text && node.parentElement === bottom).node;
    ringed.classList.add('now');
    return [HINTS.next];
  };
  const ready = () => {
    stage.go.disabled = !top.querySelector('.rod');
    top.classList.toggle('empty', !top.querySelector('.rod'));
    if (ringed?.parentElement !== top) return;
    ringed.classList.remove('now');
    ringed = null;
    task.stage(hint);
  };
  // Moves rods to a new home and lets each one slide there.
  const move = (change) => {
    const from = new Map(pieces.map(({ node }) => [node, node.getBoundingClientRect()]));
    change();
    ready();
    if (calm()) return;
    for (const { node } of pieces) {
      const was = from.get(node);
      const is = node.getBoundingClientRect();
      if (was.left !== is.left || was.top !== is.top) node.animate([{ transform: `translate(${was.left - is.left}px, ${was.top - is.top}px)` }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
    }
  };
  const check = () => {
    if (over) return;
    const placed = inLine();
    const { right, keep: good } = checkBuild(item, placed.map(({ word }) => word));
    if (right) {
      over = true;
      bottom.remove();
      top.classList.remove('build');
      placed.forEach(({ word, node }, spot) => { node.disabled = true; paint(node, word.job, spot * 60); });
      done();
      return;
    }
    // The words that are off shake, then go back to the tray.
    const off = placed.slice(good);
    off.forEach(({ node }) => shake(node));
    over = true;
    setTimeout(() => {
      over = false;
      if (top.isConnected) move(() => off.forEach(({ node }) => { node.classList.remove('shake'); bottom.append(node); }));
    }, calm() ? 0 : 440);
    task.miss(good ? `Try again. The first ${good === 1 ? 'word is' : `${good} words are`} right.` : 'Try again. Look for the word that starts the sentence.');
  };

  for (const { node } of pieces) {
    let grab = null;
    let dragged = false;
    node.onclick = () => {
      if (dragged) { dragged = false; return; }
      if (over) return;
      hush();
      move(() => (node.parentElement === top ? bottom : top).append(node));
      node.focus({ preventScroll: true });
    };
    node.onpointerdown = (event) => {
      if (over || event.button || grab) return;
      dragged = false;
      grab = { id: event.pointerId, x: event.clientX, y: event.clientY, live: false };
      // From the first press, or a fast flick outruns the word.
      node.setPointerCapture(event.pointerId);
    };
    node.onpointermove = (event) => {
      if (!grab || event.pointerId !== grab.id) return;
      const x = event.clientX - grab.x;
      const y = event.clientY - grab.y;
      if (!grab.live) {
        if (Math.hypot(x, y) < 7) return;
        grab.live = true;
        dragged = true;
        hush();
        node.classList.add('held');
      }
      node.style.transform = `translate(${x}px, ${y}px)`;
      const spot = dropSpot(event.clientX, event.clientY);
      top.classList.toggle('over', Boolean(spot));
      top.querySelectorAll('.before, .after').forEach((other) => other.classList.remove('before', 'after'));
      if (spot?.next) spot.next.classList.add('before');
      else if (spot) [...top.querySelectorAll('.rod')].filter((other) => other !== node).at(-1)?.classList.add('after');
    };
    const drop = (event, cancelled) => {
      if (!grab || event.pointerId !== grab.id) return;
      const { live } = grab;
      grab = null;
      if (!live) return;
      const spot = cancelled ? null : dropSpot(event.clientX, event.clientY);
      const was = node.getBoundingClientRect();
      node.classList.remove('held');
      node.style.transform = '';
      top.classList.remove('over');
      top.querySelectorAll('.before, .after').forEach((other) => other.classList.remove('before', 'after'));
      if (!cancelled) move(() => { if (spot) top.insertBefore(node, spot.next); else bottom.append(node); });
      const is = node.getBoundingClientRect();
      node.getAnimations().filter((motion) => !(motion instanceof CSSTransition)).forEach((motion) => motion.cancel());
      if (!calm()) node.animate([{ transform: `translate(${was.left - is.left}px, ${was.top - is.top}px)` }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
      setTimeout(() => { dragged = false; }, 0);
    };
    node.onpointerup = (event) => drop(event, false);
    node.onpointercancel = (event) => drop(event, true);
    // Where in the line a dropped rod would go. Nothing means it goes back to the tray.
    function dropSpot(x, y) {
      const box = top.getBoundingClientRect();
      if (x < box.left - 24 || x > box.right + 24 || y < box.top - 24 || y > box.bottom + 24) return null;
      const others = [...top.querySelectorAll('.rod')].filter((other) => other !== node);
      const next = others.find((other) => {
        const spot = other.getBoundingClientRect();
        return y < spot.top || (y <= spot.bottom && x < spot.left + spot.width / 2);
      });
      return { next: next ?? null };
    }
  }

  bottom.append(...pieces.map(({ node }) => node));
  work.append(top, bottom);
  setGo('Check', check, false);
  ready();
  task.stage(hint);
  task.help = () => {
    const { rods, node } = line(goal);
    showThenClear(
      () => { bottom.hidden = true; top.replaceWith(node); rods.forEach((piece, spot) => paint(piece, goal[spot].job, spot * 50)); },
      () => { ringed?.classList.remove('now'); ringed = null; node.replaceWith(top); bottom.hidden = false; bottom.append(...pieces.map((piece) => piece.node)); setGo('Check', check, false); ready(); },
    );
  };
}

// ---------- finish ----------

function sentenceLine(sentence) {
  const words = sentence.map(([text, job]) => ({ text, job }));
  const { rods, node } = line(words);
  rods.forEach((piece, spot) => paint(piece, words[spot].job, spot * 60));
  return node;
}

function finish(lesson) {
  const level = lesson.levels[saved.level - 1];
  const mine = entry(lesson.date);
  update(lesson.date, mine.done ? { run: undefined } : { run: undefined, done: true, box: 0, asked: 0, due: addDays(today(), REVIEW_DAYS[0]) });
  screen({ ask: 'You made 10.', sub: level.rule, mode: 'finish' });
  drawTrain({ started: true, reviews: 0, clean: ORDER.length }, lesson.paints);
  if (mine.sentence) stage.mat.append(sentenceLine(mine.sentence), el('p', { class: 'mine' }, 'Your sentence is in the library now.'));
  const after = index.find(({ date }) => date > lesson.date);
  setNote(after ? `Next lesson: ${after.idea}.` : 'A new lesson comes tomorrow.');
  ring(fanfare);
  confetti(stage.mat, party(90), { big: true });
  stage.side.append(pill('Do it again', () => start(lesson)));
  setGo('See your library', () => { location.hash = '#/library'; });
  stage.head.focus({ preventScroll: true });
}

// ---------- library ----------

let strand = '';
let search = '';

function library() {
  hush();
  stage = null;
  const now = today();
  const list = el('div', { class: 'shelves' });
  const draw = () => {
    const words = search.trim().toLowerCase();
    const match = (lesson) => (!strand || lesson.strand === strand) && (!words || `${lesson.idea} ${lesson.titles.join(' ')}`.toLowerCase().includes(words));
    const row = (lesson) => {
      const mine = entry(lesson.date);
      const name = rod({ text: lesson.idea });
      if (mine.done) paint(name, lesson.paints);
      return el('li', {}, el('a', { href: `#/${lesson.date}`, class: mine.done ? 'row done' : 'row' },
        name,
        el('span', { class: 'row-title' }, lesson.titles[saved.level - 1]),
        el('span', { class: 'row-date' }, lesson.date === now ? 'Today' : shortDate(lesson.date)),
        mine.done && mine.sentence ? el('span', { class: 'row-sentence' }, sentenceLine(mine.sentence)) : null));
    };
    const shelf = (title, lessons) => (lessons.length ? el('section', {}, el('h2', {}, title), el('ul', { class: 'rows' }, lessons.map(row))) : null);
    const past = index.filter((lesson) => lesson.date <= now && match(lesson)).reverse();
    const soon = index.filter((lesson) => lesson.date > now && match(lesson));
    list.replaceChildren(...[shelf('So far', past), shelf('Coming up', soon)].filter(Boolean));
    if (!list.childElementCount) list.append(el('p', { class: 'plain' }, 'No lesson matches that. Try another word.'));
  };
  const made = index.filter(({ date }) => entry(date).done).length;
  const tools = index.length > 10 ? el('div', { class: 'tools' },
    el('input', { type: 'search', class: 'search', placeholder: 'Find a lesson', 'aria-label': 'Find a lesson', value: search, oninput: (event) => { search = event.target.value; draw(); } }),
    el('div', { class: 'strands', role: 'group', 'aria-label': 'Kind of lesson' }, [['', 'All'], ...Object.entries(STRANDS)].map(([id, label]) => el('button', { type: 'button', class: 'pill quiet', 'aria-pressed': String(strand === id), onclick: (event) => {
      strand = id;
      event.target.parentElement.querySelectorAll('button').forEach((other) => other.setAttribute('aria-pressed', String(other === event.target)));
      draw();
    } }, label)))) : null;
  view.replaceChildren(el('div', { class: 'library' },
    el('h1', {}, 'Your library'),
    el('p', { class: 'sub' }, made ? `You painted ${count(made, 'lesson')} at level ${saved.level}.` : 'Make 10 on a lesson and its rod gets painted. Your own sentence goes with it.'),
    ...[tools, list].filter(Boolean)));
  draw();
}

// ---------- the legend ----------

const signs = $('signs');
function drawSigns() {
  $('signs-open').replaceChildren(...['noun', 'verb', 'preposition'].map((job) => symbol(job)), el('span', { class: 'signs-word' }, 'Legend'));
  $('signs-open').onclick = () => { hush(); signs.showModal(); };
  // Reading a rule needs the recordings, and any lesson has them.
  const hear = async (job) => {
    const lesson = await getLesson(lessonFor(index, today()).date).catch(() => null);
    say([JOBS[job].rule], lesson?.clips);
  };
  signs.replaceChildren(
    el('div', { class: 'signs-top' }, el('h2', { id: 'signs-title' }, 'What the colors and shapes mean'), pill('Close', () => signs.close(), 'ink')),
    el('p', { class: 'sub' }, 'Tap a word to hear what it does.'),
    ...Object.entries(LEGEND).map(([group, jobs]) => el('section', {}, el('h3', {}, group), el('ul', {}, Object.entries(jobs).map(([job, text]) => {
      const example = rod({ text }, { tag: 'button', onclick: () => hear(job) });
      paint(example, job);
      return el('li', {}, example, el('p', {}, el('b', {}, JOBS[job].name), el('span', {}, JOBS[job].rule)));
    })))),
  );
  signs.onclose = hush;
  // A tap outside the panel closes it.
  signs.onclick = (event) => { if (event.target === signs) signs.close(); };
}

// ---------- sound ----------

function drawSound() {
  const button = $('sound');
  button.setAttribute('aria-pressed', String(!saved.mute));
  button.onclick = () => {
    saved.mute = !saved.mute;
    keep();
    button.setAttribute('aria-pressed', String(!saved.mute));
    if (saved.mute) hush(); else ring(ching);
  };
}

['pointerup', 'click', 'keydown'].forEach((kind) => document.addEventListener(kind, () => { awake = true; wake(); }, true));

// ---------- pages ----------

let shown = '';

function drawLevels() {
  $('levels').querySelectorAll('label').forEach((node) => node.remove());
  $('levels').append(...GRADES.map(([from, to], spot) => {
    const level = spot + 1;
    const input = el('input', { type: 'radio', name: 'level', value: level, checked: saved.level === level, onchange: () => { saved.level = level; keep(); show(true); } });
    const label = el('label', {}, input, el('span', { class: 'segment' }, el('b', {}, el('span', { class: 'level-word' }, 'Level '), level), el('span', { class: 'grade' }, `${from} `, el('span', { class: 'grade-end' }, to))));
    label.style.setProperty('--n', level);
    return label;
  }));
}

function trouble() {
  stage = null;
  view.replaceChildren(el('div', { class: 'library' }, el('h1', {}, 'The lesson did not load.'), el('p', { class: 'sub' }, 'Check the internet connection, then try again.'), pill('Try again', () => begin(), 'go')));
}

async function show(keepFocus = false) {
  // A level can be picked before the lessons arrive. It is remembered, and begin() shows it.
  if (!index.length) return;
  hush();
  stopClock();
  const route = location.hash.replace(/^#\/?/, '');
  const now = today();
  shown = now;
  const isLibrary = route === 'library';
  document.querySelectorAll('[data-nav]').forEach((link) => {
    const on = isLibrary ? link.dataset.nav === 'library' : link.dataset.nav === 'today' && (!route || route === now);
    if (on) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
  });
  document.body.dataset.page = isLibrary ? 'library' : 'lesson';
  if (isLibrary) {
    $('day').textContent = '';
    document.title = 'Library | Daily Grammar';
    library();
    if (!keepFocus) view.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
    return;
  }
  const meta = index.find(({ date }) => date === route) ?? lessonFor(index, now);
  $('day').textContent = meta.date === now || route ? longDate(meta.date) : `Newest lesson: ${longDate(meta.date)}`;
  document.title = `${meta.idea} | Daily Grammar`;
  let lesson;
  try { lesson = await getLesson(meta.date); } catch { trouble(); return; }
  if (route !== location.hash.replace(/^#\/?/, '')) return;
  buildStage();
  intro(lesson);
  if (!keepFocus) view.focus({ preventScroll: true });
  window.scrollTo({ top: 0 });
}

async function begin() {
  drawLevels();
  drawSigns();
  drawSound();
  try {
    const [list, pictures] = await Promise.all(['index.json', 'photos.json'].map((file) => fetch(file, { cache: 'no-cache' }).then((reply) => { if (!reply.ok) throw new Error(file); return reply.json(); })));
    index = list;
    photos = pictures;
  } catch { trouble(); return; }
  await show(true);
}

window.addEventListener('hashchange', () => show());
// A tab left open overnight gets the new lesson, unless someone is in the middle of one.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hush(); return; }
  if (index.length && shown !== today() && ['intro', 'finish', undefined].includes(view.firstElementChild?.dataset.mode)) begin();
});
begin();
