"""Checks what happens when things go wrong or out of order. Run the site first: npm run dev"""
import json, pathlib, re, sys
from playwright.sync_api import sync_playwright
from play import Player, ROOT, parse

URL = "http://localhost:4173/"
LESSON = json.loads((ROOT / "lessons/2026-12-26.json").read_text("utf-8"))
SHOTS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
errors = []


def check(ok, text):
    print(("ok    " if ok else "FAIL  ") + text)
    if not ok:
        errors.append(text)


def open_at(browser, day="2026-12-26", size=(1366, 768), saved=None, **options):
    context = browser.new_context(viewport={"width": size[0], "height": size[1]}, **options)
    context.clock.install(time=f"{day}T09:00:00")
    page = context.new_page()
    player = Player(page, URL)
    page.goto(URL)
    if saved is not None:
        page.evaluate("saved => localStorage.setItem('daily-grammar', JSON.stringify(saved))", saved)
        page.reload()
    page.locator("h1").first.wait_for()
    return page, player


def snap(page, name):
    if SHOTS:
        SHOTS.mkdir(exist_ok=True, parents=True)
        page.clock.run_for(900)
        page.wait_for_timeout(500)
        page.screenshot(path=str(SHOTS / f"{name}.png"))


def rod(page, text, where=".line"):
    return page.locator(f"{where} button.rod", has=page.locator(".word", has_text=re.compile(f"^{re.escape(text)}$"))).first


def misses(browser):
    page, player = open_at(browser, saved={"level": 2, "lessons": {}})
    items = LESSON["levels"][1]["items"]
    page.locator(".go").click()
    rod(page, "put").click()
    note = page.locator(".note")
    check("“put” is a verb" in note.text_content(), "a wrong tap says what that word is")
    snap(page, "miss-find")
    page.get_by_role("button", name="Show me").click()
    check(page.locator(".line .rod[data-job]").count() == 3, "show me paints the answer")
    page.locator(".go", has_text="My turn").click()
    check(page.locator(".line .rod[data-job]").count() == 0, "then it clears, so the learner does it")
    for word in ("baker", "cake", "table."):
        rod(page, word).click()
    check("comes back at the end" in note.text_content(), "a missed question says it comes back")
    check(page.locator(".train .full").count() == 0, "a missed question does not fill a unit")
    page.locator(".go", has_text="Next").click()
    page.locator("h1", has_text=items[1]["ask"]).wait_for()
    for word in ("Max", "Texas."):
        rod(page, word).click()
    page.locator(".go", has_text="Next").click()
    page.locator(".pick").nth(1).click()
    check("A verb tells" in note.text_content(), "a wrong symbol explains itself")
    page.locator(".pick").nth(0).click(); page.locator(".pick").nth(1).click(); page.locator(".pick").nth(0).click()
    page.locator(".go", has_text="Next").click()
    # build: wrong order keeps the right start
    for word in ("Our", "dog", "hid"):
        rod(page, word, ".tray").click()
    page.locator(".go", has_text="Check").click()
    check(page.locator(".build .rod.shake").count() == 1, "a build miss shakes only the word that is off")
    page.clock.run_for(600)
    page.wait_for_function("document.querySelectorAll('.build .rod').length === 2", timeout=3000)
    check(page.locator(".build .rod").count() == 2, "a build miss keeps the 2 right words")
    snap(page, "miss-build")
    page.get_by_role("button", name="Show me").click()
    check(page.locator(".line .rod[data-job]").count() == 5, "show me builds the sentence")
    page.locator(".go", has_text="My turn").click()
    check(page.locator(".tray .rod").count() == 7, "then every word is back in the tray")
    player.build(items[3]); player.right()
    page.locator(".go", has_text="Next").click()
    player.build(items[4]); player.right()
    page.locator(".go", has_text="Next").click()
    rod(page, "met").click()
    check("“met” is fine" in note.text_content(), "tapping a good word in a fix says it is fine")
    rod(page, "maria").click()
    page.locator(".typing input").press("Enter")
    check("Change this word" in note.text_content(), "typing the same mistake is not accepted")
    page.locator(".typing input").fill("Marie"); page.keyboard.press("Enter")
    page.get_by_role("button", name="Show me").click()
    check(page.locator(".line .rod[data-job]").text_content().startswith("Maria"), "show me shows the fixed word")
    page.locator(".go", has_text="My turn").click()
    page.locator(".typing input").fill("Maria"); page.keyboard.press("Enter"); player.right()
    page.keyboard.press("Enter")
    page.locator("h1", has_text=items[6]["ask"]).wait_for()
    # leave in the middle, change level, come back
    page.locator(".levels input").nth(2).check(force=True)
    page.locator("h1", has_text=LESSON["levels"][2]["title"]).wait_for()
    check(page.locator(".go").text_content() == "Start", "another level starts fresh")
    page.locator(".levels input").nth(1).check(force=True)
    page.locator(".go", has_text="Keep going").click()
    check(page.locator(".train .full").count() == 2, "coming back keeps the filled units")
    page.reload()
    page.locator(".go", has_text="Keep going").click()
    player.solve(items[6]); page.locator(".go", has_text="Next").click()
    page.locator(".go", has_text="Cover it").click()
    page.locator("textarea").fill("Sam saw a frog in ohio"); page.locator(".go", has_text="Check").click()
    check(page.locator(".rod.covered").count() == 1 and "1 word" in note.text_content(), "a memory miss uncovers only the right words")
    snap(page, "miss-recall")
    page.locator("textarea").fill("Sam saw a frog in Ohio."); page.keyboard.press("Enter"); player.right()
    page.locator(".go", has_text="Next").click()
    page.locator("textarea").fill("My aunt Rosa found the cat."); page.keyboard.press("Enter")
    rod(page, "found").click()
    check("is a verb" in note.text_content(), "a verb is not accepted as a noun in their own sentence")
    check(page.locator(".go").is_disabled(), "the button waits for enough nouns")
    for word in ("aunt", "Rosa", "cat."):
        rod(page, word).click()
    page.locator(".go", has_text="That is all").click(); player.right()
    page.locator(".go", has_text="Next").click()
    page.locator(".go", has_text="I said it").click()
    page.get_by_role("button", name="Not yet").click()
    page.locator(".go", has_text="Next").click()
    again = [0, 2, 3, 5, 7, 9]
    for number in again:
        page.locator("h1", has_text=items[number]["ask"]).wait_for()
        check(page.locator(".from").text_content() == "One more time", f"question {number + 1} came back")
        player.solve(items[number]); page.locator(".go", has_text="Next").click()
    page.locator("h1", has_text="You made 10.").wait_for()
    check(page.locator(".train .full").count() == 10, "the train is full only after every miss is fixed")
    check(page.locator(".mat .rod[data-job]").count() == 3, "their own sentence is on the finish screen")
    page.locator(".go", has_text="See your library").click()
    page.locator("h1", has_text="Your library").wait_for()
    check(page.locator(".row.done").count() == 1 and page.locator(".row-sentence .rod").count() == 6, "the library row is painted, with their sentence")
    snap(page, "library")
    errors.extend(player.errors)


