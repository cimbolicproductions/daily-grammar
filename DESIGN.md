# Design

**Idea:** every word is a wooden rod. Learning what a word does paints it.

A sentence is a train of bare rods. When the learner finds a word's job, the rod takes that job's color and its symbol lands on top. The colors and shapes are the grammar symbols Montessori families already use. The rods come from the Homeschool Tools hub, which draws every tool as a counting rod.

**One job:** a child learns one grammar idea today and can make it again without help. Anything that does not serve that is left out.

**Scene:** a tablet or laptop on a kitchen table in daylight, often with 2 children at different levels. The page is light. Everything can be done with one finger.

## The lesson

One idea a day, the same idea at all 5 levels, so a family can talk about one thing. Level 5 is for teenagers. It looks and works the same. Only the sentences and the tone grow up.

A lesson is 10 units long, like the hub's "make 10". A unit fills only when the answer was right without a miss or a hint. Anything missed comes back at the end, so every finished lesson is mastered.

| Units | Step | Medium |
|---|---|---|
| 1, 2 | Find it in a sentence | tap |
| 3 | Name each word's job, old jobs included | tap a symbol |
| 4, 5 | Build a sentence | drag or tap |
| 6, 7 | Fix a broken sentence | type (level 1 picks) |
| 8 | Cover it and write it from memory | type (level 1 builds) |
| 9 | Make your own sentence, then paint it | type (level 1 picks) |
| 10 | Teach it out loud | speak |

Before a new lesson, up to 3 questions come back from earlier lessons when they are due.

In the library, a lesson's row is bare wood until it is mastered. Then it shows the sentence the child wrote, painted. The library becomes their own book.

## Color

| Role | Value |
|---|---|
| Table (page) | `#e8f0f5` |
| Mat (work area) | `#c5d9e6` |
| Ink / soft ink | `#182430` / `#3c4f5d` |
| Bare wood / wood edge | `#f4d7a1` / `#a9793a` |

| Job | Color | Symbol |
|---|---|---|
| Noun | `#1c1c20` | large triangle |
| Verb | `#cf2626` | large circle |
| Adjective | `#1f3f9e` | medium triangle |
| Article | `#7cc7ee` | small triangle |
| Pronoun | `#5a2ca0` | tall triangle |
| Adverb | `#ff8b2b` | small circle |
| Preposition | `#0b5f3e` | crescent |
| Conjunction | `#ff9ec4` | bar |
| Interjection | `#ffd02e` | keyhole |
| Subject | `#1c1c20` | large circle |
| Predicate | `#cf2626` | ring |
| Capital | white | A |
| Mark | white | semicolon |
| Main clause | `#1c1c20` | upright bar, it stands alone |
| Dependent clause | `#8fd06a` | leaning bar, it leans |

**The legend** is 1 tap away on every screen, from 3 small symbols in the header. It paints all 15 jobs on example words, in 3 groups, and a tapped word reads its rule out loud. It covers the question but never changes it. It never says what a word in the question is.

Purple, orange, green and yellow are the hub's own rods. A color always comes with its symbol, so nobody needs to see color to do a lesson. These colors mean jobs. Never use them for decoration, status or buttons.

## Shape

- **Rods are words.** 6px corners, notches along the bottom edge, 1 per letter. Only words look like this. The level picker and the progress train borrow the notches because they are lengths too.
- **Pills are controls.** Fully round, ink or white. A learner never wonders which things are words and which are buttons.
- The mat is a full width band, not a card. There are no cards.

## Fixed places

- The main button is always bottom right, and it holds its spot while hidden, so nothing slides under a finger.
- Feedback has its own line beside it. On phones that line keeps 2 rows open, so words do not jump.
- The level picker never leaves the screen.
- With no photo, the words get bigger. They are the picture.

## Type

Nunito only, self hosted. 900 for the idea and the words on rods, 650 for sentences around them. Nothing under 15px.

## Motion

- Painting a rod is the main moment: color wipes across in 260ms and the symbol drops in.
- **A right answer throws confetti.** The pieces are the grammar symbols in their own colors, never generic paper. 27 for a clean answer, 9 after a miss, 90 from the whole mat at "You made 10." It falls behind the feedback and the buttons, never takes a tap, and is gone in 2 seconds.
- Rods slide from tray to line in 220ms, by tap or by drag.
- **A miss shakes the word that is off**, side to side for 420ms. In a build, the wrong words shake, then slide back to the tray.
- Buttons press in to 97%.
- With reduced motion, colors change and nothing moves. There is no confetti, and a miss gets a ring in place of a shake. The bell still rings.

## Help

1 button, in 1 place: **Hint** first, then **Show me**.

- Hint appears after 20 quiet seconds, after 45 busy ones, or right after a miss. No clock is ever shown, and nothing appears in the middle of a tap.
- A hint makes the question smaller. It never answers it. Wrong words fade, but 1 always stays. In a build, the next word gets a ring. In a fix, the word starts itself. From memory, 1 word is uncovered. For writing and teaching, it gives the example from the lesson.
- Hints come from the lesson file, so nobody writes them and old lessons have them too.
- An answer with a hint still rings. The question comes back once at the end, without the hint. The example for questions 9 and 10 costs nothing.
- Show me shows the whole answer, then clears it so the learner does it.

## Sound

- **Right rings.** 1 small bell for each right word in a question, a little higher each time, 2 when the question is done, 4 at "You made 10." The page makes the bell itself, so there is no file to load.
- **A miss is silent.** No buzz, no spoken "Try again".
- **Directions read themselves** when each question opens, at every level. Level 1 also hears the sentence and the reason, because those children may not read yet. The first screen waits for a tap, because browsers block sound before one.
- The speaker at the top turns off the bell and the reading, and remembers. "Hear it" always works.

## Words on the page

Short sentences a 2nd grader can read. Buttons say what they do. A miss is "Try again", never "Wrong", and then says something useful. Every answer explains why.

## Left out on purpose

Accounts, points, streaks, visible timers, badges, mascots, sounds for a miss, ads, locked lessons, a settings page, emoji, stock illustration, drop shadows, labels above headings.
