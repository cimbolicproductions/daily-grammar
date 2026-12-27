// Lesson rules with no page code, so the browser, the build and the tests share them.

export const JOBS = {
  noun: { name: 'Noun', plural: 'nouns', gloss: 'names', rule: 'A noun names a person, an animal, a place or a thing.' },
  verb: { name: 'Verb', plural: 'verbs', gloss: 'does or is', rule: 'A verb tells what someone does or is.' },
  adjective: { name: 'Adjective', plural: 'adjectives', gloss: 'describes a noun', rule: 'An adjective describes a noun.' },
  article: { name: 'Article', plural: 'articles', gloss: 'points to a noun', rule: 'An article points to a noun. The articles are a, an and the.' },
  pronoun: { name: 'Pronoun', plural: 'pronouns', gloss: 'stands in for a noun', rule: 'A pronoun stands in for a noun.' },
  adverb: { name: 'Adverb', plural: 'adverbs', gloss: 'how, when or where', rule: 'An adverb tells how, when or where.' },
  preposition: { name: 'Preposition', plural: 'prepositions', gloss: 'links to a noun', rule: 'A preposition links a noun to the sentence, as in on the mat.' },
  conjunction: { name: 'Conjunction', plural: 'conjunctions', gloss: 'joins', rule: 'A conjunction joins words or sentences.' },
  interjection: { name: 'Interjection', plural: 'interjections', gloss: 'shows feeling', rule: 'An interjection shows a sudden feeling.' },
  subject: { name: 'Subject', plural: 'words in the subject', gloss: 'who or what', rule: 'The subject tells who or what the sentence is about.' },
  predicate: { name: 'Predicate', plural: 'words in the predicate', gloss: 'does or is', rule: 'The predicate tells what the subject does or is.' },
  capital: { name: 'Capital', plural: 'capitals', gloss: 'big first letter', rule: 'A capital letter starts a sentence or a special name.' },
  mark: { name: 'Mark', plural: 'marks', gloss: 'ends or splits', rule: 'A mark shows where a sentence ends or splits.' },
  clause: { name: 'Main clause', plural: 'words in the main clause', gloss: 'can stand alone', rule: 'A main clause can stand alone.' },
  dependent: { name: 'Dependent clause', plural: 'words in the dependent clause', gloss: 'cannot stand alone', rule: 'A dependent clause leans on a main clause.' },
};

// These jobs belong to a whole part of a sentence, so the part is named once, not word by word.
export const PARTS = ['subject', 'predicate', 'clause', 'dependent'];

// The legend: every job on an example word, in the order it is shown.
export const LEGEND = {
  Words: { noun: 'dog', article: 'the', adjective: 'happy', pronoun: 'she', verb: 'jumps', adverb: 'soon', preposition: 'under', conjunction: 'and', interjection: 'wow' },
  'Parts of a sentence': { subject: 'The dog', predicate: 'ran home', clause: 'We stay in', dependent: 'if it rains' },
  'Capitals and marks': { capital: 'Maya', mark: '?' },
};

export const STRANDS = {
  naming: 'Naming',
  doing: 'Doing',
  describing: 'Describing',
  joining: 'Joining',
  sentences: 'Sentences',
  marks: 'Marks',
};

export const ORDER = ['find', 'find', 'paint', 'build', 'build', 'fix', 'fix', 'recall', 'make', 'teach'];
export const REVIEWABLE = ['find', 'paint', 'build', 'fix'];
export const REVIEW_DAYS = [1, 3, 7, 14, 30, 60, 120];
export const REVIEW_LIMIT = 3;

const MARK_ONLY = /^[.,!?;:]+$/;
const HAS = { ',': 'Has a comma', ';': 'Has a semicolon', ':': 'Has a colon', '"': 'Has quotation marks' };

// "The/article dog/noun ran./verb" becomes [{ text, job }].
export function parse(train) {
  return train.trim().split(/\s+/).map((token) => {
    const cut = token.lastIndexOf('/');
    return cut < 1 ? { text: token, job: null } : { text: token.slice(0, cut), job: token.slice(cut + 1) };
  });
}

export function join(words) {
  return words.reduce((line, { text }) => (line && !MARK_ONLY.test(text) ? `${line} ${text}` : line + text), '');
}

