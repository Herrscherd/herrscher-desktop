import { beforeEach, describe, expect, it, vi } from "vitest";
import { runCommand } from "../daemon";
import type { UIBundle } from "./contributions";
import { defaultProfile } from "./profile";
import { buildRail } from "./registry";
import {
  deleteUserApp,
  fitsUserAppArgument,
  isUserAppId,
  markUserBundles,
  maxUserAppArgumentBytes,
  parseUserAppList,
  parseUserAppRead,
  saveUserApp,
  servedUserKinds,
  starterUserAppDocument,
} from "./userApps";

vi.mock("../daemon", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../daemon")>()),
  runCommand: vi.fn(),
}));

const revision = "a".repeat(64);
const otherRevision = "b".repeat(64);

function done(text: string) {
  return { ok: true as const, reply: { kind: "done" as const, text, notice: null, output: null } };
}

function refused(reason: string) {
  return { ok: true as const, reply: { kind: "refused" as const, reason, notice: null } };
}

beforeEach(() => {
  vi.mocked(runCommand).mockReset();
});

describe("isUserAppId", () => {
  it("accepts 1 to 48 lowercase letters, digits and inner hyphens", () => {
    expect(isUserAppId("a")).toBe(true);
    expect(isUserAppId("chess-2")).toBe(true);
    expect(isUserAppId("a".repeat(48))).toBe(true);
  });

  it("refuses an empty identifier, one over 48 characters, uppercase, and edge hyphens", () => {
    expect(isUserAppId("")).toBe(false);
    expect(isUserAppId("a".repeat(49))).toBe(false);
    expect(isUserAppId("Chess")).toBe(false);
    expect(isUserAppId("-chess")).toBe(false);
    expect(isUserAppId("chess-")).toBe(false);
    expect(isUserAppId("ch.ess")).toBe(false);
  });
});

describe("parseUserAppList", () => {
  it("reads the identifiers, revisions and served flags of the apps", () => {
    expect(parseUserAppList(JSON.stringify([{ id: "chess", revision, served: true }]))).toEqual([
      { id: "chess", revision, served: true },
    ]);
  });

  it("refuses a row without a boolean served flag", () => {
    expect(parseUserAppList(JSON.stringify([{ id: "chess", revision }]))).toBeNull();
    expect(parseUserAppList(JSON.stringify([{ id: "chess", revision, served: "yes" }]))).toBeNull();
  });

  it("reads an empty list", () => {
    expect(parseUserAppList("[]")).toEqual([]);
  });

  it("refuses a reply that is not an array, or holds an invalid row", () => {
    expect(parseUserAppList('{"id":"chess"}')).toBeNull();
    expect(parseUserAppList(JSON.stringify([{ id: "Chess", revision }]))).toBeNull();
    expect(parseUserAppList(JSON.stringify([{ id: "chess", served: true }]))).toBeNull();
    expect(parseUserAppList(JSON.stringify([{ id: "chess", revision: "" }]))).toBeNull();
    expect(parseUserAppList("not json")).toBeNull();
  });
});

describe("servedUserKinds", () => {
  it("keeps only the apps the daemon serves", () => {
    const apps = parseUserAppList(
      JSON.stringify([
        { id: "chess", revision, served: true },
        { id: "stored", revision: otherRevision, served: false },
      ]),
    );
    expect(servedUserKinds(apps ?? [])).toEqual(["chess"]);
  });
});

describe("parseUserAppRead", () => {
  it("returns the revision and the stored document, pretty printed", () => {
    const read = parseUserAppRead(
      JSON.stringify({ revision, app: { declaration: { widgets: [] }, catalog: { en: [] } } }),
    );
    expect(read?.revision).toBe(revision);
    expect(JSON.parse(read?.document ?? "")).toEqual({
      declaration: { widgets: [] },
      catalog: { en: [] },
    });
    expect(read?.document).toContain("\n  ");
  });

  it("refuses a reply without a revision or without an app object", () => {
    expect(parseUserAppRead(JSON.stringify({ app: {} }))).toBeNull();
    expect(parseUserAppRead(JSON.stringify({ revision, app: "text" }))).toBeNull();
  });
});

describe("fitsUserAppArgument", () => {
  it("accepts a document of exactly 128 KiB and refuses one byte more", () => {
    const exact = "x".repeat(maxUserAppArgumentBytes);
    expect(fitsUserAppArgument(exact)).toBe(true);
    expect(fitsUserAppArgument(`${exact}x`)).toBe(false);
  });

  it("counts UTF-8 bytes, not characters", () => {
    const accented = "é".repeat(maxUserAppArgumentBytes / 2);
    expect(accented.length).toBeLessThan(maxUserAppArgumentBytes);
    expect(fitsUserAppArgument(accented)).toBe(true);
    expect(fitsUserAppArgument(`${accented}é`)).toBe(false);
  });
});

describe("starterUserAppDocument", () => {
  it("builds a document whose identifiers begin with the app id and a dot, with an en catalog", () => {
    const document = JSON.parse(starterUserAppDocument("chess"));
    const ids: string[] = document.declaration.widgets.map((widget: { id: string }) => widget.id);
    expect(ids).toEqual(["chess.home"]);
    const titleId: string = document.declaration.widgets[0].title;
    const textId: string = document.declaration.widgets[0].root.text;
    expect(titleId.startsWith("chess.")).toBe(true);
    expect(textId.startsWith("chess.")).toBe(true);
    for (const language of ["en", "fr"]) {
      const keys = document.catalog[language].map((entry: { id: string }) => entry.id);
      expect(keys).toEqual([titleId, textId]);
    }
  });
});

