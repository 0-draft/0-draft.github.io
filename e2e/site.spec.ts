import { expect, type Page, test } from "@playwright/test";
import repos from "../src/data/repos.json" with { type: "json" };

// Collects anything the page logs as an error, CSP violations included.
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  return errors;
}

async function open(page: Page) {
  await page.goto("/");
  await expect(page.locator("html")).toHaveClass(/\bready\b/);
}

const framable = repos.find((r) => r.homepage?.startsWith("https://0-draft.github.io/"));

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
});

test("lists every synced repo once, without errors", async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  for (const r of repos) {
    await expect(page.locator(`[id="${r.name}"]`), r.name).toHaveCount(1);
  }
  expect(errors).toEqual([]);
});

test("the seal is typeset from the project names, and the plain seal steps aside", async ({ page }) => {
  await open(page);
  const canvas = page.locator("canvas[data-glyphs]");
  await expect(canvas).toHaveClass(/is-drawn/);
  const words = await canvas.getAttribute("data-words");
  for (const r of repos) expect(words, r.name).toContain(r.name);
  await expect(page.locator(".seal-plain")).toHaveCSS("opacity", "0");
  // Something was actually drawn.
  const inked = await canvas.evaluate((c: HTMLCanvasElement) => {
    const d = c.getContext("2d")?.getImageData(0, 0, c.width, c.height).data ?? [];
    let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++;
    return n;
  });
  expect(inked).toBeGreaterThan(1000);
});

test("a name picked out of the seal leads to its project", async ({ page, isMobile }) => {
  test.skip(isMobile, "picked with a mouse here; a tap does the same");
  await open(page);
  const canvas = page.locator("canvas[data-glyphs]");
  await expect(canvas).toHaveClass(/is-drawn/);
  const box = await canvas.boundingBox();
  if (!box) throw new Error("no canvas box");
  // Sweep across the seal until the pointer lands on a project name.
  let found = false;
  for (let y = 0.2; y < 0.9 && !found; y += 0.05) {
    for (let x = 0.2; x < 0.8 && !found; x += 0.03) {
      await page.mouse.move(box.x + box.width * x, box.y + box.height * y);
      found = (await canvas.evaluate((c) => c.style.cursor)) === "pointer";
    }
  }
  expect(found).toBe(true);
  await page.mouse.down();
  await page.mouse.up();
  // The page has scrolled to a row, and that row sits on screen.
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(200);
  const onScreen = await page.evaluate(() =>
    [...document.querySelectorAll(".project, .articles")].some((r) => {
      const b = r.getBoundingClientRect();
      return b.top >= -1 && b.top < window.innerHeight / 2;
    }),
  );
  expect(onScreen).toBe(true);
});

test("a long name settles back while the pointer rests on it, and nothing below moves", async ({ page, isMobile }) => {
  test.skip(isMobile, "no hover on a phone");
  const name = [...repos].sort((a, b) => b.name.length - a.name.length)[0].name;
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await open(page);
  const link = page.locator(`[id="${name}"] .project-link`);
  await link.scrollIntoViewIfNeeded();
  const next = page.locator(`[id="${name}"] .project-desc`);
  const before = await next.boundingBox();
  const box = await link.boundingBox();
  if (!box || !before) throw new Error("no boxes");
  // The end of the name, where a changing width would slide the text out from under the pointer.
  await page.mouse.move(box.x + box.width - 8, box.y + box.height - 8);
  await page.waitForTimeout(120);
  expect((await next.boundingBox())?.y).toBe(before.y);
  await expect(link).toHaveText(name, { timeout: 3000 });
});

test("the seal stops drawing once the pointer rests", async ({ page, isMobile }) => {
  test.skip(isMobile, "no resting pointer on a phone");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() => {
    const w = window as unknown as { glyphPaints_: number };
    w.glyphPaints_ = 0;
    const fillText = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (...args) {
      w.glyphPaints_++;
      return fillText.apply(this, args);
    };
  });
  await open(page);
  const box = await page.locator("canvas[data-glyphs]").boundingBox();
  if (!box) throw new Error("no canvas box");
  for (let i = 0; i < 10; i++) await page.mouse.move(box.x + box.width * (0.4 + i * 0.02), box.y + box.height / 2);
  // On a loaded runner the intro can still be running a few seconds in, so wait for the loop to
  // go quiet instead of sampling once: a loop that never stops still fails after the timeout.
  const paints = () => page.evaluate(() => (window as unknown as { glyphPaints_: number }).glyphPaints_);
  await expect
    .poll(
      async () => {
        const a = await paints();
        await page.waitForTimeout(1000);
        return (await paints()) - a;
      },
      { timeout: 20_000, intervals: [0] },
    )
    .toBe(0);
});

