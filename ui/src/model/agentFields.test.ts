import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { agentProfile } from "../../test/agents";
import { argvOfCall } from "../verbs/call";
import {
  type AgentEdit,
  type AgentValues,
  agentEdits,
  agentHue,
  botDraftsOf,
  budgetInput,
  changedParts,
  clearsFallbackModel,
  colorChoices,
  colorEdits,
  colorPresets,
  copyEdits,
  editCall,
  engineEdit,
  engineValuesOf,
  engineVendorOf,
  followBotDrafts,
  modelEdits,
  personaToSave,
  refusalMessage,
  saveAgentEdits,
  sessionCostOf,
  tagList,
  takenColors,
  valueProblems,
  valuesOf,
} from "./agentFields";
import type { AgentProfile } from "./agentProfile";
import { writeAgent } from "./agentWrite";

vi.mock("./agentWrite", () => ({ writeAgent: vi.fn() }));

const profile = agentProfile({
  description: "Relit les PR",
  color: "#5eead4",
  avatar: "🔍",
  language: "fr",
  tags: ["review", "pr"],
  backend: "codex",
  model: "sonnet-5-5",
  host: "build1",
  account: "pro",
  accountFallback: "on",
  fallbackVendor: "grok",
  fallbackModel: "grok-4",
  sessionCostBudget: 3,
});

const unchanged: AgentValues = valuesOf(profile);

function changed(patch: Partial<AgentValues>): AgentValues {
  return { ...unchanged, ...patch };
}

describe("engineVendorOf", () => {
  it("names the vendor the daemon gives for the model and for its fallback, and none elsewhere", () => {
    expect(engineVendorOf(profile, "model")).toBe("codex");
    expect(engineVendorOf(profile, "fallbackModel")).toBe("grok");
    expect(engineVendorOf(profile, "host")).toBe("");
  });
});

describe("editCall", () => {
  const argv = (edit: AgentEdit) => argvOfCall(editCall("rin", edit)).slice(1);

  it.each<[string, AgentEdit, string[]]>([
    ["a rename", { kind: "rename", to: "rin-2" }, ["rename", "--name=rin", "--new-name=rin-2"]],
    [
      "a text field",
      { kind: "field", field: "color", value: "#fca5a5" },
      ["set-color", "--name=rin", "--value=#fca5a5"],
    ],
    [
      "an emptied text field",
      { kind: "field", field: "description", value: "" },
      ["set-description", "--name=rin", "--value="],
    ],
    [
      "the account fallback switch",
      { kind: "field", field: "accountFallback", value: "off" },
      ["set-fallback", "--name=rin", "--value=off"],
    ],
    [
      "the fallback model",
      { kind: "field", field: "fallbackModel", value: "sonnet-5-5" },
      ["set-fallback", "--name=rin", "--value=sonnet-5-5"],
    ],
    [
      "a zero budget",
      { kind: "budget", sessionCost: 0 },
      ["set-budget", "--name=rin", "--session-cost=0"],
    ],
    [
      "a budget in dollars",
      { kind: "budget", sessionCost: 2.5 },
      ["set-budget", "--name=rin", "--session-cost=2.5"],
    ],
    ["the default agent", { kind: "default", on: true }, ["set-default", "--name=rin"]],
    ["no default agent", { kind: "default", on: false }, ["set-default"]],
    [
      "the avatar frame",
      { kind: "frame", frame: { zoom: 115, turn: 90, x: 2, y: -3 } },
      ["avatar", "frame", "--name=rin", "--zoom=115", "--turn=90", "--x=2", "--y=-3"],
    ],
    [
      "who may use it",
      { kind: "visibility", value: "org:VSK Studio" },
      ["set-visibility", "--name=rin", "--value=org:VSK Studio"],
    ],
  ])("sends %s", (_, edit, expected) => {
    expect(argv(edit)).toEqual(expected);
  });
});

