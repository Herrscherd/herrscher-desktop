import { beforeEach, describe, expect, it, vi } from "vitest";
import { agentProfile } from "../../test/agents";
import type { CommandOutcome } from "../daemon";
import { translator } from "../i18n";
import { argvOfCall } from "../verbs/call";
import {
  type AgentDraft,
  type AgentPlan,
  agentCreationPlan,
  backendOptionLabel,
  canCreateAgent,
  duplicateAgentPlan,
  emptyAgentDraft,
  engineOptions,
  planLine,
  runAgentPlan,
} from "./agentCreation";
import { agentNameProblem, slugAgentName } from "./agentName";
import { stateLook } from "./health";

const daemon = vi.hoisted(() => ({ runCommand: vi.fn() }));

vi.mock("../daemon", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../daemon")>()),
  ...daemon,
}));

const refused = (reason: string): CommandOutcome => ({
  ok: true,
  reply: { kind: "refused", reason, notice: null },
});

const done: CommandOutcome = {
  ok: true,
  reply: { kind: "done", text: "", notice: null, output: null },
};

const draft: AgentDraft = { ...emptyAgentDraft, name: "Pixel" };

const fullDraft: AgentDraft = {
  name: "Pixel",
  soul: "  # Pixel\nTu dessines.\n",
  tags: ["art", "sprite"],
  backend: "claude",
  model: "opus-5-5",
  account: "pro",
  host: "atelier",
  color: "#f0abfc",
  servers: ["imagebank", "drive"],
  gateway: "telegram",
};

function argvOfPlan(plan: AgentPlan) {
  return {
    create: argvOfCall(plan.create),
    followUps: plan.followUps.map(argvOfCall),
  };
}

function planArgv(source: Parameters<typeof duplicateAgentPlan>[0], name: string) {
  return argvOfPlan(duplicateAgentPlan(source, name));
}

beforeEach(() => {
  daemon.runCommand.mockReset();
});

describe("slugAgentName", () => {
  it("lowercases the name and turns each run of other characters into one dash", () => {
    expect(slugAgentName("Mon Agent  #2")).toBe("mon-agent-2");
  });

  it("keeps digits, underscores and dashes", () => {
    expect(slugAgentName("rin_2-bis")).toBe("rin_2-bis");
  });

  it("drops dashes and underscores at both ends", () => {
    expect(slugAgentName("  --rin__ ")).toBe("rin");
  });

  it("turns accented letters into dashes, as the daemon does", () => {
    expect(slugAgentName("Réparer")).toBe("r-parer");
  });

  it("lowercases a capital dotted I to a plain i, as the daemon does, without splitting the slug", () => {
    expect(slugAgentName("Mon İzmir")).toBe("mon-izmir");
    expect(slugAgentName("İstanbul")).toBe("istanbul");
  });

  it("caps the slug at 64 characters and trims a dash left at the cut", () => {
    expect(slugAgentName("a".repeat(70))).toBe("a".repeat(64));
    expect(slugAgentName(`${"a".repeat(63)}-b`)).toBe("a".repeat(63));
  });

  it("is empty when nothing usable is left", () => {
    expect(slugAgentName("!!!")).toBe("");
  });
});

describe("agentNameProblem", () => {
  it("flags a blank name", () => {
    expect(agentNameProblem("", [])).toBe("empty");
    expect(agentNameProblem("   ", [])).toBe("empty");
  });

  it("flags a name with no letter or digit", () => {
    expect(agentNameProblem("!!!", [])).toBe("invalid");
    expect(agentNameProblem("é", [])).toBe("invalid");
  });

  it("flags a name whose slug an agent already carries", () => {
    expect(agentNameProblem("Mon Agent", ["mon-agent"])).toBe("taken");
  });

  it("accepts a fresh name", () => {
    expect(agentNameProblem("Pixel", ["rin"])).toBeNull();
  });
});

describe("canCreateAgent", () => {
  it("needs a name that is neither blank, invalid nor taken", () => {
    expect(canCreateAgent(draft, [])).toBe(true);
    expect(canCreateAgent({ ...draft, name: " " }, [])).toBe(false);
    expect(canCreateAgent(draft, ["pixel"])).toBe(false);
  });
});

