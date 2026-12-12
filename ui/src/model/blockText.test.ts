import { describe, expect, it } from "vitest";
import { pluginText } from "./blockText";

describe("pluginText", () => {
  it("keeps an empty text empty without asking the catalog", () => {
    let asked = false;
    const translate = (key: string) => {
      asked = true;
      return key;
    };
    expect(pluginText("", translate)).toBe("");
    expect(asked).toBe(false);
  });

  it("translates a declared key", () => {
    expect(pluginText("sessions.title", (key) => `T(${key})`)).toBe("T(sessions.title)");
  });
});
