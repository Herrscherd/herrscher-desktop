import { describe, expect, it } from "vitest";
import { type GatewayCheck, gatewayChecksOf, gatewayTitle } from "./gateways";
import { parseHealth } from "./health";

function parseGatewayChecks(json: string): GatewayCheck[] | null {
  const snapshot = parseHealth(json);
  return snapshot === null ? null : gatewayChecksOf(snapshot);
}

const reply = JSON.stringify({
  checks: [
    { group: "core", name: "daemon", state: "ok" },
    { group: "gateways", name: "discord", state: "ok", account: "VSK Studio" },
    { group: "gateways", name: "telegram", state: "down", detail: "" },
    { group: "gateways", name: "", state: "ok" },
    { group: "gateways", name: "slack", state: "unknown" },
  ],
});

describe("parseGatewayChecks", () => {
  it("keeps the gateway checks with a known name and state", () => {
    expect(parseGatewayChecks(reply)).toEqual([
      {
        name: "discord",
        displayName: "",
        state: "ok",
        account: "VSK Studio",
        detail: null,
      },
      { name: "telegram", displayName: "", state: "down", account: "", detail: null },
    ]);
  });

  it("keeps a gateway that is off or degraded with its state", () => {
    const json = JSON.stringify({
      checks: [
        { group: "gateways", name: "discord", state: "off", account: "VSK Studio" },
        { group: "gateways", name: "slack", state: "degraded" },
      ],
    });
    expect(parseGatewayChecks(json)).toEqual([
      {
        name: "discord",
        displayName: "",
        state: "off",
        account: "VSK Studio",
        detail: null,
      },
      { name: "slack", displayName: "", state: "degraded", account: "", detail: null },
    ]);
  });

  it("keeps an ok gateway and an off gateway together, each with its state and account", () => {
    const json = JSON.stringify({
      checks: [
        { group: "gateways", name: "discord", state: "ok", account: "VSK Studio" },
        { group: "gateways", name: "telegram", state: "off", account: "" },
      ],
    });
    expect(parseGatewayChecks(json)).toEqual([
      {
        name: "discord",
        displayName: "",
        state: "ok",
        account: "VSK Studio",
        detail: null,
      },
      { name: "telegram", displayName: "", state: "off", account: "", detail: null },
    ]);
  });

  it("ignores checks outside the gateways group", () => {
    const json = JSON.stringify({
      checks: [
        { group: "backends", name: "claude", state: "ok" },
        { group: "plugins", name: "greeter", state: "down" },
      ],
    });
    expect(parseGatewayChecks(json)).toEqual([]);
  });

  it("refuses a reply without a checks list", () => {
    expect(parseGatewayChecks(JSON.stringify({ daemon: {} }))).toBeNull();
    expect(parseGatewayChecks("not json")).toBeNull();
  });

  it("returns an empty list when no gateway is declared", () => {
    expect(parseGatewayChecks(JSON.stringify({ checks: [] }))).toEqual([]);
  });
});

describe("gatewayTitle", () => {
  const check = (overrides: Partial<GatewayCheck>): GatewayCheck => ({
    name: "discord",
    displayName: "",
    state: "ok",
    account: "",
    detail: null,
    ...overrides,
  });

  it("gives the display name of the check when it declares one", () => {
    expect(gatewayTitle([check({ displayName: "Discord" })], "discord", "fallback")).toBe(
      "Discord",
    );
  });

  it("falls back when the check declares no display name", () => {
    expect(gatewayTitle([check({})], "discord", "fallback")).toBe("fallback");
  });

  it("falls back when no check matches the kind", () => {
    expect(gatewayTitle([check({ displayName: "Discord" })], "slack", "fallback")).toBe("fallback");
  });
});

describe("a gateway that opens one thread per sub-agent", () => {
  it("says so only when the daemon does", () => {
    const [discord, telegram] =
      parseGatewayChecks(
        JSON.stringify({
          checks: [
            { group: "gateways", name: "discord", state: "ok", thread_per_agent: true },
            { group: "gateways", name: "telegram", state: "ok" },
          ],
        }),
      ) ?? [];
    expect(discord?.threadPerAgent).toBe(true);
    expect(telegram).not.toHaveProperty("threadPerAgent");
  });
});
