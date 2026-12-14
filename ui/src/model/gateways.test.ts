import { describe, expect, it } from "vitest";
import { parseGatewayChecks } from "./gateways";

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
      { name: "discord", state: "ok", account: "VSK Studio", detail: null },
      { name: "telegram", state: "down", account: "", detail: null },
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
