import { describe, expect, it, vi } from "vitest";
import type { CommandOutcome } from "../daemon";
import { translator } from "../i18n";
import {
  draftsOf,
  type FormDrafts,
  failedSaves,
  followDrafts,
  forgetSentSecrets,
  groupsOf,
  loadPluginSettings,
  loadSettingLabels,
  multiValues,
  needsRestart,
  type PluginSettingsPage,
  pageSettings,
  parseSettingsCurrent,
  parseSettingsSpec,
  pendingChanges,
  readonlyCauseOf,
  type SettingCurrent,
  type SettingSpec,
  type SettingsSpec,
  saveOutcome,
  saveSettings,
  settingError,
  shownValueOf,
  toggleChoice,
} from "./pluginSettings";

const daemon = vi.hoisted(() => ({ runCommand: vi.fn() }));

vi.mock("../daemon", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../daemon")>()),
  ...daemon,
}));

function spec(overrides: Partial<SettingSpec>): SettingSpec {
  return {
    key: "remote",
    kind: "text",
    label: "remote.label",
    group: "",
    help: "",
    default: "",
    choices: [],
    required: false,
    restart: false,
    advanced: false,
    secret: false,
    ...overrides,
  };
}

const modes = [
  { value: "fast", label: "mode.fast" },
  { value: "safe", label: "mode.safe" },
];

describe("parseSettingsSpec", () => {
  it("reads each declared setting with its flags and choices", () => {
    const json = JSON.stringify({
      plugin: "drive",
      settings: [
        {
          key: "mode",
          kind: "choice",
          label: "mode.label",
          group: "sync",
          help: "mode.help",
          default: "safe",
          choices: [{ value: "fast", label: "mode.fast" }],
          required: true,
          restart: true,
          advanced: true,
          secret: false,
        },
      ],
    });
    expect(parseSettingsSpec(json)).toEqual({
      plugin: "drive",
      settings: [
        {
          key: "mode",
          kind: "choice",
          label: "mode.label",
          group: "sync",
          help: "mode.help",
          default: "safe",
          choices: [{ value: "fast", label: "mode.fast" }],
          required: true,
          restart: true,
          advanced: true,
          secret: false,
        },
      ],
    });
  });

  it("reads the text kind the daemon names text", () => {
    const parsed = parseSettingsSpec(
      JSON.stringify({ plugin: "p", settings: [{ key: "a", kind: "text" }] }),
    );
    expect(parsed?.settings[0]?.kind).toBe("text");
  });

  it("refuses a kind the form cannot edit", () => {
    expect(
      parseSettingsSpec(JSON.stringify({ plugin: "p", settings: [{ key: "a", kind: "color" }] })),
    ).toBeNull();
  });

  it("refuses a setting without a key", () => {
    expect(
      parseSettingsSpec(JSON.stringify({ plugin: "p", settings: [{ kind: "text" }] })),
    ).toBeNull();
  });

  it("refuses a reply that is not JSON", () => {
    expect(parseSettingsSpec("not json")).toBeNull();
  });
});

describe("parseSettingsCurrent", () => {
  it("reads whether a secret is set without any value", () => {
    const json = JSON.stringify({
      plugin: "drive",
      settings: [
        { key: "token", secret: true, set: true },
        { key: "remote", secret: false, set: true, value: "work" },
      ],
    });
    expect(parseSettingsCurrent(json)).toEqual([
      { key: "token", secret: true, set: true, value: "" },
      { key: "remote", secret: false, set: true, value: "work" },
    ]);
  });

  it("refuses a setting without a key", () => {
    expect(parseSettingsCurrent(JSON.stringify({ settings: [{ set: true }] }))).toBeNull();
  });
});