test("pointing at a project shows its screenshot beside the pointer and redrafts its name", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, "no hover on a phone; the screenshot sits in the row there");
  test.skip(!framable, "no project with a screenshot in the data");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await open(page);
  const link = page.locator(`[id="${framable?.name}"] .project-link`);
  await link.scrollIntoViewIfNeeded();
  await link.hover();
  await expect(page.locator(".peek")).toHaveClass(/is-on/);
  await expect(page.locator(".peek")).toHaveCSS("background-image", /_astro/);
  // It rides beside the name, never over it.
  await expect
    .poll(async () => {
      const peekBox = await page.locator(".peek").boundingBox();
      const linkBox = await link.boundingBox();
      return (
        !!peekBox && !!linkBox && (peekBox.x >= linkBox.x + linkBox.width || peekBox.x + peekBox.width <= linkBox.x)
      );
    })
    .toBe(true);
  // The letters settle back on the real name, and the accessible name never changes.
  await expect(link).toHaveAttribute("aria-label", framable?.name ?? "");
  await expect(link).toHaveText(framable?.name ?? "");
  await page.mouse.move(2, 2);
  await expect(page.locator(".peek")).not.toHaveClass(/is-on/);
});

test("ships a CSP that only allows what the page needs", async ({ page }) => {
  await page.goto("/");
  const csp = await page.locator('meta[http-equiv="content-security-policy"]').getAttribute("content");
  expect(csp).toContain("default-src 'self'");
  expect(csp).toContain("frame-src https://0-draft.github.io");
  expect(csp).toContain("object-src 'none'");
  // The project sites share this origin; the frame must not get it back.
  const sandbox = await page.locator(".preview-frame").getAttribute("sandbox");
  expect(sandbox).toContain("allow-scripts");
  expect(sandbox).not.toContain("allow-same-origin");
  expect(csp).not.toContain("unsafe-inline");
  expect(csp).not.toContain("unsafe-eval");
});

