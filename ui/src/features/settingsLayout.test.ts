import { describe, expect, it } from "vitest";
import { settingsLayoutFor } from "./settingsLayout";

const standard = { padding: "28px 40px 0", width: 840 };

describe("settingsLayoutFor", () => {
  it.each(["appearance", "health", "apps", "hosts", "privacy", "surfaces"])(
    "gives the standard page layout to %s",
    (section) => {
      expect(settingsLayoutFor(section)).toEqual(standard);
    },
  );

  it("gives a section it does not know the standard layout, never a stale or inherited one", () => {
    expect(settingsLayoutFor("a-new-section")).toEqual(standard);
    expect(settingsLayoutFor("constructor")).toEqual(standard);
    expect(settingsLayoutFor("__proto__")).toEqual(standard);
  });

  it("gives providers a bare full-width frame, its page sets the centred column itself", () => {
    expect(settingsLayoutFor("providers")).toEqual({ padding: "0", width: "full" });
  });

  it("keeps skills and mcp full width", () => {
    expect(settingsLayoutFor("skills")).toEqual({ padding: "28px 32px 0", width: "full" });
    expect(settingsLayoutFor("mcp")).toEqual({ padding: "28px 32px 0", width: "full" });
  });
});