describe("agentCreationPlan", () => {
  it("creates a bare draft with its slugged name and nothing else", () => {
    expect(argvOfPlan(agentCreationPlan({ ...draft, soul: "  \n " }))).toEqual({
      create: ["agent", "create", "--name=pixel"],
      followUps: [],
    });
  });

  it("creates with what the command takes, then sets the rest on the new agent", () => {
    expect(argvOfPlan(agentCreationPlan(fullDraft))).toEqual({
      create: [
        "agent",
        "create",
        "--name=pixel",
        "--tags=art,sprite",
        "--backend=claude",
        "--host=atelier",
        "--soul=# Pixel\nTu dessines.",
      ],
      followUps: [
        ["mcp", "enable", "--name=imagebank", "--agent=pixel"],
        ["mcp", "enable", "--name=drive", "--agent=pixel"],
        ["agent", "set-color", "--name=pixel", "--value=#f0abfc"],
        ["agent", "set-model", "--name=pixel", "--value=opus-5-5"],
        ["agent", "set-account", "--name=pixel", "--value=pro"],
        ["agent", "set-bot", "--name=pixel", "--gateway=telegram", "--value=on"],
      ],
    });
  });
});

describe("planLine", () => {
  const plan = agentCreationPlan({ ...draft, backend: "claude", servers: ["imagebank"] });
  const followUp = "herrscher mcp enable --name=imagebank --agent=pixel";

  it("names every option when the daemon takes no operand", () => {
    expect(planLine(plan, false)).toBe(
      `herrscher agent create --name=pixel --backend=claude && ${followUp}`,
    );
  });

  it("writes the name as an operand when the daemon takes one", () => {
    expect(planLine(plan, true)).toBe(
      `herrscher agent create pixel --backend=claude && ${followUp}`,
    );
  });

  it("quotes a soul of several words so the line can be pasted in a shell", () => {
    const line = planLine(agentCreationPlan({ ...draft, soul: "Tu dessines" }), true);
    expect(line).toBe("herrscher agent create pixel '--soul=Tu dessines'");
  });
});

describe("runAgentPlan", () => {
  const plan = agentCreationPlan({ ...draft, servers: ["imagebank", "drive"] });

  it("sends no setting when the daemon refuses the agent", async () => {
    daemon.runCommand.mockResolvedValue(refused("nom réservé"));
    const outcome = await runAgentPlan(plan, "fr");
    expect(outcome.created).toBe(false);
    expect(outcome.failures.map((refusal) => refusal.failure.detail)).toEqual(["nom réservé"]);
    expect(daemon.runCommand).toHaveBeenCalledTimes(1);
  });

  it("still sends the next settings after a refused one, and reports only that one", async () => {
    daemon.runCommand
      .mockResolvedValueOnce(done)
      .mockResolvedValueOnce(refused("serveur inconnu"))
      .mockResolvedValueOnce(done);
    const outcome = await runAgentPlan(plan, "fr");
    expect(outcome.created).toBe(true);
    expect(outcome.failures).toEqual([
      { call: plan.followUps[0], failure: { code: "command_refused", detail: "serveur inconnu" } },
    ]);
    expect(daemon.runCommand).toHaveBeenCalledTimes(3);
  });
});

describe("engineOptions", () => {
  const french = translator("fr");
  const kinds = [
    { name: "claude", displayName: "Claude", state: "ok", detail: null, remedy: null },
    { name: "codex", displayName: "Codex", state: "down", detail: null, remedy: null },
  ] as const;
  const models = [
    { id: "opus", label: "Opus", vendor: "claude" },
    { id: "gpt", label: "GPT", vendor: "codex" },
    { id: "orphan", label: "Orphan", vendor: "absent" },
  ].map((model) => ({ ...model, gateway: false, contextWindow: 0, efforts: [] }));

  it("offers each vendor alone then with its models, and blocks the ones that are not ready", () => {
    const options = engineOptions(kinds, models, french);
    expect(options.map(({ vendor, model, disabled }) => [vendor, model, disabled])).toEqual([
      ["", "", false],
      ["claude", "", false],
      ["claude", "opus", false],
      ["codex", "", true],
      ["codex", "gpt", true],
    ]);
    expect(new Set(options.map((option) => option.value)).size).toBe(options.length);
  });
});

