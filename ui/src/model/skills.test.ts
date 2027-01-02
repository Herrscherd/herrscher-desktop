import { describe, expect, it } from "vitest";
import { translator } from "../i18n";
import {
  filterSkills,
  learnedSkillsAwaitingApproval,
  offeredSkills,
  parseSkillList,
  type SkillOption,
  skillOriginText,
  skillQualifiers,
  skillStateKey,
  skillTint,
  skillTints,
} from "./skills";

const library: SkillOption[] = [
  {
    name: "rust-book",
    label: "rust-book",
    owner: "",
    origin: "learned",
    scope: "",
    description: "Livre maison pour le Rust",
    state: "active",
    approved: true,
    lastSeen: null,
    path: "",
    offered: true,
    sessions: null,
  },
  {
    name: "ui-polish",
    label: "ui-polish",
    owner: "",
    origin: "installed",
    scope: "",
    description: "Finir une interface",
    state: "",
    approved: null,
    lastSeen: null,
    path: "/skills/ui-polish",
    offered: true,
    sessions: null,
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
          scope: "agent",
          description: "d",
          state: "active",
          approved: true,
          lastSeen: "2026-12-01T10:00:00Z",
          path: "/s",
          offered: true,
          sessions: null,
        },
      ]),
    );
    expect(skills).toEqual([
      {
        name: "agents/rust/skills/rust-book",
        label: "rust-book",
        owner: "rust",
        origin: "learned",
        scope: "agent",
        description: "d",
        state: "active",
        approved: true,
        lastSeen: "2026-12-01T10:00:00Z",
        path: "/s",
        offered: true,
        sessions: null,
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

  it("reads the owning agent from the agents list, else from the learned key", () => {
    const [agentScoped, projectScoped, installed] =
      parseSkillList(
        JSON.stringify([
          {
            name: "agents/ganyu/skills/deploy",
            label: "deploy",
            origin: "learned",
            scope: "agent",
            agents: ["ganyu"],
          },
          {
            name: "agents/rust/skills/deploy",
            label: "deploy",
            origin: "learned",
            scope: "project",
          },
          { name: "deploy", label: "deploy", origin: "installed", scope: "user" },
        ]),
      ) ?? [];
    expect(agentScoped?.owner).toBe("ganyu");
    expect(projectScoped?.owner).toBe("rust");
    expect(installed?.owner).toBe("");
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
        owner: "",
        origin: "learned",
        scope: "",
        description: "",
        state: "",
        approved: false,
        lastSeen: "2026-12-01",
        path: "",
        offered: true,
        sessions: null,
      },
      {
        name: "worktree-pr",
        label: "worktree-pr",
        owner: "",
        origin: "learned",
        scope: "",
        description: "",
        state: "",
        approved: true,
        lastSeen: null,
        path: "",
        offered: true,
        sessions: null,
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

  it("defaults the optional fields and leaves out a row without a name", () => {
    expect(parseSkillList('[{"name":"a","origin":"learned"}]')).toEqual([
      {
        name: "a",
        label: "a",
        owner: "",
        origin: "learned",
        scope: "",
        description: "",
        state: "",
        approved: false,
        lastSeen: null,
        path: "",
        offered: true,
        sessions: null,
      },
    ]);
    expect(parseSkillList('[{"name":"a"},{"origin":"root"}]')?.map(({ name }) => name)).toEqual([
      "a",
    ]);
    expect(parseSkillList("{}")).toBeNull();
    expect(parseSkillList("pas du json")).toBeNull();
  });

  it("rejects the whole list when one entry is not a row", () => {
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

describe("skillOriginText", () => {
  it("names a known origin in the interface language and keeps an unknown one", () => {
    expect(skillOriginText("installed", translator("fr"))).toBe("installée");
    expect(skillOriginText("learned", translator("en"))).toBe("learned");
    expect(skillOriginText("library", translator("fr"))).toBe("bibliothèque");
    expect(skillOriginText("équipe", translator("fr"))).toBe("équipe");
  });
});

describe("skillTint", () => {
  it("returns the same colour from the palette for the same name", () => {
    expect(skillTint("rust-book")).toBe(skillTint("rust-book"));
    expect(skillTints).toContain(skillTint("rust-book"));
    expect(skillTints).toContain(skillTint("8axesreview"));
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
    owner: "",
    origin: "learned",
    scope: "",
    description: "",
    state: "active",
    approved,
    lastSeen: null,
    path: "",
    offered: true,
    sessions: null,
  };
}

describe("offeredSkills", () => {
  it("keeps only the skills the engine proposes", () => {
    const hidden: SkillOption = { ...learnedSkill("deploy", false), offered: false };
    const shown: SkillOption = { ...learnedSkill("deploy", true), owner: "ganyu" };
    expect(offeredSkills([hidden, shown])).toEqual([shown]);
    expect(offeredSkills([hidden])).toEqual([]);
  });
});

describe("skillQualifiers", () => {
  function labelled(name: string, label: string, owner: string): SkillOption {
    return { ...learnedSkill(name, true), label, owner };
  }

  it("qualifies each row of a shared label with its owning agent", () => {
    const skills = [
      labelled("agents/ganyu/skills/deploy", "deploy", "ganyu"),
      labelled("agents/rust/skills/deploy", "deploy", "rust"),
    ];
    expect(skillQualifiers(skills)).toEqual(
      new Map([
        ["agents/ganyu/skills/deploy", "ganyu"],
        ["agents/rust/skills/deploy", "rust"],
      ]),
    );
  });

  it("qualifies an agent named like its skill by that agent", () => {
    const skills = [
      labelled("agents/deploy/skills/deploy", "deploy", "deploy"),
      labelled("agents/rust/skills/deploy", "deploy", "rust"),
    ];
    expect(skillQualifiers(skills)).toEqual(
      new Map([
        ["agents/deploy/skills/deploy", "deploy"],
        ["agents/rust/skills/deploy", "rust"],
      ]),
    );
  });

  it("leaves a row alone when its label is unique", () => {
    const skills = [
      labelled("agents/ganyu/skills/deploy", "deploy", "ganyu"),
      labelled("agents/rust/skills/backfill", "backfill", "rust"),
    ];
    expect(skillQualifiers(skills)).toEqual(new Map());
  });

  it("qualifies an installed skill that shares a label by its name, not repeating the label", () => {
    const installed = { ...labelled("deploy", "deploy", ""), origin: "installed" };
    const learned = labelled("agents/ganyu/skills/deploy", "deploy", "ganyu");
    expect(skillQualifiers([installed, learned])).toEqual(
      new Map([["agents/ganyu/skills/deploy", "ganyu"]]),
    );
    const configured = labelled("/roots/deploy", "deploy", "");
    expect(skillQualifiers([configured, learned])).toEqual(
      new Map([
        ["/roots/deploy", "/roots/deploy"],
        ["agents/ganyu/skills/deploy", "ganyu"],
      ]),
    );
  });
});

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

  it("never lists an archived learned skill, even one not approved", () => {
    const archived: SkillOption = { ...learnedSkill("x", false), state: "archived" };
    expect(learnedSkillsAwaitingApproval([archived])).toEqual([]);
  });
});
