// The seal, typeset from the org's own words. The mascot image is sampled into a grid; every
// inked cell gets the next character of a string made of the project names, so the robot is
// literally drawn with what 0-draft has made. A pointer near it knocks glyphs loose and they
// redraft themselves back into place; the name under the pointer lights up, and a click on it
// goes to that project's row. Without a script, or before this runs, the plain seal shows.

const NOISE = "abcdefghijklmnopqrstuvwxyz0123456789-_/<>";
const noise = () => NOISE[(Math.random() * NOISE.length) | 0];

interface Cell {
  hx: number;
  hy: number;
  x: number;
  y: number;
  ch: string;
  home: string;
  heart: boolean;
  alpha: number;
  word: number;
  loose: number;
}

interface Word {
  text: string;
  target: HTMLElement | null;
}

function sample(img: HTMLImageElement, cols: number, rows: number) {
  // Supersample: keep the darkest pixel of each block so the seal's thin strokes survive.
  const S = 4;
  const off = document.createElement("canvas");
  off.width = cols * S;
  off.height = rows * S;
  const o = off.getContext("2d", { willReadFrequently: true });
  if (!o) return [];
  o.fillStyle = "#fff";
  o.fillRect(0, 0, off.width, off.height);
  o.drawImage(img, 0, 0, off.width, off.height);
  const px = o.getImageData(0, 0, off.width, off.height).data;
  const out: { x: number; y: number; ink: number; heart: boolean }[] = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      let darkest = 256;
      let red = 0;
      for (let j = 0; j < S; j++) {
        for (let i = 0; i < S; i++) {
          const q = ((y * S + j) * off.width + (x * S + i)) * 4;
          const [r, g, b] = [px[q], px[q + 1], px[q + 2]];
          if (r > 150 && g < 90 && b < 90) red++;
          darkest = Math.min(darkest, 0.3 * r + 0.59 * g + 0.11 * b);
        }
      }
      const heart = red >= (S * S) / 3;
      const ink = 1 - darkest / 255;
      if (heart || ink >= 0.5) out.push({ x, y, ink, heart });
    }
  }
  return out;
}

