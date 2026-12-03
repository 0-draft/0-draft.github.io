// Two small behaviours on top of a page that works without them:
// a Preview dialog that frames a project site in place, and folding the long README tables.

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

for (const button of document.querySelectorAll<HTMLButtonElement>("[data-preview]")) {
  button.addEventListener("click", () => show(button));
}

// The README tables are long; show the top of them until asked. Without a script they stay whole.
for (const box of document.querySelectorAll<HTMLElement>("[data-tables]")) {
  const more = box.querySelector<HTMLButtonElement>(".tables-more");
  if (!more) continue;
  box.classList.add("is-folded");
  more.hidden = false;
  more.addEventListener("click", () => {
    const folded = box.classList.toggle("is-folded");
    more.setAttribute("aria-expanded", String(!folded));
    more.textContent = folded ? "Show the whole table" : "Fold the table";
    if (folded) box.scrollIntoView({ block: "nearest" });
  });
}

// More than one README table: show one at a time behind a segmented switch.
for (const box of document.querySelectorAll<HTMLElement>("[data-tables]")) {
  const tables = [...box.querySelectorAll<HTMLElement>(".table")];
  if (tables.length < 2) continue;
  const bar = document.createElement("div");
  bar.className = "tables-switch";
  bar.setAttribute("role", "group");
  bar.setAttribute("aria-label", "Table");
  const buttons = tables.map((table, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = table.dataset.name ?? `Table ${i + 1}`;
    b.addEventListener("click", () => pick(i));
    bar.append(b);
    return b;
  });
  const pick = (n: number) => {
    tables.forEach((t, i) => {
      t.hidden = i !== n;
    });
    buttons.forEach((b, i) => {
      b.setAttribute("aria-pressed", String(i === n));
    });
  };
  box.prepend(bar);
  box.classList.add("is-switched");
  pick(0);
}

// A hairline under the top bar once the page has moved under it.
const onScroll = () => document.documentElement.classList.toggle("scrolled", window.scrollY > 8);
window.addEventListener("scroll", onScroll, { passive: true });
onScroll();

document.documentElement.classList.add("ready");