describe("saveSettings", () => {
  const change = (key: string, value: string) => ({
    key,
    value,
    restart: false,
    error: null,
  });
  const done = {
    ok: true as const,
    reply: { kind: "done" as const, text: "", notice: null, output: null },
  };

  function sentArgv(): string[][] {
    return daemon.runCommand.mock.calls.map(([argv]) => argv as string[]);
  }

  it("sends each change as named parameters of settings set", async () => {
    daemon.runCommand.mockReset();
    daemon.runCommand.mockResolvedValue(done);
    await saveSettings("en", "drive", [change("remote", "work")]);
    expect(sentArgv()).toEqual([
      ["settings", "set", "--plugin=drive", "--key=remote", "--value=work"],
    ]);
  });

  it("sends an empty value as a value flag, which clears the setting", async () => {
    daemon.runCommand.mockReset();
    daemon.runCommand.mockResolvedValue(done);
    await saveSettings("en", "drive", [change("remote", "")]);
    expect(sentArgv()).toEqual([["settings", "set", "--plugin=drive", "--key=remote", "--value="]]);
  });

  it("joins a value that starts with a double dash to its value flag", async () => {
    daemon.runCommand.mockReset();
    daemon.runCommand.mockResolvedValue(done);
    await saveSettings("en", "drive", [change("flags", "--force")]);
    expect(sentArgv()).toEqual([
      ["settings", "set", "--plugin=drive", "--key=flags", "--value=--force"],
    ]);
  });
});

describe("settingError", () => {
  it("requires a value only when there is no default", () => {
    expect(settingError(spec({ required: true }), "")).toBe("required");
    expect(settingError(spec({ required: true, default: "30s" }), "")).toBeNull();
    expect(settingError(spec({}), "")).toBeNull();
  });

  it("accepts an absolute http or https URL with a host", () => {
    const url = spec({ kind: "url" });
    expect(settingError(url, "https://example.test/hook")).toBeNull();
    expect(settingError(url, "ftp://example.test")).toBe("url");
    expect(settingError(url, "https://")).toBe("url");
    expect(settingError(url, "not a url")).toBe("url");
  });

  it("accepts a finite decimal number only", () => {
    const number = spec({ kind: "number" });
    expect(settingError(number, "-3.5")).toBeNull();
    expect(settingError(number, "1e3")).toBeNull();
    expect(settingError(number, "NaN")).toBe("number");
    expect(settingError(number, "Inf")).toBe("number");
    expect(settingError(number, "3 4")).toBe("number");
  });

  it("accepts a Go style duration", () => {
    const duration = spec({ kind: "duration" });
    expect(settingError(duration, "30s")).toBeNull();
    expect(settingError(duration, "1h30m")).toBeNull();
    expect(settingError(duration, "0")).toBeNull();
    expect(settingError(duration, "5 minutes")).toBe("duration");
    expect(settingError(duration, "30")).toBe("duration");
  });

  it("accepts a declared choice only", () => {
    const choice = spec({ kind: "choice", choices: modes });
    expect(settingError(choice, "fast")).toBeNull();
    expect(settingError(choice, "slow")).toBe("choice");
  });

  it("accepts a list of declared choices, each once", () => {
    const multi = spec({ kind: "multi", choices: modes });
    expect(settingError(multi, "fast,safe")).toBeNull();
    expect(settingError(multi, "fast,fast")).toBe("multi");
    expect(settingError(multi, "fast,slow")).toBe("multi");
  });

  it("leaves text, path and secret values to the daemon", () => {
    expect(settingError(spec({ kind: "path" }), "/data/x")).toBeNull();
    expect(settingError(spec({ kind: "secret", secret: true }), "token")).toBeNull();
  });
});