function start(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  const src = canvas.dataset.src;
  if (!ctx || !src) return;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  const img = new Image();
  img.src = src;

  // The words, each knowing the row it names (if any), and for every character which word it is in.
  const words: Word[] = (canvas.dataset.words ?? "0-draft").split(" ").map((text) => ({
    text,
    target: document.getElementById(text)?.closest<HTMLElement>(".project, .articles") ?? null,
  }));
  const chars: { ch: string; word: number }[] = [];
  words.forEach((w, i) => {
    for (const ch of w.text) chars.push({ ch, word: i });
    chars.push({ ch: " ", word: -1 });
  });

  let cells: Cell[] = [];
  let cell = 8;
  let W = 0;
  let H = 0;
  let dpr = 1;
  let born = 0;
  let running = false;
  let visible = true;
  let lastMove = -1e9;
  let lit = -1;
  const pointer = { x: -1e4, y: -1e4 };
  const colors = { ink: "#f2f0ea", heart: "#e1252c", back: "#000" };
  let family = "monospace";

  const layout = () => {
    const box = canvas.getBoundingClientRect();
    const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
    // The first ResizeObserver call lands after the first layout; redoing it would cut the intro short.
    if (cells.length && box.width === W && box.height === H && nextDpr === dpr) return;
    W = box.width;
    H = box.height;
    if (!W || !H || !img.naturalWidth) return;
    dpr = nextDpr;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    const style = getComputedStyle(canvas);
    colors.ink = style.getPropertyValue("--glyph-ink").trim() || colors.ink;
    colors.heart = style.getPropertyValue("--glyph-heart").trim() || colors.heart;
    colors.back = style.getPropertyValue("--glyph-back").trim() || colors.back;
    family = style.getPropertyValue("--glyph-font").trim() || family;
    const size = Math.min(H, (W * img.naturalHeight) / img.naturalWidth);
    // Big enough that the names can be read in the face, small enough that it is still a face.
    cell = Math.max(5, Math.round(size / 105));
    const cols = Math.floor((size * img.naturalWidth) / img.naturalHeight / cell);
    const rows = Math.floor(size / cell);
    const ox = (W - cols * cell) / 2;
    const oy = (H - rows * cell) / 2;
    let k = 0;
    cells = sample(img, cols, rows).map((c) => {
      // Spaces are skipped so every inked cell carries a letter.
      let at = chars[k++ % chars.length];
      if (at.ch === " ") at = chars[k++ % chars.length];
      const hx = ox + c.x * cell;
      const hy = oy + c.y * cell;
      // The first time, glyphs fly in from anywhere; after a resize they just move.
      const fresh = !born && !still.matches;
      return {
        hx,
        hy,
        x: fresh ? Math.random() * W : hx,
        y: fresh ? Math.random() * H : hy,
        ch: at.ch,
        home: at.ch,
        heart: c.heart,
        alpha: c.heart ? 1 : Math.min(1, 0.35 + c.ink * 0.7),
        word: at.word,
        loose: 0,
      };
    });
    // Heart cells last, so the fill colour changes once per frame instead of per glyph.
    cells.sort((a, b) => Number(a.heart) - Number(b.heart));
    if (!born) born = performance.now();
    canvas.classList.add("is-drawn");
    wake();
  };

  // Once the glyphs have landed, a single ring runs out from the middle: the seal shows it can move.
  const RIPPLE_AT = 1500;
  const RIPPLE_FOR = 1300;

  const draw = () => {
    // Use the same clock as pointer events; WebKit's RAF timestamp can drift
    // from performance.now(), which would keep the intro and settling loop alive.
    const now = performance.now();
    running = false;
    const t = still.matches ? 1 : Math.min(1, (now - born) / 1400);
    const ease = 1 - (1 - t) ** 3;
    const rt = still.matches ? 1 : (now - born - RIPPLE_AT) / RIPPLE_FOR;
    const ring = rt > 0 && rt < 1 ? rt * Math.hypot(W, H) * 0.6 : -1;
    const band = cell * 6;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.font = `400 ${cell * 1.15}px ${family}`;
    ctx.textBaseline = "top";
    const reach = cell * 18;
    let busy = t < 1 || (rt > -0.2 && rt < 1);
    // A pointer resting on the seal lets the glyphs settle, so the loop can stop.
    const stirring = now - lastMove < 400;
    let fill = "";
    for (const c of cells) {
      let tx = c.hx;
      let ty = c.hy;
      const dx = c.hx - pointer.x;
      const dy = c.hy - pointer.y;
      const d = Math.hypot(dx, dy);
      if (d < reach && d > 0 && !still.matches) {
        const f = 1 - d / reach;
        tx += (dx / d) * f * reach * 0.6;
        ty += (dy / d) * f * reach * 0.6;
        if (!stirring) c.ch = c.home;
        else if (Math.random() < 0.55 * f) c.ch = noise();
        c.loose = 1;
      } else if (c.loose > 0) {
        c.loose -= 0.02;
        if (c.loose <= 0 || Math.random() < 0.05) c.ch = c.home;
      }
      if (ring > 0) {
        const cx = c.hx - W / 2;
        const cy = c.hy - H / 2;
        const r = Math.hypot(cx, cy) || 1;
        const off = Math.abs(r - ring);
        if (off < band) {
          const f = (1 - off / band) * (1 - rt);
          tx += (cx / r) * f * cell * 2.4;
          ty += (cy / r) * f * cell * 2.4;
          if (Math.random() < 0.4 * f) c.ch = noise();
          c.loose = Math.max(c.loose, 0.5);
        }
      }
      const k = t < 1 ? 0.04 + ease * 0.22 : 0.1;
      c.x += (tx - c.x) * k;
      c.y += (ty - c.y) * k;
      if (Math.abs(tx - c.x) > 0.3 || Math.abs(ty - c.y) > 0.3 || c.ch !== c.home) busy = true;
      const on = lit >= 0 && c.word === lit;
      const color = c.heart ? colors.heart : colors.ink;
      if (color !== fill) {
        ctx.fillStyle = color;
        fill = color;
      }
      ctx.globalAlpha = on ? 1 : lit >= 0 ? c.alpha * 0.55 : c.alpha;
      ctx.fillText(t < 1 && Math.random() > ease ? noise() : c.ch, c.x, c.y);
    }
    ctx.globalAlpha = 1;
    if (lit >= 0) label(words[lit].text);
    // Keep drawing only while something is moving, so an idle page costs nothing.
    if ((busy || stirring) && visible) wake();
  };

  // The lit name, set beside the pointer on a black slip so it reads over the glyphs.
  const label = (text: string) => {
    ctx.font = `400 ${Math.max(14, cell * 1.9)}px ${family}`;
    const w = ctx.measureText(text).width;
    const pad = 8;
    const h = Math.max(14, cell * 1.9) + pad * 1.4;
    let x = pointer.x + 18;
    let y = pointer.y + 18;
    if (x + w + pad * 2 > W) x = pointer.x - 18 - w - pad * 2;
    if (y + h > H) y = pointer.y - 18 - h;
    ctx.fillStyle = colors.back;
    ctx.fillRect(x, y, w + pad * 2, h);
    ctx.fillStyle = colors.ink;
    ctx.fillText(text, x + pad, y + pad * 0.75);
  };

  const wake = () => {
    if (running) return;
    running = true;
    requestAnimationFrame(draw);
  };

  // Which named word sits under the pointer: looked up by where the glyphs live, not where
  // they have been pushed, so the answer does not jump around while they move.
  const pick = () => {
    let best = -1;
    let bestD = (cell * 2.2) ** 2;
    for (const c of cells) {
      if (c.word < 0 || !words[c.word].target) continue;
      const d = (c.hx + cell / 2 - pointer.x) ** 2 + (c.hy + cell / 2 - pointer.y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = c.word;
      }
    }
    if (best !== lit) {
      lit = best;
      canvas.style.cursor = lit >= 0 ? "pointer" : "";
    }
  };

  const move = (e: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    pointer.x = e.clientX - box.left;
    pointer.y = e.clientY - box.top;
    lastMove = performance.now();
    pick();
    wake();
  };
  const leave = () => {
    pointer.x = -1e4;
    pointer.y = -1e4;
    lit = -1;
    canvas.style.cursor = "";
    wake();
  };
  // The pointer is read off the whole hero, so the glyphs react before it reaches the seal itself.
  const hero = canvas.closest<HTMLElement>("[data-glyph-field]") ?? canvas;
  hero.addEventListener("pointermove", move);
  hero.addEventListener("pointerdown", move);
  hero.addEventListener("pointerleave", leave);
  hero.addEventListener("pointercancel", leave);
  canvas.addEventListener("click", () => {
    const row = lit >= 0 ? words[lit].target : null;
    if (!row) return;
    row.scrollIntoView({ behavior: still.matches ? "auto" : "smooth", block: "center" });
    // The name redraws itself on arrival (site.ts), as if it came from the seal.
    row.querySelector("[data-redraft]")?.dispatchEvent(new Event("redraft"));
  });

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) wake();
  }).observe(canvas);

  let resizeTimer = 0;
  new ResizeObserver(() => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(layout, 120);
  }).observe(canvas);
  // Moving to a screen with another pixel density changes nothing in CSS pixels, so watch it.
  const watchDensity = () => {
    window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`).addEventListener(
      "change",
      () => {
        layout();
        watchDensity();
      },
      { once: true },
    );
  };
  watchDensity();

  // The mono face is only used on the canvas, so fonts.ready does not wait for it: ask for it.
  const ready = () => {
    const face = getComputedStyle(canvas).getPropertyValue("--glyph-font").trim() || family;
    document.fonts
      .load(`400 16px ${face}`)
      .catch(() => undefined)
      .then(layout);
  };
  if (img.complete && img.naturalWidth) ready();
  else img.addEventListener("load", ready, { once: true });
}

for (const canvas of document.querySelectorAll<HTMLCanvasElement>("canvas[data-glyphs]")) start(canvas);
