// Behaviour on top of a page that works without it: the Preview dialog, the screenshot that
// follows the pointer over a project, names that redraft themselves when pointed at, and the
// switch and fold for the long README tables.

const still = window.matchMedia("(prefers-reduced-motion: reduce)");

/* ---------- Preview: a project site, framed over the page ---------- */

const dialog = document.querySelector<HTMLDialogElement>("dialog.preview");
const frame = dialog?.querySelector<HTMLIFrameElement>(".preview-frame");
const heading = dialog?.querySelector<HTMLElement>("#preview-title");
const where = dialog?.querySelector<HTMLElement>(".preview-host");
const newTab = dialog?.querySelector<HTMLAnchorElement>(".preview-open");
let trigger: HTMLElement | null = null;

function show(button: HTMLButtonElement) {
  const url = button.dataset.preview;
  // Only the org's own Pages sites are framed (frame-src allows nothing else).
  if (!dialog || !frame || !url?.startsWith("https://0-draft.github.io/")) return;
  trigger = button;
  if (heading) heading.textContent = button.dataset.title ?? "";
  if (where) where.textContent = url.replace(/^https:\/\//, "").replace(/\/$/, "");
  if (newTab) newTab.href = url;
  frame.src = url;
  dialog.showModal();
  document.documentElement.classList.add("is-previewing");
  dialog.querySelector<HTMLButtonElement>(".preview-close")?.focus();
}

dialog?.addEventListener("close", () => {
  // Unload the site so it stops running (and playing sound) behind the page.
  frame?.removeAttribute("src");
  document.documentElement.classList.remove("is-previewing");
  trigger?.focus();
  trigger = null;
});
dialog?.querySelector(".preview-close")?.addEventListener("click", () => dialog.close());
// A press on the backdrop (the dialog box itself, outside its content) closes it.
dialog?.addEventListener("click", (e) => {
  if (e.target === dialog) dialog.close();
});
// Hidden in the markup: without a script there is nothing for them to do.
for (const button of document.querySelectorAll<HTMLButtonElement>("[data-preview]")) {
  button.hidden = false;
  button.addEventListener("click", () => show(button));
}

/* ---------- Redraft: a name scrambles, then settles letter by letter ---------- */

// Lower-case letters and digits only, so the name keeps roughly its width while it moves.
const SCRAMBLE = "abcdefghijklmnopqrstuvwxyz0123456789";
const timers = new WeakMap<HTMLElement, number>();

function redraft(el: HTMLElement) {
  // Already moving: let it finish rather than start over on every re-entry.
  if (still.matches || timers.has(el)) return;
  const text = el.dataset.text ?? el.textContent ?? "";
  el.dataset.text = text;
  // The accessible name stays the real one while the letters are moving.
  el.setAttribute("aria-label", text);
  // Hold the box at its real size, so the row below does not jump while the letters change
  // and the pointer never falls off the name mid-way.
  const box = el.getBoundingClientRect();
  el.style.width = `${box.width}px`;
  el.style.height = `${box.height}px`;
  // A one-line name stays on one line even if the stand-in letters run a little wider.
  if (box.height < Number.parseFloat(getComputedStyle(el).fontSize) * 1.4) el.style.whiteSpace = "nowrap";
  const start = performance.now();
  const step = (now: number) => {
    const settled = Math.floor((now - start) / 28);
    let out = "";
    for (let i = 0; i < text.length; i++) {
      out +=
        i < settled || text[i] === "-" || text[i] === "." ? text[i] : SCRAMBLE[(Math.random() * SCRAMBLE.length) | 0];
    }
    el.textContent = out;
    if (settled < text.length) timers.set(el, requestAnimationFrame(step));
    else {
      el.textContent = text;
      el.style.width = "";
      el.style.height = "";
      el.style.whiteSpace = "";
      timers.delete(el);
    }
  };
  timers.set(el, requestAnimationFrame(step));
}

for (const el of document.querySelectorAll<HTMLElement>("[data-redraft]")) {
  el.addEventListener("pointerenter", () => redraft(el));
  el.addEventListener("focus", () => redraft(el));
  el.addEventListener("redraft", () => redraft(el));
}

/* ---------- Peek: the screenshot follows the pointer over a project ---------- */

const peek = document.querySelector<HTMLElement>(".peek");
const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
if (peek) {
  const target = { x: 0, y: 0 };
  const at = { x: 0, y: 0 };
  let raf = 0;
  let shown: string | null = null;
  const follow = () => {
    // A little lag behind the pointer, so the image feels carried rather than stuck on.
    const k = still.matches ? 1 : 0.2;
    at.x += (target.x - at.x) * k;
    at.y += (target.y - at.y) * k;
    peek.style.transform = `translate(${at.x}px, ${at.y}px)`;
    if (Math.abs(target.x - at.x) > 0.5 || Math.abs(target.y - at.y) > 0.5) raf = requestAnimationFrame(follow);
    else raf = 0;
  };
  let name: DOMRect | null = null;
  const place = (e: PointerEvent) => {
    const w = peek.offsetWidth;
    const h = peek.offsetHeight;
    // Beside the name, never over it, and level with the pointer: it rides along the row
    // instead of covering the name being read or the row above.
    const right = Math.max(e.clientX, name?.right ?? e.clientX) + 32;
    target.x = right + w > window.innerWidth - 16 ? Math.max(16, (name?.left ?? e.clientX) - 32 - w) : right;
    target.y = Math.min(Math.max(16, e.clientY - h / 2), window.innerHeight - 16 - h);
    if (!raf) raf = requestAnimationFrame(follow);
  };
  for (const row of document.querySelectorAll<HTMLElement>(".project[data-peek]")) {
    const link = row.querySelector<HTMLElement>(".project-link");
    if (!link) continue;
    link.addEventListener("pointerenter", (e) => {
      if (!fine.matches) return;
      const src = row.dataset.peek ?? "";
      if (shown !== src) {
        peek.style.backgroundImage = `url("${src}")`;
        shown = src;
      }
      name = link.getBoundingClientRect();
      // Start from where the pointer is instead of sliding in from the last row.
      place(e);
      at.x = target.x;
      at.y = target.y;
      peek.classList.add("is-on");
    });
    link.addEventListener("pointermove", (e) => {
      place(e);
      // Back after a scroll hid it, without leaving the name first.
      if (fine.matches) peek.classList.add("is-on");
    });
    link.addEventListener("pointerleave", () => peek.classList.remove("is-on"));
  }
  window.addEventListener("scroll", () => peek.classList.remove("is-on"), { passive: true });
}

/* ---------- README tables: switch between several, fold the long ones ---------- */

// Taller than this, and the table is folded with a button to show the rest.
const FOLD = 720;

for (const box of document.querySelectorAll<HTMLElement>("[data-tables]")) {
  const inner = box.querySelector<HTMLElement>(".tables-inner");
  const more = box.querySelector<HTMLButtonElement>(".tables-more");
  const tables = [...box.querySelectorAll<HTMLElement>(".table")];
  let open = false;

  // Fold only a table that is really long, and check again whenever it changes.
  const measure = () => {
    if (!inner || !more) return;
    const long = inner.scrollHeight > FOLD;
    box.classList.toggle("is-folded", long && !open);
    more.hidden = !long;
    more.setAttribute("aria-expanded", String(open));
    more.textContent = open ? "Fold the table" : "Show the whole table";
  };
  more?.addEventListener("click", () => {
    open = !open;
    measure();
    if (!open) box.scrollIntoView({ block: "nearest" });
  });
  if (inner) new ResizeObserver(measure).observe(inner);

  if (tables.length > 1) {
    // One table at a time, picked like a radio button: arrows move between them.
    const bar = document.createElement("div");
    bar.className = "tables-switch";
    bar.setAttribute("role", "radiogroup");
    bar.setAttribute("aria-label", "Game");
    const radios = tables.map((table, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.setAttribute("role", "radio");
      b.textContent = table.dataset.name ?? `Table ${i + 1}`;
      b.addEventListener("click", () => pick(i));
      b.addEventListener("keydown", (e) => {
        const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (!step) return;
        e.preventDefault();
        const n = (i + step + tables.length) % tables.length;
        pick(n);
        radios[n].focus();
      });
      bar.append(b);
      return b;
    });
    const pick = (n: number) => {
      tables.forEach((t, i) => {
        t.hidden = i !== n;
      });
      radios.forEach((b, i) => {
        b.setAttribute("aria-checked", String(i === n));
        b.tabIndex = i === n ? 0 : -1;
      });
      measure();
    };
    box.prepend(bar);
    box.classList.add("is-switched");
    pick(0);
  } else measure();
}

document.documentElement.classList.add("ready");