describe("followDrafts", () => {
  const remote = spec({ key: "remote", default: "home" });
  const interval = spec({ key: "interval", kind: "duration", default: "5m" });
  const token = spec({ key: "token", kind: "secret", secret: true });
  const before: PluginSettingsPage = {
    spec: { plugin: "drive", settings: [remote, interval, token] },
    current: [
      { key: "remote", secret: false, set: true, value: "work" },
      { key: "interval", secret: false, set: false, value: "" },
      { key: "token", secret: true, set: true, value: "" },
    ],
    role: "owner",
  };
  const after: PluginSettingsPage = {
    spec: before.spec,
    current: [
      { key: "remote", secret: false, set: true, value: "office" },
      { key: "interval", secret: false, set: true, value: "1h" },
      { key: "token", secret: true, set: true, value: "" },
    ],
    role: "owner",
  };
  const reference = draftsOf(before);

  it("keeps a field the user typed when the daemon value changes", () => {
    const typed = { ...reference, values: { ...reference.values, remote: "mine" } };
    expect(followDrafts(typed, reference, after).values.remote).toBe("mine");
  });

  it("moves an unmodified field to the new daemon value", () => {
    expect(followDrafts(reference, reference, after).values).toEqual({
      remote: "office",
      interval: "1h",
      token: "",
    });
  });

  it("keeps a typed secret, which the daemon never echoes", () => {
    const typed = { ...reference, values: { ...reference.values, token: "abc" } };
    expect(followDrafts(typed, reference, after).values.token).toBe("abc");
  });

  it("keeps a field marked for clearing, with its cleared mark", () => {
    const marked = { values: { ...reference.values, remote: "" }, cleared: { remote: true } };
    expect(followDrafts(marked, reference, after)).toEqual({
      values: { remote: "", interval: "1h", token: "" },
      cleared: { remote: true },
    });
  });

  it("drops a setting the new page no longer has", () => {
    const shorter: PluginSettingsPage = { ...after, spec: { plugin: "drive", settings: [remote] } };
    expect(followDrafts(reference, reference, shorter)).toEqual({
      values: { remote: "office" },
      cleared: {},
    });
  });

  it("starts from the daemon values when nothing was typed yet", () => {
    const empty: FormDrafts = { values: {}, cleared: {} };
    expect(followDrafts(empty, empty, after)).toEqual({
      values: { remote: "office", interval: "1h", token: "" },
      cleared: {},
    });
  });

  it("keeps a field typed after a successful save whose reread failed", () => {
    const sent: FormDrafts = { values: { ...reference.values, remote: "mine" }, cleared: {} };
    const reference2 = forgetSentSecrets(before.spec, sent, sent);
    const typedSince = { ...sent, values: { ...sent.values, remote: "later" } };
    const saved: PluginSettingsPage = {
      spec: before.spec,
      current: [
        { key: "remote", secret: false, set: true, value: "mine" },
        { key: "interval", secret: false, set: true, value: "1h" },
        { key: "token", secret: true, set: true, value: "" },
      ],
      role: "owner",
    };
    expect(followDrafts(typedSince, reference2, saved).values.remote).toBe("later");
  });

  it("leaves no pending change once a save has been read back", () => {
    const sent: FormDrafts = { values: { ...reference.values, remote: "mine" }, cleared: {} };
    const afterSave = forgetSentSecrets(before.spec, sent, sent);
    const saved: PluginSettingsPage = {
      spec: before.spec,
      current: [
        { key: "remote", secret: false, set: true, value: "mine" },
        { key: "interval", secret: false, set: true, value: "1h" },
        { key: "token", secret: true, set: true, value: "" },
      ],
      role: "owner",
    };
    const drafts = followDrafts(afterSave, afterSave, saved);
    expect(pendingChanges(saved.spec, saved.current, drafts)).toEqual([]);
  });

  it("leaves no pending change once a cleared secret is saved and read back", () => {
    const sent: FormDrafts = { values: { ...reference.values }, cleared: { token: true } };
    const afterSave = forgetSentSecrets(before.spec, sent, sent);
    const saved: PluginSettingsPage = {
      spec: before.spec,
      current: [
        { key: "remote", secret: false, set: true, value: "work" },
        { key: "interval", secret: false, set: false, value: "" },
        { key: "token", secret: true, set: false, value: "" },
      ],
      role: "owner",
    };
    const drafts = followDrafts(afterSave, afterSave, saved);
    expect(pendingChanges(saved.spec, saved.current, drafts)).toEqual([]);
  });
});

