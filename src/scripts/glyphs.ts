// The seal, typeset from the org's own words. The mascot image is sampled into a grid; every
// inked cell gets the next character of a string made of the project names, so the robot is
// literally drawn with what 0-draft has made. A pointer near it knocks glyphs loose and they
// redraft themselves back into place. Without a script, or before this runs, the plain seal shows.

const NOISE = "!#$%&*+-/0123456789<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[]^_{|}~";
const noise = () => NOISE[(Math.random() * NOISE.length) | 0];

interface Cell {
  hx: number;
  hy: number;
  x: number;
  y: number;
  ch: string;
  home: string;
  heart: boolean;
  ink: number;
  loose: number;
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
  const words = `${canvas.dataset.words ?? "0-draft"} `;
  if (!ctx || !src) return;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  const img = new Image();
  img.src = src;

  let cells: Cell[] = [];
  let cell = 8;
  let W = 0;
  let H = 0;
  let dpr = 1;
  let born = 0;
  let running = false;
  let visible = true;
  let lastMove = -1e9;
  const pointer = { x: -1e4, y: -1e4 };
  const colors = { ink: "#f2f0ea", heart: "#e1252c" };

  const layout = () => {
    const box = canvas.getBoundingClientRect();
    W = box.width;
    H = box.height;
    if (!W || !H || !img.naturalWidth) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    const style = getComputedStyle(canvas);
    colors.ink = style.getPropertyValue("--glyph-ink").trim() || colors.ink;
    colors.heart = style.getPropertyValue("--glyph-heart").trim() || colors.heart;
    const size = Math.min(H, (W * img.naturalHeight) / img.naturalWidth);
    // About 150 columns across, but never glyphs so small they turn to noise.
    cell = Math.max(3, Math.round(size / 150));
    const cols = Math.floor((size * img.naturalWidth) / img.naturalHeight / cell);
    const rows = Math.floor(size / cell);
    const ox = (W - cols * cell) / 2;
    const oy = (H - rows * cell) / 2;
    let k = 0;
    cells = sample(img, cols, rows).map((c) => {
      const ch = words[k++ % words.length];
      const hx = ox + c.x * cell;
      const hy = oy + c.y * cell;
      // The first time, glyphs fly in from anywhere; after a resize they just move.
      const fresh = !born;
      return {
        hx,
        hy,
        x: fresh && !still.matches ? Math.random() * W : hx,
        y: fresh && !still.matches ? Math.random() * H : hy,
        ch,
        home: ch,
        heart: c.heart,
        ink: c.ink,
        loose: 0,
      };
    });
    if (!born) born = performance.now();
    canvas.classList.add("is-drawn");
    wake();
  };

  const draw = (now: number) => {
    running = false;
    const t = still.matches ? 1 : Math.min(1, (now - born) / 1600);
    const ease = 1 - (1 - t) ** 3;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.font = `500 ${cell * 1.08}px ${getComputedStyle(canvas).getPropertyValue("--glyph-font") || "monospace"}`;
    ctx.textBaseline = "top";
    const reach = cell * 10;
    let busy = t < 1;
    for (const c of cells) {
      let tx = c.hx;
      let ty = c.hy;
      const dx = c.hx - pointer.x;
      const dy = c.hy - pointer.y;
      const d = Math.hypot(dx, dy);
      if (d < reach && d > 0) {
        const f = 1 - d / reach;
        tx += (dx / d) * f * reach * 0.38;
        ty += (dy / d) * f * reach * 0.38;
        if (!still.matches && Math.random() < 0.3 * f) c.ch = noise();
        c.loose = 1;
      } else if (c.loose > 0) {
        c.loose -= 0.025;
        if (c.loose <= 0 || Math.random() < 0.06) c.ch = c.home;
      }
      const k = t < 1 ? 0.04 + ease * 0.22 : 0.16;
      c.x += (tx - c.x) * k;
      c.y += (ty - c.y) * k;
      if (Math.abs(tx - c.x) > 0.3 || Math.abs(ty - c.y) > 0.3 || c.ch !== c.home) busy = true;
      ctx.fillStyle = c.heart ? colors.heart : colors.ink;
      ctx.globalAlpha = c.heart ? 1 : 0.38 + 0.62 * Math.min(1, c.ink);
      const scrambling = t < 1 && Math.random() > ease;
      ctx.fillText(scrambling ? noise() : c.ch, c.x, c.y);
    }
    ctx.globalAlpha = 1;
    // Keep drawing only while something is moving, so an idle page costs nothing.
    if ((busy || now - lastMove < 400) && visible) wake();
  };

  const wake = () => {
    if (running) return;
    running = true;
    requestAnimationFrame(draw);
  };

  const move = (e: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    pointer.x = e.clientX - box.left;
    pointer.y = e.clientY - box.top;
    lastMove = performance.now();
    wake();
  };
  const leave = () => {
    pointer.x = -1e4;
    pointer.y = -1e4;
    wake();
  };
  // The pointer is read off the whole hero, so the glyphs react before it reaches the seal itself.
  const hero = canvas.closest<HTMLElement>("[data-glyph-field]") ?? canvas;
  hero.addEventListener("pointermove", move);
  hero.addEventListener("pointerdown", move);
  hero.addEventListener("pointerleave", leave);
  hero.addEventListener("pointercancel", leave);

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) wake();
  }).observe(canvas);

  let resizeTimer = 0;
  new ResizeObserver(() => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(layout, 120);
  }).observe(canvas);

  const ready = () => document.fonts.ready.then(layout);
  if (img.complete && img.naturalWidth) ready();
  else img.addEventListener("load", ready, { once: true });
}

for (const canvas of document.querySelectorAll<HTMLCanvasElement>("canvas[data-glyphs]")) start(canvas);
