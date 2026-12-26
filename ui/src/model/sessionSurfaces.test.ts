import { describe, expect, it } from "vitest";
import { isSecureAddress, sessionSurfacesOf, shownAddress } from "./sessionSurfaces";

const browser = { url: "http://localhost:5173/a", driver: "agent", actions: ["reload", "explode"] };

function browserWith(fields: object) {
  return sessionSurfacesOf({ surfaces: { browser: { ...browser, ...fields } } })?.browser;
}

describe("surfaces announced by the daemon", () => {
  it("are unknown when the daemon does not serve the field", () => {
    expect(sessionSurfacesOf({})).toBeNull();
  });

  it("stay missing one by one when only some are served", () => {
    expect(sessionSurfacesOf({ surfaces: {} })).toEqual({
      browser: null,
      terminals: null,
      files: null,
      links: [],
      device: null,
    });
  });

  it("keep only the browser actions the app knows", () => {
    expect(browserWith({})?.actions).toEqual(["reload"]);
  });

  it("refuse a page address that is not a web one", () => {
    expect(browserWith({ url: "file:///etc/passwd" })).toBeNull();
  });

  it("refuse a page image fetched from elsewhere", () => {
    expect(browserWith({ frame: "https://example.org/a.png" })?.frame).toBeNull();
    expect(browserWith({ frame: "data:image/png;base64,AA" })?.frame).toBe(
      "data:image/png;base64,AA",
    );
  });

  it("forget a gesture the app cannot name", () => {
    expect(browserWith({ gesture: { gesture: "hover", target: "x" } })?.gesture).toBeNull();
    expect(browserWith({ gesture: { gesture: "click", target: "x" } })?.gesture).toEqual({
      gesture: "click",
      target: "x",
    });
  });

  it("name an untitled terminal by its id and drop one without id", () => {
    const surfaces = sessionSurfacesOf({
      surfaces: { terminals: { canOpen: true, items: [{ id: "t1" }, { title: "zsh" }] } },
    });
    expect(surfaces?.terminals?.items.map(({ title }) => title)).toEqual(["t1"]);
  });

  it("keep a linked item but not its unsafe address", () => {
    const surfaces = sessionSurfacesOf({
      surfaces: { links: [{ kind: "issue", label: "#1", url: "javascript:alert(1)" }] },
    });
    expect(surfaces?.links).toEqual([{ kind: "issue", label: "#1", url: null, gateway: "" }]);
  });
});

describe("page address", () => {
  it("is shown without its scheme nor the slash of an empty path", () => {
    expect(shownAddress("https://example.org/")).toBe("example.org");
    expect(shownAddress("http://localhost:5173/a/")).toBe("localhost:5173/a/");
  });

  it("is secure over https or on this machine", () => {
    expect(isSecureAddress("https://example.org")).toBe(true);
    expect(isSecureAddress("http://localhost:5173")).toBe(true);
    expect(isSecureAddress("http://example.org")).toBe(false);
  });
});
