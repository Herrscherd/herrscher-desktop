import { describe, expect, it } from "vitest";
import { agentOption } from "../../test/agents";
import {
  agentDetail,
  agentGlyph,
  agentInitial,
  brandInitial,
  brandInitials,
  currentAgent,
  filterAgents,
  parseAgentList,
  wordInitials,
} from "./agents";

describe("parseAgentList", () => {
  it("reads name, tags, backend and color of each agent", () => {
    const json = JSON.stringify([
      { name: "reviewer", tags: ["review", "fast"], backend: "claude", color: "#5eead4" },
      agentOption({ name: "builder", backend: "codex" }),
    ]);
    expect(parseAgentList(json)).toEqual([
      agentOption({ tags: ["review", "fast"], backend: "claude", color: "#5eead4" }),
      agentOption({ name: "builder", backend: "codex" }),
    ]);
  });

  it("keeps the color the daemon gives each agent", () => {
    const json = JSON.stringify([
      agentOption({ backend: "claude", color: "#7c3aed" }),
      agentOption({ name: "builder", backend: "codex" }),
    ]);
    expect(parseAgentList(json)).toEqual([
      agentOption({ backend: "claude", color: "#7c3aed" }),
      agentOption({ name: "builder", backend: "codex" }),
    ]);
  });

  it("knows which agent the daemon takes by default", () => {
    const json = JSON.stringify([{ name: "reviewer", default: true }, { name: "builder" }]);
    expect(parseAgentList(json)?.map((agent) => agent.isDefault)).toEqual([true, false]);
  });

  it("accepts an empty list", () => {
    expect(parseAgentList("[]")).toEqual([]);
  });

  it("rejects a reply that is not a list of named agents", () => {
    expect(parseAgentList("{}")).toBeNull();
    expect(parseAgentList("garbage")).toBeNull();
    expect(parseAgentList(JSON.stringify([{ tags: [] }]))).toBeNull();
    expect(parseAgentList(JSON.stringify(["agent"]))).toBeNull();
  });
});

describe("agentDetail", () => {
  const names = (kind: string) => `<${kind}>`;

  it("joins the tags with a comma, then the backend", () => {
    expect(agentDetail({ tags: ["review", "fast"], backend: "claude" }, names)).toBe(
      "review, fast · <claude>",
    );
  });

  it("shows only the tags when there is no backend", () => {
    expect(agentDetail({ tags: ["review"], backend: "" }, names)).toBe("review");
  });

  it("shows only the backend when there are no tags", () => {
    expect(agentDetail({ tags: [], backend: "codex" }, names)).toBe("<codex>");
  });

  it("is empty when the agent has neither tags nor backend", () => {
    expect(agentDetail({ tags: [], backend: "" }, names)).toBe("");
  });

  it("ignores empty tags", () => {
    expect(agentDetail({ tags: ["", "review"], backend: "" }, names)).toBe("review");
  });
});

describe("brandInitial", () => {
  it("gives the uppercased first letter of a name", () => {
    expect(brandInitial("  opus")).toBe("O");
  });

  it("skips what comes before the first letter", () => {
    expect(brandInitial("2fa")).toBe("F");
    expect(brandInitial("(perso)")).toBe("P");
    expect(brandInitial("3.5-haiku")).toBe("H");
  });

  it("keeps an accented letter", () => {
    expect(brandInitial("élan")).toBe("É");
  });

  it("keeps a single letter when its capital would be two", () => {
    expect(brandInitial("ßtrasse")).toBe("ß");
  });

  it("gives no mark when the name has no letter", () => {
    expect(brandInitial("#")).toBe("");
    expect(brandInitial("")).toBe("");
    expect(brandInitial("123")).toBe("");
  });
});

