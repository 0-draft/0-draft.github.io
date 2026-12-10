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
    blurb:
      "Policy engines side by side, standards worth watching, a zero-day taken apart, and how attackers get in and stay hidden.",
    repos: [
      "authz-side-by-side",
      "identity-deep-dive",
      "ransomware-via-vpn",
      "php2shell-anatomy",
      "why-hackers-dont-get-caught",
    ],
  },
  {
    id: "games",
    title: "Played in the README",
    blurb: "Open an issue to place a bet or make a move. GitHub Actions deals the cards and redraws the table.",
    repos: ["readme-casino"],
  },
  {
    id: "writing",
    title: "Writing",
    blurb: "Where the deep dives end up as articles.",
    repos: ["dev.to"],
  },
  {
    id: "culture",
    title: "Words & ways",
    blurb: "Japanese words worth using, and how engineers in other countries think and work. English and Japanese.",
    repos: ["goi", "wtfe"],
  },
  {
    id: "tools",
    title: "Tools",
    blurb: "Runs on your own machine, next to Claude Code.",
    repos: ["claude-code-retro", "claude-english-coach"],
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
  "why-hackers-dont-get-caught": "Explainer",
  "readme-casino": "Game",
  "dev.to": "Articles",
  goi: "Reference",
  wtfe: "Reference",
  "claude-code-retro": "CLI",
  "claude-english-coach": "Template",
};
