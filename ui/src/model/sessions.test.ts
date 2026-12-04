import { describe, expect, it } from "vitest";
import { initials, isOpen, parseSessionList } from "./sessions";

const row = {
  id: "fix-auth",
  incarnation: "i1",
  name: "fix-auth",
  agent: "claude",
  project: "herrscher",
  status: "running",
  worktree: "/w/fix-auth",
  gateways: ["discord"],
  resumable: true,
  usage: { cost: 0.42, tokens_in: 1200, tokens_out: 300, turns: 3, cost_cap: 2 },
  pullRequest: { number: 12, state: "open", draft: false, url: "https://example.test/12" },
};

describe("parseSessionList", () => {
  it("reads every field the list prints", () => {
    expect(parseSessionList(JSON.stringify([row]))).toEqual([
      {
        name: "fix-auth",
        agent: "claude",
        project: "herrscher",
        status: "running",
        worktree: "/w/fix-auth",
        gateways: ["discord"],
        task: "",
        usage: {
          cost: 0.42,
          tokensIn: 1200,
          tokensOut: 300,
          turns: 3,
          costCap: 2,
          pausedReason: "",
        },
        pullRequest: { number: 12, state: "open", draft: false, url: "https://example.test/12" },
      },
    ]);
  });

  it("keeps a session without agent, usage or pull request", () => {
    const bare = {
      name: "notes",
      agent: "",
      project: "",
      status: "paused",
      worktree: "",
      gateways: [],
    };
    const [session] = parseSessionList(JSON.stringify([bare])) ?? [];
    expect(session?.agent).toBe("");
    expect(session?.usage).toBeNull();
    expect(session?.pullRequest).toBeNull();
  });

  it("refuses a reply that is not a list of sessions", () => {
    expect(parseSessionList("2 sessions")).toBeNull();
    expect(parseSessionList("{}")).toBeNull();
    expect(parseSessionList(JSON.stringify([{ ...row, status: "lost" }]))).toBeNull();
    expect(parseSessionList(JSON.stringify([{ ...row, name: "" }]))).toBeNull();
  });
});

describe("isOpen", () => {
  it("hides archived sessions only", () => {
    const [running] = parseSessionList(JSON.stringify([row])) ?? [];
    const [archived] = parseSessionList(JSON.stringify([{ ...row, status: "archived" }])) ?? [];
    expect(running && isOpen(running)).toBe(true);
    expect(archived && isOpen(archived)).toBe(false);
  });
});

describe("initials", () => {
  it("takes the first letters of the first two words", () => {
    expect(initials("vsk studio")).toBe("VS");
    expect(initials("herrscher-desktop")).toBe("HD");
    expect(initials("vogt")).toBe("VO");
    expect(initials("")).toBe("");
  });
});
