import { describe, expect, it } from "vitest";
import { startInterface } from "./start";

describe("startInterface", () => {
  it("applies the kept zoom level before the interface is mounted", async () => {
    const steps: string[] = [];
    const storage = { getItem: () => "175", setItem: () => {} };
    await startInterface(
      {} as HTMLElement,
      () => {
        steps.push("mounted");
      },
      async (level) => {
        steps.push(`zoom ${level}`);
      },
      storage,
    );
    expect(steps).toEqual(["zoom 175", "mounted"]);
  });

  it("applies 100 percent before mounting when no level is kept", async () => {
    const steps: string[] = [];
    await startInterface(
      {} as HTMLElement,
      () => {
        steps.push("mounted");
      },
      async (level) => {
        steps.push(`zoom ${level}`);
      },
      null,
    );
    expect(steps).toEqual(["zoom 100", "mounted"]);
  });
});