export const plain = (train) => join(parse(train));
export const letters = (text) => (text.match(/[\p{L}\p{N}]/gu) ?? []).length || 1;

// Phones type curly quotes and double spaces. Neither is a grammar mistake.
export function tidy(text) {
  return text
    .replace(/[\u2018\u2019\u02bc]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,!?;:])/g, '$1')
    .trim();
}

export function shuffle(list, seed) {
  let state = [...String(seed)].reduce((sum, char) => (Math.imul(sum, 31) + char.charCodeAt(0)) >>> 0, 7);
  const next = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
  const mixed = [...list];
  for (let i = mixed.length - 1; i > 0; i -= 1) {
    const j = Math.floor(next() * (i + 1));
    [mixed[i], mixed[j]] = [mixed[j], mixed[i]];
  }
  return mixed;
}

// A build tray must never open already solved.
export function tray(item, seed) {
  const words = parse(item.words);
  const all = [...words, ...(item.extra ?? []).flatMap(parse)];
  for (let turn = 0; ; turn += 1) {
    const mixed = shuffle(all, `${seed}:${turn}`);
    if (turn > 20 || !checkBuild(item, mixed.slice(0, words.length)).right) return mixed;
  }
}

export function checkBuild(item, placed) {
  const answers = [plain(item.words), ...(item.also ?? [])];
  const line = join(placed);
  if (answers.includes(line)) return { right: true, keep: placed.length };
  const goal = parse(item.words);
  let keep = 0;
  while (keep < placed.length && placed[keep].text === goal[keep]?.text) keep += 1;
  return { right: false, keep };
}

export function brokenIndex(item) {
  const wrong = item.wrong.split(' ');
  const right = item.right.split(' ');
  return wrong.findIndex((word, index) => word !== right[index]);
}