describe("pendingChanges", () => {
  const page: SettingsSpec = {
    plugin: "drive",
    settings: [
      spec({ key: "remote", default: "home" }),
      spec({ key: "interval", kind: "duration", default: "5m", restart: true }),
      spec({ key: "token", kind: "secret", secret: true, required: true }),
    ],
  };
  const current: SettingCurrent[] = [
    { key: "remote", secret: false, set: true, value: "work" },
    { key: "interval", secret: false, set: false, value: "" },
    { key: "token", secret: true, set: true, value: "" },
  ];

  function drafts(overrides: Partial<FormDrafts>): FormDrafts {
    return {
      values: { remote: "work", interval: "5m", token: "", ...overrides.values },
      cleared: { ...overrides.cleared },
    };
  }

  it("lists nothing when every value is unchanged and no secret is typed", () => {
    expect(pendingChanges(page, current, drafts({}))).toEqual([]);
  });

  it("lists a changed value and marks the restart flag", () => {
    expect(
      pendingChanges(
        page,
        current,
        drafts({ values: { remote: "home", interval: "10m", token: "" } }),
      ),
    ).toEqual([
      { key: "remote", value: "home", restart: false, error: null },
      { key: "interval", value: "10m", restart: true, error: null },
    ]);
  });

  it("replaces a secret that is retyped", () => {
    expect(
      pendingChanges(
        page,
        current,
        drafts({ values: { remote: "work", interval: "5m", token: "new" } }),
      ),
    ).toEqual([{ key: "token", value: "new", restart: false, error: null }]);
  });

  it("clears a secret that is marked for clearing, and refuses it when required", () => {
    expect(pendingChanges(page, current, drafts({ cleared: { token: true } }))).toEqual([
      { key: "token", value: "", restart: false, error: "required" },
    ]);
  });

  it("clears an optional setting with an empty value", () => {
    expect(
      pendingChanges(page, current, drafts({ values: { remote: "", interval: "5m", token: "" } })),
    ).toEqual([{ key: "remote", value: "", restart: false, error: null }]);
  });
});

describe("choices", () => {
  it("adds a picked value in declared order", () => {
    expect(toggleChoice("safe", modes, "fast", true)).toBe("fast,safe");
  });

  it("removes an unpicked value", () => {
    expect(toggleChoice("fast,safe", modes, "fast", false)).toBe("safe");
  });

  it("reads an empty value as no choice", () => {
    expect(multiValues("")).toEqual([]);
    expect(multiValues("fast,safe")).toEqual(["fast", "safe"]);
  });
});

describe("saveOutcome", () => {
  it("reports a saved setting with its restart flag", () => {
    const outcome: CommandOutcome = {
      ok: true,
      reply: { kind: "done", text: "", notice: null, output: null },
    };
    expect(saveOutcome("interval", true, outcome, translator("fr"))).toEqual({
      key: "interval",
      ok: true,
      restart: true,
    });
  });

  it("keeps the daemon refusal text as it is", () => {
    const outcome: CommandOutcome = {
      ok: true,
      reply: { kind: "refused", reason: "only the owner sets a setting", notice: null },
    };
    expect(saveOutcome("token", false, outcome, translator("fr"))).toEqual({
      key: "token",
      ok: false,
      detail: "only the owner sets a setting",
    });
  });

  it("gives the fallback text to a refusal without reason", () => {
    const outcome: CommandOutcome = {
      ok: true,
      reply: { kind: "refused", reason: "", notice: null },
    };
    expect(saveOutcome("token", false, outcome, translator("fr"))).toEqual({
      key: "token",
      ok: false,
      detail: translator("fr")("daemon.noDetail"),
    });
  });

  it("keeps a failure of the bridge as its detail", () => {
    const outcome: CommandOutcome = {
      ok: false,
      failure: { code: "daemon_unreachable", detail: "no socket" },
    };
    expect(saveOutcome("remote", false, outcome, translator("fr"))).toEqual({
      key: "remote",
      ok: false,
      detail: "no socket",
    });
  });

  it("gives the fallback text to a failure without detail", () => {
    const outcome: CommandOutcome = {
      ok: false,
      failure: { code: "daemon_unreachable", detail: "" },
    };
    expect(saveOutcome("remote", false, outcome, translator("fr"))).toEqual({
      key: "remote",
      ok: false,
      detail: translator("fr")("daemon.noDetail"),
    });
  });
});