describe("agentEdits", () => {
  it("asks for nothing when no value moved", () => {
    expect(agentEdits(profile, unchanged)).toEqual([]);
  });

  it("asks for one field edit per text field that moved, with the trimmed value", () => {
    expect(
      agentEdits(profile, changed({ description: "  Relit tout  ", model: "grok-4" })),
    ).toEqual([
      { kind: "field", field: "description", value: "Relit tout" },
      { kind: "field", field: "model", value: "grok-4" },
    ]);
  });

  it("treats a tag list that only changed its spacing as unchanged", () => {
    expect(agentEdits(profile, changed({ tags: "review,  pr ," }))).toEqual([]);
  });

  it("sends the tags as one comma-separated list when they changed", () => {
    expect(agentEdits(profile, changed({ tags: "review, fast" }))).toEqual([
      { kind: "field", field: "tags", value: "review,fast" },
    ]);
  });

  it("clears a field that was emptied", () => {
    expect(agentEdits(profile, changed({ avatar: "" }))).toEqual([
      { kind: "field", field: "avatar", value: "" },
    ]);
  });

  it("sends the budget when its amount moved and nothing when it is unreadable", () => {
    expect(agentEdits(profile, changed({ sessionCost: "5" }))).toEqual([
      { kind: "budget", sessionCost: 5 },
    ]);
    expect(agentEdits(profile, changed({ sessionCost: "abc" }))).toEqual([]);
  });

  it("sends the avatar frame when it moved, and nothing for a whole image never framed", () => {
    const framed = { zoom: 115, turn: 0, x: 0, y: 0 };
    expect(agentEdits(profile, changed({ avatarFrame: framed }))).toEqual([
      { kind: "frame", frame: framed },
    ]);
    expect(agentEdits(profile, changed({ avatarFrame: { ...framed, zoom: 100 } }))).toEqual([]);
  });

  it("sends the visibility when it moved", () => {
    expect(agentEdits(profile, changed({ visibility: "everyone" }))).toEqual([
      { kind: "visibility", value: "everyone" },
    ]);
  });

  it("sends the default change, then the reply rule", () => {
    expect(agentEdits(profile, changed({ isDefault: true, reply: "channels" }))).toEqual([
      { kind: "default", on: true },
      { kind: "reply", rule: "channels" },
    ]);
  });

  it("renames last, to the slug of the typed name", () => {
    expect(agentEdits(profile, changed({ name: "Rin Deux", description: "x" }))).toEqual([
      { kind: "field", field: "description", value: "x" },
      { kind: "rename", to: "rin-deux" },
    ]);
  });

  it("finds nothing to save when a capitalised agent is left untouched", () => {
    const companion: AgentProfile = { ...profile, name: "Companion" };
    expect(agentEdits(companion, valuesOf(companion))).toEqual([]);
  });

  it("does not rename to an empty slug", () => {
    expect(agentEdits(profile, changed({ name: "!!!" }))).toEqual([]);
  });
});

describe("sessionCostOf", () => {
  it("reads a non-negative finite amount, blank as zero", () => {
    expect(sessionCostOf(" 3.5 ")).toBe(3.5);
    expect(sessionCostOf("3,5")).toBe(3.5);
    expect(sessionCostOf("")).toBe(0);
    expect(sessionCostOf("0")).toBe(0);
  });

  it("refuses negative, infinite and unreadable amounts", () => {
    expect(sessionCostOf("-1")).toBeNull();
    expect(sessionCostOf("Infinity")).toBeNull();
    expect(sessionCostOf("trois")).toBeNull();
  });
});

describe("valueProblems", () => {
  it("accepts the unchanged values of an agent", () => {
    expect(valueProblems(unchanged, ["builder"])).toEqual([]);
  });

  it("flags an empty, invalid or taken name", () => {
    expect(valueProblems(changed({ name: " " }), [])).toEqual(["agents.problem.nameEmpty"]);
    expect(valueProblems(changed({ name: "!!!" }), [])).toEqual(["agents.create.nameInvalid"]);
    expect(valueProblems(changed({ name: "Builder" }), ["builder"])).toEqual([
      "agents.create.nameTaken",
    ]);
  });

  it("flags a description with a line break", () => {
    expect(valueProblems(changed({ description: "une\nligne" }), [])).toEqual([
      "agents.problem.description",
    ]);
  });

  it("accepts an empty color and any six-digit one, whatever its letter case", () => {
    expect(valueProblems(changed({ color: "" }), [])).toEqual([]);
    expect(valueProblems(changed({ color: "#FCA5A5" }), [])).toEqual([]);
    expect(valueProblems(changed({ color: "#fca5a" }), [])).toEqual(["agents.problem.color"]);
    expect(valueProblems(changed({ color: "#123456" }), [])).toEqual([]);
    expect(valueProblems(changed({ color: "red" }), [])).toEqual(["agents.problem.color"]);
  });

  it("flags an avatar with a space inside it", () => {
    expect(valueProblems(changed({ avatar: "a b" }), [])).toEqual(["agents.problem.avatar"]);
    expect(valueProblems(changed({ avatar: "🔍" }), [])).toEqual([]);
  });

  it("flags an unreadable budget", () => {
    expect(valueProblems(changed({ sessionCost: "-1" }), [])).toEqual(["agents.problem.budget"]);
  });
});