def reviews(browser):
    done = {f"2026-12-{day}|1": {"done": True, "box": 0, "asked": 0, "due": f"2026-12-{day + 1}"} for day in (26, 27)}
    page, player = open_at(browser, "2026-12-29", saved={"level": 1, "lessons": done})
    page.locator(".go").click()
    page.locator(".from").wait_for()
    check(page.locator(".from").text_content() == "From before: Nouns", "an old lesson comes back first")
    check(page.locator(".train span").count() == 12, "the train grows by the 2 old questions")
    snap(page, "review")
    player.solve(LESSON["levels"][0]["items"][6]); page.locator(".go", has_text="Next").click()
    check(page.locator(".from").text_content() == "From before: Verbs", "then the next one")
    saved = page.evaluate("JSON.parse(localStorage.getItem('daily-grammar'))")
    check(saved["lessons"]["2026-12-26|1"]["due"] == "2027-01-01", "a right review waits 3 days")
    errors.extend(player.errors)


def days(browser):
    page, player = open_at(browser, "2027-03-05")
    check("Newest lesson" in page.locator("#day").text_content(), "a missed day says it is the newest lesson, not today's")
    check(page.locator("h1").text_content() == "Pronouns stand in for nouns", "and the newest lesson stays up")
    errors.extend(player.errors)
    page, player = open_at(browser, "2026-12-26")
    page.evaluate("Object.defineProperty(document, 'hidden', { value: false, configurable: true })")
    page.clock.set_system_time("2026-12-27T07:00:00")
    page.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    page.locator("h1", has_text="Verbs tell what you do").wait_for(timeout=4000)
    check(True, "a tab left open overnight gets the new lesson")
    page.goto(URL + "#/2026-12-30")
    page.locator("h1", has_text="Start big and end with a mark").wait_for(timeout=4000)
    check(True, "a coming lesson can be opened early")
    page.goto(URL + "#/nonsense")
    page.locator("h1", has_text="Verbs tell what you do").wait_for(timeout=4000)
    check(True, "a bad link opens today's lesson")
    errors.extend(player.errors)


