import { describe, expect, it } from "vitest";
import { availabilityView } from "./mcpAvailability";

const agents = ["Companion", "Rin", "Neublox", "Pixel", "Veille"];
const availableOf = (names: readonly string[]) => (agent: string) => names.includes(agent);

describe("availabilityView", () => {
  it("shows the available agents first, then unavailable ones up to the row limit", () => {
    expect(availabilityView(agents, availableOf(["Companion"]), false)).toEqual({
      visible: ["Companion", "Rin"],
      withheld: ["Neublox", "Pixel", "Veille"],
    });
  });

  it("withholds the unavailable agents that do not fit, and only those", () => {
    const view = availabilityView(agents, availableOf(["Pixel"]), false);
    expect(view.visible).toEqual(["Pixel", "Companion"]);
    expect(view.withheld).toEqual(["Rin", "Neublox", "Veille"]);
  });

  it("shows every available agent even when they exceed the row limit", () => {
    const view = availabilityView(agents, availableOf(agents.slice(0, 3)), false);
    expect(view.visible).toEqual(["Companion", "Rin", "Neublox"]);
    expect(view.withheld).toEqual(["Pixel", "Veille"]);
  });

  it("withholds nothing when the agents fit within the row limit", () => {
    expect(availabilityView(["Companion", "Rin"], availableOf([]), false)).toEqual({
      visible: ["Companion", "Rin"],
      withheld: [],
    });
  });

  it("withholds nothing when expanded, keeping the same order", () => {
    expect(availabilityView(agents, availableOf(["Companion"]), true)).toEqual({
      visible: ["Companion", "Rin", "Neublox", "Pixel", "Veille"],
      withheld: [],
    });
  });

  it("keeps the agents in their own order inside each group", () => {
    const view = availabilityView(agents, availableOf(["Veille", "Pixel"]), false);
    expect(view.visible).toEqual(["Pixel", "Veille"]);
    expect(view.withheld).toEqual(["Companion", "Rin", "Neublox"]);
  });

  it("gives an empty view when there is no agent", () => {
    expect(availabilityView([], availableOf([]), false)).toEqual({ visible: [], withheld: [] });
  });
});
