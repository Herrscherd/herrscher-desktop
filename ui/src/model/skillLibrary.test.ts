import { describe, expect, it } from "vitest";
import {
  isInLibrary,
  isReadOnly,
  type LibrarySkill,
  parseOwner,
  parseSkillSheet,
  parseSkillShelf,
  parseSkillVersions,
} from "./skillLibrary";

function only(row: object): LibrarySkill {
  const skill = parseSkillShelf(JSON.stringify([{ name: "rust-book", ...row }]))?.skills[0];
  if (skill === undefined) {
    throw new Error("the shelf lost its only skill");
  }
  return skill;
}

describe("parseSkillShelf", () => {
  it("keeps the readable skills and names the folders the daemon could not read", () => {
    const shelf = parseSkillShelf(
      JSON.stringify([
        { name: "rust-book" },
        {
          label: "broken",
          path: "/s/broken",
          fault: "frontmatter",
          reason: "frontmatter illisible",
        },
      ]),
    );
    expect(shelf?.skills.map((skill) => skill.name)).toEqual(["rust-book"]);
    expect(shelf?.faults).toEqual([{ path: "/s/broken", reason: "frontmatter illisible" }]);
  });

  it("refuses a reply that is not a list of rows", () => {
    expect(parseSkillShelf('{"skills":[]}')).toBeNull();
    expect(parseSkillShelf('["rust-book"]')).toBeNull();
  });

  it("leaves a weight and a version the daemon did not give unknown", () => {
    expect(only({ menuTokens: 0, version: "" })).toMatchObject({ menuTokens: null, version: null });
    expect(only({ menuTokens: 96, version: "14" })).toMatchObject({ menuTokens: 96, version: 14 });
  });

  it("tells a skill never shared from one whose sharing the daemon does not say", () => {
    expect(only({ everShared: false }).neverShared).toBe(true);
    expect(only({}).neverShared).toBe(false);
  });

  it("drops a provenance and a sign colour it does not know", () => {
    const skill = only({
      provenance: { kind: "ftp", name: "x" },
      sign: { initials: "RSX", hue: "teal" },
    });
    expect(skill.provenance).toBeNull();
    expect(skill.sign).toEqual({ initials: "RS", hue: null });
  });

  it("counts as part of the library only a skill with an owner", () => {
    expect(isInLibrary(only({ owner: "org:vsk" }))).toBe(true);
    expect(isInLibrary(only({ origin: "installed" }))).toBe(false);
  });

  it("keeps a skill shipped by a plugin read only", () => {
    expect(isReadOnly(only({ source: "plugin" }))).toBe(true);
    expect(isReadOnly(only({ source: "repo" }))).toBe(false);
  });
});

describe("parseOwner", () => {
  it.each([
    ["me", { kind: "me", name: "" }],
    ["org:vsk", { kind: "org", name: "vsk" }],
    ["project:a:b", { kind: "project", name: "a:b" }],
    ["org:", null],
    ["team:x", null],
  ])("reads %s", (label, owner) => {
    expect(parseOwner(label)).toEqual(owner);
  });
});

describe("parseSkillSheet and parseSkillVersions", () => {
  it("does not turn an uncounted opening into zero", () => {
    expect(parseSkillSheet('{"body":"# a","openTokens":0}')).toMatchObject({
      body: "# a",
      openTokens: null,
    });
  });

  it("drops a version without a number, since no command can go back to it", () => {
    expect(parseSkillVersions('[{"number":2,"at":"a","author":"b"},{"note":"x"}]')).toEqual([
      { number: 2, at: "a", author: "b", note: "" },
    ]);
  });
});