describe("duplicateAgentPlan", () => {
  const source = agentProfile({
    tags: ["review", "pr"],
    backend: "codex",
    soul: "# Reviewer\n\nTu relis.\n",
  });

  it("creates the copy with the typed name, the soul, the backend and the tags, then copies the reply", () => {
    expect(planArgv(source, "Reviewer Two")).toEqual({
      create: [
        "agent",
        "create",
        "--name=reviewer-two",
        "--tags=review,pr",
        "--backend=codex",
        "--soul=# Reviewer\n\nTu relis.\n",
      ],
      followUps: [["agent", "set-reply", "--name=reviewer-two", "--rule=mention"]],
    });
  });

  it("copies the host at creation and the description, color, model, fallback and budget afterwards", () => {
    const plan = planArgv(
      {
        ...source,
        host: "build1",
        description: "Relit les PR",
        color: "#5eead4",
        model: "grok-4",
        account: "pro",
        accountFallback: "on",
        fallbackModel: "sonnet-5-5",
        sessionCostBudget: 3,
        isDefault: true,
      },
      "copie",
    );
    expect(plan.create).toContain("--host=build1");
    expect(plan.followUps).toEqual([
      ["agent", "set-description", "--name=copie", "--value=Relit les PR"],
      ["agent", "set-color", "--name=copie", "--value=#5eead4"],
      ["agent", "set-model", "--name=copie", "--value=grok-4"],
      ["agent", "set-account", "--name=copie", "--value=pro"],
      ["agent", "set-fallback", "--name=copie", "--value=sonnet-5-5"],
      ["agent", "set-fallback", "--name=copie", "--value=on"],
      ["agent", "set-budget", "--name=copie", "--session-cost=3"],
      ["agent", "set-reply", "--name=copie", "--rule=mention"],
    ]);
  });

  it("copies a preset colour and a hand-typed one, never a word that is no colour", () => {
    expect(planArgv({ ...source, color: "#fca5a5" }, "copie").followUps).toContainEqual([
      "agent",
      "set-color",
      "--name=copie",
      "--value=#fca5a5",
    ]);
    expect(planArgv({ ...source, color: "#123456" }, "copie").followUps).toContainEqual([
      "agent",
      "set-color",
      "--name=copie",
      "--value=#123456",
    ]);
    expect(planArgv({ ...source, color: "rouge" }, "copie").followUps).toEqual([
      ["agent", "set-reply", "--name=copie", "--rule=mention"],
    ]);
  });

  it("copies the avatar with its frame, and no frame for a whole image", () => {
    const framed = { zoom: 115, turn: 90, x: 0, y: 0 };
    const copy = { ...source, avatar: "rin.png", avatarFrame: framed };
    expect(planArgv(copy, "copie").followUps).toEqual([
      ["agent", "set-avatar", "--name=copie", "--value=rin.png"],
      ["agent", "avatar", "frame", "--name=copie", "--zoom=115", "--turn=90", "--x=0", "--y=0"],
      ["agent", "set-reply", "--name=copie", "--rule=mention"],
    ]);
    expect(planArgv({ ...copy, avatarFrame: null }, "copie").followUps).toHaveLength(2);
  });

  it("never makes the copy the default agent", () => {
    expect(planArgv({ ...source, isDefault: true }, "copie").followUps).not.toContainEqual([
      "agent",
      "set-default",
      "--name=copie",
    ]);
  });

  it("leaves out the soul, backend and tags the source does not set", () => {
    expect(planArgv({ ...source, soul: "", backend: "", tags: [] }, "copie")).toEqual({
      create: ["agent", "create", "--name=copie"],
      followUps: [["agent", "set-reply", "--name=copie", "--rule=mention"]],
    });
  });

  it("does not copy a fallback switch left at inherit or invalid", () => {
    expect(planArgv({ ...source, accountFallback: "invalid" }, "copie").followUps).toEqual([
      ["agent", "set-reply", "--name=copie", "--rule=mention"],
    ]);
  });

  it("sets no reply when the source has none", () => {
    expect(planArgv({ ...source, reply: "" }, "copie").followUps).toEqual([]);
  });
});

describe("backendOptionLabel", () => {
  const french = translator("fr");

  function backend(displayName: string, state: "ok" | "down") {
    return { name: "claude", displayName, state, detail: null, remedy: null };
  }

  it("names a ready backend by the name the daemon publishes", () => {
    expect(backendOptionLabel(backend("Claude Code", "ok"), french)).toBe("Claude Code");
  });

  it("keeps the identifier of a backend published without a display name", () => {
    expect(backendOptionLabel(backend("", "ok"), french)).toBe("claude");
  });

  it("adds the state to a backend that is not ready", () => {
    expect(backendOptionLabel(backend("Claude Code", "down"), french)).toBe(
      french("agents.create.backendOption", {
        name: "Claude Code",
        state: french(stateLook("down").key),
      }),
    );
  });
});
