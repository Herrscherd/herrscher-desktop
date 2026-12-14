import { describe, expect, it } from "vitest";
import { filterSkills, parseSkillList, type SkillOption } from "./skills";

const library: SkillOption[] = [
  {
    name: "rust-book",
    origin: "learned",
    description: "Livre maison pour le Rust",
    state: "active",
    approved: true,
    lastSeen: "",
    path: "",
  },
  {
    name: "ui-polish",
    origin: "installed",
    description: "Finir une interface",
    state: "",
    approved: false,
    lastSeen: "",
    path: "/skills/ui-polish",
  },
];

describe("parseSkillList", () => {
  it("reads the state, sharing and path fields", () => {
    const skills = parseSkillList(
      JSON.stringify([
        {
          name: "ui-polish",
          origin: "installed",
          description: "d",
          state: "active",
          approved: true,
          lastSeen: "2026-12-01T10:00:00Z",
          path: "/s",
        },
      ]),
    );
    expect(skills).toEqual([
      {
        name: "ui-polish",
        origin: "installed",
        description: "d",
        state: "active",
        approved: true,
        lastSeen: "2026-12-01T10:00:00Z",
        path: "/s",
      },
    ]);
  });

  it("defaults the optional fields and rejects a nameless row", () => {
    expect(parseSkillList('[{"name":"a","origin":"learned"}]')).toEqual([
      {
        name: "a",
        origin: "learned",
        description: "",
        state: "",
        approved: false,
        lastSeen: "",
        path: "",
      },
    ]);
    expect(parseSkillList('[{"origin":"learned"}]')).toBeNull();
    expect(parseSkillList("{}")).toBeNull();
  });
});

describe("filterSkills", () => {
  it("filters by origin and by text in name or description", () => {
    expect(filterSkills(library, "all", "").map((skill) => skill.name)).toEqual([
      "rust-book",
      "ui-polish",
    ]);
    expect(filterSkills(library, "installed", "").map((skill) => skill.name)).toEqual([
      "ui-polish",
    ]);
    expect(filterSkills(library, "all", "  RUST ").map((skill) => skill.name)).toEqual([
      "rust-book",
    ]);
    expect(filterSkills(library, "learned", "polish")).toEqual([]);
  });
});
