import { describe, expect, it } from "vitest";
import { confirmationText, mayStartAction, needsConfirmation } from "./blockActions";

const plugin = (text: string) => `P(${text})`;
const generic = (label: string) => `G(${label})`;

describe("needsConfirmation", () => {
  it("asks first for a run action that declares no confirm text", () => {
    expect(needsConfirmation({ opens: "", run: ["sessions", "stop"] })).toBe(true);
  });

  it("does not ask for an action that opens a view", () => {
    expect(needsConfirmation({ opens: "fixture.view", run: [] })).toBe(false);
  });

  it("does not ask for an action that opens a view even when it also names a command", () => {
    expect(needsConfirmation({ opens: "fixture.view", run: ["sessions", "stop"] })).toBe(false);
  });

  it("does not ask for an action with neither a view nor a command", () => {
    expect(needsConfirmation({ opens: "", run: [] })).toBe(false);
  });
});

describe("confirmationText", () => {
  it("uses the declared confirm text, translated", () => {
    expect(confirmationText({ label: "Stop", confirm: "Really stop?" }, plugin, generic)).toBe(
      "P(Really stop?)",
    );
  });

  it("falls back to the generic question naming the translated label", () => {
    expect(confirmationText({ label: "Stop", confirm: "" }, plugin, generic)).toBe("G(P(Stop))");
  });
});

describe("mayStartAction", () => {
  it("lets an action start while none is running", () => {
    expect(mayStartAction(false)).toBe(true);
  });

  it("refuses a second start while an action is running", () => {
    expect(mayStartAction(true)).toBe(false);
  });
});
