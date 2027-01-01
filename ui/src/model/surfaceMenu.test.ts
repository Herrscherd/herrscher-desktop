import { describe, expect, it } from "vitest";
import { translator } from "../i18n";
import { noSurfaces } from "./sessionSurfaces";
import {
  linkedItemsOf,
  type SurfaceFacts,
  type SurfacePress,
  surfaceIds,
  surfaceKeyOf,
  surfaceLetters,
  surfaceRows,
} from "./surfaceMenu";

const t = translator("fr");
const bare: SurfaceFacts = {
  session: { branch: "feat/a", pullRequest: null, issue: null, worktree: "protocole" },
  changes: null,
  editableFolder: null,
  editor: null,
};
const issue = { kind: "issue", label: "#276", url: null, gateway: "" } as const;
const thread = { kind: "thread", label: "a", url: null, gateway: "discord" } as const;

function row(id: (typeof surfaceIds)[number], facts: Partial<SurfaceFacts>) {
  return surfaceRows({ ...bare, ...facts }, t).find((shown) => shown.id === id);
}

function press(key: string, held: Partial<SurfacePress> = {}): SurfacePress {
  return { key, shiftKey: false, ctrlKey: false, metaKey: false, altKey: false, ...held };
}

describe("surface menu rows", () => {
  it("offer only what the app opens alone when the daemon serves no surface", () => {
    const available = surfaceRows(bare, t).filter((shown) => shown.available);
    expect(available.map(({ id }) => id)).toEqual(["files", "diff", "aside"]);
  });

  it("say why a surface cannot be opened", () => {
    expect(row("browser", {})?.detail).toBe(t("surfaceMenu.missing.browser"));
    expect(row("files", { session: { ...bare.session, worktree: "" } })?.detail).toBe(
      t("surfaceMenu.missing.files"),
    );
    expect(row("files", {})?.detail).toBe("feat/a");
    expect(row("pullRequest", {})?.detail).toBe(t("surfaceMenu.missing.pullRequest"));
  });

  it("show the host of the page and who drives it", () => {
    const browser = {
      url: "http://localhost:5173/sessions/hr-286",
      driven: true,
      gesture: null,
      frame: null,
      actions: [],
    };
    const shown = row("browser", {
      session: { ...bare.session, surfaces: { ...noSurfaces, browser } },
    });
    expect(shown).toEqual({
      id: "browser",
      detail: "localhost:5173",
      available: true,
      driven: true,
    });
  });

  it("count the threads of each gateway after the other linked items", () => {
    const surfaces = { ...noSurfaces, links: [thread, issue, thread] };
    expect(row("links", { session: { ...bare.session, surfaces } })?.detail).toBe(
      "#276, 2 fils Discord",
    );
  });

  it("fall back to the issue of the session when no link is served", () => {
    const session = {
      ...bare.session,
      issue: { number: 276 } as SurfaceFacts["session"]["issue"],
    };
    expect(linkedItemsOf(session).map(({ label }) => label)).toEqual(["#276"]);
    const served = { ...session, surfaces: { ...noSurfaces, links: [thread] } };
    expect(linkedItemsOf(served)).toEqual([thread]);
  });

  it("offer the editor as soon as the session has a folder here", () => {
    expect(row("editor", { editableFolder: "/w" })?.available).toBe(true);
  });
});

describe("surface menu keys", () => {
  it("give each surface its own letter", () => {
    expect(new Set(Object.values(surfaceLetters)).size).toBe(surfaceIds.length);
  });

  it("open the surface of a letter, in full screen with Shift", () => {
    expect(surfaceKeyOf(press("b"))).toEqual({ kind: "surface", id: "browser", whole: false });
    expect(surfaceKeyOf(press("B", { shiftKey: true }))).toEqual({
      kind: "surface",
      id: "browser",
      whole: true,
    });
  });

  it("leave a letter held with a modifier to the application", () => {
    expect(surfaceKeyOf(press("d", { ctrlKey: true }))).toBeNull();
    expect(surfaceKeyOf(press("d", { metaKey: true }))).toBeNull();
    expect(surfaceKeyOf(press("d", { altKey: true }))).toBeNull();
  });

  it("leave Enter to the list and take Shift Enter for full screen", () => {
    expect(surfaceKeyOf(press("Enter"))).toBeNull();
    expect(surfaceKeyOf(press("Enter", { shiftKey: true }))).toEqual({
      kind: "active",
      whole: true,
    });
  });
});
