"""Plays real lessons in a real browser, the way a child would.

  python test/play.py                          every lesson, every level
  python test/play.py --date 2026-12-26 --level 2 --size 390x844 --shots out/
"""
import argparse, json, pathlib, re, sys
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
MARKS = re.compile(r"^[.,!?;:]+$")


def parse(train):
    out = []
    for token in train.split():
        cut = token.rfind("/")
        out.append((token, None) if cut < 1 else (token[:cut], token[cut + 1:]))
    return out


def plain(train):
    line = ""
    for text, _ in parse(train):
        line += text if not line or MARKS.match(text) else " " + text
    return line


class Player:
    def __init__(self, page, url, shots=None, tag=""):
        self.page, self.url, self.shots, self.tag, self.errors = page, url, shots, tag, []
        page.on("pageerror", lambda error: self.errors.append(f"page error: {error}"))
        page.on("console", lambda m: self.errors.append(f"console: {m.text}") if m.type == "error" else None)

    def shot(self, name):
        if self.shots:
            self.page.wait_for_timeout(650)
            self.page.screenshot(path=str(self.shots / f"{self.tag}{name}.png"))

    def fits(self, name):
        """Nothing may spill sideways, and the main button must be on screen."""
        bad = self.page.evaluate("""() => {
          const out = [];
          const wide = document.documentElement.clientWidth;
          if (document.documentElement.scrollWidth > wide) out.push(`page is ${document.documentElement.scrollWidth} wide in ${wide}`);
          document.querySelectorAll('.rod, .pill, .pick, .ask, .sub, .note, textarea, .photo').forEach((node) => {
            const box = node.getBoundingClientRect();
            if (box.width && (box.right > wide + 1 || box.left < -1)) out.push(`${node.className} spills: ${node.textContent.slice(0, 20)}`);
          });
          const go = document.querySelector('.go');
          if (go && !go.hidden) { const box = go.getBoundingClientRect(); if (box.bottom > innerHeight + 1) out.push('main button is off screen'); }
          return out; }""")
        self.errors += [f"{self.tag}{name}: {text}" for text in bad]

    def go(self, label):
        self.page.locator(".go", has_text=label).click()

    def right(self):
        self.page.locator('.note[data-mood="good"]').wait_for(timeout=4000)

    def build(self, item):
        for text, _ in parse(item["words"]):
            exact = re.compile(f"^{re.escape(text)}$")
            self.page.locator(".tray button.rod", has=self.page.locator(".word", has_text=exact)).first.click()
        self.go("Check")

    def solve(self, item, name=""):
        page, kind = self.page, item["type"]
        self.shot(f"{name}-a")
        self.fits(name)
        if kind == "find":
            for spot, (_, job) in enumerate(parse(item["words"])):
                if job == item["target"]:
                    page.locator(".line button.rod").nth(spot).click()
        elif kind == "paint":
            last = None
            for text, job in parse(item["words"]):
                grouped = job in ("subject", "predicate", "clause", "dependent") and job == last
                last = job
                if job in item["jobs"] and not grouped:
                    page.locator(".pick").nth(item["jobs"].index(job)).click()
        elif kind == "build":
            self.build(item)
        elif kind == "fix":
            wrong, right = item["wrong"].split(" "), item["right"].split(" ")
            spot = next(i for i, word in enumerate(wrong) if word != right[i])
            page.locator(".line button.rod").nth(spot).click()
            self.shot(f"{name}-b")
            self.fits(name)
            if "choices" in item:
                exact = re.compile(f"^{re.escape(right[spot])}$")
                page.locator(".tray button.rod", has=page.locator(".word", has_text=exact)).click()
            else:
                page.locator(".typing input").fill(right[spot])
                page.keyboard.press("Enter")
        elif kind == "recall":
            self.go("Cover it")
            self.shot(f"{name}-b")
            self.fits(name)
            if item.get("by") == "build":
                self.build(item)
            else:
                # A phone types curly quotes. They must count.
                page.locator("textarea").fill(plain(item["words"]).replace("'", "\u2019"))
                self.go("Check")
        elif kind == "make":
            if "frame" in item:
                page.locator(".tray button.rod").first.click()
            else:
                text = self.sentence(item)
                page.locator("textarea").fill(text)
                self.shot(f"{name}-b")
                self.go("Use this sentence")
                rods = page.locator(".line button.rod")
                done = 0
                for spot, word in enumerate(text.split()):
                    if done < item["count"] and self.fits_job(word, item["target"]):
                        rods.nth(spot).click()
                        done += 1
                self.shot(f"{name}-c")
                self.fits(name)
                self.go("That is all of them")
        elif kind == "teach":
            self.go("I said it")
            self.shot(f"{name}-b")
            self.fits(name)
            self.go("Yes, I did")
        self.right()
        self.shot(f"{name}-z")
        self.fits(name)

    @staticmethod
    def fits_job(word, target):
        bare = re.sub(r"[^\w']", "", word).lower()
        if target == "capital":
            return bool(re.match(r"\W*[A-Z]", word))
        fixed = {
            "pronoun": ["i", "you", "he", "she", "it", "we", "they", "who"],
            "verb": ["ran", "was", "had", "left"],
            "adjective": ["small", "quiet", "old"],
            "noun": ["rosa", "beaches", "beach", "leo", "house"],
        }
        small = ["a", "an", "the", "and", "but", "because", "is", "was", "were", "i", "he", "she", "it", "we", "they"]
        return bare in fixed[target] if target in fixed else bare not in small

    @staticmethod
    def sentence(item):
        ends = item.get("ends", ".")
        if item["target"] == "pronoun":
            return "Who knows if you and she ran home with Rosa today" + ends
        if item["target"] == "verb":
            return {'"': '\u201cWe had fun today,\u201d Rosa ran to say' + ends, ";": "Rosa ran home fast; the bus had left" + ends}.get(item.get("has"), "Rosa ran home fast because the bus had left early" + ends)
        if item["target"] == "clause":
            return "Because the big hike was long, Rosa ate many snacks" + ends
        if item.get("has") == ",":
            return "Rosa found a small, quiet beach, and Leo swam there" + ends
        return "Rosa kicked small quiet beaches near our old house today" + ends

    def lesson(self, lesson, level, fresh=True):
        page = self.page
        if fresh:
            page.goto(self.url)
            page.evaluate("localStorage.clear()")
        page.goto(f"{self.url}#/{lesson['date']}")
        page.reload()
        page.locator(".segment").nth(level - 1).wait_for()
        page.locator(".levels input").nth(level - 1).check(force=True)
        data = lesson["levels"][level - 1]
        page.locator("h1", has_text=data["title"]).wait_for()
        self.shot("00-intro")
        self.fits("intro")
        page.locator(".go").click()
        for number, item in enumerate(data["items"], 1):
            page.locator("h1", has_text=item["ask"]).wait_for(timeout=4000)
            try:
                self.solve(item, f"{number:02}-{item['type']}")
            except Exception as error:  # noqa: BLE001
                self.errors.append(f"{lesson['date']} level {level} question {number} ({item['type']}): {str(error).splitlines()[0]}")
                return
            full = page.locator(".train .full").count()
            if full != number:
                self.errors.append(f"{lesson['date']} level {level} question {number}: {full} units are full")
            self.go("Next")
        page.locator("h1", has_text="You made 10.").wait_for(timeout=4000)
        self.shot("11-finish")
        self.fits("finish")


