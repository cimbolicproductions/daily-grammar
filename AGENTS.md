# Daily Grammar: how to publish a lesson

Live page: https://cimbolicproductions.github.io/daily-grammar/

The daily editor writes and publishes 1 lesson a day. This file is the whole job.

## First time only

This proves your setup. It changes nothing and publishes nothing.

1. `node -v` must say 20 or higher. There is nothing to install after that.
2. Clone the repo. It is public, so reading it needs no key: `git clone https://github.com/cimbolicproductions/daily-grammar.git`
3. If your own rules need the owner's yes before you run a repo's commands, ask the owner yourself, once, for all of them: `npm run practice`, `check` and `live`, `npm test`, plus `git pull`, `add`, `commit` and `push`, in this repo, every day.
4. Run `npm run practice`. It does every step of the daily job except writing a lesson and publishing it, and ends with READY or NOT READY. Each line that starts with FIX says what to do. Fix it and run it again until it says READY.

The most likely FIX is "You are allowed to publish". Publishing needs write access: make a deploy key for this repo and ask the owner to add it. Never put a key in the repo.

If a command cannot run on your machine, stop. Tell the owner which one and what it said. Do not publish without the checks.

## The daily job

1. Start clean: `git status` shows nothing. Then `git pull --ff-only`.
2. Find the next date. Run `npm run check`, which names it. **Always write the next missing date, never skip one.** The repo starts 1 week ahead, so a late day never leaves the page empty.
3. Find that date's idea in [CURRICULUM.md](CURRICULUM.md).
4. Read 2 lessons first: the newest one, and one that the new lesson builds on.
5. Write `lessons/YYYY-MM-DD.json` with **all 5 levels**, the teen level included. Follow "How it teaches" below. Add that 1 file. Change nothing else.
6. Run `npm run check` and `npm test`. No install is needed, only Node 20 or newer. Fix everything they list.
7. Read every question out loud as the learner: a 6 year old at level 1, a 16 year old at level 5. Use the list under "Before you publish".
8. Commit to `main` as `Lesson YYYY-MM-DD: Idea` and push.
9. Run `npm run live -- YYYY-MM-DD`. It waits while GitHub checks the lesson again, records the voice and publishes, usually under 10 minutes and never more than 15. Then it says LIVE or NOT LIVE. **You are not done until it says LIVE.**
10. Open the link it prints and do Level 5 and 1 other level yourself. Then say it is done.

If the push is refused because someone else pushed first, run `git pull --rebase`, then `npm run check` and `npm test`, and push again.

If it says NOT LIVE, the last good page is still up. Open the run it names, fix what the failed step says, and push again. If it says LIVE but some lines have no recorded voice, the device's own voice reads them. That is fine for a day. If it happens twice in a row, tell the owner.

If you missed some days, do them in order, 1 commit per day. If you cannot finish a lesson well, stop and tell the owner. A late lesson is fine. A wrong one is not.

## What a lesson is

1 idea, taught at all 5 levels, so a family can talk about the same thing. Every level has the same 10 questions in the same order. Each one makes the child produce the answer in a different way.

| # | Type | What the child does |
|---|---|---|
| 1, 2 | `find` | Taps the words that do the job |
| 3 | `paint` | Names each word's job. **Always include a job from an earlier lesson** |
| 4, 5 | `build` | Puts the words in order |
| 6, 7 | `fix` | Finds the 1 broken word and fixes it |
| 8 | `recall` | Reads it, covers it, makes it from memory |
| 9 | `make` | Writes their own sentence and paints it |
| 10 | `teach` | Explains the idea out loud |

| Level | Grades | Longest sentence | Different from the others |
|---|---|---|---|
| 1 | K and 1st | 8 words | Short words they can sound out. `fix` has 3 `choices`, `recall` has `"by": "build"`, `make` has a `frame` and a `bank` |
| 2 | 2nd and 3rd | 12 words | Types answers |
| 3 | 4th and 5th | 14 words | Types answers |
| 4 | 6th to 8th | 15 words | Types answers |
| 5 | 9th to 12th | 18 words | Types answers. Real writing: essays, applications, emails, stories |

**Level 5 is for teenagers.** Use the Level 5 column in [CURRICULUM.md](CURRICULUM.md).

- Go further than Level 4, not only longer. Teach a choice a writer makes, such as when passive voice is the better one.
- Use their life: jobs, driving, teams, music, friends, essays, applications, a book or a film. No pets that talk, no toys, no baby words.
- At least 1 `fix` is a line from something they really write. Say so in the `ask`: "This line is from a job application."
- At least 1 `build` turns 2 or 3 short sentences into 1.
- `make` asks for something true about them. Never ask for a name, an address, a school or anything private.

## How it teaches

Every lesson, at every level, every day, follows the method Alpha School describes in public: master it before moving on, bring old ideas back, keep the load light, and find the gap. The page does part of it. You do the rest.