def trouble(browser):
    context = browser.new_context()
    page = context.new_page()
    page.route("**/index.json", lambda route: route.abort())
    page.goto(URL)
    page.locator("h1", has_text="The lesson did not load.").wait_for(timeout=4000)
    page.unroute("**/index.json")
    page.get_by_role("button", name="Try again").click()
    page.locator(".go", has_text="Start").wait_for(timeout=4000)
    check(True, "a failed load can be tried again")

    early = browser.new_context().new_page()
    errors = []
    early.on("pageerror", lambda error: errors.append(str(error)))
    early.route("**/index.json", lambda route: (early.wait_for_timeout(700), route.continue_()))
    early.goto(URL, wait_until="commit")
    early.locator(".segment").nth(2).wait_for()
    early.locator(".levels input").nth(2).check(force=True)
    early.locator(".go", has_text="Start").wait_for(timeout=6000)
    check(not errors and early.locator(".levels input").nth(2).is_checked(), "a level picked before the lessons load is kept")
    page.evaluate("localStorage.setItem('daily-grammar', '{broken')")
    page.reload()
    page.locator(".go", has_text="Start").wait_for(timeout=4000)
    check(True, "broken saved work does not break the page")


def drag(browser):
    for touch in (False, True):
        page, player = open_at(browser, size=(390, 844) if touch else (1366, 768), saved={"level": 2, "lessons": {"2026-12-26|2": {"run": {"queue": [{"item": 3}], "reviews": 0, "clean": 9, "started": True}}}}, has_touch=touch, is_mobile=touch)
        page.locator(".go", has_text="Keep going").click()
        page.wait_for_timeout(100)
        cdp = page.context.new_cdp_session(page)

        def pull(word, x, y, where=".tray"):
            box = rod(page, word, where).bounding_box()
            a, b = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
            if touch:
                cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": a, "y": b}]})
                for step in range(1, 9):
                    cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": a + (x - a) * step / 8, "y": b + (y - b) * step / 8}]})
                cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
            else:
                page.mouse.move(a, b); page.mouse.down(); page.mouse.move(x, y, steps=8); page.mouse.up()
            page.wait_for_timeout(300)

        line = lambda: page.locator(".build").bounding_box()
        words = lambda: page.locator(".build .rod .word").all_text_contents()
        kind = "touch" if touch else "mouse"
        pull("dog", line()["x"] + 100, line()["y"] + 40)
        check(words() == ["dog"], f"{kind}: a word drags into the line")
        pull("Our", line()["x"] + 4, line()["y"] + 50)
        check(words() == ["Our", "dog"], f"{kind}: a word drops in front of another ({words()})")
        pull("dog", line()["x"] + 40, line()["y"] + line()["height"] + 110, ".build")
        check(words() == ["Our"], f"{kind}: a word drags back out")
        rod(page, "dog", ".tray").click()
        check(words() == ["Our", "dog"], f"{kind}: tapping still works after a drag")
        errors.extend(player.errors)


def keyboard(browser):
    page, player = open_at(browser, saved={"level": 2, "lessons": {}})
    page.keyboard.press("Tab")
    check(page.evaluate("document.activeElement.className") == "skip", "Tab starts at the skip link")
    page.locator(".levels input").nth(1).focus()
    page.keyboard.press("ArrowRight")
    page.locator("h1", has_text=LESSON["levels"][2]["title"]).wait_for()
    check(page.evaluate("document.activeElement.value") == "3", "arrow keys change the level and keep focus")
    page.locator(".go").focus(); page.keyboard.press("Enter")
    page.keyboard.press("Tab")
    names = []
    for _ in range(8):
        names.append(page.evaluate("document.activeElement.textContent.slice(0, 12)"))
        page.keyboard.press("Tab")
    check(any(name.startswith("The") for name in names), f"words can be reached with Tab ({names[0]})")
    quiet = page.evaluate("[...document.querySelectorAll('button, input, textarea, a')].filter(n => n.checkVisibility({ visibilityProperty: true }) && !n.textContent.trim() && !n.getAttribute('aria-label') && !n.labels?.length).length")
    check(quiet == 0, "every control has a name")
    errors.extend(player.errors)


LISTEN = """
  window.rings = 0; window.heard = []; window.shakes = [];
  const start = OscillatorNode.prototype.start; OscillatorNode.prototype.start = function (at) { window.rings += 1; return start.call(this, at); };
  HTMLMediaElement.prototype.play = function () { window.heard.push(this.src.split('/').pop()); return new Promise(() => {}); };
  speechSynthesis.speak = (line) => { window.heard.push(line.text); };
  addEventListener('animationstart', (event) => { if (event.animationName === 'shake') window.shakes.push(event.target.className); }, true);
"""


