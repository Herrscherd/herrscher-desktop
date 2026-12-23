import { beforeEach, describe, expect, it, vi } from "vitest";
import { type CommandOutcome, type Failure, runCommand } from "../daemon";
import type { Locale } from "../i18n/context";
import {
  defaultProfile,
  maxProfileBytes,
  maxProfileEntries,
  maxProfileText,
  serializeProfile,
} from "./profile";
import { absentRevision } from "./profileSync";
import { Registry } from "./registry.svelte";

vi.mock("../daemon", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../daemon")>()),
  runCommand: vi.fn(),
}));

const locale = {
  language: "en",
  t: (key: string) => key,
  tp: (_kind: string, key: string) => key,
} as unknown as Locale;

const staleReason =
  "the interface profile changed since it was read: read it again, merge your changes, then retry";

interface Fake {
  text: string | null;
  version: number;
  beforeSet: Array<() => void>;
  holds: Array<Promise<void>>;
  log: string[];
  refuseSets: number;
  silentRefuseSets: number;
  setFailure: Failure | null;
  revisionedReadFails: boolean;
}

function hex(version: number): string {
  return version.toString(16).padStart(64, "0");
}

function revisionOf(fake: Fake): string {
  return fake.text === null ? absentRevision : hex(fake.version);
}

function isCorrupt(text: string): boolean {
  if (text.trim() === "") {
    return false;
  }
  try {
    JSON.parse(text);
    return false;
  } catch {
    return true;
  }
}

function done(text: string): CommandOutcome {
  return { ok: true, reply: { kind: "done", text, notice: null, output: null } };
}

function refused(reason: string = staleReason): CommandOutcome {
  return { ok: true, reply: { kind: "refused", reason, notice: null } };
}

function failed(failure: Failure): CommandOutcome {
  return { ok: false, failure };
}

function readRevisioned(fake: Fake): CommandOutcome {
  if (fake.revisionedReadFails) {
    return failed({ code: "reply_unreadable", detail: "ui prefs" });
  }
  const revision = revisionOf(fake);
  if (fake.text !== null && isCorrupt(fake.text)) {
    return done(JSON.stringify({ revision, profile: null, unreadable: true }));
  }
  const profile = fake.text === null || fake.text.trim() === "" ? null : JSON.parse(fake.text);
  return done(JSON.stringify({ revision, profile }));
}

function setProfile(fake: Fake, argv: string[]): CommandOutcome {
  if (fake.setFailure !== null) {
    const failure = fake.setFailure;
    fake.setFailure = null;
    return failed(failure);
  }
  fake.beforeSet.shift()?.();
  if (fake.refuseSets > 0) {
    fake.refuseSets -= 1;
    return refused();
  }
  if (fake.silentRefuseSets > 0) {
    fake.silentRefuseSets -= 1;
    return refused("");
  }
  if (flagOf(argv, "if-revision") !== revisionOf(fake)) {
    return refused();
  }
  fake.text = flagOf(argv, "profile") ?? "";
  fake.version += 1;
  return done(hex(fake.version));
}

async function answer(fake: Fake, argv: string[]): Promise<CommandOutcome> {
  if (argv[1] === "contributions") {
    return done("[]");
  }
  if (argv[2] === "get" && argv.includes("--revision")) {
    fake.log.push("get");
    return readRevisioned(fake);
  }
  if (argv[2] === "reset") {
    if (flagOf(argv, "if-revision") !== revisionOf(fake)) {
      return refused();
    }
    fake.text = null;
    return done("");
  }
  if (argv[2] === "set") {
    fake.log.push("set:start");
    await fake.holds.shift();
    const outcome = setProfile(fake, argv);
    fake.log.push("set:end");
    return outcome;
  }
  return failed({ code: "daemon_unreachable", detail: "" });
}

function fakeDaemon(initial: string | null): Fake {
  const fake: Fake = {
    text: initial,
    version: 1,
    beforeSet: [],
    holds: [],
    log: [],
    refuseSets: 0,
    silentRefuseSets: 0,
    setFailure: null,
    revisionedReadFails: false,
  };
  vi.mocked(runCommand).mockImplementation(async (argv) => answer(fake, argv));
  return fake;
}

function oversizedStored(): string {
  const wide = Array.from({ length: maxProfileEntries }, (_, index) =>
    `${index}`.padEnd(maxProfileText, "x"),
  );
  const layouts = Array.from({ length: 4 }, (_, index) => ({
    name: `layout ${index}`,
    rail: { order: wide, hidden: [] },
    widgets: { order: [], hidden: [] },
  }));
  return serializeProfile({
    ...defaultProfile,
    rail: { ...defaultProfile.rail, order: wide },
    widgets: { order: wide, hidden: [] },
    layouts,
  });
}

