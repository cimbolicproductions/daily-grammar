# Daily Grammar: how to publish a lesson

Live page: https://cimbolicproductions.github.io/daily-grammar/

The daily editor writes and publishes 1 lesson a day. This file is the whole job.

## The daily job

1. Pull `main`.
2. Find the next date. Run `npm run check`, or take the newest file in `lessons/` and add 1 day. **Always write the next missing date, never skip one.** The repo starts 1 week ahead, so a late day never leaves the page empty.
3. Find that date's idea in [CURRICULUM.md](CURRICULUM.md).
4. Read 2 lessons first: the newest one, and one that the new lesson builds on.
5. Write `lessons/YYYY-MM-DD.json`. Add that 1 file. Change nothing else.
6. Run `npm run check` and `npm test`. No install is needed, only Node 20 or newer. Fix everything they list.
7. Read every question out loud as the child. Use the list under "Before you publish".
8. Commit to `main` as `Lesson YYYY-MM-DD: Idea` and push.
9. Wait for the **Publish** run on the Actions tab to turn green. It checks the lesson again, records the voice, and publishes. Usually under 10 minutes.
10. Open `https://cimbolicproductions.github.io/daily-grammar/#/YYYY-MM-DD` and do 1 level yourself. Then say it is done.

If the run is red, the last good page is still up. Open the failed step, fix what it names, and push again. If the run is green but shows a **Voice** warning, the lesson is live and the device's own voice reads the lines that have no recording. That is fine for a day. If it happens twice in a row, tell the owner.

## What a lesson is

1 idea, taught at all 4 levels, so a family can talk about the same thing. Every level has the same 10 questions in the same order. Each one makes the child produce the answer in a different way.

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

## The file

```json
{
  "date": "2027-01-02",
  "idea": "Adverbs",
  "strand": "describing",
  "paints": "adverb",
  "buildsOn": ["2026-12-27", "2026-12-29"],
  "levels": [ { "title": "...", "rule": "...", "show": "...", "items": [ 10 questions ] }, 3 more levels ]
}
```

- `idea`: the name in the library, 26 characters at most. Never reuse one.
- `strand`: `naming`, `doing`, `describing`, `joining`, `sentences` or `marks`.
- `paints`: the job this lesson teaches. It colors the progress bar and the library.
- `buildsOn`: the dates of 1 to 3 earlier lessons it uses. This is what makes the library add up.
- `title`: 44 characters at most. `rule`: the idea in 1 to 3 short sentences a child can repeat.
- `show`: 1 example sentence with every job tagged.

**Tagging words.** Put a slash and the job after a word: `The/article dog/noun ran/verb home./noun`. Marks stay on their word. In a lesson about marks, a mark can have its own rod: `Can/capital a duck swim ?/mark`. Leave a word plain if you are not sure of its job, or if the lesson does not need it. A plain word is always safe. A wrong tag teaches something false.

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
- [ ] No sentence is copied from a book, a site, or an earlier lesson.

**Voice.** Plain words, short sentences, numerals (3, not three) outside the practice sentences. Warm, never cute. No emoji, no exclamation points in instructions, no long dashes, no "Great job". Call a miss nothing at all. The page says "Not yet".

**Subjects.** Everyday things: food, animals, weather, family, games, school, trips. Use many kinds of names. No real people, brands, politics, religion, violence, scares, weight or looks.

Where English teachers disagree, teach the common school rule and keep the disputed case out of the questions.

## Never

- Change an old lesson's `date` or `idea`. Children have saved work against them. Fixing a mistake inside a lesson is fine.
- Touch `site/`, `scripts/`, `.github/` or the `voice` branch during the daily job. If the page needs a change, ask the owner first.
- Force push.
- Add tracking, ads, accounts, or anything that asks a child for information.
