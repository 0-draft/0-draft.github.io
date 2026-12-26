// Refreshes everything the site reads at build time:
//   src/data/repos.json     public, non-fork, not retired repos of the org; archived ones only while their site is up
//   src/data/articles.json  latest dev.to articles
// A source that fails keeps its previous file, so one flaky API never breaks the build.
import { readFile, writeFile } from "node:fs/promises";

const ORG = "0-draft";
const SKIP = new Set([".github", `${ORG}.github.io`]);
const DEVTO_USER = "kanywst";
// A repo that was merged into another or retired says so in its description and leaves the index,
// even when its old Pages site is still up to redirect.
const RETIRED = /^\[(Retired|Merged into [^\]]+)\]|^\[Archived\] Merged into /;
// Archiving a repo leaves its Pages site running, so a finished project with a site stays listed.
const listed = (r: any) => !r.archived || (r.has_pages && https(r.homepage, `${ORG}.github.io`) !== null);
const data = (file: string) => new URL(`../src/data/${file}`, import.meta.url);

const ghHeaders: Record<string, string> = {
  Accept: "application/vnd.github+json",
  "X-GitHub-Api-Version": "2022-11-28",
};
const token = process.env.GITHUB_TOKEN ?? process.env.GH_TOKEN;
if (token) ghHeaders.Authorization = `Bearer ${token}`;

// Links that reach the page from an API are kept only when they are plain https URLs.
function https(url: unknown, host?: string): string | null {
  try {
    const u = new URL(String(url));
    return u.protocol === "https:" && (!host || u.hostname === host) ? u.href : null;
  } catch {
    return null;
  }
}

async function get(url: string, headers: Record<string, string> = {}): Promise<Response> {
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res;
}

async function repos() {
  const all: any[] = [];
  for (let page = 1; ; page++) {
    const res = await get(`https://api.github.com/orgs/${ORG}/repos?type=public&per_page=100&page=${page}`, ghHeaders);
    const batch = await res.json();
    all.push(...batch);
    if (batch.length < 100) break;
  }
  return all
    .filter((r) => listed(r) && !r.fork && !r.private && !SKIP.has(r.name) && !RETIRED.test(r.description ?? ""))
    .map((r) => ({
      name: r.name,
      // An archived repo's description can't be edited, so a leading "(Archived)" is dropped here.
      description: (r.description ?? "").replace(/^\(Archived\)\s*/, ""),
      url: r.html_url,
      homepage: https(r.homepage),
      language: r.language,
      topics: r.topics ?? [],
      stars: r.stargazers_count,
      createdAt: r.created_at,
      pushedAt: r.pushed_at,
    }))
    .sort((a, b) => b.pushedAt.localeCompare(a.pushedAt));
}

async function articles() {
  const res = await get(`https://dev.to/api/articles?username=${DEVTO_USER}&per_page=8`);
  return (await res.json())
    .map((a: any) => ({
      title: a.title,
      url: https(a.url, "dev.to"),
      publishedAt: a.published_at,
      reactions: a.public_reactions_count ?? a.positive_reactions_count,
      tags: a.tag_list,
      readingMinutes: a.reading_time_minutes,
    }))
    .filter((a: { url: string | null }) => a.url);
}

let failed = 0;
for (const [file, load] of [
  ["repos.json", repos],
  ["articles.json", articles],
] as const) {
  try {
    const value = await load();
    // An empty answer is a failure too: an org rename or a token change must not empty the page.
    if (Array.isArray(value) ? value.length === 0 : Object.keys(value).length === 0) {
      throw new Error("empty response");
    }
    await writeFile(data(file), `${JSON.stringify(value, null, 2)}\n`);
    console.log(`ok    ${file}`);
  } catch (err) {
    failed++;
    const kept = await readFile(data(file), "utf8").then(
      () => "kept the previous file",
      () => "and there is no previous file",
    );
    console.warn(`fail  ${file}: ${(err as Error).message} (${kept})`);
  }
}
if (failed === 2) process.exit(1);