describe("groupsOf", () => {
  it("lists each group once, in declaration order", () => {
    expect(
      groupsOf([
        spec({ group: "sync" }),
        spec({ group: "" }),
        spec({ group: "sync" }),
        spec({ group: "auth" }),
      ]),
    ).toEqual(["sync", "", "auth"]);
  });
});

describe("failedSaves", () => {
  it("lists only the settings the daemon refused", () => {
    expect(
      failedSaves([
        { key: "remote", ok: true, restart: false },
        { key: "token", ok: false, detail: "only the owner sets a setting" },
      ]),
    ).toEqual([{ key: "token", detail: "only the owner sets a setting" }]);
  });
});

describe("pageSettings", () => {
  const page: SettingsSpec = {
    plugin: "p",
    settings: [spec({ key: "a" }), spec({ key: "b" }), spec({ key: "c" })],
  };

  it("keeps every setting when the page lists none", () => {
    expect(pageSettings(page, []).settings.map((item) => item.key)).toEqual(["a", "b", "c"]);
  });

  it("keeps the first of a key listed twice", () => {
    expect(pageSettings(page, ["b", "a", "b"]).settings.map((item) => item.key)).toEqual([
      "b",
      "a",
    ]);
  });

  it("keeps only the listed keys, in the order the page gives", () => {
    expect(pageSettings(page, ["c", "a"]).settings.map((item) => item.key)).toEqual(["c", "a"]);
  });

  it("drops a listed key the plugin does not declare", () => {
    expect(pageSettings(page, ["missing", "b"]).settings.map((item) => item.key)).toEqual(["b"]);
  });
});

describe("read only access", () => {
  it("has no cause to be read only for an owner with values in hand", () => {
    expect(readonlyCauseOf("owner", [])).toBeNull();
  });

  it("names a role that could not be read apart from another role", () => {
    expect(readonlyCauseOf(null, [])).toBe("role_unknown");
    expect(readonlyCauseOf(null, null)).toBe("role_unknown");
    expect(readonlyCauseOf("member", [])).toBe("role");
    expect(readonlyCauseOf("viewer", [])).toBe("role");
  });

  it("is read only for an owner whose values cannot be read", () => {
    expect(readonlyCauseOf("owner", null)).toBe("values");
  });

  it("shows unknown rather than the default when the values are refused", () => {
    expect(shownValueOf(spec({ key: "a", default: "d" }), null)).toEqual({ state: "unknown" });
    expect(shownValueOf(spec({ key: "s", secret: true, kind: "secret" }), null)).toEqual({
      state: "unknown",
    });
  });

  it("shows the default for an unset value once the values are known", () => {
    expect(shownValueOf(spec({ key: "a", default: "d" }), [])).toEqual({
      state: "value",
      value: "d",
    });
  });

  it("shows a secret only as set or unset", () => {
    const secret = spec({ key: "s", kind: "secret", secret: true });
    expect(shownValueOf(secret, [{ key: "s", secret: true, set: true, value: "" }])).toEqual({
      state: "secret",
      set: true,
    });
    expect(shownValueOf(secret, [])).toEqual({ state: "secret", set: false });
  });
});

describe("saved state", () => {
  it("asks for a restart when a saved setting needs one", () => {
    expect(needsRestart([{ key: "a", ok: true, restart: true }])).toBe(true);
  });

  it("asks for no restart when the saved setting does not need one", () => {
    expect(needsRestart([{ key: "a", ok: true, restart: false }])).toBe(false);
  });

  it("asks for no restart when the save failed", () => {
    expect(needsRestart([{ key: "a", ok: false, detail: "x" }])).toBe(false);
  });

  it("empties the secrets that were sent and keeps the other drafts", () => {
    const page: SettingsSpec = {
      plugin: "p",
      settings: [spec({ key: "s", kind: "secret", secret: true }), spec({ key: "a" })],
    };
    const drafts = {
      values: { s: "hunter2", a: "x" },
      cleared: { s: true, a: false },
    };
    expect(forgetSentSecrets(page, drafts, drafts)).toEqual({
      values: { s: "", a: "x" },
      cleared: { a: false },
    });
  });

  it("keeps a secret retyped while the save was running", () => {
    const page: SettingsSpec = {
      plugin: "p",
      settings: [spec({ key: "s", kind: "secret", secret: true })],
    };
    const sent = { values: { s: "" }, cleared: { s: true } };
    const drafts = { values: { s: "new" }, cleared: {} };
    expect(forgetSentSecrets(page, drafts, sent)).toEqual({ values: { s: "new" }, cleared: {} });
  });
});