describe("tagList", () => {
  it("splits on commas, trims and drops empty tags", () => {
    expect(tagList(" review, ,pr ,")).toEqual(["review", "pr"]);
  });
});

describe("engineEdit", () => {
  it("sends a trimmed engine value only when it moved", () => {
    expect(engineEdit(profile, "model", " grok-4 ")).toEqual({
      kind: "field",
      field: "model",
      value: "grok-4",
    });
    expect(engineEdit(profile, "host", profile.host)).toBeNull();
  });

  it("sends the budget when its amount moved, zero when cleared", () => {
    expect(engineEdit(profile, "budget", "5")).toEqual({ kind: "budget", sessionCost: 5 });
    expect(engineEdit(profile, "budget", "")).toEqual({ kind: "budget", sessionCost: 0 });
  });

  it("sends nothing for an unchanged or unreadable budget", () => {
    expect(engineEdit({ ...profile, sessionCostBudget: 3 }, "budget", "3")).toBeNull();
    expect(engineEdit(profile, "budget", "-1")).toBeNull();
  });
});

describe("modelEdits", () => {
  it("sends the model as the model field, and nothing when blank", () => {
    expect(modelEdits(" sonnet-5-5 ")).toEqual([
      { kind: "field", field: "model", value: "sonnet-5-5" },
    ]);
    expect(modelEdits("  ")).toEqual([]);
  });
});

describe("copyEdits", () => {
  it("copies only the fields the source sets", () => {
    const sparse: AgentProfile = {
      ...profile,
      description: "",
      color: "",
      avatar: "",
      language: "",
      model: "",
      account: "",
      fallbackModel: "",
      accountFallback: "inherit",
      sessionCostBudget: 0,
      reply: "",
    };
    expect(copyEdits(sparse)).toEqual([]);
  });

  it("copies an account fallback switch that is on or off, never inherit", () => {
    expect(copyEdits({ ...profile, accountFallback: "off" })).toContainEqual({
      kind: "field",
      field: "accountFallback",
      value: "off",
    });
  });
});

describe("changedParts", () => {
  it("names each part once, an avatar and its frame being one image", () => {
    const edits = agentEdits(
      profile,
      changed({
        avatar: "rin.png",
        avatarFrame: { zoom: 115, turn: 0, x: 0, y: 0 },
        description: "Relit tout",
        color: "#f0abfc",
      }),
    );
    expect(edits).toHaveLength(4);
    expect([...changedParts(edits)].sort()).toEqual([
      "agents.change.avatar",
      "agents.change.color",
      "agents.change.description",
    ]);
  });
});

describe("saveAgentEdits", () => {
  const write = vi.mocked(writeAgent);

  beforeEach(() => {
    write.mockReset();
  });

  it("runs each edit in order and reports success", async () => {
    write.mockResolvedValue({ ok: true });
    const edits: AgentEdit[] = [
      { kind: "field", field: "color", value: "#fca5a5" },
      { kind: "rename", to: "rin-2" },
    ];
    expect(await saveAgentEdits("rin", edits, "fr")).toEqual({ ok: true });
    expect(write.mock.calls.map(([call, language]) => [argvOfCall(call), language])).toEqual([
      [["agent", "set-color", "--name=rin", "--value=#fca5a5"], "fr"],
      [["agent", "rename", "--name=rin", "--new-name=rin-2"], "fr"],
    ]);
  });

  it("stops at the first refused edit and returns its refusal", async () => {
    write.mockResolvedValueOnce({ ok: false, refused: "couleur invalide" });
    const outcome = await saveAgentEdits(
      "rin",
      [
        { kind: "field", field: "color", value: "rouge" },
        { kind: "budget", sessionCost: 2 },
      ],
      "fr",
    );
    expect(outcome).toEqual({ ok: false, refused: "couleur invalide" });
    expect(write).toHaveBeenCalledTimes(1);
  });
});

describe("colorEdits", () => {
  it("sends nothing when no color is picked", () => {
    expect(colorEdits("")).toEqual([]);
  });

  it("sends the picked color as the color field, after creation", () => {
    expect(colorEdits("#5eead4")).toEqual([{ kind: "field", field: "color", value: "#5eead4" }]);
  });
});

