import { describe, expect, it } from "vitest";
import { defaultGateways, parseGatewayChecks } from "./gateways";

const reply = JSON.stringify({
  checks: [
    { group: "core", name: "daemon", state: "ok", default: false },
    { group: "gateways", name: "discord", state: "ok", default: true, account: "VSK Studio" },
    { group: "gateways", name: "telegram", state: "down", default: false, detail: "" },
    { group: "gateways", name: "", state: "ok", default: false },
    { group: "gateways", name: "slack", state: "unknown", default: false },
  ],
});

describe("parseGatewayChecks", () => {
  it("keeps the gateway checks with a known name and state", () => {
    expect(parseGatewayChecks(reply)).toEqual([
      { name: "discord", state: "ok", isDefault: true, account: "VSK Studio", detail: null },
      { name: "telegram", state: "down", isDefault: false, account: "", detail: null },
    ]);
  });

  it("refuses a reply without a checks list", () => {
    expect(parseGatewayChecks(JSON.stringify({ daemon: {} }))).toBeNull();
    expect(parseGatewayChecks("not json")).toBeNull();
  });

  it("returns an empty list when no gateway is declared", () => {
    expect(parseGatewayChecks(JSON.stringify({ checks: [] }))).toEqual([]);
  });
});

describe("defaultGateways", () => {
  it("lists the gateways flagged as default", () => {
    const gateways = parseGatewayChecks(reply) ?? [];
    expect(defaultGateways(gateways).map((gateway) => gateway.name)).toEqual(["discord"]);
  });
});
