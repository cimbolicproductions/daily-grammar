# Daily Grammar

One free grammar lesson a day at 5 levels, kindergarten to 12th grade. Level 5 is for teenagers.

**Use it:** https://cimbolicproductions.github.io/daily-grammar/

Every word is a wooden rod. When a child finds out what a word does, the rod gets painted with that job's color and symbol. Each lesson makes them use 1 idea 10 ways: find it, name it, build it, fix it, write it from memory, make their own, and teach it out loud. A unit fills only when the answer was right without a miss. Anything missed comes back at the end.

Directions read themselves out loud. A right answer rings a small bell and throws confetti made of the grammar symbols. A miss shakes the word, says "Try again" and makes no sound. The speaker at the top turns the sound off.

The legend at the top shows what every color and shape means. If a child is stuck, a Hint button appears. It makes the question smaller without giving the answer, and that question comes back once at the end without the hint.

Finished lessons go into the library with the sentence the child wrote. Questions from old lessons come back after 1, 3, 7, 14, 30, 60 and 120 days.

No account, ads or tracking. Work is saved in the browser on that device only.

## Run it

Needs Node 20 or newer. There is nothing to install.

```
npm run dev      # http://localhost:4173
npm run check    # checks every lesson
npm test         # checks the lesson rules
npm run practice # does the whole daily job except writing and publishing
npm run live -- 2027-01-02   # proves that day's lesson is on the live page
```

With the site running and Python Playwright installed, `python test/play.py` plays every lesson in a real browser and `python test/paths.py` checks misses, dragging, reviews and the library.

## How it is put together

| Path | What it is |
|---|---|
| `lessons/` | 1 JSON file a day. The only thing that changes daily |
| `AGENTS.md` | How to write and publish a lesson |
| `CURRICULUM.md` | The order of ideas |
| `DESIGN.md` | The look and why |
| `site/engine.js` | The lesson rules, shared by the page, the checker and the tests |
| `site/app.js`, `styles.css`, `speech.js`, `cheer.js` | The page, its voice, and its bell and confetti |
| `scripts/check.mjs` | Stops a bad lesson from being published |
| `scripts/practice.mjs` | Proves a new editor's setup without publishing |
| `scripts/live.mjs` | Waits for a publish, then proves the lesson is live |
| `scripts/render-voice.py` | Records lines in the Kokoro Heart voice |
| `voice` branch | The recordings, kept apart so `main` stays small |

A push to `main` runs `.github/workflows/publish.yml`: check, record new lines, build, publish to GitHub Pages. If a check fails, the last good page stays up. If a recording fails, the page uses the device's own voice.

**Size:** recordings add about 1.3 MB a day. GitHub Pages allows about 1 GB, so in about 2 years the oldest ones should be dropped or moved.

**Undo a bad lesson:** `git revert` its commit and push.

## Credits

Grammar colors and symbols follow the Montessori tradition. Voice: [Kokoro 82M](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX), Apache 2.0. Font: Nunito, SIL Open Font License. Photo credits are on the [credits page](https://cimbolicproductions.github.io/daily-grammar/credits.html).

Part of [Homeschool Tools](https://cimbolicproductions.github.io/homeschool-tools/).
