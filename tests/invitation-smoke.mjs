import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { chromium, webkit, firefox } from "playwright";

// Start a static server (python -m http.server 4173) or supply the preview origin.
const base = process.env.ATELIER_URL || "http://127.0.0.1:4173";
const previewAccess = process.env.ATELIER_PREVIEW_ACCESS;
const evidence = process.env.ATELIER_SCREENSHOTS;
const viewports = [
  [320, 568],
  [390, 844],
  [430, 932],
  [768, 1024],
  [1024, 768],
  [1440, 900],
  [1920, 1080],
];
const demos = [
  {
    name: "glass",
    title: /Glass Edition/,
    path: "/invitation-collection/weekend.html",
    open: "#enter",
    video: "#opening",
    main: "#page-home h1",
    rsvp: '[data-tab="rsvp"]',
    form: "#reply-form",
    status: "#reply-status",
    replay: "#replay",
  },
  {
    name: "palm",
    title: /Palm Beach Edition/,
    path: "/invitation-collection/palm-beach.html",
    open: "#open",
    video: "#opening-film",
    main: "#site h2",
    rsvp: 'nav a[href="#reply"]',
    form: "#reply-form",
    status: "#reply-status",
    replay: "#replay",
  },
  {
    name: "heritage",
    title: /Heritage Edition/,
    path: "/invitation-collection/heritage.html",
    video: "#storyFilm",
    main: "#heritageCouple",
    rsvp: '.letter-menu [data-go="reply"]',
    form: "#quickReplyCard",
    status: "#quickSavedTitle",
    replay: "#replayFilm",
  },
  {
    name: "vintage",
    title: /Vintage Romance/,
    path: "/invitation-collection/vintage-romance.html",
    open: "#vintage-open",
    video: "#vintage-opening",
    main: "#vintage-title",
    rsvp: '.vintage-demo-nav a[href="#vintage-rsvp-title"]',
    form: "#vintage-reply",
    status: "#vintage-reply-status",
    replay: "#vintage-replay",
  },
  {
    name: "complete",
    title: /Complete Wedding Website/,
    path: "/invitation-demo.html?edition=complete",
    open: "#open",
    main: "#invitation-heading",
    rsvp: '.demo-nav a[href="#rsvp"]',
    form: "#reply",
    status: "#reply-status",
    replay: "#replay",
  },
  {
    name: "nocturne",
    title: /Nocturne Edition/,
    path: "/invitation-demo.html?edition=nocturne",
    open: "#open",
    main: "#invitation-heading",
    rsvp: '.demo-nav a[href="#rsvp"]',
    form: "#reply",
    status: "#reply-status",
    replay: "#replay",
  },
];

const args = process.env.CHROMIUM_EXECUTABLE_PATH
  ? {
      executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
      args: ["--no-sandbox"],
    }
  : {};
const engines = { chromium, webkit, firefox };
const failures = [];
if (evidence) await mkdir(evidence, { recursive: true });

async function checkLayout(page) {
  const info = await page.evaluate(() => ({
    width: document.documentElement.clientWidth,
    scroll: Math.max(
      document.documentElement.scrollWidth,
      document.body.scrollWidth,
    ),
    duplicateIds: [...document.querySelectorAll("[id]")]
      .map((el) => el.id)
      .filter((id, i, names) => names.indexOf(id) !== i),
    brokenImages: [...document.images]
      .filter((el) => el.complete && !el.naturalWidth)
      .map((el) => el.getAttribute("src")),
  }));
  assert.ok(
    info.scroll <= info.width + 1,
    "Horizontal overflow " + JSON.stringify(info),
  );
  assert.deepEqual(info.duplicateIds, []);
  assert.deepEqual(info.brokenImages, []);
}

async function capture(page, name, fullPage = false) {
  if (evidence)
    await page.screenshot({
      path: join(evidence, name + ".jpg"),
      quality: 80,
      fullPage,
      animations: "disabled",
    });
}