test("Preview frames the site in a dialog, and Escape closes it and unloads the site", async ({ page }) => {
  test.skip(!framable, "no framable site in the data");
  await open(page);
  const button = page
    .locator(`[id="${framable?.name}"]`)
    .getByRole("button", { name: `Preview ${framable?.name}`, exact: true });
  await button.click();
  const dialog = page.locator("dialog.preview");
  await expect(dialog).toBeVisible();
  await expect(dialog.locator("iframe")).toHaveAttribute("src", framable?.homepage ?? "");
  await expect(dialog.getByRole("button", { name: "Close", exact: true })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(dialog.locator("iframe")).not.toHaveAttribute("src", /./);
  await expect(button).toBeFocused();
});

test("pressing outside the preview closes it", async ({ page, isMobile }) => {
  test.skip(isMobile, "on a phone the preview fills the screen");
  test.skip(!framable, "no framable site in the data");
  await open(page);
  await page.locator(`[id="${framable?.name}"] [data-preview]`).click();
  await expect(page.locator("dialog.preview")).toBeVisible();
  const vp = page.viewportSize();
  await page.mouse.click(4, (vp?.height ?? 800) - 4);
  await expect(page.locator("dialog.preview")).toBeHidden();
});

test("a project links to its site and to its source", async ({ page }) => {
  test.skip(!framable, "no framable site in the data");
  await open(page);
  const card = page.locator(`[id="${framable?.name}"]`);
  await expect(card.locator(".project-link")).toHaveAttribute("href", framable?.homepage ?? "");
  const source = card.getByRole("link", { name: `Source of ${framable?.name}`, exact: true });
  await source.scrollIntoViewIfNeeded();
  const box = await source.boundingBox();
  if (!box) throw new Error("no Source link");
  const hit = await page.evaluate(
    ([x, y]) => document.elementFromPoint(x, y)?.closest("a")?.getAttribute("href"),
    [box.x + box.width / 2, box.y + box.height / 2],
  );
  expect(hit).toBe(framable?.url);
});

test("board images carry their size, so the tables don't jump as they load", async ({ page }) => {
  // The page re-reads the README in the browser. Serve one with every card and seat, most of
  // which the build never saw, so a board refreshed after a new deal is checked too.
  const cards = "https://raw.githubusercontent.com/0-draft/readme-casino/main/.github/cards";
  const deck = [..."23456789TJQKA"].flatMap((r) => [..."CDHS"].map((s) => `${r}${s}`));
  const pieces = [...deck, "blank", "seat-player", "seat-banker", "seat-player-won", "seat-banker-won"];
  const row = pieces
    .map((f) => `<a href="https://github.com/0-draft/readme-casino"><img src="${cards}/${f}.svg" alt="${f}"></a>`)
    .join("");
  const region = (m: string) => `<!-- ${m}:START --><pre>${row}</pre><!-- ${m}:END -->`;
  let served = false;
  await page.route(/\/0-draft\/readme-casino\/main\/README\.md/, (route) => {
    served = true;
    return route.fulfill({ contentType: "text/plain", body: region("BLACKJACK") + region("BACCARAT") });
  });
  await open(page);
  const imgs = page.locator('[data-game="blackjack"] img, [data-game="baccarat"] img');
  await expect(imgs).toHaveCount(pieces.length * 2);
  expect(served).toBe(true);
  const unsized = await imgs.evaluateAll((all) =>
    all.filter((i) => !i.getAttribute("width") || !i.getAttribute("height")).map((i) => i.getAttribute("alt")),
  );
  expect(unsized).toEqual([]);
});

test("the README games render as playable tables, one at a time", async ({ page }) => {
  await open(page);
  const casino = page.locator("#readme-casino");
  await expect(casino.locator('[data-game="blackjack"] img').first()).toBeAttached();
  await expect(casino.locator('[data-game="baccarat"] img[src*="/seat-player"]').first()).toBeAttached();
  await expect(casino.locator('a[href*="/issues/new"]').first()).toBeAttached();
  await expect(casino.locator(".table-blackjack")).toBeVisible();
  await expect(casino.locator(".table-baccarat")).toBeHidden();
  await casino.getByRole("radio", { name: "Baccarat", exact: true }).click();
  await expect(casino.locator(".table-baccarat")).toBeVisible();
  await expect(casino.locator(".table-blackjack")).toBeHidden();
  await expect(page.locator('a[href*="0-draft/guestbook"], a[href*="0-draft/shogi"]')).toHaveCount(0);
});

test("a long table folds and unfolds, and a short one is left whole", async ({ page }) => {
  await open(page);
  const casino = page.locator("#readme-casino");
  const tables = casino.locator("[data-tables]");
  const more = tables.locator(".tables-more");
  // Pick whichever table is long enough to fold (baccarat, with its history, is).
  await casino.getByRole("radio", { name: "Baccarat", exact: true }).click();
  const long = await tables.locator(".tables-inner").evaluate((el) => el.scrollHeight > 720);
  test.skip(!long, "the README tables are short right now");
  await expect(tables).toHaveClass(/is-folded/);
  await expect(more).toHaveText("Show the whole table");
  await more.click();
  await expect(tables).not.toHaveClass(/is-folded/);
  await expect(more).toHaveAttribute("aria-expanded", "true");
  await more.click();
  await expect(tables).toHaveClass(/is-folded/);
});

test("the casino controls stay pressable with the pointer over the table", async ({ page, isMobile }) => {
  test.skip(isMobile, "needs a hovering pointer");
  await open(page);
  const casino = page.locator("#readme-casino");
  const label = casino.locator(".table-blackjack .table-name");
  await label.scrollIntoViewIfNeeded();
  const box = await label.boundingBox();
  if (!box) throw new Error("no table label");
  await page.mouse.move(box.x + 4, box.y + box.height / 2);
  await casino.getByRole("radio", { name: "Baccarat", exact: true }).click();
  await expect(casino.locator(".table-baccarat")).toBeVisible();
  await expect(page).toHaveURL(/127\.0\.0\.1/);
});

test("the table switch works from the keyboard", async ({ page, isMobile }) => {
  test.skip(isMobile, "no hardware keyboard");
  await open(page);
  const casino = page.locator("#readme-casino");
  await casino.getByRole("radio", { name: "Blackjack", exact: true }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(casino.getByRole("radio", { name: "Baccarat", exact: true })).toBeFocused();
  await expect(casino.getByRole("radio", { name: "Baccarat", exact: true })).toHaveAttribute("aria-checked", "true");
  await expect(casino.locator(".table-baccarat")).toBeVisible();
});

test("nothing overflows sideways", async ({ page }) => {
  await open(page);
  const [scroll, width] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  expect(scroll).toBeLessThanOrEqual(width);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("everything is still there", async ({ page }) => {
    // Only the markup matters here; don't wait on board images from raw.githubusercontent.com.
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { level: 1, name: "0-draft", exact: true })).toBeAttached();
    for (const r of repos.filter((r) => r.name !== "dev.to")) {
      await expect(page.getByRole("heading", { level: 3, name: r.name, exact: true })).toBeVisible();
    }
    // The plain seal stands in for the typeset one.
    await expect(page.locator(".seal-plain")).toBeVisible();
    // Both tables, unfolded, since nothing can switch or unfold them.
    await expect(page.locator(".table-blackjack")).toBeVisible();
    await expect(page.locator(".table-baccarat")).toBeVisible();
    await expect(page.locator(".tables-more")).toBeHidden();
    // Preview needs a script; its buttons are not offered without one.
    await expect(page.locator("[data-preview]").first()).toBeHidden();
    await expect(page.locator(".article-list li").first()).toBeVisible();
  });
});