def cheer(browser):
    """A right answer rings and throws confetti. A miss shakes and is silent. Directions read themselves."""
    for level in (2, 5):
        page, player = open_at(browser, saved={"level": level, "lessons": {}})
        page.add_init_script(LISTEN)
        page.reload()
        items = LESSON["levels"][level - 1]["items"]
        page.locator(".go", has_text="Start").wait_for()
        check(page.evaluate("heard.length + rings") == 0, f"level {level}: nothing plays before the first tap")
        page.locator(".go", has_text="Start").click()
        page.locator("h1", has_text=items[0]["ask"]).wait_for()
        name = page.evaluate("async text => (await import('./engine.js')).clipName(text)", items[0]["ask"])
        check(page.evaluate("heard") in ([name + ".mp3"], [items[0]["ask"]]), f"level {level}: the directions read themselves")
        wrong = next(i for i, (_, job) in enumerate(parse(items[0]["words"])) if job != items[0]["target"])
        page.locator(".line button.rod").nth(wrong).click()
        page.wait_for_timeout(80)
        check(page.locator(".note").inner_text().startswith("Try again."), f"level {level}: a miss says Try again")
        check(len(page.evaluate("shakes")) == 1, f"level {level}: the wrong word shakes")
        check(page.evaluate("rings") == 0 and page.locator(".confetti").count() == 0, f"level {level}: a miss is silent, with no confetti")
        player.solve(items[0]); player.right()
        check(page.evaluate("rings") >= 6, f"level {level}: a right answer rings")
        check(page.locator(".confetti .symbol").count() == 9, f"level {level}: an answer after a miss gets a small throw")
        page.locator(".go", has_text="Next").click()
        page.locator("h1", has_text=items[1]["ask"]).wait_for()
        check(len(page.evaluate("heard")) == 2, f"level {level}: the next directions read themselves")
        player.solve(items[1]); player.right()
        check(page.locator(".confetti .symbol").count() == 27, f"level {level}: a clean answer gets a big throw")
        page.locator(".confetti").wait_for(state="detached", timeout=4000)
        check(True, f"level {level}: the confetti clears itself")
        page.locator("#sound").click()
        before = page.evaluate("[heard.length, rings]")
        page.locator(".go", has_text="Next").click()
        page.locator("h1", has_text=items[2]["ask"]).wait_for()
        player.solve(items[2]); player.right()
        check(page.evaluate("[heard.length, rings]") == before, f"level {level}: with the sound off, nothing plays")
        page.get_by_role("button", name="Hear it").click()
        check(page.evaluate("heard.length") == before[0] + 1, f"level {level}: Hear it still works with the sound off")
        page.reload()
        page.locator(".go").wait_for()
        check(page.locator("#sound").get_attribute("aria-pressed") == "false", f"level {level}: the sound choice is remembered")
        errors.extend(player.errors)
    page, player = open_at(browser, saved={"level": 2, "lessons": {}}, reduced_motion="reduce")
    page.locator(".go", has_text="Start").click()
    item = LESSON["levels"][1]["items"][0]
    page.locator("h1", has_text=item["ask"]).wait_for()
    player.solve(item); player.right()
    check(page.locator(".confetti").count() == 0, "with reduced motion there is no confetti")
    errors.extend(player.errors)


def big_library(browser):
    page, player = open_at(browser, "2027-04-20")
    index = json.loads(page.evaluate("fetch('index.json').then(r => r.text())"))
    many = []
    for spot in range(120):
        base = index[spot % 7]
        day = page.evaluate("async n => { const e = await import('./engine.js'); return e.addDays('2026-12-26', n); }", spot)
        many.append({**base, "date": day, "idea": base["idea"] if spot < 7 else f"{base['idea']} {spot}"})
    page.route("**/index.json", lambda route: route.fulfill(json=many))
    page.goto(URL + "#/library"); page.reload()
    page.locator(".search").wait_for()
    check(page.locator(".row").count() == 120, "120 lessons list")
    page.locator(".search").fill("verbs 85")
    check(page.locator(".row").count() == 1, "search finds 1")
    page.locator(".search").fill("zzz")
    check(page.get_by_text("No lesson matches that").is_visible(), "no match says so")
    page.locator(".search").fill("")
    page.get_by_role("button", name="Marks").click()
    check(0 < page.locator(".row").count() < 30, "a kind filters the list")
    snap(page, "library-big")
    errors.extend(player.errors)


PARTS = {f.__name__: f for f in (misses, cheer, reviews, days, trouble, drag, keyboard, big_library)}
if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    with sync_playwright() as play:
        browser = play.chromium.launch()
        for name in (sys.argv[2].split(",") if len(sys.argv) > 2 else PARTS):
            try:
                PARTS[name](browser)
            except Exception as error:  # noqa: BLE001
                check(False, f"{name} stopped: {str(error)[:300]}")
        browser.close()
    print(f"\n{len(errors)} to fix" if errors else "\nAll paths work.")
    print("\n".join(errors))
    sys.exit(bool(errors))
