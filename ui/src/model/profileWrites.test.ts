import { beforeEach, describe, expect, it, vi } from "vitest";
import { type CommandOutcome, runCommand } from "../daemon";
import type { Locale } from "../i18n/context";
import { Registry } from "./registry.svelte";

vi.mock("../daemon", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../daemon")>()),
  runCommand: vi.fn(),
}));

const locale = { language: "en", tp: (_kind: string, key: string) => key } as unknown as Locale;

function done(text: string): CommandOutcome {
  return { ok: true, reply: { kind: "done", text, notice: null, output: null } };
}

function daemonHolds(prefs: string) {
  vi.mocked(runCommand).mockImplementation(async (argv) => {
    if (argv[1] === "contributions") {
      return done("[]");
    }
    if (argv[1] === "prefs" && argv[2] === "get") {
      return done(prefs);
    }
    if (argv[1] === "prefs" && argv[2] === "set") {
      return done("");
    }
    return { ok: false, failure: { code: "daemon_unreachable", detail: "" } };
  });
}

function writesSent(): string[][] {
  return vi
    .mocked(runCommand)
    .mock.calls.map(([argv]) => argv)
    .filter((argv) => argv[1] === "prefs" && argv[2] === "set");
}

async function loaded(prefs: string): Promise<Registry> {
  daemonHolds(prefs);
  const registry = new Registry(locale);
  await registry.load();
  return registry;
}

describe("profile writes", () => {
  beforeEach(() => {
    vi.mocked(runCommand).mockReset();
  });

  it("never rewrites a profile of a future version, whatever the person changes", async () => {
    const registry = await loaded(JSON.stringify({ version: 2, theme: "light", extra: true }));
    expect(registry.profileIssue).toBe("future");
    expect(registry.persistent).toBe(false);
    await registry.setTheme("dark");
    await registry.setDensity("compact");
    await registry.setShortcut("palette", "Control+J");
    await registry.resetProfile();
    expect(writesSent()).toEqual([]);
    expect(registry.theme).toBe("system");
  });

  it("keeps a corrupt profile untouched until the person resets it explicitly", async () => {
    const registry = await loaded("{not json");
    expect(registry.profileIssue).toBe("corrupt");
    await registry.setTheme("dark");
    expect(writesSent()).toEqual([]);
    await registry.resetProfile();
    const [sent] = writesSent();
    expect(sent?.[0]).toBe("ui");
    expect(JSON.parse(sent?.[4] ?? "{}")).toMatchObject({
      version: 1,
      theme: "system",
      appearance: { density: "comfortable", accent: "indigo" },
    });
    expect(registry.profileIssue).toBeNull();
    expect(registry.persistent).toBe(true);
  });

  it("sends the appearance change of a writable profile", async () => {
    const registry = await loaded("");
    await registry.setDensity("compact");
    await registry.setAccent("teal");
    const sent = writesSent();
    expect(sent).toHaveLength(2);
    expect(JSON.parse(sent[1]?.[4] ?? "{}").appearance).toEqual({
      density: "compact",
      accent: "teal",
    });
    expect(registry.profile.appearance).toEqual({ density: "compact", accent: "teal" });
  });

  it("does not reset a profile that is writable or whose read failed", async () => {
    const writable = await loaded("");
    await writable.resetProfile();
    expect(writesSent()).toEqual([]);
    vi.mocked(runCommand).mockReset();
    vi.mocked(runCommand).mockResolvedValue({
      ok: false,
      failure: { code: "daemon_unreachable", detail: "" },
    });
    const unreadable = new Registry(locale);
    await unreadable.load();
    await unreadable.resetProfile();
    expect(writesSent()).toEqual([]);
    expect(unreadable.persistent).toBe(false);
  });

  it("freezes a profile whose read failed, offers no write and becomes writable only after a successful read", async () => {
    vi.mocked(runCommand).mockImplementation(async (argv) => {
      if (argv[1] === "prefs" && argv[2] === "get") {
        return { ok: false, failure: { code: "daemon_unreachable", detail: "" } };
      }
      return done(argv[1] === "contributions" ? "[]" : "");
    });
    const registry = new Registry(locale);
    expect(registry.profileStatus).toBe("loading");
    await registry.load();
    expect(registry.profileStatus).toBe("unreadable");
    expect(registry.persistent).toBe(false);
    await registry.setTheme("dark");
    expect(writesSent()).toEqual([]);
    daemonHolds("");
    await registry.load();
    expect(registry.profileStatus).toBe("writable");
    expect(registry.persistent).toBe(true);
  });
});