async function verifyDemo(browser, engine, demo, width, height, cinematic) {
  const context = await browser.newContext({
    viewport: { width, height },
    hasTouch: width <= 430,
    reducedMotion: cinematic ? "no-preference" : "reduce",
    ignoreHTTPSErrors: process.env.ATELIER_TEST_PROXY === "1",
  });
  if (previewAccess) {
    await context.route(
      (url) => url.origin === new URL(base).origin,
      (route) =>
        route.continue({
          headers: {
            ...route.request().headers(),
            "x-vercel-protection-bypass": previewAccess,
          },
        }),
    );
  }
  const page = await context.newPage();
  page.setDefaultTimeout(6500);
  const errors = [];
  const unexpected = [];
  let replying = false;
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (msg) => {
    if (
      msg.type() === "error" &&
      /Content Security Policy|Refused to/.test(msg.text())
    )
      errors.push(msg.text());
  });
  page.on("response", (response) => {
    const url = new URL(response.url());
    if (response.status() >= 400 && !url.pathname.endsWith("/favicon.ico"))
      errors.push(response.status() + " " + url.pathname);
  });
  page.on("request", (request) => {
    if (replying)
      unexpected.push(request.method() + " " + new URL(request.url()).pathname);
  });

  try {
    await page.goto(new URL("/invitations.html", base).href, {
      waitUntil: "load",
      timeout: 20000,
    });
    const cards = page.locator(".inv-edition");
    assert.equal(await cards.count(), 6);
    assert.equal(
      new Set(
        await page
          .locator(".inv-demo-link")
          .evaluateAll((links) => links.map((link) => link.href)),
      ).size,
      6,
    );
    await checkLayout(page);
    await page.locator(".inv-demo-link").nth(demos.indexOf(demo)).click();
    await page.waitForURL((url) => url.pathname + url.search === demo.path);
    assert.match(await page.title(), demo.title);
    assert.equal(await page.locator(".demo-chrome").count(), 1);
    assert.doesNotMatch(
      await page.locator("body").innerText(),
      /Jackie|Philippe|Diana & Seth/i,
    );
    await checkLayout(page);
    if (engine === "chromium" && !cinematic && [390, 1440].includes(width))
      await capture(page, demo.name + "-opening-" + width);
    if (demo.open) {
      const opener = page.locator(demo.open);
      if (width === 320) await opener.press("Enter");
      else if (width === 390) await opener.tap();
      else await opener.click();
    }

    if (cinematic && demo.video) {
      await page.waitForFunction(
        (sel) => document.querySelector(sel).currentTime > 0.25,
        demo.video,
        { timeout: 8500 },
      );
      if (demo.name === "glass") {
        await page.locator("#enter").click();
        await page.waitForFunction(
          () => document.querySelector("#film").currentTime > 0.25,
        );
      }
    }
    if (demo.name === "vintage" && !cinematic) {
      // Reduced-motion mode reveals the invitation without playing video.
      assert.equal(
        await page.locator(demo.video).evaluate((video) => video.currentTime),
        0,
      );
    }
    await page
      .locator(demo.main)
      .first()
      .waitFor({ timeout: cinematic ? 17000 : 6500 });
    await checkLayout(page);
    if (engine === "chromium" && !cinematic && [390, 1440].includes(width))
      await capture(page, demo.name + "-main-" + width);

    if (demo.name === "complete") {
      await page.locator('.demo-nav a[href="#travel"]').click();
      await page.getByText("Where should we stay?", { exact: true }).click();
      assert.equal(await page.locator("#travel details[open]").count(), 1);
    }
    if (demo.name === "heritage") {
      await page.locator('.letter-menu [data-go="day"]').click();
      await page.locator("#nextChapter").click();
      assert.match(
        await page.locator("#chapterTitle").innerText(),
        /Aperitivo/,
      );
      await page.locator('[data-view="day"] [data-go="invitation"]').click();
    }
    await page.locator(demo.rsvp).click();
    const form = page.locator(demo.form);
    await form.waitFor();
    await checkLayout(page);
    if (engine === "chromium" && !cinematic && [390, 1440].includes(width))
      await capture(page, demo.name + "-rsvp-" + width);
    if (demo.name === "heritage") {
      const guests = form.locator("#quickPeople button");
      for (const guest of await guests.all()) await guest.click();
      await form.locator("#quickSubmit").click();
      assert.match(
        await form.locator("#quickGuestError").innerText(),
        /Choose at least one/,
      );
      await guests.first().click();
    } else {
      assert.equal(
        await form.evaluate((node) => node.checkValidity()),
        false,
        "Blank RSVP must be invalid",
      );
      for (const select of await form.locator("select[required]").all())
        await select.selectOption({ index: 1 });
      const name = form.locator('input[name="name"]');
      if (await name.count()) await name.fill("Alex Morgan");
      const radio = form.locator('input[type="radio"]').first();
      if (await radio.count()) await radio.check();
    }
    replying = true;
    await form
      .locator(
        demo.name === "heritage" ? "#quickSubmit" : 'button[type="submit"]',
      )
      .click();
    assert.match(
      await page.locator(demo.status).innerText(),
      /Thank you|We look forward|No response was sent/i,
    );
    assert.deepEqual(unexpected, [], "Demo RSVP must make no network requests");
    assert.equal(
      await page.evaluate(() => localStorage.length + sessionStorage.length),
      0,
    );
    assert.deepEqual(await context.cookies(), []);
    replying = false;

    if (demo.name === "glass") await page.locator('[data-tab="home"]').click();
    if (demo.name === "heritage")
      await page.locator('[data-view="reply"] [data-go="invitation"]').click();
    await page.locator(demo.replay).click();
    if (!demo.video) await page.locator(demo.open).waitFor();
    else if (cinematic)
      await page.waitForFunction((sel) => {
        const video = document.querySelector(sel);
        return !video.paused && video.currentTime > 0;
      }, demo.video);
    await page.locator(".demo-chrome a").click();
    await page.waitForURL((url) => url.hash === "#invitation-collection");
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}

for (const engine of (process.env.ATELIER_ENGINES || "chromium,webkit").split(
  ",",
)) {
  const browser = await engines[engine].launch(
    engine === "chromium" ? args : {},
  );
  try {
    const sizes =
      engine === "chromium"
        ? viewports
        : [
            [390, 844],
            [1440, 900],
          ];
    for (const [width, height] of process.env.ATELIER_CINEMATIC_ONLY
      ? []
      : sizes) {
      for (const demo of demos) {
        try {
          await verifyDemo(browser, engine, demo, width, height, false);
          console.log("PASS", engine, width, demo.name);
        } catch (error) {
          failures.push(
            engine + " " + width + " " + demo.name + ": " + error.message,
          );
          console.error("FAIL", failures.at(-1));
        }
      }
    }
    for (const demo of demos.filter(({ video }) => video)) {
      try {
        await verifyDemo(browser, engine, demo, 390, 844, true);
        console.log("PASS", engine, "film playback and replay", demo.name);
      } catch (error) {
        failures.push(engine + " film " + demo.name + ": " + error.message);
        console.error("FAIL", failures.at(-1));
      }
    }
  } finally {
    await browser.close();
  }
}
assert.deepEqual(failures, []);
