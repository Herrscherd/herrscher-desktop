import { describe, expect, it } from "vitest";
import { translator } from "../i18n";
import type { AgentOption } from "./agents";
import type { SkillBoard } from "./skillBoard";
import { type LibrarySkill, parseSkillShelf } from "./skillLibrary";
import type { SkillProposal } from "./skillProposals";
import type { FoundSkill } from "./skillSources";
import {
  agentsText,
  foundParts,
  hasFacts,
  libraryFigures,
  listedSkills,
  loadedBy,
  localDay,
  ownerGroups,
  shownSkill,
  signTint,
  skillMark,
  skillPlace,
  skillTokens,
} from "./skillView";

const t = translator("fr");

function shelf(...rows: object[]): LibrarySkill[] {
  return parseSkillShelf(JSON.stringify(rows))?.skills ?? [];
}

function one(row: object): LibrarySkill {
  const [skill] = shelf({ name: "rust-book", owner: "org:vsk", version: "14", ...row });
  if (skill === undefined) {
    throw new Error("the shelf lost its only skill");
  }
  return skill;
}

const learned = { owner: "", agents: ["Rin"], origin: "learned", approved: true };
const diverged = {
  copies: [{ name: "a", root: "r", path: "p", state: "diverged", host: "white" }],
};
const proposal: SkillProposal = {
  skill: "rust-book",
  id: "1",
  base: 14,
  author: "Rin",
  session: "",
  note: "",
};

function agents(...names: string[]): AgentOption[] {
  return names.map((name) => ({ name }) as AgentOption);
}

function found(name: string, root: string, project = ""): FoundSkill {
  return { name, root, project, state: "absent", shipped: false, reason: "" };
}

describe("listedSkills", () => {
  const skills = shelf(
    { name: "a", owner: "org:vsk", description: "Du Rust" },
    { name: "b", owner: "me" },
    { name: "c", ...learned },
  );

  it.each([
    ["all", ["a", "b", "c"]],
    ["org", ["a"]],
    ["me", ["b"]],
    ["project", []],
    ["learned", ["c"]],
  ] as const)("filters on %s", (filter, names) => {
    expect(listedSkills(skills, filter, "").map((skill) => skill.name)).toEqual(names);
  });

  it("searches names and descriptions inside the filter", () => {
    expect(listedSkills(skills, "all", " rust ").map((skill) => skill.name)).toEqual(["a"]);
    expect(listedSkills(skills, "me", "rust")).toEqual([]);
  });

  it("shows the first listed skill when the chosen one is filtered out", () => {
    expect(shownSkill("c", skills)?.name).toBe("c");
    expect(shownSkill("c", listedSkills(skills, "org", ""))?.name).toBe("a");
    expect(shownSkill("c", [])).toBeNull();
  });
});

describe("skillMark", () => {
  it.each([
    ["unreadable before anything else", { unreadable: true, ...diverged }, proposal, "unreadable"],
    ["a proposal before a diverged copy", diverged, proposal, "proposed"],
    ["a diverged copy", diverged, null, "diverged"],
    ["an edited copy", { edits: [{ name: "a", path: "p" }] }, null, "diverged"],
    ["a resting learned skill", { ...learned, state: "stale" }, null, "resting"],
    ["a learned skill", learned, null, "learned"],
    ["a plugin skill of mine", { owner: "me", source: "plugin" }, null, "plugin"],
    ["an installed skill", { owner: "", offered: true }, null, "installed"],
    ["a skill no agent is offered", { owner: "", offered: false }, null, "withheld"],
    ["a skill of mine", { owner: "me" }, null, "private"],
    ["a shared skill", {}, null, "current"],
  ])("marks %s", (_label, row, waiting, kind) => {
    expect(skillMark(one(row), waiting).kind).toBe(kind);
  });
});

describe("skillPlace", () => {
  it.each([
    [
      "its repository",
      { provenance: { kind: "repo", name: "vskstudio/skills" } },
      "org vsk · dépôt vskstudio/skills",
    ],
    ["its version when nothing else is known", {}, "org vsk · v14"],
    ["the host of a diverged copy", diverged, "org vsk · modifiée sur white"],
    ["that it was never shared", { owner: "me", everShared: false }, "à toi · jamais partagée"],
    [
      "the plugin and that it is read only",
      { source: "plugin", provenance: { kind: "plugin", name: "pixellab" } },
      "pixellab · lecture seule",
    ],
    [
      "the memory it was learned in",
      { ...learned, provenance: { kind: "memory", name: "neublox" } },
      "mémoire de neublox · à promouvoir ?",
    ],
  ])("says %s", (_label, row, text) => {
    expect(skillPlace(one(row), "", t)).toBe(text);
  });

  it("never shows the secret of a repository address", () => {
    const provenance = { kind: "repo", name: "https://u:jeton@example.com/a" };
    expect(skillPlace(one({ provenance }), "", t)).not.toContain("jeton");
  });
});

