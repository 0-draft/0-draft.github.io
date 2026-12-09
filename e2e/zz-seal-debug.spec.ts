import { expect, test } from "@playwright/test";

// Temporary diagnostics for the WebKit seal settle failure. Not for merge.
test("seal debug", async ({ page, isMobile, browserName }) => {
  test.skip(isMobile || browserName !== "webkit");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, number>;
    w.pm_ = 0;
    w.ro_ = 0;
    w.paints_ = 0;
    w.io_ = 0;
    window.addEventListener(
      "pointermove",
      () => {
        w.pm_++;
      },
      true,
    );
    const RO = window.ResizeObserver;
    window.ResizeObserver = class extends RO {
      constructor(cb: ResizeObserverCallback) {
        super((e, o) => {
          w.ro_++;
          cb(e, o);
        });
      }
    };
    const IO = window.IntersectionObserver;
    window.IntersectionObserver = class extends IO {
      constructor(cb: IntersectionObserverCallback, opt?: IntersectionObserverInit) {
        super((e, o) => {
          w.io_++;
          cb(e, o);
        }, opt);
      }
    };
    const ft = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (...a) {
      w.paints_++;
      return ft.apply(this, a);
    };
  });
  await page.goto("/");
  await expect(page.locator("html")).toHaveClass(/\bready\b/);
  await page.waitForTimeout(1500);
  const c = page.locator("canvas[data-glyphs]");
  const box = await c.boundingBox();
  if (!box) throw new Error("no box");
  for (let i = 0; i < 10; i++) await page.mouse.move(box.x + box.width * (0.4 + i * 0.02), box.y + box.height / 2);
  await page.waitForTimeout(4000);
  const snap = () =>
    page.evaluate(() => {
      const w = window as unknown as Record<string, number>;
      const cv = document.querySelector("canvas[data-glyphs]") as HTMLCanvasElement;
      const r = cv.getBoundingClientRect();
      return {
        pm: w.pm_,
        ro: w.ro_,
        io: w.io_,
        paints: w.paints_,
        cw: cv.width,
        ch: cv.height,
        bw: r.width,
        bh: r.height,
        cursor: cv.style.cursor,
        now: performance.now(),
        sy: scrollY,
        iw: innerWidth,
      };
    });
  const a = await snap();
  await page.waitForTimeout(1000);
  const b = await snap();
  console.log("SEALDEBUG", JSON.stringify({ a, b }));
  expect(true).toBe(true);
});
