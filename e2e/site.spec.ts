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

test("lists every synced repo once as a row and once in its section, without errors", async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  for (const r of repos) {
    await expect(page.locator(`[id="${r.name}"]`), r.name).toHaveCount(1);
    await expect(page.locator(".row-name", { hasText: new RegExp(`^${r.name}`) }), r.name).toHaveCount(1);
  }
  expect(errors).toEqual([]);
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
  const button = page.locator(`[id="${framable?.name}"]`).getByRole("button", { name: `Preview ${framable?.name}` });
  await button.click();
  const dialog = page.locator("dialog.preview");
  await expect(dialog).toBeVisible();
  await expect(dialog.locator("iframe")).toHaveAttribute("src", framable?.homepage ?? "");
  await expect(dialog.getByRole("button", { name: /^Close/ })).toBeFocused();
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

test("a project card links to its site, and its buttons stay pressable above that link", async ({ page }) => {
  test.skip(!framable, "no framable site in the data");
  await open(page);
  const card = page.locator(`[id="${framable?.name}"]`);
  await expect(card.locator(".project-link")).toHaveAttribute("href", framable?.homepage ?? "");
  const source = card.getByRole("link", { name: `${framable?.name} source on GitHub` });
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
  await open(page);
  const unsized = await page
    .locator('[data-game="blackjack"] img, [data-game="baccarat"] img')
    .evaluateAll((imgs) => imgs.filter((i) => !i.getAttribute("width") || !i.getAttribute("height")).length);
  expect(unsized).toBe(0);
});

test("the README games render as playable tables, one at a time", async ({ page }) => {
  await open(page);
  const casino = page.locator("#casino");
  await expect(casino.locator('[data-game="blackjack"] img').first()).toBeAttached();
  await expect(casino.locator('[data-game="baccarat"] img[src*="/seat-player"]').first()).toBeAttached();
  await expect(casino.locator('a[href*="/issues/new"]').first()).toBeAttached();
  await expect(casino.locator(".table-blackjack")).toBeVisible();
  await expect(casino.locator(".table-baccarat")).toBeHidden();
  await casino.getByRole("button", { name: "Baccarat" }).click();
  await expect(casino.locator(".table-baccarat")).toBeVisible();
  await expect(casino.locator(".table-blackjack")).toBeHidden();
  await expect(page.locator('a[href*="0-draft/guestbook"], a[href*="0-draft/shogi"]')).toHaveCount(0);
});

test("the long table folds and unfolds", async ({ page }) => {
  await open(page);
  const tables = page.locator("#casino [data-tables]");
  await expect(tables).toHaveClass(/is-folded/);
  const more = tables.locator(".tables-more");
  await expect(more).toHaveText("Show the whole table");
  await more.click();
  await expect(tables).not.toHaveClass(/is-folded/);
  await expect(more).toHaveAttribute("aria-expanded", "true");
  await expect(more).toHaveText("Fold the table");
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
    await expect(page.getByRole("heading", { level: 1, name: "0-draft" })).toBeAttached();
    for (const r of repos.filter((r) => r.name !== "dev.to")) {
      await expect(page.getByRole("heading", { level: 3, name: r.name })).toBeVisible();
    }
    // Both tables, unfolded, since nothing can switch or unfold them.
    await expect(page.locator(".table-blackjack")).toBeVisible();
    await expect(page.locator(".table-baccarat")).toBeVisible();
    await expect(page.locator(".tables-more")).toBeHidden();
  });
});
