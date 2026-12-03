// Groups the synced repos into the sections of the index, in the curated order.
import { fallback, groups, kinds } from "../data/groups.ts";
import repos from "../data/repos.json";

export type Repo = (typeof repos)[number];

export interface Section {
  id: string;
  title: string;
  blurb: string;
  repos: Repo[];
}

export function sections(): Section[] {
  const byName = new Map(repos.map((r) => [r.name, r]));
  const filed = new Set(groups.flatMap((g) => g.repos));
  const out: Section[] = groups.map((g) => ({
    ...g,
    repos: g.repos.flatMap((name) => byName.get(name) ?? []),
  }));
  // A repo not filed in groups.ts still shows up, in its own section at the end.
  const fresh = repos.filter((r) => !filed.has(r.name));
  if (fresh.length) out.push({ ...fallback, repos: fresh });
  return out.filter((s) => s.repos.length > 0);
}

// Section numbers in the index: 01, 02, ...
export const sectionNo = (i: number) => String(i + 1).padStart(2, "0");

export function ago(iso: string, now = Date.now()): string {
  const days = Math.floor((now - Date.parse(iso)) / 86_400_000);
  if (days < 1) return "today";
  if (days === 1) return "yesterday";
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return months === 1 ? "a month ago" : `${months} months ago`;
  const years = Math.floor(months / 12);
  return years === 1 ? "a year ago" : `${years} years ago`;
}

// Sites under the same Pages origin can be previewed in a frame; anything else is a normal link.
export function framable(r: Repo): string | null {
  return r.homepage?.startsWith("https://0-draft.github.io/") ? r.homepage : null;
}

// The project's own site, unless the homepage only points back at the repo.
export function site(r: Repo): string | null {
  return r.homepage && !r.homepage.startsWith(r.url) ? r.homepage : null;
}

export const host = (url: string) => url.replace(/^https:\/\//, "").replace(/\/$/, "");

export function kind(r: Repo): string {
  return kinds[r.name] ?? (framable(r) ? "Site" : "Repo");
}
