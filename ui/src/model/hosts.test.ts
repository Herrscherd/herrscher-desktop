import { describe, expect, it } from "vitest";
import {
  type HostRow,
  hostState,
  hostStateLook,
  hostTable,
  loadText,
  localHost,
  parseHostRows,
} from "./hosts";

const remoteJson = (fields: Record<string, unknown>) =>
  JSON.stringify([
    { name: "build1", ssh: "deploy@build1", workspace: "/srv/herrscher", ...fields },
  ]);

function remote(overrides: Partial<HostRow> = {}): HostRow {
  return {
    name: "build1",
    local: false,
    ssh: "deploy@build1",
    workspace: "/srv/herrscher",
    load: null,
    loadAt: null,
    keyChanged: false,
    maxSessions: 0,
    ...overrides,
  };
}

describe("parseHostRows", () => {
  it("reads the exposed fields of each registered host", () => {
    const json = remoteJson({
      load: 0.5,
      loadat: "2026-12-07T10:00:00Z",
      keychanged: "SHA256:new",
      maxsessions: 4,
    });
    expect(parseHostRows(json)).toEqual([
      {
        name: "build1",
        local: false,
        ssh: "deploy@build1",
        workspace: "/srv/herrscher",
        load: 0.5,
        loadAt: Date.parse("2026-12-07T10:00:00Z"),
        keyChanged: true,
        maxSessions: 4,
      },
    ]);
  });

  it("reads a host the daemon has never checked as unchecked", () => {
    expect(parseHostRows(remoteJson({}))).toEqual([
      {
        name: "build1",
        local: false,
        ssh: "deploy@build1",
        workspace: "/srv/herrscher",
        load: null,
        loadAt: null,
        keyChanged: false,
        maxSessions: 0,
      },
    ]);
  });

  it("reads the null reply of a daemon with no remote host as an empty list", () => {
    expect(parseHostRows("null")).toEqual([]);
    expect(parseHostRows("null\n")).toEqual([]);
  });

  it("rejects a reply that is not a list of named hosts", () => {
    expect(parseHostRows("{}")).toBeNull();
    expect(parseHostRows("garbage")).toBeNull();
    expect(parseHostRows(JSON.stringify([{ ssh: "b1" }]))).toBeNull();
    expect(parseHostRows(JSON.stringify([null]))).toBeNull();
  });

  it("drops a session cap that is not a positive whole number, and a load that is not a number", () => {
    const parsed = parseHostRows(remoteJson({ maxsessions: -2 }));
    expect(parsed?.[0]?.maxSessions).toBe(0);
    expect(parseHostRows(remoteJson({ maxsessions: 2.5 }))?.[0]?.maxSessions).toBe(0);
    expect(parseHostRows(remoteJson({ load: "0.5" }))?.[0]?.load).toBeNull();
  });

  it("drops an unreadable checked-at instant to none", () => {
    expect(parseHostRows(remoteJson({ loadat: "pas une date" }))?.[0]?.loadAt).toBeNull();
  });
});

describe("hostTable", () => {
  it("puts the local machine first, then the remote hosts by name", () => {
    const table = hostTable([remote({ name: "runner" }), remote({ name: "build1" })]);
    expect(table.map((host) => host.name)).toEqual(["local", "build1", "runner"]);
    expect(table[0]?.local).toBe(true);
  });

  it("lists the local machine alone when no remote host is registered", () => {
    expect(hostTable([])).toEqual([localHost()]);
  });

  it("does not reorder the list it was given", () => {
    const given = [remote({ name: "runner" }), remote({ name: "build1" })];
    hostTable(given);
    expect(given.map((host) => host.name)).toEqual(["runner", "build1"]);
  });
});

describe("hostState", () => {
  it("is online for the local machine, whatever its fields", () => {
    expect(hostState(localHost())).toBe("online");
  });

  it("reports a changed key before anything else, even on a checked host", () => {
    expect(hostState(remote({ keyChanged: true, loadAt: 1 }))).toBe("keyChanged");
  });

  it("reports a host never checked as unchecked", () => {
    expect(hostState(remote({ loadAt: null }))).toBe("unchecked");
  });

  it("reports a host with a check time as checked", () => {
    expect(hostState(remote({ loadAt: 1 }))).toBe("checked");
  });

  it("gives each state its message and tone", () => {
    expect(hostStateLook(localHost())).toEqual({ key: "hosts.state.online", tone: "ok" });
    expect(hostStateLook(remote({ keyChanged: true }))).toEqual({
      key: "hosts.state.keyChanged",
      tone: "err",
    });
    expect(hostStateLook(remote())).toEqual({ key: "hosts.state.unchecked", tone: "di" });
    expect(hostStateLook(remote({ loadAt: 1 }))).toEqual({
      key: "hosts.state.checked",
      tone: "ok",
    });
  });
});

describe("loadText", () => {
  it("has no text when the daemon never read a load", () => {
    expect(loadText(remote(), "en")).toBeNull();
  });

  it("formats the one-minute load with at most two decimals in the chosen language", () => {
    expect(loadText(remote({ load: 0.456 }), "en")).toBe("0.46");
    expect(loadText(remote({ load: 0.456 }), "fr")).toBe("0,46");
  });
});
