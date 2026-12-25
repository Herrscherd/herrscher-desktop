import { describe, expect, it } from "vitest";
import { agentProfile } from "../../test/agents";
import { translator } from "../i18n";
import { argvOfCall } from "../verbs/call";
import {
  type AgentDraft,
  agentCreateCall,
  backendOptionLabel,
  canCreateAgent,
  type DuplicatePlan,
  duplicateAgentPlan,
  parseHostNames,
} from "./agentCreation";
import { agentNameProblem, slugAgentName } from "./agentName";
import { stateLook } from "./health";

const draft: AgentDraft = { name: "Pixel", soul: "", backend: "", host: "" };

function planArgv(source: Parameters<typeof duplicateAgentPlan>[0], name: string) {
  const plan: DuplicatePlan = duplicateAgentPlan(source, name);
  return {
    create: argvOfCall(plan.create),
    followUps: plan.followUps.map(argvOfCall),
  };
}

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

describe("agentCreateCall", () => {
  it("sends only the slugged name for a bare draft", () => {
    expect(agentCreateCall(draft).input).toEqual({ name: "pixel" });
  });

  it("sends the trimmed soul, the backend and the host when given", () => {
    expect(
      agentCreateCall({
        name: "Rin",
        soul: "  # Rin\nTu relis.\n",
        backend: "grok",
        host: "build1",
      }).input,
    ).toEqual({ name: "rin", soul: "# Rin\nTu relis.", backend: "grok", host: "build1" });
  });

  it("leaves the soul out when it is only blank", () => {
    expect(agentCreateCall({ ...draft, soul: "  \n " }).input).toEqual({ name: "pixel" });
  });
});

describe("parseHostNames", () => {
  it("reads the name of each host", () => {
    const json = JSON.stringify([{ name: "build1", ssh: "b1" }, { name: "lab" }]);
    expect(parseHostNames(json)).toEqual(["build1", "lab"]);
  });

  it("accepts an empty list", () => {
    expect(parseHostNames("[]")).toEqual([]);
  });

  it("reads the null reply of a daemon with no remote host as an empty list", () => {
    expect(parseHostNames("null")).toEqual([]);
    expect(parseHostNames("null\n")).toEqual([]);
  });

  it("rejects a reply that is not a list of named hosts", () => {
    expect(parseHostNames("{}")).toBeNull();
    expect(parseHostNames("garbage")).toBeNull();
    expect(parseHostNames(JSON.stringify([{ ssh: "b1" }]))).toBeNull();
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
        "--soul=# Reviewer\n\nTu relis.\n",
        "--backend=codex",
        "--tags=review,pr",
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
