import { describe, expect, it } from "vitest";
import { groups, kinds } from "../data/groups.ts";
import repos from "../data/repos.json";
import { ago, framable, host, kind, type Repo, sectionNo, sections, site } from "./projects.ts";

const DAY = 86_400_000;
const now = Date.parse("2026-10-24T00:00:00Z");
const before = (days: number) => new Date(now - days * DAY).toISOString();

describe("ago", () => {
  it.each([
    [0, "today"],
    [1, "yesterday"],
    [5, "5 days ago"],
    [31, "a month ago"],
    [95, "3 months ago"],
    [400, "a year ago"],
    [800, "2 years ago"],
  ])("%i days → %s", (days, text) => {
    expect(ago(before(days), now)).toBe(text);
  });
});

describe("framable", () => {
  const repo = (homepage: string | null) => ({ ...repos[0], homepage }) as Repo;

  it("previews sites on the org's Pages origin", () => {
    expect(framable(repo("https://0-draft.github.io/aws-connectivity/"))).toBe(
      "https://0-draft.github.io/aws-connectivity/",
    );
  });

  it("leaves everything else to a normal link", () => {
    expect(framable(repo("https://dev.to/kanywst"))).toBeNull();
    expect(framable(repo("https://0-draft.github.io.evil.example/"))).toBeNull();
    expect(framable(repo(null))).toBeNull();
  });
});

describe("site", () => {
  const repo = (homepage: string | null) => ({ ...repos[0], homepage }) as Repo;

  it("ignores a homepage that only points back at the repo", () => {
    expect(site(repo(`${repos[0].url}#readme`))).toBeNull();
    expect(site(repo(null))).toBeNull();
    expect(site(repo("https://0-draft.github.io/goi/"))).toBe("https://0-draft.github.io/goi/");
  });

  it("prints the host without scheme or trailing slash", () => {
    expect(host("https://0-draft.github.io/goi/")).toBe("0-draft.github.io/goi");
  });
});

describe("sections", () => {
  const all = sections();
  const listed = all.flatMap((s) => s.repos.map((r) => r.name));

  it("lists every synced repo exactly once", () => {
    expect([...listed].sort()).toEqual(repos.map((r) => r.name).sort());
  });

  it("keeps the curated order inside each group", () => {
    for (const g of groups) {
      const section = all.find((s) => s.id === g.id);
      const synced = g.repos.filter((name) => repos.some((r) => r.name === name));
      expect(section?.repos.map((r) => r.name) ?? []).toEqual(synced);
    }
  });

  it("numbers sections with two digits", () => {
    expect(sectionNo(0)).toBe("01");
    expect(sectionNo(11)).toBe("12");
  });
});

describe("kind", () => {
  it("names every filed repo, and falls back on whether it has a site", () => {
    for (const name of groups.flatMap((g) => g.repos)) expect(kinds[name], name).toBeDefined();
    expect(kind({ ...repos[0], name: "zz-new", homepage: null } as Repo)).toBe("Repo");
    expect(kind({ ...repos[0], name: "zz-new", homepage: "https://0-draft.github.io/zz/" } as Repo)).toBe("Site");
  });
});