| Idea | What the page does | What you do |
|---|---|---|
| Master it first | Fills a unit only on a clean answer. A miss comes back at the end | Test the idea in 2 different ways in each pair of questions. Never write one that can be guessed from its `ask` |
| Bring old ideas back | Brings finished questions back after 1, 3, 7, 14, 30, 60 and 120 days | Question 3 uses a job from an earlier lesson. `buildsOn` names lessons this one really uses |
| Keep the load light | Shows 1 question at a time | Teach 1 new thing at each level. No second rule and no exceptions on the same day |
| Find the gap | Shows which word was missed | Make `wrong` and `extra` the mistakes learners really make. Make `why` explain this sentence, so a miss teaches |
| Help when stuck | Offers a hint after a quiet spell or a miss. The question comes back without it | Write no hints. The page makes them from `rule` and `show`, so both must help a child who is stuck |
| Make it, do not only pick it | Takes the help away: tap, name, build, fix, memory, own words, out loud | Keep the 10 steps in order. Do not write hints or answers into an `ask` |

The first 4 ideas are Alpha School's. The 10 steps are this project's own. Do not write on the page that Alpha School made, uses or approves it.

## The file

```json
{
  "date": "2027-01-02",
  "idea": "Adverbs",
  "strand": "describing",
  "paints": "adverb",
  "buildsOn": ["2026-12-27", "2026-12-29"],
  "levels": [ { "title": "...", "rule": "...", "show": "...", "items": [ 10 questions ] }, 4 more levels ]
}
```

- `idea`: the name in the library, 26 characters at most. Never reuse one.
- `strand`: `naming`, `doing`, `describing`, `joining`, `sentences` or `marks`.
- `paints`: the job this lesson teaches. It colors the progress bar and the library.
- `buildsOn`: the dates of 1 to 3 earlier lessons it uses. This is what makes the library add up.
- `title`: 44 characters at most. `rule`: the idea in 1 to 3 short sentences a child can repeat.
- `show`: 1 example sentence with every job tagged. It is also the example a stuck child sees at questions 9 and 10, so it must show today's idea clearly.

**Tagging words.** Put a slash and the job after a word: `The/article dog/noun found/verb a/article bone./noun`. Marks stay on their word. In a lesson about marks, a mark can have its own rod: `Can/capital a duck swim ?/mark`. Leave a word plain if you are not sure of its job, or if the lesson does not need it. A plain word is always safe. A wrong tag teaches something false.

Jobs: `noun verb adjective article pronoun adverb preposition conjunction interjection subject predicate capital mark clause dependent`.

**Questions.** Every question has an `ask`. These are the rest. Things in brackets are optional.

| Type | Fields |
|---|---|
| `find` | `words`, `target` (the job to tap), `why`, [`photo`] |
| `paint` | `words`, `jobs` (2 to 4, only words with these jobs get asked), [`why`], [`photo`] |
| `build` | `words`, [`extra`: 1 or 2 words that do not belong], [`also`: other correct sentences], [`why`], [`photo`] |
| `fix` | `wrong`, `right`, `job` (what the fixed word is), `why`, [`also`: other correct words], level 1 `choices`, [`photo`] |
| `recall` | `words`, level 1 `"by": "build"`, [`photo`] |
| `make` | `target`, then level 1: `frame` with `___` and a `bank` of 3 to 5 words that all work. Others: `count` (how many to paint), `min` (words), [`use`: 1 of these words], [`ends`], [`has`: `,` `;` `:` or `"`] |
| `teach` | `say`: a short model answer |

- `wrong` and `right` have the same number of words and differ in exactly 1.
- Photos are in `site/photos.json`, each with what it shows. A sentence with a photo must be true of that photo. Do not add photos. If none fits, leave it out.

## Before you publish

The checker catches broken lessons. It cannot catch wrong grammar. You have to.

- [ ] Every tag is right in that sentence. "Paint" can be a noun or a verb.
- [ ] **`build`: try to make a second correct sentence from the same words.** If you can, add it to `also`, or the child is told they are wrong when they are right. This is the easiest mistake to make.
- [ ] **`fix`: is there another right answer?** Add it to `also`. If the child could fix a different word instead, rewrite the question.
- [ ] `find`: every word that does the job is tagged, not only the ones you had in mind.
- [ ] The `ask` says exactly what to do and never gives the answer away.
- [ ] `why` explains this sentence. It does not repeat the rule.
- [ ] Level 1 can be done by a child who reads 3 and 4 letter words.
- [ ] Level 5 sounds like something a 16 year old would write or read, and teaches more than Level 4 did.
- [ ] Every level follows "How it teaches".
- [ ] No sentence is copied from a book, a site, or an earlier lesson.

**Voice.** Plain words, short sentences, numerals (3, not three) outside the practice sentences. Warm, never cute. No emoji, no exclamation points in instructions, no long dashes, no "Great job". Write nothing about misses. The page says "Try again" by itself.

**Every `ask` is read out loud when its question opens, at all 5 levels.** Write it so it makes sense to someone who only hears it: 1 or 2 short sentences, no symbols, no brackets.

**Subjects.** Everyday things: food, animals, weather, family, games, school, trips. Use many kinds of names. No real people, brands, politics, religion, violence, scares, weight or looks.

Where English teachers disagree, teach the common school rule and keep the disputed case out of the questions.

## Never

- Change an old lesson's `date` or `idea`. Children have saved work against them. Fixing a mistake inside a lesson is fine.
- Touch `site/`, `scripts/`, `.github/` or the `voice` branch during the daily job. If the page needs a change, ask the owner first.
- Force push.
- Add tracking, ads, accounts, or anything that asks a child for information.
