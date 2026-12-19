import { describe, expect, it } from "vitest";
import {
  filterSkills,
  learnedSkillsAwaitingApproval,
  parseSkillList,
  type SkillOption,
  skillStateKey,
  skillTint,
} from "./skills";

const library: SkillOption[] = [
  {
    name: "rust-book",
    label: "rust-book",
    origin: "learned",
    description: "Livre maison pour le Rust",
    state: "active",
    approved: true,
    lastSeen: null,
    path: "",
    offered: true,
  },
  {
    name: "ui-polish",
    label: "ui-polish",
    origin: "installed",
    description: "Finir une interface",
    state: "",
    approved: null,
    lastSeen: null,
    path: "/skills/ui-polish",
    offered: true,
  },
];

describe("parseSkillList", () => {
  it("reads the state, sharing and path fields of a learned skill", () => {
    const skills = parseSkillList(
      JSON.stringify([
        {
          name: "agents/rust/skills/rust-book",
          label: "rust-book",
          origin: "learned",
          description: "d",
          state: "active",
          approved: true,
          lastSeen: "2026-12-01T10:00:00Z",
          path: "/s",
          offered: true,
        },
      ]),
    );
    expect(skills).toEqual([
      {
        name: "agents/rust/skills/rust-book",
        label: "rust-book",
        origin: "learned",
        description: "d",
        state: "active",
        approved: true,
        lastSeen: "2026-12-01T10:00:00Z",
        path: "/s",
        offered: true,
      },
    ]);
  });

  it("labels a row with its name when the daemon sends no label", () => {
    const [skill] =
      parseSkillList('[{"name":"ui-polish","origin":"installed","approved":false}]') ?? [];
    expect(skill?.label).toBe("ui-polish");
  });

  it("reads a skill the engine does not offer as not offered", () => {
    const [skill] =
      parseSkillList(
        '[{"name":"ui-polish","label":"ui-polish","origin":"installed","offered":false}]',
      ) ?? [];
    expect(skill?.offered).toBe(false);
  });

  it("treats a row without the offered field as offered, like an older daemon", () => {
    const [skill] = parseSkillList('[{"name":"ui-polish","origin":"installed"}]') ?? [];
    expect(skill?.offered).toBe(true);
  });

  it("reads the last use of each skill, null when the daemon has none", () => {
    expect(
      parseSkillList(
        JSON.stringify([
          { name: "release-herrscher", origin: "learned", approved: false, lastSeen: "2026-12-01" },
          { name: "worktree-pr", origin: "learned", approved: true },
        ]),
      ),
    ).toEqual([
      {
        name: "release-herrscher",
        label: "release-herrscher",
        origin: "learned",
        description: "",
        state: "",
        approved: false,
        lastSeen: "2026-12-01",
        path: "",
        offered: true,
      },
      {
        name: "worktree-pr",
        label: "worktree-pr",
        origin: "learned",
        description: "",
        state: "",
        approved: true,
        lastSeen: null,
        path: "",
        offered: true,
      },
    ]);
  });

  it("has no sharing for an installed skill, whatever the daemon sends", () => {
    const [skill] =
      parseSkillList('[{"name":"ui-polish","origin":"installed","approved":false}]') ?? [];
    expect(skill?.approved).toBeNull();
  });

  it("treats an empty last-seen date as never used, like an absent one", () => {
    const [skill] =
      parseSkillList('[{"name":"a","origin":"learned","approved":false,"lastSeen":""}]') ?? [];
    expect(skill?.lastSeen).toBeNull();
  });

  it("defaults the optional fields and rejects a nameless row", () => {
    expect(parseSkillList('[{"name":"a","origin":"learned"}]')).toEqual([
      {
        name: "a",
        label: "a",
        origin: "learned",
        description: "",
        state: "",
        approved: false,
        lastSeen: null,
        path: "",
        offered: true,
      },
    ]);
    expect(parseSkillList('[{"origin":"learned"}]')).toBeNull();
    expect(parseSkillList("{}")).toBeNull();
    expect(parseSkillList("pas du json")).toBeNull();
  });

  it("rejects the whole list when one row is malformed", () => {
    expect(parseSkillList('[{"name":"a","origin":"learned"},{"origin":"learned"}]')).toBeNull();
    expect(parseSkillList('[{"name":"a"},1]')).toBeNull();
  });
});

describe("skillStateKey", () => {
  it("labels each daemon state and treats an empty state as active", () => {
    expect(skillStateKey("")).toBe("skills.state.active");
    expect(skillStateKey("active")).toBe("skills.state.active");
    expect(skillStateKey("stale")).toBe("skills.state.stale");
    expect(skillStateKey("archived")).toBe("skills.state.archived");
  });

  it("falls back to an unknown label outside the daemon vocabulary", () => {
    expect(skillStateKey("paused")).toBe("skills.state.unknown");
  });

  it("does not read inherited object members as states", () => {
    expect(skillStateKey("constructor")).toBe("skills.state.unknown");
    expect(skillStateKey("toString")).toBe("skills.state.unknown");
    expect(skillStateKey("__proto__")).toBe("skills.state.unknown");
  });
});

describe("skillTint", () => {
  const palette = [
    "var(--hue-amber)",
    "var(--info)",
    "var(--ok)",
    "var(--agent)",
    "var(--skill-neutral)",
    "var(--hue-fuchsia)",
  ];

  it("returns the same colour from the palette for the same name", () => {
    expect(skillTint("rust-book")).toBe(skillTint("rust-book"));
    expect(palette).toContain(skillTint("rust-book"));
    expect(palette).toContain(skillTint("8axesreview"));
  });

  it("spreads names over the palette", () => {
    const names = [
      "rust-book",
      "8axesreview",
      "herrscher-release",
      "pixellab-pro",
      "deploy-ganyu",
      "backfill-sans-notif",
      "ui-polish",
    ];
    expect(new Set(names.map(skillTint)).size).toBeGreaterThan(1);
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

function learnedSkill(name: string, approved: boolean): SkillOption {
  return {
    name,
    label: name,
    origin: "learned",
    description: "",
    state: "active",
    approved,
    lastSeen: null,
    path: "",
    offered: true,
  };
}

describe("learnedSkillsAwaitingApproval", () => {
  it("lists the learned skills whose sharing is not approved yet", () => {
    const skills: SkillOption[] = [
      learnedSkill("a", false),
      learnedSkill("b", true),
      learnedSkill("c", false),
    ];
    expect(learnedSkillsAwaitingApproval(skills).map((skill) => skill.name)).toEqual(["a", "c"]);
  });

  it("never lists an installed skill, even one flagged as not approved", () => {
    expect(learnedSkillsAwaitingApproval(library)).toEqual([]);
    const installedFlagged: SkillOption = { ...learnedSkill("x", false), origin: "installed" };
    expect(learnedSkillsAwaitingApproval([installedFlagged])).toEqual([]);
  });
});