def main():
    args = argparse.ArgumentParser()
    args.add_argument("--url", default="http://localhost:4173/")
    args.add_argument("--date")
    args.add_argument("--level", type=int)
    args.add_argument("--size", default="1366x768")
    args.add_argument("--shots")
    args.add_argument("--engine", default="chromium", choices=["chromium", "firefox", "webkit"])
    args.add_argument("--part", default="1/1", help="1/4 plays the first quarter, so 4 can run side by side")
    args = args.parse_args()
    wide, tall = map(int, args.size.split("x"))
    shots = pathlib.Path(args.shots) if args.shots else None
    if shots:
        shots.mkdir(parents=True, exist_ok=True)
    lessons = [json.loads(p.read_text("utf-8")) for p in sorted((ROOT / "lessons").glob("*.json")) if not args.date or p.stem == args.date]
    errors, played = [], 0
    with sync_playwright() as play:
        browser = getattr(play, args.engine).launch()
        jobs = [(lesson, level) for lesson in lessons for level in ([args.level] if args.level else [1, 2, 3, 4, 5])]
        part, parts = map(int, args.part.split("/"))
        for lesson, level in jobs[part - 1::parts]:
            context = browser.new_context(viewport={"width": wide, "height": tall}, has_touch=wide < 800, reduced_motion="no-preference" if shots else "reduce")
            player = Player(context.new_page(), args.url, shots, f"{lesson['date']}-L{level}-" if shots else "")
            player.lesson(lesson, level)
            errors += [f"[{args.size}] {text}" for text in player.errors]
            played += 1
            context.close()
        browser.close()
    print("\n".join(errors) if errors else f"Played {played} lessons at {args.size}. Every question was answered and everything fit.")
    sys.exit(bool(errors))


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