describe("agentsText", () => {
  const team = agents("Companion", "Rin", "Pixel");

  it.each([
    [[], "sans agent"],
    [["Rin"], "Rin"],
    [["Rin", "Pixel"], "2 agents"],
    [["Rin", "Pixel", "Companion"], "tous"],
  ])("sums up %j", (names, text) => {
    const uses = [{ condition: "Cargo.toml" }, ...names.map((agent) => ({ agent }))];
    expect(agentsText(one({ uses }), team, "fr", t)).toBe(text);
  });

  it("names the agent that learned a skill nobody else loads", () => {
    expect(agentsText(one(learned), team, "fr", t)).toBe("Rin");
  });
});

describe("libraryFigures", () => {
  const board = {
    shelf: {
      skills: shelf(
        { name: "a", owner: "org:vsk", ...diverged },
        { name: "b", owner: "person:ana" },
        { name: "c", ...learned, approved: false },
        { name: "d", origin: "installed" },
      ),
      faults: [],
    },
    proposals: { ok: true, value: { pending: [proposal], unreadable: [] } },
  } as unknown as SkillBoard;

  it("counts each skill in one group and what waits for a review apart", () => {
    expect(libraryFigures(board)).toEqual({
      total: 4,
      org: 1,
      project: 0,
      mine: 0,
      others: 1,
      learned: 1,
      installed: 1,
      proposals: 1,
      diverged: 1,
      unapproved: 1,
    });
  });
});

describe("loadedBy", () => {
  const team = agents("Pixel", "Rin", "Companion", "Veille");
  const openings = {
    name: "rust-book",
    openings: 43,
    last: "",
    openTokens: null,
    byAgent: new Map([
      ["Companion", 31],
      ["Rin", 12],
    ]),
  };

  it("puts the agents that open the skill first and keeps the others one click away", () => {
    const { visible, withheld } = loadedBy(team, openings, false);
    expect(visible.map((agent) => agent.name)).toEqual(["Companion", "Rin", "Pixel"]);
    expect(withheld.map((agent) => agent.name)).toEqual(["Veille"]);
  });

  it("hides nobody once expanded", () => {
    expect(loadedBy(team, null, true).visible).toHaveLength(4);
  });
});

describe("foundParts", () => {
  it("names each folder once with its project, then the skills", () => {
    const text = foundParts(
      [
        found("ui-polish", "~/.claude/skills"),
        found("test-audit", "~/.claude/skills"),
        found("dctl", ".claude/skills", "neublox"),
      ],
      "fr",
      t,
    )
      .map((part) => part.text)
      .join("");
    expect(text).toBe(
      "3 skills trouvées dans ~/.claude/skills et dans .claude/skills de neublox, pas encore dans la bibliothèque : ui-polish, test-audit, dctl.",
    );
  });
});

describe("small readings", () => {
  it("writes tokens whole under a thousand", () => {
    expect(skillTokens("fr", 110, t)).toBe("110");
    expect(skillTokens("fr", 4100, t)).toBe("4,1 k");
  });

  it("offers only the owners the daemon knows for the asked kinds", () => {
    const groups = ownerGroups({ projects: ["neublox"], organisations: ["vsk"] }, ["me", "org"], t);
    expect(groups[0]?.options.map((option) => option.value)).toEqual(["me", "org:vsk"]);
  });

  it("keeps an instant it cannot read as it came", () => {
    expect(localDay("2026-11-29T12:00:00Z")).toBe("2026-11-29");
    expect(localDay("hier")).toBe("hier");
  });

  it("gives a sign the colour the daemon chose", () => {
    expect(signTint(one({ sign: { hue: "amber" } }))).toBe("var(--hue-amber-soft)");
  });

  it("opens the details only when there is one to read", () => {
    expect(hasFacts(one({}))).toBe(false);
    expect(hasFacts(one({ path: "skills/a" }))).toBe(true);
    expect(hasFacts(one({ owner: "" }))).toBe(true);
  });
});
