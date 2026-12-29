# 0-draft.github.io

<img alt="The 0-draft seal, typeset from the names of its projects" src="public/og.jpg">

The [0-draft](https://github.com/0-draft) home page. It lists every public project in the org, with a screenshot and a preview: <https://0-draft.github.io/>.

A daily job syncs the org's public repos and the latest dev.to articles, then deploys. Forks, archived repos without a Pages site, and repos whose description starts with `[Retired]` or `[Merged into ...]` are left out. If a source fails, the page keeps the previous data.

## Adding a repo

1. Add its name to a group in `src/data/groups.ts`, and its kind to `kinds` there. Until then it shows up in a "New" section.
2. Run `node scripts/shoot.ts` to take its screenshot, `src/assets/shots/<repo>.png`. The Monday workflow `shots.yml` also takes missing ones and opens a pull request. Run it by hand with "retake all" after the sites change.

## Develop

Requires Node 22.23.4 or newer and pnpm.

```sh
pnpm install
pnpm sync      # needs network; set GITHUB_TOKEN to avoid rate limits
pnpm dev
pnpm check     # biome + astro check
pnpm test      # vitest
pnpm build
pnpm e2e       # playwright against dist/
```

`scripts/sync.ts` writes `src/data/`, `src/lib/projects.ts` turns the groups into sections, and `src/scripts/` holds the seal and the preview dialog.

`claude-review.yml` needs a `CLAUDE_CODE_OAUTH_TOKEN` secret from `claude setup-token`.
