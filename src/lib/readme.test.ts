import { describe, expect, it } from "vitest";
import { liveRegion, parseBlocks, parseGame, readmeUrl, sizeFamily } from "./readme.ts";

const IMG = "https://raw.githubusercontent.com/0-draft/readme-casino/main/.github/cards";
const ISSUE = "https://github.com/0-draft/readme-casino/issues/new?title=baccarat%7Cbet+player&amp;body=go";

const readme = (body: string) =>
  `# Casino\n\n## Baccarat\n\n<!-- BACCARAT:START -->\n${body}\n<!-- BACCARAT:END -->\n\n## How it works\n`;

describe("liveRegion", () => {
  it("returns the text between the markers", () => {
    expect(liveRegion(readme("<p>hi</p>"), "BACCARAT")).toContain("<p>hi</p>");
  });

  it("returns null when a marker is missing or out of order", () => {
    expect(liveRegion("<!-- BACCARAT:START --> no end", "BACCARAT")).toBeNull();
    expect(liveRegion("<!-- BACCARAT:END --> <!-- BACCARAT:START -->", "BACCARAT")).toBeNull();
  });
});

describe("parseBlocks", () => {
  it("reads a <pre> board into rows, linking only cells that open a move", () => {
    const pre = `<pre><a href="${ISSUE}"><img src="${IMG}/seat-player.svg" align="top" alt="player"></a><a href="https://github.com/0-draft/readme-casino#baccarat"><img src="${IMG}/empty.svg" align="top" alt=""></a>
<a href="${ISSUE}"><img src="${IMG}/4H.svg" align="top" alt="four of hearts"></a></pre>`;
    const [grid] = parseBlocks(pre);
    expect(grid).toEqual({
      kind: "grid",
      rows: [
        [
          {
            href: "https://github.com/0-draft/readme-casino/issues/new?title=baccarat%7Cbet+player&body=go",
            src: `${IMG}/seat-player.svg`,
            alt: "player",
          },
          { href: null, src: `${IMG}/empty.svg`, alt: "" },
        ],
        [
          {
            href: "https://github.com/0-draft/readme-casino/issues/new?title=baccarat%7Cbet+player&body=go",
            src: `${IMG}/4H.svg`,
            alt: "four of hearts",
          },
        ],
      ],
    });
  });

  it("drops images that are not hosted in the org and links that leave GitHub", () => {
    const pre = `<pre><a href="https://evil.example/x"><img src="${IMG}/seat-player.svg" alt="a"></a><a href="${ISSUE}"><img src="https://evil.example/x.svg" alt="b"></a></pre>`;
    const [grid] = parseBlocks(pre);
    expect(grid).toEqual({ kind: "grid", rows: [[{ href: null, src: `${IMG}/seat-player.svg`, alt: "a" }]] });
  });

  it("turns a paragraph into text and link segments with entities decoded", () => {
    const [p] = parseBlocks(
      `<p align="center">Last move &amp; more · <a href="${ISSUE}">Resign</a> <a href="javascript:alert(1)">bad</a></p>`,
    );
    expect(p).toEqual({
      kind: "text",
      segs: [
        { text: "Last move & more · " },
        {
          text: "Resign",
          href: "https://github.com/0-draft/readme-casino/issues/new?title=baccarat%7Cbet+player&body=go",
        },
        { text: " " },
        { text: "bad" },
      ],
    });
  });

  it("decodes numeric references in one pass, never twice", () => {
    const [p] = parseBlocks("<p>it&#x27;s &#39;fine&#39; &amp;#39; &amp;lt;b&amp;gt;</p>");
    expect(p).toEqual({ kind: "text", segs: [{ text: "it's 'fine' &#39; &lt;b&gt;" }] });
  });

  it("leaves no markup behind in link text, even when tags are nested to dodge one pass", () => {
    const [p] = parseBlocks(`<p><a href="${ISSUE}"><scr<b>ipt>alert(1)<b>y</b></a></p>`);
    if (p.kind !== "text") throw new Error("expected text");
    expect(p.segs).toHaveLength(1);
    expect(p.segs[0].text).not.toMatch(/[<>]/);
    expect(p.segs[0].text).toContain("alert(1)y");
  });

  it("survives references that name no real character", () => {
    const [p] = parseBlocks("<p>a&#x110000;b&#xD800;c&#0;d&bogus;e</p>");
    expect(p).toEqual({ kind: "text", segs: [{ text: "a\ufffdb\ufffdc\ufffdd&bogus;e" }] });
  });

  it("reads a table's head and its body cell by cell", () => {
    const [t] = parseBlocks(
      `<table align="center"><thead><tr><th>Hand</th><th></th></tr></thead><tbody><tr><td><code>2026-10-14</code></td><td><a href="https://github.com/kanywst">@kanywst</a></td></tr></tbody></table>`,
    );
    expect(t).toEqual({
      kind: "table",
      head: ["Hand", ""],
      rows: [[[{ text: "2026-10-14" }], [{ text: "@kanywst", href: "https://github.com/kanywst" }]]],
    });
  });

  it.each([
    "https://github.com.evil.example/x",
    "https://github.com@evil.example/x",
    "https://user:pw@github.com/x",
    "http://github.com/x",
    "//github.com/x",
    "javascript:alert(1)",
  ])("refuses the look-alike link %s", (href) => {
    const [p] = parseBlocks(`<p><a href="${href}">x</a></p>`);
    expect(p).toEqual({ kind: "text", segs: [{ text: "x" }] });
  });

  it.each([
    "https://raw.githubusercontent.com/0-draft/../someone/x/main/a.svg",
    "https://raw.githubusercontent.com.evil.example/0-draft/a.svg",
    "https://raw.githubusercontent.com/someone/0-draft/a.svg",
  ])("refuses the look-alike image %s", (src) => {
    expect(parseBlocks(`<pre><a href="${ISSUE}"><img src="${src}" alt="x"></a></pre>`)).toEqual([]);
  });

  it("keeps blocks in document order", () => {
    const kinds = parseBlocks(`<p>a</p><pre><a href="${ISSUE}"><img src="${IMG}/x.svg" alt=""></a></pre><p>b</p>`).map(
      (b) => b.kind,
    );
    expect(kinds).toEqual(["text", "grid", "text"]);
  });
});

