// Hand-curated sections of the index. Any synced repo not listed here lands in the fallback section,
// so a new repo shows up on the next build even before it is filed.
export interface Group {
  id: string;
  title: string;
  blurb: string;
  repos: string[];
}

export const groups: Group[] = [
  {
    id: "aws",
    title: "AWS, drawn",
    blurb: "Interactive maps of how AWS actually works, from credentials to cables. English and Japanese.",
    repos: ["aws-credentials", "aws-connectivity", "aws-s3"],
  },
  {
    id: "security",
    title: "Identity & security",
    blurb: "Policy engines side by side, standards worth watching, a zero-day taken apart, and how attackers get in.",
    repos: ["authz-side-by-side", "identity-deep-dive", "ransomware-via-vpn", "php2shell-anatomy"],
  },
  {
    id: "writing",
    title: "Writing",
    blurb: "Where the deep dives end up as articles.",
    repos: ["dev.to"],
  },
  {
    id: "tools",
    title: "Tools",
    blurb: "Runs on your own machine, next to Claude Code.",
    repos: ["claude-code-retro"],
  },
];

export const fallback: Omit<Group, "repos"> = {
  id: "fresh",
  title: "New",
  blurb: "Just published and not filed yet.",
};

// What each project is, shown in the index. Anything not listed is a "Site" if it has one, else a "Repo".
export const kinds: Record<string, string> = {
  "aws-credentials": "Explainer",
  "aws-connectivity": "Explainer",
  "aws-s3": "Atlas",
  "authz-side-by-side": "Explainer",
  "identity-deep-dive": "Tracker",
  "ransomware-via-vpn": "Report",
  "php2shell-anatomy": "Advisory",
  "dev.to": "Articles",
  "claude-code-retro": "CLI",
};
