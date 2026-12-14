import { describe, expect, it } from "vitest";
import {
  type AgentDraft,
  agentCreateArgv,
  agentNameProblem,
  canCreateAgent,
  duplicateAgentPlan,
  parseHostNames,
  slugAgentName,
} from "./agentCreation";

const draft: AgentDraft = { name: "Pixel", soul: "", backend: "", host: "" };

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

describe("agentCreateArgv", () => {
  it("sends only the slugged name for a bare draft", () => {
    expect(agentCreateArgv(draft)).toEqual(["agent", "create", "--name=pixel"]);
  });

  it("sends the trimmed soul, the backend and the host when given", () => {
    expect(
      agentCreateArgv({
        name: "Rin",
        soul: "  # Rin\nTu relis.\n",
        backend: "grok",
        host: "build1",
      }),
    ).toEqual([
      "agent",
      "create",
      "--name=rin",
      "--soul=# Rin\nTu relis.",
      "--backend=grok",
      "--host=build1",
    ]);
  });

  it("leaves the soul out when it is only blank", () => {
    expect(agentCreateArgv({ ...draft, soul: "  \n " })).toEqual([
      "agent",
      "create",
      "--name=pixel",
    ]);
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
  const source = {
    name: "reviewer",
    tags: ["review", "pr"],
    backend: "codex",
    soul: "# Reviewer\n\nTu relis.\n",
    reply: "mention",
    channels: [],
    tokens: {},
    contextDelta: "inherit" as const,
    stablePrefix: "inherit" as const,
  };

  it("creates the copy with the typed name, the soul, the backend and the tags, then copies the reply", () => {
    expect(duplicateAgentPlan(source, "Reviewer Two")).toEqual({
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

  it("leaves out the soul, backend and tags the source does not set", () => {
    expect(duplicateAgentPlan({ ...source, soul: "", backend: "", tags: [] }, "copie")).toEqual({
      create: ["agent", "create", "--name=copie"],
      followUps: [["agent", "set-reply", "--name=copie", "--rule=mention"]],
    });
  });

  it("sets no reply when the source has none", () => {
    expect(duplicateAgentPlan({ ...source, reply: "" }, "copie").followUps).toEqual([]);
  });
});
