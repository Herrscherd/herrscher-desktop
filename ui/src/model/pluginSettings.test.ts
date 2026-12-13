import { describe, expect, it } from "vitest";
import type { CommandOutcome } from "../daemon";
import {
  type FormDrafts,
  failedSaves,
  groupsOf,
  multiValues,
  parseSettingsCurrent,
  parseSettingsSpec,
  pendingChanges,
  type SettingCurrent,
  type SettingSpec,
  type SettingsSpec,
  saveOutcome,
  setArgv,
  settingError,
  toggleChoice,
} from "./pluginSettings";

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

describe("setArgv", () => {
  it("builds the positional form of settings set", () => {
    expect(setArgv("drive", "remote", "work")).toEqual([
      "settings",
      "set",
      "drive",
      "remote",
      "work",
    ]);
  });

  it("clears the setting when the value is empty", () => {
    expect(setArgv("drive", "remote", "")).toEqual(["settings", "set", "drive", "remote", ""]);
  });

  it("joins a value that starts with a double dash to its value flag", () => {
    expect(setArgv("drive", "flags", "--force")).toEqual([
      "settings",
      "set",
      "drive",
      "flags",
      "--value=--force",
    ]);
  });

  it("keeps a value that starts with a single dash positional", () => {
    expect(setArgv("drive", "offset", "-5")).toEqual(["settings", "set", "drive", "offset", "-5"]);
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
    expect(saveOutcome("interval", true, outcome)).toEqual({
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
    expect(saveOutcome("token", false, outcome)).toEqual({
      key: "token",
      ok: false,
      detail: "only the owner sets a setting",
    });
  });

  it("keeps a failure of the bridge as its detail", () => {
    const outcome: CommandOutcome = {
      ok: false,
      failure: { code: "daemon_unreachable", detail: "no socket" },
    };
    expect(saveOutcome("remote", false, outcome)).toEqual({
      key: "remote",
      ok: false,
      detail: "no socket",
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
