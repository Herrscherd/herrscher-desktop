import { describe, expect, it } from "vitest";
import {
  carriesSecret,
  foundStateKey,
  parseFoundSkills,
  parseProjections,
  parseRepoReports,
  shownOrigin,
} from "./skillSources";

describe("an origin that carries a secret", () => {
  it.each([
    "https://jeton@example.com/a/b",
    "https://user:jeton@example.com/a/b",
    "HTTPS://jeton@example.com/a/b",
    "user:jeton@example.com/a/b",
    "ssh://git:jeton@example.com/a/b",
    "https://example.com/a/b?token=jeton",
    "https://example.com/a/b#jeton",
  ])("is refused and never shown: %s", (origin) => {
    expect(carriesSecret(origin)).toBe(true);
    expect(shownOrigin(origin)).not.toContain("jeton");
  });

  it.each([
    "vskstudio/skills",
    "git@example.com:a/b.git",
    "ssh://git@example.com/a/b",
    "https://example.com/a/b@2",
  ])("lets a plain address through: %s", (origin) => {
    expect(carriesSecret(origin)).toBe(false);
  });

  it("keeps the login of a short ssh address", () => {
    expect(shownOrigin("git@example.com:a/b.git")).toBe("git@example.com:a/b.git");
  });
});

describe("parseFoundSkills", () => {
  it("reads null as no skill found on the machine", () => {
    expect(parseFoundSkills("null")).toEqual([]);
    expect(parseFoundSkills("{")).toBeNull();
  });

  it("names a state it does not know as unknown", () => {
    expect(foundStateKey("absent")).toBe("skills.found.state.absent");
    expect(foundStateKey("moved")).toBe("skills.state.unknown");
  });
});

describe("parseRepoReports", () => {
  it("reads one report or several and keeps only what happened", () => {
    const report = {
      origin: "vskstudio/skills",
      announced: ["a"],
      created: [],
      refused: [{ name: "b", code: "x", reason: "illisible" }],
    };
    const one = parseRepoReports(JSON.stringify(report));
    expect(one).toMatchObject([
      {
        outcomes: [{ outcome: "announced", names: ["a"] }],
        refused: [{ name: "b", reason: "illisible" }],
      },
    ]);
    expect(parseRepoReports(JSON.stringify([report]))).toEqual(one);
  });

  it("refuses a reply with a report that names no repository", () => {
    expect(parseRepoReports('[{"announced":["a"]}]')).toBeNull();
  });
});

describe("parseProjections", () => {
  it("falls back to the provider when the daemon gives no name or initials", () => {
    expect(parseProjections('[{"provider":"grok","mode":"relayed"}]')).toEqual([
      { provider: "grok", name: "grok", initials: "G", color: "", mode: "relayed" },
    ]);
  });

  it("refuses a mode it cannot explain", () => {
    expect(parseProjections('[{"provider":"grok","mode":"copied"}]')).toBeNull();
  });
});
