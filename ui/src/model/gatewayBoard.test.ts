import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CommandOutcome } from "../daemon";
import {
  gatewayEnabled,
  gatewayIdentity,
  loadGatewayBoard,
  mergeGateways,
  parseGatewayList,
  placeFlowCall,
  surfaceSets,
  surfacesCall,
} from "./gatewayBoard";
import type { GatewayCheck } from "./gateways";

const daemon = vi.hoisted(() => ({ runCommand: vi.fn() }));

vi.mock("../daemon", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../daemon")>()),
  ...daemon,
}));

const minimal = { gateways: [{ name: "matrix" }] };

function check(name: string, state: GatewayCheck["state"] = "ok"): GatewayCheck {
  return { name, displayName: "", state, account: "compte", detail: null };
}

function factsIn(value: object) {
  const list = parseGatewayList(JSON.stringify(value));
  if (list === null) {
    throw new Error("unreadable list");
  }
  return list;
}

function done(text: string): CommandOutcome {
  return { ok: true, reply: { kind: "done", text, notice: null, output: null } };
}

beforeEach(() => {
  daemon.runCommand.mockReset();
});

describe("parseGatewayList", () => {
  it("leaves unknown what the daemon does not say, instead of an off or an empty list", () => {
    const list = factsIn(minimal);
    expect(list.gateways[0]).toMatchObject({
      enabled: null,
      places: null,
      chats: null,
      receives: null,
      token: null,
    });
    expect(list.defaults).toEqual({ surfaces: null, ask: null });
    expect(list.access).toBeNull();
    expect(list.installable).toEqual([]);
  });

  it("keeps an empty list of chats, which is an answer", () => {
    expect(factsIn({ gateways: [{ name: "matrix", chats: [] }] }).gateways[0]?.chats).toEqual([]);
  });

  it("reads the hint and the store of a token, never another field of it", () => {
    const token = { hint: "7012…", store: "keyring", value: "7012:secret" };
    expect(factsIn({ gateways: [{ name: "matrix", token }] }).gateways[0]?.token).toEqual({
      hint: "7012…",
      store: "keyring",
    });
  });

  it.each([
    ["7012:secret", "…"],
    ["70123456…", "…"],
    ["", ""],
  ])("never lets a token sent in clear through its hint: %j", (hint, shown) => {
    const token = { hint, store: "keyring" };
    expect(factsIn({ gateways: [{ name: "matrix", token }] }).gateways[0]?.token?.hint).toBe(shown);
  });

  it("refuses a gateway without a name and a place without a project", () => {
    expect(parseGatewayList(JSON.stringify({ gateways: [{}] }))).toBeNull();
    expect(
      parseGatewayList(JSON.stringify({ gateways: [{ name: "a", places: [{ place: "#x" }] }] })),
    ).toBeNull();
    expect(parseGatewayList("{}")).toBeNull();
  });

  it("ignores a way to ask it does not know", () => {
    expect(factsIn({ ...minimal, defaults: { ask: "pigeon" } }).defaults.ask).toBeNull();
  });
});

describe("mergeGateways", () => {
  it("joins the health of a gateway with its facts and adds the ones health ignores as off", () => {
    const facts = factsIn({ gateways: [{ name: "matrix" }, { name: "irc" }] }).gateways;
    const merged = mergeGateways([check("matrix"), check("slack")], facts);
    expect(merged.map(({ name, state }) => [name, state])).toEqual([
      ["matrix", "ok"],
      ["slack", "ok"],
      ["irc", "off"],
    ]);
    expect(merged.map(({ facts }) => facts !== null)).toEqual([true, false, true]);
  });

  it("trusts the setting over the health to say a gateway is on, and its own identity", () => {
    const [facts] = factsIn({
      gateways: [{ name: "matrix", enabled: true, identity: "bot" }],
    }).gateways;
    const down = { ...check("matrix", "off"), facts: facts ?? null };
    expect(gatewayEnabled(down)).toBe(true);
    expect(gatewayIdentity(down)).toBe("bot");
    expect(gatewayEnabled({ ...down, facts: null })).toBe(false);
    expect(gatewayIdentity({ ...down, facts: null })).toBe("compte");
  });
});

describe("surfaceSets", () => {
  it("offers the app alone, each gateway and all of them", () => {
    expect(surfaceSets(["a", "b"], null)).toEqual([[], ["a"], ["b"], ["a", "b"]]);
    expect(surfaceSets(["a"], ["a"])).toEqual([[], ["a"]]);
  });

  it("keeps the set in place when it is none of them, whatever its order", () => {
    expect(surfaceSets(["a", "b"], ["b", "a"])).toHaveLength(4);
    expect(surfaceSets(["a", "b", "c"], ["a", "c"]).at(-1)).toEqual(["a", "c"]);
  });
});

describe("writes", () => {
  it("names the app when no gateway follows it, so the value is never empty", () => {
    expect(surfacesCall([]).params).toEqual({ surfaces: "app" });
    expect(surfacesCall(["a", "b"]).params).toEqual({ surfaces: "a,b" });
  });

  it("writes one flow of one place", () => {
    expect(placeFlowCall("matrix", "web", "turns", false).params).toEqual({
      gateway: "matrix",
      project: "web",
      turns: "off",
    });
  });
});

describe("loadGatewayBoard", () => {
  it("shows the gateways of the health check without asking a daemon that has no gateway list", async () => {
    daemon.runCommand.mockResolvedValue(done("[]"));
    const health = { readGatewayChecks: async () => ({ ok: true, value: [check("matrix")] }) };
    const board = await loadGatewayBoard(health as never, "fr");
    expect(board).toMatchObject({
      ok: true,
      value: { gateways: [{ name: "matrix", facts: null }] },
    });
    const asked = daemon.runCommand.mock.calls.map(([argv]) => argv.slice(0, 2).join(" "));
    expect(asked).not.toContain("gateway list");
  });
});
