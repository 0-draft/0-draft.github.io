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
    repos: ["aws-credentials", "aws-connectivity", "aws-s3", "aws-deepdive", "aws-notes"],
  },
  {
    id: "security",
    title: "Identity & security",
    blurb:
      "Policy engines side by side, standards worth watching, a zero-day taken apart, and how attackers get in and stay hidden.",
    repos: [
      "authz-side-by-side",
      "zanzibar-paper",
      "identity-deep-dive",
      "ransomware-via-vpn",
      "php2shell-anatomy",
      "why-hackers-dont-get-caught",
      "chainscope",
    ],
  },
  {
    id: "ai",
    title: "AI, sourced",
    blurb: "How people build with AI, what shipped each week, and how to make a logo after cancelling a subscription.",
    repos: ["ai-methods.sh", "ai-timeline", "draw-without-gemini"],
  },
  {
    id: "systems",
    title: "How things work",
    blurb: "Everyday software, followed one step at a time.",
    repos: ["how-chat-apps-work"],
  },
  {
    id: "culture",
    title: "Words & ways",
    blurb:
      "Japanese words worth using, how engineers in other countries think and work, and comics about the job. English and Japanese.",
    repos: ["goi", "wtfe", "engineering-comics"],
  },
  {
    id: "games",
    title: "Games",
    blurb:
      "Break back into the company that replaced you, or sit down at a 3D blackjack table. Both run in the browser.",
    repos: ["hypebreak", "smoke-and-felt"],
  },
  {
    id: "life",
    title: "Off the clock",
    blurb: "Lifting and eating, written down.",
    repos: ["muscle", "i-ate-out"],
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
  "why-hackers-dont-get-caught": "Explainer",
  "zanzibar-paper": "Translation",
  chainscope: "Explainer",
  "aws-deepdive": "Reports",
  "aws-notes": "Notes",
  "ai-methods.sh": "Guide",
  "ai-timeline": "Tracker",
  "draw-without-gemini": "Guide",
  "how-chat-apps-work": "Explainer",
  goi: "Reference",
  wtfe: "Reference",
  "engineering-comics": "Comics",
  hypebreak: "Game",
  "smoke-and-felt": "Game",
  muscle: "Notes",
  "i-ate-out": "Log",
  "dev.to": "Articles",
  "claude-code-retro": "CLI",
};
