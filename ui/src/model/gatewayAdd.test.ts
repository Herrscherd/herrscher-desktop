import { describe, expect, it } from "vitest";
import { canAddGateway, gatewayAddArgv } from "./gatewayAdd";

describe("gatewayAddArgv", () => {
  it("adds a gateway of the chosen type under the trimmed name, without any secret", () => {
    expect(gatewayAddArgv({ type: "discord", name: "  equipe-bot " })).toEqual([
      "discord",
      "add",
      "equipe-bot",
      "--kind=discord",
    ]);
  });
});

describe("canAddGateway", () => {
  it("needs a type and a name, and is closed while an add is running", () => {
    expect(canAddGateway({ type: "discord", name: "equipe" }, false)).toBe(true);
    expect(canAddGateway({ type: "", name: "equipe" }, false)).toBe(false);
    expect(canAddGateway({ type: "discord", name: "  " }, false)).toBe(false);
    expect(canAddGateway({ type: "discord", name: "equipe" }, true)).toBe(false);
  });
});