describe("takenColors", () => {
  const agents = [
    { name: "rin", color: "#fca5a5" },
    { name: "pixel", color: "" },
    { name: "veille", color: "#5EEAD4" },
  ];

  it("lists the colors of the other agents that carry one, with their owner", () => {
    expect(takenColors(agents, "veille")).toEqual([{ color: "#fca5a5", owner: "rin" }]);
  });

  it("leaves out the agent being edited", () => {
    expect(takenColors(agents, "rin")).toEqual([{ color: "#5EEAD4", owner: "veille" }]);
  });

  it("keeps one swatch per color when several agents share it", () => {
    const shared = [
      { name: "rin", color: "#fca5a5" },
      { name: "lune", color: "#FCA5A5" },
      { name: "veille", color: "#5eead4" },
    ];
    expect(takenColors(shared, "veille")).toEqual([{ color: "#fca5a5", owner: "rin" }]);
  });
});

describe("agentHue", () => {
  it.each([
    ["#fca5a5", "rose"],
    ["#fdba74", "amber"],
    ["#5eead4", "teal"],
    ["#f0abfc", "fuchsia"],
  ])("names the hue of the preset %s as %s", (color, hue) => {
    expect(agentHue(color)).toBe(hue);
  });

  it("names the hue whatever the letter case", () => {
    expect(agentHue("#5EEAD4")).toBe("teal");
  });

  it("gives no hue to a colour outside the presets", () => {
    expect(agentHue("#123456")).toBeUndefined();
  });
});

describe("preset colours and theme tokens", () => {
  const themeCss = readFileSync(new URL("../theme.css", import.meta.url), "utf8");
  const darkBlock = themeCss.slice(
    themeCss.indexOf(":root {"),
    themeCss.indexOf("\n}", themeCss.indexOf(":root {")),
  );
  const darkHues = Object.fromEntries(
    [...darkBlock.matchAll(/^\s*--(hue-[\w-]+):\s*(.+);$/gm)].map(([, name = "", value = ""]) => [
      name,
      value.replace(/^light-dark\([^,]+, (.+)\)$/, "$1"),
    ]),
  );

  it("matches the dark theme token of the same hue for every preset", () => {
    for (const color of colorPresets) {
      expect(darkHues[`hue-${agentHue(color)}`], color).toBe(color);
    }
  });
});

describe("colorChoices", () => {
  it("offers every preset when no other agent holds one", () => {
    expect(colorChoices([])).toEqual(["#fca5a5", "#fdba74", "#5eead4", "#f0abfc"]);
  });

  it("drops a preset held by another agent, whatever its letter case", () => {
    expect(colorChoices([{ color: "#5EEAD4", owner: "veille" }])).toEqual([
      "#fca5a5",
      "#fdba74",
      "#f0abfc",
    ]);
  });

  it("keeps the agent's own preset even when another agent shares it", () => {
    expect(colorChoices([{ color: "#5eead4", owner: "veille" }], "#5EEAD4")).toEqual([
      "#fca5a5",
      "#fdba74",
      "#5eead4",
      "#f0abfc",
    ]);
  });
});

describe("budgetInput", () => {
  it("shows an empty field for a profile without budget", () => {
    expect(budgetInput({ ...profile, sessionCostBudget: 0 })).toBe("");
  });

  it("shows the budget amount as text", () => {
    expect(budgetInput(profile)).toBe("3");
  });
});

describe("followBotDrafts", () => {
  const shown = botDraftsOf(profile);

  it("starts from the daemon values", () => {
    expect(shown).toEqual({
      persona: profile.soul,
      account: profile.account,
      budget: budgetInput(profile),
    });
  });

  it("keeps the field being typed when saving another field reloads the profile", () => {
    const typing = { ...shown, persona: "en cours de saisie" };
    const saved = { ...profile, account: "autre", sessionCostBudget: 7 };
    expect(followBotDrafts(typing, profile, saved)).toEqual({
      persona: "en cours de saisie",
      account: "autre",
      budget: "7",
    });
  });

  it("keeps a draft when a reload brings the same values in a new object", () => {
    const typing = { ...shown, budget: "12" };
    expect(followBotDrafts(typing, profile, { ...profile })).toEqual(typing);
  });

  it("follows the daemon again once the typed value has been saved", () => {
    const saved = { ...profile, account: "autre" };
    const drafts = followBotDrafts({ ...shown, account: "autre" }, profile, saved);
    expect(followBotDrafts(drafts, saved, { ...saved, account: "encore" }).account).toBe("encore");
  });

  it("drops the drafts when the bot changes", () => {
    const typing = { ...shown, persona: "en cours de saisie" };
    const other = { ...profile, name: "autre", soul: "calme" };
    expect(followBotDrafts(typing, profile, other).persona).toBe("calme");
  });
});