function holdNextSet(fake: Fake): () => void {
  let release = () => {};
  fake.holds.push(
    new Promise<void>((resolve) => {
      release = resolve;
    }),
  );
  return () => release();
}

function otherWindowWrites(fake: Fake, profile: string): void {
  fake.text = profile;
  fake.version += 1;
}

function sentWith(verb: string): string[][] {
  return vi
    .mocked(runCommand)
    .mock.calls.map(([argv]) => argv)
    .filter((argv) => argv[1] === "prefs" && argv[2] === verb);
}

function revisionSent(argv: string[] | undefined): string | undefined {
  return argv === undefined ? undefined : flagOf(argv, "if-revision");
}

function flagOf(argv: readonly string[], name: string): string | undefined {
  const inline = argv.find((arg) => arg.startsWith(`--${name}=`));
  return inline === undefined ? argv[argv.indexOf(`--${name}`) + 1] : inline.slice(name.length + 3);
}

async function loaded(initial: string | null): Promise<{ registry: Registry; fake: Fake }> {
  const fake = fakeDaemon(initial);
  const registry = new Registry(locale);
  await registry.load();
  return { registry, fake };
}

const darkProfile = serializeProfile({ ...defaultProfile, theme: "dark" });

describe("profile writes", () => {
  beforeEach(() => {
    vi.mocked(runCommand).mockReset();
  });

  it("never rewrites a profile of a future version, whatever the person changes", async () => {
    const { registry } = await loaded(JSON.stringify({ version: 2, theme: "light", extra: true }));
    expect(registry.profileIssue).toBe("future");
    expect(registry.persistent).toBe(false);
    await registry.setTheme("dark");
    await registry.setDensity("compact");
    await registry.setShortcut("palette", "Control+J");
    await registry.resetProfile();
    expect(sentWith("set")).toEqual([]);
    expect(sentWith("reset")).toEqual([]);
    expect(registry.theme).toBe("system");
  });

  it("keeps a corrupt profile untouched until the person resets it explicitly", async () => {
    const { registry } = await loaded("{not json");
    expect(registry.profileIssue).toBe("corrupt");
    expect(registry.persistent).toBe(false);
    await registry.setTheme("dark");
    expect(sentWith("set")).toEqual([]);
    await registry.resetProfile();
    expect(sentWith("set")).toEqual([]);
    expect(sentWith("reset")).toHaveLength(1);
    expect(revisionSent(sentWith("reset")[0])).toBe(hex(1));
    expect(registry.profileIssue).toBeNull();
    expect(registry.persistent).toBe(true);
    expect(registry.theme).toBe("system");
  });

  it("sends each appearance change guarded by the revision it read", async () => {
    const { registry, fake } = await loaded("");
    await registry.setDensity("compact");
    await registry.setAccent("teal");
    const sent = sentWith("set");
    expect(sent).toHaveLength(2);
    expect(revisionSent(sent[0])).toBe(hex(1));
    expect(revisionSent(sent[1])).toBe(hex(2));
    expect(JSON.parse(flagOf(sent[1] ?? [], "profile") ?? "{}").appearance).toEqual({
      density: "compact",
      accent: "teal",
    });
    expect(registry.profile.appearance).toEqual({ density: "compact", accent: "teal" });
    expect(fake.version).toBe(3);
  });

  it("guards the first write of an absent profile with the absent revision", async () => {
    const { registry } = await loaded(null);
    await registry.setTheme("dark");
    expect(revisionSent(sentWith("set")[0])).toBe(absentRevision);
    expect(registry.theme).toBe("dark");
  });

  it("does not reset a profile that is writable or whose read failed", async () => {
    const { registry } = await loaded("");
    await registry.resetProfile();
    expect(sentWith("reset")).toEqual([]);
    expect(sentWith("set")).toEqual([]);
    vi.mocked(runCommand).mockReset();
    vi.mocked(runCommand).mockResolvedValue(failed({ code: "daemon_unreachable", detail: "" }));
    const unreadable = new Registry(locale);
    await unreadable.load();
    await unreadable.resetProfile();
    expect(sentWith("reset")).toEqual([]);
    expect(unreadable.persistent).toBe(false);
  });

  it("freezes a profile whose read failed, offers no write and becomes writable only after a successful read", async () => {
    vi.mocked(runCommand).mockResolvedValue(failed({ code: "daemon_unreachable", detail: "" }));
    const registry = new Registry(locale);
    expect(registry.profileStatus).toBe("loading");
    await registry.load();
    expect(registry.profileStatus).toBe("unreadable");
    expect(registry.persistent).toBe(false);
    await registry.setTheme("dark");
    expect(sentWith("set")).toEqual([]);
    fakeDaemon("");
    await registry.load();
    expect(registry.profileStatus).toBe("writable");
    expect(registry.persistent).toBe(true);
  });

  it("never writes when the revision cannot be read, even if the bare profile is readable", async () => {
    const fake = fakeDaemon("");
    fake.revisionedReadFails = true;
    const registry = new Registry(locale);
    await registry.load();
    expect(registry.persistent).toBe(false);
    await registry.setTheme("dark");
    expect(sentWith("set")).toEqual([]);
  });

  it("re-applies the change to the fresh profile after a stale refusal instead of overwriting", async () => {
    const { registry, fake } = await loaded("");
    fake.beforeSet.push(() => otherWindowWrites(fake, darkProfile));
    await registry.setDensity("compact");
    const sent = sentWith("set");
    expect(sent).toHaveLength(2);
    expect(revisionSent(sent[1])).toBe(hex(2));
    expect(registry.theme).toBe("dark");
    expect(registry.profile.appearance.density).toBe("compact");
    expect(registry.profileConflict).toBe(false);
    expect(registry.saveFailure).toBeNull();
    expect(JSON.parse(fake.text ?? "{}")).toMatchObject({
      theme: "dark",
      appearance: { density: "compact" },
    });
  });

  it("stops after a bounded number of attempts and tells the person their change was not saved", async () => {
    const { registry, fake } = await loaded("");
    fake.beforeSet.push(
      () => otherWindowWrites(fake, darkProfile),
      () => otherWindowWrites(fake, serializeProfile({ ...defaultProfile, theme: "light" })),
      () => otherWindowWrites(fake, darkProfile),
    );
    await registry.setDensity("compact");
    expect(sentWith("set")).toHaveLength(3);
    expect(registry.profileConflict).toBe(true);
    expect(registry.theme).toBe("dark");
    expect(registry.profile.appearance.density).toBe("comfortable");
    expect(JSON.parse(fake.text ?? "{}").appearance.density).toBe("comfortable");
  });

  it("clears the conflict notice once a later change is saved", async () => {
    const { registry, fake } = await loaded("");
    fake.beforeSet.push(
      () => otherWindowWrites(fake, darkProfile),
      () => otherWindowWrites(fake, darkProfile),
      () => otherWindowWrites(fake, darkProfile),
    );
    await registry.setDensity("compact");
    expect(registry.profileConflict).toBe(true);
    await registry.setAccent("teal");
    expect(registry.profileConflict).toBe(false);
    expect(registry.profile.appearance).toEqual({ density: "comfortable", accent: "teal" });
  });

  it.each([
    ["the rail visibility", (registry: Registry) => registry.setHidden("sessions", true)],
    ["the rail icon", (registry: Registry) => registry.setIcon("sessions", "S")],
    ["a notice mute", (registry: Registry) => registry.setNoticeMuted("turns", true)],
  ])("shows a failed write of %s in the global save notice", async (_, write) => {
    const { registry, fake } = await loaded("");
    fake.setFailure = { code: "daemon_unreachable", detail: "" };
    await write(registry);
    expect(registry.saveNotice).toEqual({
      lead: "profile.saveFailed",
      detail: "daemon.noDetail",
    });
  });

  it("carries the daemon detail of a failed write into the global save notice", async () => {
    const { registry, fake } = await loaded("");
    fake.setFailure = { code: "daemon_unreachable", detail: "socket closed" };
    await registry.setNoticeMuted("turns", true);
    expect(registry.saveNotice?.detail).toBe("socket closed");
  });

  it("clears the global save notice once a later write is saved", async () => {
    const { registry, fake } = await loaded("");
    fake.setFailure = { code: "daemon_unreachable", detail: "" };
    await registry.setNoticeMuted("turns", true);
    expect(registry.saveNotice).not.toBeNull();
    await registry.setDensity("compact");
    expect(registry.saveNotice).toBeNull();
  });

  it("dismisses the global save notice on demand", async () => {
    const { registry, fake } = await loaded("");
    fake.setFailure = { code: "daemon_unreachable", detail: "" };
    await registry.setNoticeMuted("turns", true);
    expect(registry.saveNotice).not.toBeNull();
    registry.dismissSaveNotice();
    expect(registry.saveNotice).toBeNull();
  });

  it("does not retry a refusal whose revision did not change, and reports it", async () => {
    const { registry, fake } = await loaded("");
    fake.refuseSets = 1;
    await registry.setDensity("compact");
    expect(sentWith("set")).toHaveLength(1);
    expect(registry.profileConflict).toBe(false);
    expect(registry.saveFailure?.code).toBe("command_refused");
  });

  it("reports a refusal that gives no reason, instead of dropping the change without a word", async () => {
    const { registry, fake } = await loaded("");
    fake.silentRefuseSets = 1;
    await registry.setDensity("compact");
    expect(sentWith("set")).toHaveLength(1);
    expect(registry.profile.appearance.density).toBe("comfortable");
    expect(registry.saveFailure).toEqual({ code: "command_refused", detail: "" });
    expect(registry.profileConflict).toBe(false);
    expect(registry.profileRefused).toBe(false);
    expect(fake.text).toBe("");
  });

  it("refuses an oversized change before sending it, and flags it without a save failure", async () => {
    const stored = oversizedStored();
    const { registry, fake } = await loaded(stored);
    expect(registry.persistent).toBe(true);
    await registry.saveLayout("fresh");
    expect(sentWith("set")).toEqual([]);
    expect(registry.profileRefused).toBe(true);
    expect(registry.saveFailure).toBeNull();
    expect(registry.profileConflict).toBe(false);
    expect(registry.profile.layouts).toHaveLength(4);
    expect(fake.text).toBe(stored);
  });

  it("sends nothing to the daemon for an oversized change, not even a re-read, and never reports a save failure", async () => {
    const stored = oversizedStored();
    const { registry, fake } = await loaded(stored);
    fake.revisionedReadFails = true;
    vi.mocked(runCommand).mockClear();
    await registry.saveLayout("fresh");
    expect(runCommand).not.toHaveBeenCalled();
    expect(registry.profileRefused).toBe(true);
    expect(registry.saveFailure).toBeNull();
    expect(fake.text).toBe(stored);
  });

  it("reports a failed save without retrying", async () => {
    const { registry, fake } = await loaded("");
    const failure: Failure = { code: "daemon_unreachable", detail: "" };
    fake.setFailure = failure;
    await registry.setDensity("compact");
    expect(sentWith("set")).toHaveLength(1);
    expect(registry.saveFailure).toEqual(failure);
    expect(registry.profile.appearance.density).toBe("comfortable");
  });

  it("does not silently lose the change when the re-read after a refusal fails", async () => {
    const { registry, fake } = await loaded("");
    fake.beforeSet.push(() => {
      otherWindowWrites(fake, darkProfile);
      fake.revisionedReadFails = true;
    });
    await registry.setDensity("compact");
    expect(sentWith("set")).toHaveLength(1);
    expect(registry.saveFailure).not.toBeNull();
    expect(registry.profileConflict).toBe(false);
  });

  it("adopts the other window's profile on focus so the next change is not stale", async () => {
    const { registry, fake } = await loaded("");
    otherWindowWrites(fake, darkProfile);
    await registry.refresh();
    expect(registry.theme).toBe("dark");
    await registry.setDensity("compact");
    const sent = sentWith("set");
    expect(sent).toHaveLength(1);
    expect(revisionSent(sent[0])).toBe(hex(2));
  });

  it("resets an oversized profile under the revision it read", async () => {
    const oversized = JSON.stringify({ version: 1, pad: "x".repeat(maxProfileBytes) });
    const { registry, fake } = await loaded(oversized);
    expect(registry.profileIssue).toBe("tooLarge");
    expect(registry.persistent).toBe(false);
    await registry.resetProfile();
    expect(sentWith("reset")).toHaveLength(1);
    expect(revisionSent(sentWith("reset")[0])).toBe(hex(1));
    expect(fake.text).toBeNull();
    expect(registry.profileIssue).toBeNull();
    expect(registry.persistent).toBe(true);
  });

  it("does not wipe a profile another window wrote since the corrupt read, and reports the conflict", async () => {
    const { registry, fake } = await loaded("{not json");
    otherWindowWrites(fake, darkProfile);
    await registry.resetProfile();
    expect(sentWith("reset")).toHaveLength(1);
    expect(fake.text).toBe(darkProfile);
    expect(registry.profileConflict).toBe(true);
    expect(registry.theme).toBe("dark");
  });

  it("sends the writes and the re-reads of two windows in the order they were issued", async () => {
    const { registry, fake } = await loaded("");
    fake.log = [];
    const release = holdNextSet(fake);
    const first = registry.setDensity("compact");
    const second = registry.setAccent("teal");
    await vi.waitFor(() => expect(fake.log).toEqual(["set:start"]));
    release();
    await Promise.all([first, second]);
    expect(fake.log).toEqual(["set:start", "set:end", "set:start", "set:end"]);
    expect(registry.profile.appearance).toEqual({ density: "compact", accent: "teal" });
    expect(registry.saveFailure).toBeNull();
    expect(sentWith("set").map(revisionSent)).toEqual([hex(1), hex(2)]);
  });

  it("reads the profile only after a write in flight has been saved", async () => {
    const { registry, fake } = await loaded("");
    fake.log = [];
    const release = holdNextSet(fake);
    const writing = registry.setTheme("dark");
    await vi.waitFor(() => expect(fake.log).toEqual(["set:start"]));
    const refreshing = registry.refresh();
    release();
    await Promise.all([writing, refreshing]);
    expect(fake.log).toEqual(["set:start", "set:end", "get"]);
    expect(registry.theme).toBe("dark");
  });
});