describe("loadSettingLabels", () => {
  it("names the settings of a plugin without the advanced ones", async () => {
    const text = JSON.stringify({
      plugin: "telegram",
      settings: [
        { key: "chats", kind: "text", label: "allowed chats" },
        { key: "token", kind: "text", label: "" },
        { key: "proxy", kind: "text", label: "proxy", advanced: true },
      ],
    });
    daemon.runCommand.mockResolvedValueOnce({
      ok: true,
      reply: { kind: "done", text, notice: null, output: null },
    });
    expect(await loadSettingLabels("en", "telegram")).toEqual(["allowed chats", "token"]);
  });
});

describe("loadPluginSettings", () => {
  const describeReply = JSON.stringify({
    plugin: "p",
    settings: [
      { key: "a", kind: "text", label: "a" },
      { key: "b", kind: "text", label: "b" },
    ],
  });
  const getReply = JSON.stringify({
    plugin: "p",
    settings: [{ key: "a", secret: false, set: true, value: "x" }],
  });
  const done = (text: string): CommandOutcome => ({
    ok: true,
    reply: { kind: "done", text, notice: null, output: null },
  });
  const refused = (reason: string): CommandOutcome => ({
    ok: true,
    reply: { kind: "refused", reason, notice: null },
  });
  const failed: CommandOutcome = { ok: false, failure: { code: "pipe_broken", detail: "down" } };

  function answers(replies: Record<string, CommandOutcome>) {
    daemon.runCommand.mockReset();
    daemon.runCommand.mockImplementation(async (argv: string[]) => {
      const verb = argv.slice(0, 2).join(" ");
      return replies[verb];
    });
  }

  it("reads the declarations, the values and the role of the plugin", async () => {
    answers({
      "settings describe": done(describeReply),
      "settings get": done(getReply),
      "whoami --json": done(JSON.stringify({ role: "owner" })),
    });
    const page = await loadPluginSettings("en", "p", []);
    expect(page).toEqual({
      ok: true,
      value: {
        spec: { plugin: "p", settings: expect.any(Array) },
        current: [{ key: "a", secret: false, set: true, value: "x" }],
        role: "owner",
      },
    });
  });

  it("keeps the declarations with no values and no role when get is refused and whoami fails", async () => {
    answers({
      "settings describe": done(describeReply),
      "settings get": refused("viewer cannot read values"),
      "whoami --json": failed,
    });
    const page = await loadPluginSettings("en", "p", []);
    expect(page).toEqual({
      ok: true,
      value: { spec: expect.objectContaining({ plugin: "p" }), current: null, role: null },
    });
  });

  it("keeps the role with no values when only get is refused", async () => {
    answers({
      "settings describe": done(describeReply),
      "settings get": refused("viewer cannot read values"),
      "whoami --json": done(JSON.stringify({ role: "viewer" })),
    });
    const page = await loadPluginSettings("en", "p", []);
    expect(page).toEqual({
      ok: true,
      value: { spec: expect.objectContaining({ plugin: "p" }), current: null, role: "viewer" },
    });
  });

  it("gives only the settings the page lists", async () => {
    answers({
      "settings describe": done(describeReply),
      "settings get": done(getReply),
      "whoami --json": done(JSON.stringify({ role: "owner" })),
    });
    const page = await loadPluginSettings("en", "p", ["b"]);
    expect(page.ok && page.value.spec.settings.map((item) => item.key)).toEqual(["b"]);
  });
});
