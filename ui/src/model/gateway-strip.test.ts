import { describe, expect, it } from "vitest";
import { gatewayStrip } from "./fleet";

describe("gatewayStrip", () => {
  it("shows every gateway icon up to three", () => {
    expect(gatewayStrip([])).toEqual({ shown: [], hidden: 0 });
    expect(gatewayStrip(["discord"])).toEqual({ shown: ["discord"], hidden: 0 });
    expect(gatewayStrip(["discord", "irc", "mail"])).toEqual({
      shown: ["discord", "irc", "mail"],
      hidden: 0,
    });
  });

  it("keeps two icons and counts the rest beyond three", () => {
    expect(gatewayStrip(["discord", "irc", "mail", "slack"])).toEqual({
      shown: ["discord", "irc"],
      hidden: 2,
    });
    expect(gatewayStrip(["a", "b", "c", "d", "e", "f"])).toEqual({ shown: ["a", "b"], hidden: 4 });
  });
});