describe("parseGame", () => {
  it("parses the region for the named game", () => {
    expect(parseGame("baccarat", readme("<p>Place a bet</p>"))).toEqual([
      { kind: "text", segs: [{ text: "Place a bet" }] },
    ]);
  });

  it("returns null for a README without the game's markers", () => {
    expect(parseGame("blackjack", readme("<p>x</p>"))).toBeNull();
  });

  it("keeps two games in one README apart", () => {
    const md =
      "<!-- BLACKJACK:START --><p>hit</p><!-- BLACKJACK:END --><!-- BACCARAT:START --><p>bet</p><!-- BACCARAT:END -->";
    expect(parseGame("blackjack", md)).toEqual([{ kind: "text", segs: [{ text: "hit" }] }]);
    expect(parseGame("baccarat", md)).toEqual([{ kind: "text", segs: [{ text: "bet" }] }]);
  });
});

describe("readmeUrl", () => {
  it("reads both tables from 0-draft/readme-casino", () => {
    const url = "https://raw.githubusercontent.com/0-draft/readme-casino/main/README.md";
    expect(readmeUrl("blackjack")).toBe(url);
    expect(readmeUrl("baccarat")).toBe(url);
  });
});

describe("sizeFamily", () => {
  const card = (f: string) => `https://raw.githubusercontent.com/0-draft/readme-casino/main/.github/cards/${f}.svg`;

  it("puts every card and the blank card back in one family", () => {
    expect(new Set(["JS", "2C", "TD", "AH", "blank"].map((f) => sizeFamily(card(f))))).toEqual(new Set(["card"]));
  });

  it("groups the other pieces by their name", () => {
    expect(sizeFamily(card("seat-player"))).toBe(sizeFamily(card("seat-banker-won")));
    expect(sizeFamily(card("chip1"))).toBe(sizeFamily(card("chip25")));
    expect(sizeFamily(card("bead-B"))).toBe(sizeFamily(card("bead-empty")));
    expect(sizeFamily(card("spot-tie"))).toBe(sizeFamily(card("spot-bpair")));
    expect(sizeFamily(card("seat-player"))).not.toBe(sizeFamily(card("spot-player")));
    expect(sizeFamily(card("chip5"))).not.toBe(sizeFamily(card("5D")));
  });
});
