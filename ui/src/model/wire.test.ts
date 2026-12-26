import { describe, expect, it } from "vitest";
import { flagsOf, optionalCount } from "./wire";

describe("optionalCount", () => {
  it("tells a count of zero from a count the daemon does not give", () => {
    expect(optionalCount({ sessionCount: 0 }, "sessionCount")).toBe(0);
    expect(optionalCount({}, "sessionCount")).toBeNull();
  });

  it.each([-1, 1.5, "3", null])("refuses %j", (value) => {
    expect(optionalCount({ sessionCount: value }, "sessionCount")).toBeNull();
  });
});

describe("flagsOf", () => {
  it("keeps the yes and no answers and drops anything else", () => {
    expect(flagsOf({ tokens: { discord: true, telegram: false, slack: "yes" } }, "tokens")).toEqual(
      {
        discord: true,
        telegram: false,
      },
    );
  });

  it("is empty when the daemon gives no flags", () => {
    expect(flagsOf({}, "tokens")).toEqual({});
  });
});