describe("engineValuesOf", () => {
  it("reads the engine fields of a profile, the budget as its input text", () => {
    expect(engineValuesOf({ ...profile, sessionCostBudget: 0 })).toEqual({
      model: "sonnet-5-5",
      fallbackModel: "grok-4",
      host: "build1",
      budget: "",
    });
  });
});

describe("refusalMessage", () => {
  const translate = (key: string) => `tr:${key}`;

  it("returns the refusal reason itself when the daemon refused the write", () => {
    expect(refusalMessage({ ok: false, refused: "agent_busy" }, translate)).toBe("agent_busy");
  });

  it("gives the fallback text to a refusal without reason", () => {
    expect(refusalMessage({ ok: false, refused: "" }, translate)).toBe("tr:daemon.noDetail");
  });

  it("translates the failure code into its message key", () => {
    const failure = { ok: false as const, failure: { code: "pipe_broken" as const, detail: "" } };
    expect(refusalMessage(failure, translate)).toBe("tr:failure.pipe_broken");
  });
});

describe("clearsFallbackModel", () => {
  it("is true for the words that switch the fallback off or back to inherit", () => {
    for (const word of ["", " inherit ", "OFF", "0", "false", "no"]) {
      expect(clearsFallbackModel(word), word).toBe(true);
    }
  });

  it("is false for a model or for on", () => {
    for (const word of ["claude-sonnet-5-5", "on", "1"]) {
      expect(clearsFallbackModel(word), word).toBe(false);
    }
  });
});

describe("argv", () => {
  const editArgv = (...args: Parameters<typeof editCall>) => argvOfCall(editCall(...args));

  it("renames with the new name as its own flag", () => {
    expect(editArgv("rin", { kind: "rename", to: "rin-2" })).toEqual([
      "agent",
      "rename",
      "--name=rin",
      "--new-name=rin-2",
    ]);
  });

  it("sends a text field to the verb that owns it, with the value as a flag", () => {
    expect(editArgv("rin", { kind: "field", field: "color", value: "#fca5a5" })).toEqual([
      "agent",
      "set-color",
      "--name=rin",
      "--value=#fca5a5",
    ]);
    expect(editArgv("rin", { kind: "field", field: "description", value: "" })).toEqual([
      "agent",
      "set-description",
      "--name=rin",
      "--value=",
    ]);
  });

  it("sends the account fallback switch and the fallback model through set-fallback", () => {
    expect(editArgv("rin", { kind: "field", field: "accountFallback", value: "off" })).toEqual([
      "agent",
      "set-fallback",
      "--name=rin",
      "--value=off",
    ]);
    expect(editArgv("rin", { kind: "field", field: "fallbackModel", value: "sonnet-5-5" })).toEqual(
      ["agent", "set-fallback", "--name=rin", "--value=sonnet-5-5"],
    );
  });

  it("sends the session budget as a dollar amount, zero clearing it", () => {
    expect(editArgv("rin", { kind: "budget", sessionCost: 0 })).toEqual([
      "agent",
      "set-budget",
      "--name=rin",
      "--session-cost=0",
    ]);
    expect(editArgv("rin", { kind: "budget", sessionCost: 2.5 })).toContain("--session-cost=2.5");
  });
});

describe("personaToSave", () => {
  const written = { ...profile, soul: "Ton calme.\n\nRéponds en français." };

  it("keeps every line break of the edited persona", () => {
    expect(personaToSave(written, "Ton calme.\n\nRéponds en anglais.\n- court")).toBe(
      "Ton calme.\n\nRéponds en anglais.\n- court",
    );
  });

  it("writes nothing when only the surrounding blanks differ", () => {
    expect(personaToSave(written, "Ton calme.\n\nRéponds en français.\n")).toBeNull();
  });

  it("writes nothing when the persona file itself ends with a line break", () => {
    const saved = { ...profile, soul: "Ton calme.\n" };
    expect(personaToSave(saved, saved.soul)).toBeNull();
  });

  it("writes a persona whose line breaks alone changed", () => {
    expect(personaToSave(written, "Ton calme. Réponds en français.")).toBe(
      "Ton calme. Réponds en français.",
    );
  });
});