describe("brandInitials", () => {
  it("gives the two first letters, uppercased, skipping what is not a letter", () => {
    expect(brandInitials("neublox")).toBe("NE");
    expect(brandInitials("2fa")).toBe("FA");
    expect(brandInitials("v-g")).toBe("VG");
  });

  it("keeps a single letter when the name has only one", () => {
    expect(brandInitials("x")).toBe("X");
  });

  it("keeps an accented letter", () => {
    expect(brandInitials("élan")).toBe("ÉL");
  });

  it("gives no mark when the name has no letter", () => {
    expect(brandInitials("")).toBe("");
    expect(brandInitials("123")).toBe("");
  });
});

describe("wordInitials", () => {
  it("takes the first letters of the first two words", () => {
    expect(wordInitials("vsk studio")).toBe("VS");
    expect(wordInitials("herrscher-desktop")).toBe("HD");
    expect(wordInitials("rust-book")).toBe("RB");
    expect(wordInitials("ui_polish.v2")).toBe("UP");
  });

  it("takes the first two letters of a single word", () => {
    expect(wordInitials("vogt")).toBe("VO");
    expect(wordInitials("ui")).toBe("UI");
    expect(wordInitials("a")).toBe("A");
  });

  it("gives nothing for an empty label", () => {
    expect(wordInitials("")).toBe("");
  });

  it("skips leading separators", () => {
    expect(wordInitials(" vsk")).toBe("VS");
    expect(wordInitials("-my-app")).toBe("MA");
  });
});

describe("agentInitial", () => {
  it("is the uppercased first character of the name", () => {
    expect(agentInitial("reviewer")).toBe("R");
  });

  it("keeps a whole first character outside the basic plane", () => {
    expect(agentInitial("𝔘nit")).toBe("𝔘");
  });

  it("is empty for an empty name", () => {
    expect(agentInitial("")).toBe("");
  });
});

describe("agentGlyph", () => {
  it("shows the glyph the agent has", () => {
    expect(agentGlyph("rin", " 🦊 ")).toBe("🦊");
  });

  it.each(["", "rin.png", "imagebank:studio:c0ffee"])(
    "falls back on the initial when the avatar %j is no glyph",
    (avatar) => {
      expect(agentGlyph("rin", avatar)).toBe("R");
    },
  );
});

describe("filterAgents", () => {
  const agents = [
    agentOption({ tags: ["review", "fast"], backend: "claude" }),
    agentOption({ name: "builder", backend: "codex" }),
  ];

  it("keeps every agent for an empty query", () => {
    expect(filterAgents(agents, "  ")).toEqual(agents);
  });

  it("matches the name, a tag or the backend, ignoring case", () => {
    expect(filterAgents(agents, "REVIEW")).toEqual([agents[0]]);
    expect(filterAgents(agents, "fas")).toEqual([agents[0]]);
    expect(filterAgents(agents, "codex")).toEqual([agents[1]]);
  });

  it("matches a name that no tag or backend repeats", () => {
    expect(filterAgents(agents, "BUILD")).toEqual([agents[1]]);
  });

  it("matches a word of the description", () => {
    const painter = agentOption({ name: "pixel", description: "art génératif" });
    expect(filterAgents([...agents, painter], "génératif")).toEqual([painter]);
  });

  it("is empty when nothing matches", () => {
    expect(filterAgents(agents, "xyz")).toEqual([]);
  });
});

describe("currentAgent", () => {
  const reviewer = agentOption({ tags: ["review"], backend: "claude" });
  const builder = agentOption({ name: "builder", backend: "codex" });
  const visible = [reviewer, builder];

  it("is the picked agent when it is in the visible list", () => {
    expect(currentAgent(visible, "builder")).toEqual(builder);
  });

  it("falls back to the first visible agent when none is picked", () => {
    expect(currentAgent(visible, null)).toEqual(reviewer);
  });

  it("falls back to the first visible agent when the picked one is filtered out", () => {
    expect(currentAgent([builder], "reviewer")).toEqual(builder);
  });

  it("is null when no agent is visible", () => {
    expect(currentAgent([], "builder")).toBeNull();
  });
});
