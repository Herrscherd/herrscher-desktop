import { describe, expect, it } from "vitest";
import type { GatewayCheck } from "../model/gateways";
import { gatewayPlaceName } from "./gatewayPlace";

const check = (name: string, displayName: string): GatewayCheck => ({
  name,
  displayName,
  state: "ok",
  account: "",
  detail: null,
});

describe("gatewayPlaceName", () => {
  const checks = [
    check("discord", "Discord #protocole"),
    check("telegram", "Telegram @herrscher_bot"),
  ];

  it("names the room of a gateway, and the gateway itself when it has none", () => {
    expect(gatewayPlaceName(checks, "discord")).toBe("#protocole");
    expect(gatewayPlaceName(checks, "telegram")).toBe("Telegram");
  });
});
