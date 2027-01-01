import { describe, expect, it } from "vitest";
import { translator } from "../i18n";
import { argvOfCall } from "../verbs/call";
import {
  allowsProject,
  firstDestination,
  hostLine,
  moveFacts,
  parseMoveForecast,
  sessionMoveCall,
  sessionsMovableTo,
} from "./hostMove";
import { type HostRow, localHost } from "./hosts";
import type { Session } from "./sessions";

const t = translator("fr");

function host(name: string, fields: Partial<HostRow> = {}): HostRow {
  return { ...localHost(), name, local: false, reachable: true, ...fields };
}

function facts(forecast: object, destination: Partial<HostRow> = {}) {
  const parsed = parseMoveForecast(JSON.stringify({ possible: true, ...forecast }));
  return parsed === null
    ? null
    : moveFacts(
        parsed,
        { host: host("build1", destination), project: "herrscher" },
        (vendor) => vendor.toUpperCase(),
        "fr",
        t,
      ).map(({ kind, text }) => [kind, text]);
}

describe("sessionMoveCall", () => {
  it("names the local host and waits only when asked", () => {
    expect(argvOfCall(sessionMoveCall("s", ""))).toEqual([
      "session",
      "move",
      "--name=s",
      "--host=local",
    ]);
    expect(argvOfCall(sessionMoveCall("s", "build1", true))).toContain("--wait");
  });
});

describe("the forecast of a move", () => {
  it("is not read without a verdict", () => {
    expect(parseMoveForecast('{"host":"build1"}')).toBeNull();
  });

  it("gives the daemon's reason first when the move is refused", () => {
    expect(facts({ possible: false, message: "build1 ne répond pas." })).toEqual([
      ["refused", "build1 ne répond pas."],
    ]);
  });

  it("says the agent is ready only when it is installed with a usable account", () => {
    const agent = { name: "claude", installed: true, account: "Pro", accountAvailable: true };
    expect(facts({ agent })).toHaveLength(1);
    expect(facts({ agent: { ...agent, installed: false } })).toEqual([]);
    expect(facts({ agent: { ...agent, accountAvailable: false } })).toEqual([]);
  });

  it("says the turn in progress ends first, and nothing the daemon left out", () => {
    expect(facts({ afterTurn: true })?.map(([kind]) => kind)).toEqual(["waits"]);
    expect(facts({})).toEqual([]);
  });

  it("drops an empty list of uncommitted files", () => {
    expect(facts({ uncommitted: { files: 0, bytes: 0 } })).toEqual([]);
    expect(facts({ uncommitted: { files: 1, bytes: 10 } })).toHaveLength(1);
  });
});

describe("allowsProject", () => {
  it("needs the project in the host's list, or every project allowed", () => {
    expect(allowsProject(host("a", { projects: ["herrscher"] }), "herrscher")).toBe(true);
    expect(allowsProject(host("a", { allProjects: true }), "herrscher")).toBe(true);
    expect(allowsProject(host("a"), "herrscher")).toBe(false);
  });
});

describe("firstDestination", () => {
  it("prefers a host that is awake over the current one and a sleeping one", () => {
    const asleep = host("asleep", { reachable: false, ephemeral: true });
    expect(firstDestination([localHost(), asleep, host("up")], "")).toBe("up");
    expect(firstDestination([localHost()], "")).toBe("");
  });
});

it("counts the sessions of a host against its limit", () => {
  expect(hostLine(host("a", { maxSessions: 4 }), 2, "fr", t)).toBe(
    t("move.sessionsOf", { count: 2, limit: 4 }),
  );
});

describe("sessionsMovableTo", () => {
  it("leaves out archived sessions and those already there", () => {
    const sessions = [
      { name: "here", host: "", status: "running" },
      { name: "there", host: "build1", status: "running" },
      { name: "gone", host: "", status: "archived" },
    ] as Session[];
    expect(sessionsMovableTo(sessions, "build1").map(({ name }) => name)).toEqual(["here"]);
    expect(sessionsMovableTo(sessions, "").map(({ name }) => name)).toEqual(["there"]);
  });
});
