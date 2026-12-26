import { describe, expect, it } from "vitest";
import { SessionSurfacesState } from "./sessionSurfacesState.svelte";

function opened() {
  const surfaces = new SessionSurfacesState();
  surfaces.show("a", "browser");
  surfaces.show("a", "diff");
  return surfaces;
}

describe("surfaces opened beside a session", () => {
  it("bring back an open tab instead of adding it twice", () => {
    const surfaces = opened();
    surfaces.show("a", "browser");
    expect(surfaces.layoutOf("a")).toMatchObject({ tabs: ["browser", "diff"], active: "browser" });
  });

  it("dock the terminal under the current tab", () => {
    const surfaces = opened();
    surfaces.show("a", "terminal");
    expect(surfaces.layoutOf("a")).toMatchObject({ active: "diff", terminal: true });
  });

  it("belong to one session", () => {
    const surfaces = opened();
    expect(surfaces.layoutOf("b")).toBeNull();
    surfaces.show("b", "links");
    surfaces.close("a");
    expect(surfaces.layoutOf("a")).toBeNull();
    expect(surfaces.layoutOf("b")?.tabs).toEqual(["links"]);
  });

  it("leave full screen without losing the tabs", () => {
    const surfaces = opened();
    surfaces.show("a", "browser", true);
    expect(surfaces.layoutOf("a")?.whole).toBe(true);
    surfaces.shrink("a");
    expect(surfaces.layoutOf("a")).toMatchObject({ whole: false, tabs: ["browser", "diff"] });
  });
});