describe("markUserBundles and the rail", () => {
  const plugin: UIBundle = {
    kind: "sample",
    declaration: {
      rail: [{ id: "sample.open", label: "sample", icon: "", order: 1, opens: "sample.view" }],
      views: [],
      settings: [],
      panels: [],
      menus: [],
      palette: [],
      status: [],
      notices: [],
      widgets: [],
    },
    icons: {},
  };
  const userApp: UIBundle = {
    ...plugin,
    kind: "chess",
    declaration: {
      ...plugin.declaration,
      rail: [{ id: "chess.open", label: "chess", icon: "", order: 2, opens: "chess.view" }],
    },
  };

  it("marks only the bundles whose kind is a user app", () => {
    const marked = markUserBundles([plugin, userApp], ["chess"]);
    expect(marked.map((bundle) => bundle.origin)).toEqual([undefined, "user"]);
  });

  it("does not mark a plugin whose kind matches a stored app the daemon does not serve", () => {
    const clashing: UIBundle = { ...plugin, kind: "chess" };
    const apps = parseUserAppList(JSON.stringify([{ id: "chess", revision, served: false }]));
    const marked = markUserBundles([clashing], servedUserKinds(apps ?? []));
    expect(marked[0]?.origin).toBeUndefined();
  });

  it("flags the rail entry of a user app as its own", () => {
    const rail = buildRail(markUserBundles([plugin, userApp], ["chess"]), defaultProfile);
    expect(rail.find((entry) => entry.id === "chess.open")?.user).toBe(true);
    expect(rail.find((entry) => entry.id === "sample.open")?.user).toBe(false);
  });
});

describe("saveUserApp", () => {
  it("refuses an oversized document before calling the daemon", async () => {
    const big = JSON.stringify({ declaration: { note: "x".repeat(maxUserAppArgumentBytes) } });
    expect(await saveUserApp("fr", "chess", big, null, [])).toEqual({ kind: "tooLarge" });
    expect(runCommand).not.toHaveBeenCalled();
  });

  it("refuses text that is not a JSON object before calling the daemon", async () => {
    expect(await saveUserApp("fr", "chess", "[1, 2", null, [])).toEqual({ kind: "notJson" });
    expect(await saveUserApp("fr", "chess", "[1, 2]", null, [])).toEqual({ kind: "notJson" });
    expect(runCommand).not.toHaveBeenCalled();
  });

  it("refuses to create over an identifier already listed, without calling the daemon", async () => {
    expect(await saveUserApp("fr", "chess", "{}", null, ["chess", "go"])).toEqual({
      kind: "exists",
      id: "chess",
    });
    expect(runCommand).not.toHaveBeenCalled();
  });

  it("sends the compact document with no revision for an identifier not yet listed", async () => {
    vi.mocked(runCommand).mockResolvedValue(done(`${revision}\n`));
    const result = await saveUserApp("en", "chess", '{\n  "declaration": {}\n}', null, ["go"]);
    expect(result).toEqual({ kind: "saved", revision });
    expect(runCommand).toHaveBeenCalledWith(
      ["ui", "apps", "set", "--id=chess", '--app={"declaration":{}}'],
      "en",
    );
  });

  it("guards an edit with the revision it read, even for a listed identifier", async () => {
    vi.mocked(runCommand).mockResolvedValue(done(revision));
    await saveUserApp("fr", "chess", "{}", otherRevision, ["chess"]);
    expect(runCommand).toHaveBeenCalledWith(
      ["ui", "apps", "set", "--id=chess", "--app={}", `--if-revision=${otherRevision}`],
      "fr",
    );
  });

  it("reports a refusal by its type, with the daemon reason as it is", async () => {
    vi.mocked(runCommand).mockResolvedValue(refused("le motif du daemon"));
    expect(await saveUserApp("fr", "chess", "{}", otherRevision, [])).toEqual({
      kind: "refused",
      reason: "le motif du daemon",
    });
  });

  it("does not report saved when the reply is not a revision", async () => {
    vi.mocked(runCommand).mockResolvedValue(done("ok"));
    expect(await saveUserApp("fr", "chess", "{}", null, [])).toEqual({
      kind: "failed",
      failure: { code: "reply_unreadable", detail: "ui apps set" },
    });
  });

  it("passes a transport failure through", async () => {
    const failure = { code: "daemon_unreachable" as const, detail: "down" };
    vi.mocked(runCommand).mockResolvedValue({ ok: false, failure });
    expect(await saveUserApp("fr", "chess", "{}", null, [])).toEqual({ kind: "failed", failure });
  });
});

describe("deleteUserApp", () => {
  it("deletes under the revision it read", async () => {
    vi.mocked(runCommand).mockResolvedValue(done(""));
    expect(await deleteUserApp("fr", "chess", revision)).toEqual({ kind: "deleted" });
    expect(runCommand).toHaveBeenCalledWith(
      ["ui", "apps", "delete", "--id=chess", `--if-revision=${revision}`],
      "fr",
    );
  });

  it("reports a refusal without claiming the app is gone", async () => {
    vi.mocked(runCommand).mockResolvedValue(refused("obsolète"));
    expect(await deleteUserApp("fr", "chess", revision)).toEqual({
      kind: "refused",
      reason: "obsolète",
    });
  });
});
