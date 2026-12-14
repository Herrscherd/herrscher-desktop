import { describe, expect, it } from "vitest";
import { applyAgentListing, emptyAgentList } from "./agentList";
import type { AgentOption } from "./agents";

const reviewer: AgentOption = { name: "reviewer", tags: ["review"], backend: "claude", color: "" };
const builder: AgentOption = { name: "builder", tags: [], backend: "codex", color: "" };
const unreachable = { code: "daemon_unreachable", detail: "socket" } as const;

describe("applyAgentListing", () => {
  it("shows the agents of a successful listing and marks it loaded", () => {
    const state = applyAgentListing(emptyAgentList, { ok: true, items: [reviewer, builder] });
    expect(state).toEqual({ agents: [reviewer, builder], failure: null, loaded: true });
  });

  it("keeps the failure and the previous agents when a listing fails", () => {
    const loaded = applyAgentListing(emptyAgentList, { ok: true, items: [reviewer] });
    const state = applyAgentListing(loaded, { ok: false, failure: unreachable });
    expect(state).toEqual({ agents: [reviewer], failure: unreachable, loaded: true });
  });

  it("clears the failure once a later listing succeeds", () => {
    const failed = applyAgentListing(emptyAgentList, { ok: false, failure: unreachable });
    const state = applyAgentListing(failed, { ok: true, items: [reviewer] });
    expect(state.failure).toBeNull();
    expect(state.agents).toEqual([reviewer]);
  });

  it("clears the failure even when the successful listing is empty", () => {
    const failed = applyAgentListing(emptyAgentList, { ok: false, failure: unreachable });
    const state = applyAgentListing(failed, { ok: true, items: [] });
    expect(state).toEqual({ agents: [], failure: null, loaded: true });
  });
});