// The learner fixes the word. Punctuation that was never wrong stays put around it.
export function fixParts(item) {
  const index = brokenIndex(item);
  const wrong = item.wrong.split(' ')[index];
  const right = item.right.split(' ')[index];
  const [, before = ''] = wrong.match(/^([\u201c"]+)/) ?? [];
  const [, after = ''] = wrong.match(/([.,!?;:\u201d"]+)$/) ?? [];
  const lead = before && right.startsWith(before) ? before : '';
  const tail = after && right.endsWith(after) && !/[.,!?;:\u201d"]$/.test(right.slice(0, -after.length)) ? after : '';
  return { index, lead, tail, wrong: wrong.slice(lead.length, wrong.length - tail.length), right: right.slice(lead.length, right.length - tail.length) };
}

export function checkFix(item, typed) {
  const { index, lead, tail } = fixParts(item);
  const answers = [item.right.split(' ')[index], ...(item.also ?? [])].flatMap((word) => [tidy(word), tidy(lead + word + tail)]);
  return answers.includes(tidy(typed)) || answers.includes(tidy(lead + typed + tail));
}

// Paint goes one word at a time, or one part at a time for subjects and clauses.
export function paintSteps(item) {
  const steps = [];
  parse(item.words).forEach(({ job }, index) => {
    if (!item.jobs.includes(job)) return;
    const last = steps.at(-1);
    if (last && PARTS.includes(job) && last.job === job && last.at.at(-1) === index - 1) last.at.push(index);
    else steps.push({ job, at: [index] });
  });
  return steps;
}

// Which words of a remembered sentence are right. Skipped or extra words do not spoil the rest.
export function checkRecall(item, typed) {
  const goal = tidy(plain(item.words)).split(' ');
  const said = tidy(typed).split(' ').filter(Boolean);
  const table = Array.from({ length: goal.length + 1 }, () => new Array(said.length + 1).fill(0));
  for (let i = goal.length - 1; i >= 0; i -= 1) {
    for (let j = said.length - 1; j >= 0; j -= 1) {
      table[i][j] = goal[i] === said[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const found = goal.map(() => false);
  for (let i = 0, j = 0; i < goal.length && j < said.length;) {
    if (goal[i] === said[j]) { found[i] = true; i += 1; j += 1; } else if (table[i + 1][j] >= table[i][j + 1]) i += 1; else j += 1;
  }
  return { right: found.every(Boolean) && said.length === goal.length, found, extra: said.length > goal.length };
}

export function makeChecks(item, typed) {
  const text = tidy(typed);
  const words = text ? text.split(' ') : [];
  const checks = [
    { label: 'Starts with a capital letter', ok: /^["']?\p{Lu}/u.test(text) },
    { label: `Has at least ${item.min} words`, ok: words.length >= item.min },
    { label: item.ends ? `Ends with ${item.ends}` : 'Ends with . or ? or !', ok: item.ends ? text.replace(/["']$/, '').endsWith(item.ends) : /[.?!]["']?$/.test(text) },
  ];
  if (item.use) {
    const bare = words.map((word) => word.toLowerCase().replace(/^[^\p{L}]+|[^\p{L}]+$/gu, ''));
    const list = item.use.length > 1 ? `${item.use.slice(0, -1).join(', ')} or ${item.use.at(-1)}` : item.use[0];
    checks.push({ label: `Uses ${list}`, ok: item.use.some((word) => bare.includes(word)) });
  }
  if (item.has) checks.push({ label: HAS[item.has], ok: text.split(item.has).length > (item.has === '"' ? 2 : 1) });
  return checks;
}

// Common words with one plain job. They catch a tap that cannot be right in the learner's own sentence.
// Words that can do 2 jobs, such as play or light, are left out on purpose.
const PLAIN = {
  article: 'a an the',
  conjunction: 'and but or because',
  pronoun: 'i he she it we they me him us them you',
  verb: 'is am are was were be been has have had did does went goes came ate gave got took made said told knew found brought bought ran sat wrote drove flew sang swam threw began became loved liked wanted looked played jumped walked helped asked',
  adjective: 'big small little tall happy sad tiny huge pretty beautiful funny silly scary old new angry hungry sleepy loud quiet brave',
  adverb: 'very always never often really quickly slowly loudly quietly suddenly',
  preposition: 'of at from with into',
};
const KNOWN = new Map(Object.entries(PLAIN).flatMap(([job, list]) => list.split(' ').map((word) => [word, job])));
const OWNERS = ['my', 'your', 'our', 'their', 'his', 'its'];
const SPEECH = [...Object.keys(PLAIN), 'noun', 'interjection'];

// Why this word cannot have this job, or null when it might.
export function cannotBe(word, job) {
  if (job === 'capital') return /^[^\p{L}]*\p{Lu}/u.test(word) ? null : 'starts with a small letter';
  if (!SPEECH.includes(job)) return null;
  const bare = word.toLowerCase().replace(/[^\p{L}']/gu, '');
  if (OWNERS.includes(bare)) return ['pronoun', 'adjective'].includes(job) ? null : 'shows who owns something';
  const known = KNOWN.get(bare);
  return !known || known === job ? null : `is ${/^[aeiou]/.test(known) ? 'an' : 'a'} ${known}`;
}

// ---------- hints ----------
// Hints come from the lesson itself, so nobody writes them and old lessons have them too.
export const HINTS = {
  stuck: 'Stuck? Tap Hint.',
  bright: 'It is 1 of the bright words.',
  next: 'The word with the ring comes next.',
  check: 'That looks finished. Tap Check.',
  starts: 'The letters are right. Look at how the word starts.',
  ends: 'The letters are right. Look at the end of the word.',
  begin: 'Here is how it starts. Finish the word.',
  single: 'It has only 1 letter.',
  showing: '1 more word is showing.',
  any: 'Every word here can work. Pick 1 you like.',
  like: 'Here is one like it.',
  explain: 'Use this sentence to explain it.',
};

// "Tap every noun." needs to know what a noun is. "Tap only the gerund." needs today's rule.
export function findHint({ ask, target }, { rule }, paints) {
  const plainAsk = new RegExp(`\\btap (the|every|both) ${JOBS[target].name}s?(\\.| of )`, 'i').test(ask);
  return target !== paints || plainAsk ? JOBS[target].rule : rule;
}

// How many wrong words fade. At least 1 always stays, so a hint is never the answer.
export const fadeCount = (wrong) => wrong - Math.max(1, Math.round(wrong / 3));

export function fixHint(item) {
  const { wrong, right } = fixParts(item);
  const flat = (text) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  if (wrong.toLowerCase() === right.toLowerCase()) return { line: HINTS.starts };
  if (flat(wrong) === flat(right)) return { line: HINTS.ends };
  if (right.length === 1) return { line: HINTS.single };
  let start = right.slice(0, Math.ceil(right.length / 2));
  // The start of "their" is "the", and "the" can be right too.
  while (start.length > 1 && checkFix(item, start)) start = start.slice(0, -1);
  return { line: HINTS.begin, start };
}

// Dates are calendar days where the child is.
export const dayKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
export const toDate = (key) => new Date(`${key}T12:00:00`);
export function addDays(key, days) {
  const date = toDate(key);
  date.setDate(date.getDate() + days);
  return dayKey(date);
}

// If nobody published for today, the newest lesson that is due stays up.
export const lessonFor = (index, today) => index.findLast((lesson) => lesson.date <= today) ?? index[0];

export function startLesson(reviews = []) {
  return { queue: [...reviews.map((ref) => ({ ref })), ...ORDER.map((_, item) => ({ item }))], reviews: reviews.length, clean: 0 };
}

export const total = (run) => run.reviews + ORDER.length;

// A right answer without a miss fills a unit. A miss goes to the back of the line.
export function answer(run, missed) {
  const [now, ...rest] = run.queue;
  return missed
    ? { ...run, queue: [...rest, { ...now, again: (now.again ?? 0) + 1 }] }
    : { ...run, queue: rest, clean: run.clean + 1 };
}

export function dueReviews(lessons, level, today, skip) {
  return Object.entries(lessons)
    .filter(([key, saved]) => key.endsWith(`|${level}`) && saved.done && saved.due <= today && !key.startsWith(`${skip}|`))
    .sort(([, a], [, b]) => (a.due < b.due ? -1 : 1))
    .slice(0, REVIEW_LIMIT)
    // A different question each time, so the sentence itself is not what gets memorized.
    .map(([key, saved]) => {
      const pool = ORDER.flatMap((type, item) => (REVIEWABLE.includes(type) ? [item] : []));
      return { date: key.split('|')[0], item: pool[(pool.length - 1 - (saved.asked ?? 0) * 2 + pool.length * 9) % pool.length] };
    });
}

export function reviewed(saved, today, missed) {
  const box = missed ? 0 : Math.min((saved.box ?? 0) + 1, REVIEW_DAYS.length - 1);
  return { ...saved, box, asked: (saved.asked ?? 0) + 1, due: addDays(today, REVIEW_DAYS[box]) };
}

// Names the recorded clip for a line of text. The build and the page must agree on it.
export function clipName(text) {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (const char of text) {
    const code = char.codePointAt(0);
    a = Math.imul(a ^ code, 2654435761);
    b = Math.imul(b ^ code, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (b >>> 0).toString(16).padStart(8, '0') + (a >>> 0).toString(16).padStart(8, '0');
}

// What gets read out loud, in order, when a question appears.
export function spokenLines(item) {
  if (item.type === 'find' || item.type === 'paint' || item.type === 'recall') return [item.ask, plain(item.words)];
  if (item.type === 'fix') return [item.ask, item.wrong];
  return [item.ask];
}

// The second half of a question has its own directions.
export const TEACH_CHECK = 'Did you say something like this?';
export function tapAsk({ target, count }) {
  if (target === 'capital') return 'Tap every word that starts with a capital letter.';
  return `Now tap the ${count === 1 && !PARTS.includes(target) ? JOBS[target].name.toLowerCase() : JOBS[target].plural} in your sentence.`;
}

export function allSpoken(level, number) {
  const lines = [level.rule, plain(level.show), ...Object.values(JOBS).map(({ rule }) => rule), ...Object.values(HINTS)];
  for (const item of level.items) {
    lines.push(...spokenLines(item));
    if (item.type === 'teach') lines.push(TEACH_CHECK, item.say);
    if (item.type === 'make' && !item.frame) lines.push(tapAsk(item));
    if (number === 1 && item.why) lines.push(item.why);
  }
  return lines;
}
