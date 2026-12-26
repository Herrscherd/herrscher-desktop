import { describe, expect, it } from "vitest";
import type { HostRow } from "./hosts";
import { draftsFor, mustReseed } from "./policyDrafts";

const host: HostRow = {
  name: "alpha",
  local: false,
  ssh: "alpha.example",
  workspace: "/work",
  load: null,
  loadAt: null,
  cores: null,
  memoryBytes: null,
  memoryUsedBytes: null,
  reachable: null,
  reachableAt: null,
  resourcesAt: null,
  keyChanged: false,
  maxSessions: 3,
  whenFull: "wait",
  projects: ["api", "web"],
  allProjects: false,
  sessions: null,
  ephemeral: false,
  hourlyPrice: null,
  startAt: null,
  startable: false,
  startSeconds: null,
};

describe("draftsFor", () => {
  it("reads the saved policy of a host", () => {
    expect(draftsFor(host)).toEqual({ policy: "wait", cap: "3", projects: "api, web" });
  });

  it("falls back to the defaults without a host", () => {
    expect(draftsFor(null)).toEqual({ policy: "refuse", cap: "0", projects: "" });
  });
});

describe("mustReseed", () => {
  it("keeps the drafts while the same host is shown", () => {
    expect(mustReseed("alpha", host)).toBe(false);
  });

  it("reseeds when another host is selected or none was", () => {
    expect(mustReseed("beta", host)).toBe(true);
    expect(mustReseed(null, host)).toBe(true);
    expect(mustReseed("alpha", null)).toBe(true);
  });
});
