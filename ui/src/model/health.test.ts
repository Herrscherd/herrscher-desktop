import { describe, expect, it } from "vitest";
import { translator } from "../i18n";
import {
  accountInUse,
  checkReady,
  checksByGroup,
  daemonFacts,
  defaultAccountOf,
  type HealthCheck,
  type HealthGroup,
  type HealthSnapshot,
  type HealthState,
  identityLabel,
  type KindCheck,
  kindsOfGroup,
  noticeLook,
  noticeOfRow,
  parseHealth,
  parseNotice,
  remedyCommand,
  shortVendorNameOf,
  shortVersion,
  snapshotVerdict,
  stateLook,
  verdictLook,
} from "./health";
import { readingOutcome } from "./listing";

const daemonRow = '{"group":"core","name":"daemon","state":"ok","socket":"/run/x.sock"}';

function snapshotJson(checks: string): string {
  return `{"pid":1128,"version":"v0.130.1","socket":"/run/x.sock","checks":[${checks}]}`;
}

function kindsOfReply(json: string, group: HealthGroup): KindCheck[] | null {
  const snapshot = parseHealth(json);
  return snapshot === null ? null : kindsOfGroup(snapshot, group);
}

describe("parseHealth", () => {
  it("reads the daemon and its checks", () => {
    const snapshot = parseHealth(snapshotJson(daemonRow));
    expect(snapshot).toEqual({
      daemon: { pid: 1128, version: "v0.130.1", socket: "/run/x.sock" },
      selfTools: { kind: "absent" },
      checks: [
        {
          group: "core",
          name: "daemon",
          displayName: "",
          account: "",
          isDefault: false,
          state: "ok",
          detail: null,
          remedy: null,
        },
      ],
    });
  });

  it("reads the display name a plugin declares for its check", () => {
    const snapshot = parseHealth(
      snapshotJson('{"group":"gateways","name":"discord","display_name":"Discord","state":"ok"}'),
    );
    expect(snapshot?.checks[0]).toMatchObject({ displayName: "Discord" });
  });

  it("gives an empty display name to a check that declares none", () => {
    const snapshot = parseHealth(
      snapshotJson('{"group":"gateways","name":"discord","state":"ok"}'),
    );
    expect(snapshot?.checks[0]).toMatchObject({ displayName: "" });
  });

  it("reads the language the daemon speaks, and none when it says nothing it knows", () => {
    const speaking = (language: string) =>
      parseHealth(JSON.stringify({ pid: 1, version: "v1", socket: "/s", language, checks: [] }));
    expect(speaking("fr")?.daemon.language).toBe("fr");
    expect(speaking("auto")?.daemon.language).toBe("auto");
    expect(speaking("es")?.daemon).not.toHaveProperty("language");
  });

  it("skips a check whose state is not one the daemon sends and keeps the others", () => {
    const snapshot = parseHealth(
      snapshotJson(`${daemonRow},{"group":"core","name":"rtk","state":"maybe"}`),
    );
    expect(snapshot?.checks.map((check) => check.name)).toEqual(["daemon"]);
  });

  it("keeps the gateways and forge checks under their own group", () => {
    const snapshot = parseHealth(
      snapshotJson(
        `${daemonRow},{"group":"gateways","name":"discord","state":"ok"},{"group":"forge","name":"github","state":"ok"}`,
      ),
    );
    expect(snapshot?.checks.map((check) => [check.name, check.group])).toEqual([
      ["daemon", "core"],
      ["discord", "gateways"],
      ["github", "forge"],
    ]);
  });

  it("keeps a check of a plugin group with its state and its name", () => {
    const snapshot = parseHealth(
      snapshotJson(`${daemonRow},{"group":"future","name":"thing","state":"down"}`),
    );
    expect(snapshot?.checks[1]).toMatchObject({ group: "plugins", name: "thing", state: "down" });
  });

  it("skips a check without a name", () => {
    const snapshot = parseHealth(snapshotJson(`${daemonRow},{"group":"forge","state":"ok"}`));
    expect(snapshot?.checks.map((check) => check.name)).toEqual(["daemon"]);
  });

  it("rejects an answer that is not JSON or has no checks list", () => {
    expect(parseHealth("not json")).toBeNull();
    expect(parseHealth('{"pid":1}')).toBeNull();
    expect(parseHealth('{"pid":1,"checks":{}}')).toBeNull();
  });

  it("keeps the account and the default flag of a backend check", () => {
    const snapshot = parseHealth(
      snapshotJson(
        '{"group":"backends","name":"claude","account":"work","default":true,"state":"ok"}',
      ),
    );
    expect(snapshot?.checks[0]).toMatchObject({ account: "work", isDefault: true });
  });

  it("marks a backend check as not default when the daemon says so", () => {
    const snapshot = parseHealth(
      snapshotJson('{"group":"backends","name":"claude","default":false,"state":"ok"}'),
    );
    expect(snapshot?.checks[0]).toMatchObject({ isDefault: false });
  });

  it("marks a backend check as not default when the flag is not a boolean", () => {
    const snapshot = parseHealth(
      snapshotJson('{"group":"backends","name":"claude","default":"yes","state":"ok"}'),
    );
    expect(snapshot?.checks[0]).toMatchObject({ isDefault: false });
  });
});

describe("defaultAccountOf", () => {
  const backend = (name: string, account: string, isDefault: boolean) =>
    `{"group":"backends","name":"${name}","account":"${account}","default":${isDefault},"state":"ok"}`;

  it("gives the account of the default backend of the vendor", () => {
    const snapshot = parseHealth(
      snapshotJson([backend("claude", "perso", false), backend("claude", "work", true)].join(",")),
    );
    expect(defaultAccountOf(snapshot, "claude")).toBe("work");
  });

  it("gives no account when no backend of the vendor is the default", () => {
    const snapshot = parseHealth(snapshotJson(backend("claude", "work", false)));
    expect(defaultAccountOf(snapshot, "claude")).toBe("");
  });

  it("ignores the default backend of another vendor", () => {
    const snapshot = parseHealth(snapshotJson(backend("codex", "work", true)));
    expect(defaultAccountOf(snapshot, "claude")).toBe("");
  });

  it("gives no account without a health snapshot", () => {
    expect(defaultAccountOf(null, "claude")).toBe("");
  });
});

describe("shortVersion", () => {
  it.each([
    ["0.23.0", "0.23"],
    ["v1.4.12", "1.4"],
    ["dev", "dev"],
    ["0.23.0-rc.1", "0.23.0-rc.1"],
  ])("shortens %s to %s", (version, expected) => {
    expect(shortVersion(version)).toBe(expected);
  });
});

describe("what a provider announces", () => {
  it("reads its maker and a known access, and drops an unknown access", () => {
    const snapshot = parseHealth(
      snapshotJson(
        '{"group":"backends","name":"antigravity","state":"ok","maker":"Google"},{"group":"backends","name":"ollama","state":"ok","access":"local"},{"group":"backends","name":"odd","state":"ok","access":"fax"}',
      ),
    );
    expect(snapshot?.checks.map(({ maker, access }) => ({ maker, access }))).toEqual([
      { maker: "Google", access: undefined },
      { maker: undefined, access: "local" },
      { maker: undefined, access: undefined },
    ]);
  });
});

describe("what the daemon knows of a provider's command line tool", () => {
  function factsOf(backend: string) {
    return parseHealth(
      snapshotJson(`{"group":"backends","name":"codex","state":"ok","backend":${backend}}`),
    )?.checks[0];
  }

  it("reads the tool, its switch, its missing login and the session that waits", () => {
    expect(
      factsOf(
        '{"cli":{"command":"codex","path":"/usr/bin/codex","origin":"env","version":"0.98.0","install":["npm","i"]},"enabled":false,"login":"signed_out","waiting_session":{"session":"karamon","account":"main"}}',
      ),
    ).toMatchObject({
      cli: { command: "codex", path: "/usr/bin/codex", version: "0.98.0", install: ["npm", "i"] },
      enabled: false,
      signedOut: true,
      waitingSession: "karamon",
    });
  });

  it("reads how a provider is reached and which accounts it takes", () => {
    expect(
      factsOf(
        '{"address":"localhost:11434","key_env":"TOOL_KEY","subscriptions":["Pro","Max"],"login_site":"tool.example"}',
      ),
    ).toMatchObject({
      address: "localhost:11434",
      keyVariable: "TOOL_KEY",
      subscriptions: ["Pro", "Max"],
      loginSite: "tool.example",
    });
  });

  it("says nothing of what the daemon left out", () => {
    const check = factsOf('{"login":"connected"}');
    for (const fact of [
      "cli",
      "enabled",
      "signedOut",
      "waitingSession",
      "address",
      "keyVariable",
      "subscriptions",
      "loginSite",
    ]) {
      expect(check).not.toHaveProperty(fact);
    }
  });
});

describe("shortVendorNameOf", () => {
  const snapshot = parseHealth(
    snapshotJson(
      '{"group":"backends","name":"claude","state":"ok","display_name":"Claude Code","short_name":"Claude"},{"group":"backends","name":"codex","state":"ok","display_name":"Codex CLI"}',
    ),
  );

  it("prefers the short name the daemon gives, then the full one", () => {
    expect(shortVendorNameOf(snapshot, "claude")).toBe("Claude");
    expect(shortVendorNameOf(snapshot, "codex")).toBe("Codex CLI");
    expect(shortVendorNameOf(null, "codex")).toBe("codex");
  });
});

describe("identityLabel", () => {
  it("shows the display name the plugin declares", () => {
    expect(identityLabel({ name: "claude", displayName: "Claude Code" })).toBe("Claude Code");
  });

  it("keeps the name of an identity published without a display name", () => {
    expect(identityLabel({ name: "grok", displayName: "" })).toBe("grok");
  });
});

describe("noticeOfRow", () => {
  it("keeps the text arguments and drops a number argument", () => {
    const notice = noticeOfRow({
      code: 62,
      args: [
        { name: "Name", kind: 1, value: "fix-auth" },
        { name: "Number", kind: 2, value: "9" },
      ],
    });
    expect(notice).toEqual({ code: 62, args: [{ name: "Name", value: "fix-auth" }] });
  });
});

describe("parseNotice", () => {
  it("reads a notice and keeps its text arguments only", () => {
    const notice = parseNotice(
      '{"code":41,"args":[{"name":"Reason","kind":1,"value":"timeout"},{"name":"Count","kind":2,"value":"3"}]}',
    );
    expect(notice).toEqual({ code: 41, args: [{ name: "Reason", value: "timeout" }] });
  });

  it("reads no notice from an empty field", () => {
    expect(parseNotice("")).toBeNull();
  });

  it("reads no notice from a field that is not a notice", () => {
    expect(parseNotice("{bad")).toBeNull();
    expect(parseNotice('{"code":1.5}')).toBeNull();
  });
});

describe("noticeLook", () => {
  it("names a known code with its text arguments", () => {
    const look = noticeLook({ code: 37, args: [{ name: "Name", value: "Herrscher" }] });
    expect(look).toEqual({ key: "health.notice.signedInAs", params: { name: "Herrscher" } });
  });

  it("gives a neutral message for a code it does not know, never the daemon text", () => {
    const look = noticeLook({ code: 999, args: [{ name: "Reason", value: "secret text" }] });
    expect(look).toEqual({ key: "health.notice.unknown", params: { code: 999 } });
  });

  it("falls back to the neutral message when a known code lacks its argument", () => {
    expect(noticeLook({ code: 41, args: [] })).toEqual({
      key: "health.notice.unknown",
      params: { code: 41 },
    });
  });
});

describe("noticeLook codes", () => {
  it("names the agent vendor-down notice with its vendor and fallback model", () => {
    const look = noticeLook({
      code: 106,
      args: [
        { name: "Vendor", value: "claude" },
        { name: "Model", value: "haiku" },
      ],
    });
    expect(look).toEqual({
      key: "agents.notice.vendorDown",
      params: { vendor: "claude", model: "haiku" },
    });
    expect(translator("fr")(look.key, look.params)).toBe(
      "Le provider claude est en panne : une nouvelle session démarre sur le modèle de repli haiku",
    );
    expect(translator("en")(look.key, look.params)).toBe(
      "The provider claude is down: a new session starts on the fallback model haiku",
    );
  });

  it("names the agent fallback-down notice with both vendors", () => {
    const look = noticeLook({
      code: 107,
      args: [
        { name: "Vendor", value: "claude" },
        { name: "FallbackVendor", value: "openai" },
      ],
    });
    expect(look).toEqual({
      key: "agents.notice.fallbackDown",
      params: { vendor: "claude", fallbackvendor: "openai" },
    });
    expect(translator("fr")(look.key, look.params)).toBe(
      "Le provider claude et celui du modèle de repli openai sont en panne : une nouvelle session garde le modèle de son agent",
    );
    expect(translator("en")(look.key, look.params)).toBe(
      "The provider claude and the provider of the fallback model openai are down: a new session keeps the model of its agent",
    );
  });

  it("tells the user to restart the service after adding the environment variable, in each language", () => {
    const look = noticeLook({ code: 44, args: [{ name: "Name", value: "ANTHROPIC_API_KEY" }] });
    expect(translator("en")(look.key, look.params)).toContain("`herrscher service restart`");
    expect(translator("fr")(look.key, look.params)).toContain("`herrscher service restart`");
  });

  it.each([
    [108, "health.notice.interfaceDeclaration"],
    [109, "health.notice.interfaceIcon"],
    [110, "health.notice.interfaceText"],
    [111, "health.notice.interfaceCatalog"],
    [112, "health.notice.interfaceVerb"],
  ])("names the plugin interface notice %i as %s", (code, key) => {
    expect(noticeLook({ code, args: [] })).toEqual({ key, params: {} });
  });
});

describe("remedyCommand", () => {
  it("returns the command of a run remedy, as the daemon wrote it", () => {
    const remedy = parseNotice(
      '{"code":43,"args":[{"name":"Command","kind":1,"value":"cursor-agent login"}]}',
    );
    expect(remedy).not.toBeNull();
    expect(remedyCommand(remedy ?? { code: 0, args: [] })).toBe("cursor-agent login");
  });

  it("returns no command for a remedy that is not a run remedy", () => {
    expect(
      remedyCommand({
        code: 44,
        args: [
          { name: "Name", value: "TOKEN" },
          { name: "Command", value: "cursor-agent login" },
        ],
      }),
    ).toBeNull();
  });
});

describe("stateLook", () => {
  it("maps each daemon state to its label and tone", () => {
    expect(stateLook("ok")).toEqual({ key: "health.state.ok", tone: "ok" });
    expect(stateLook("degraded")).toEqual({ key: "health.state.degraded", tone: "warn" });
    expect(stateLook("down")).toEqual({ key: "health.state.down", tone: "err" });
    expect(stateLook("off")).toEqual({ key: "health.state.off", tone: "idle" });
  });
});

describe("parseHealth on a full daemon answer", () => {
  const daemonAnswer = `{"pid":1128,"started":"2026-12-06T20:20:34.377934281+01:00","socket":"/run/sample/herrscher-command.sock","version":"v0.130.1","probed_at":"2026-12-06T19:31:55.890065684+01:00","elapsed_ns":1062304234,"checks":[{"group":"core","name":"daemon","state":"ok","latency_ns":21627,"socket":"/run/sample/herrscher-command.sock"},{"group":"gateways","name":"telegram","state":"off","latency_ns":41867},{"group":"gateways","name":"discord","state":"ok","latency_ns":215048188,"detail":"{\\"code\\":37,\\"args\\":[{\\"name\\":\\"Name\\",\\"kind\\":1,\\"value\\":\\"Herrscher\\"}]}"},{"group":"gateways","name":"terminal","state":"ok","latency_ns":28894},{"group":"backends","name":"claude","state":"ok","latency_ns":125742978,"detail":"{\\"code\\":36}"},{"group":"backends","name":"antigravity","state":"ok","latency_ns":1062040795,"detail":"{\\"code\\":36}"},{"group":"backends","name":"codex","state":"ok","latency_ns":39630573,"detail":"{\\"code\\":36}"},{"group":"backends","name":"cursor","state":"degraded","latency_ns":684446328,"detail":"{\\"code\\":41,\\"args\\":[{\\"name\\":\\"Reason\\",\\"kind\\":1,\\"value\\":\\"account check failed\\"}]}","remedy":"{\\"code\\":43,\\"args\\":[{\\"name\\":\\"Command\\",\\"kind\\":1,\\"value\\":\\"cursor-agent login\\"}]}"},{"group":"backends","name":"grok","state":"ok","latency_ns":758456400,"detail":"{\\"code\\":36}"},{"group":"backends","name":"pixellab","state":"ok","latency_ns":403193,"detail":"{\\"code\\":36}"},{"group":"memory","name":"obsidian","state":"ok","latency_ns":14462},{"group":"forge","name":"github","state":"ok","latency_ns":707808957,"detail":"{\\"code\\":37,\\"args\\":[{\\"name\\":\\"Name\\",\\"kind\\":1,\\"value\\":\\"octocat\\"}]}","forge":{"source":4,"login":"octocat","quota":{"remaining":4778,"reset":"2026-12-06T20:19:19+01:00"},"repo":"example/sample-repo","permission":5}},{"group":"core","name":"self-tools","state":"ok","latency_ns":10123,"self_tools":{"plugin_writes":"allow","enabled":true,"exposure":"core","tools":23,"schema_bytes":14423}},{"group":"core","name":"rtk","state":"ok","latency_ns":6875,"rtk":{"present":true,"version":"1.0.1","user_hook":true}},{"group":"core","name":"drives","state":"ok","latency_ns":41779554,"connector":{"name":"drives","count":0}},{"group":"compaction","name":"jev","state":"ok","latency_ns":145889904,"detail":"{\\"code\\":36}"},{"group":"compaction","name":"backend","state":"ok","latency_ns":5623}],"compact_stack":["jev","backend"]}`;

  it("keeps every check of a full daemon answer, plugin groups included", () => {
    const snapshot = parseHealth(daemonAnswer);
    expect(snapshot?.daemon).toEqual({
      pid: 1128,
      version: "v0.130.1",
      socket: "/run/sample/herrscher-command.sock",
    });
    expect(snapshot?.checks.map((check) => check.name)).toEqual([
      "daemon",
      "telegram",
      "discord",
      "terminal",
      "claude",
      "antigravity",
      "codex",
      "cursor",
      "grok",
      "pixellab",
      "obsidian",
      "github",
      "self-tools",
      "rtk",
      "drives",
      "jev",
      "backend",
    ]);
  });

  it("reads the remedy of a degraded backend as a copyable command", () => {
    const cursor = parseHealth(daemonAnswer)?.checks.find((check) => check.name === "cursor");
    expect(cursor?.state).toBe("degraded");
    expect(remedyCommand(cursor?.remedy ?? { code: 0, args: [] })).toBe("cursor-agent login");
  });
});

describe("checksByGroup", () => {
  const check = (group: HealthCheck["group"], name: string): HealthCheck => ({
    group,
    name,
    displayName: "",
    account: "",
    isDefault: false,
    state: "ok",
    detail: null,
    remedy: null,
  });

  it("gathers the checks of each group in report order and skips the empty groups", () => {
    const snapshot = {
      daemon: { pid: 1, version: "v1", socket: "/s" },
      selfTools: null,
      checks: [
        check("memory", "vector"),
        check("core", "daemon"),
        check("interfaces", "album"),
        check("core", "proxy"),
      ],
    };
    expect(checksByGroup(snapshot)).toEqual([
      { group: "core", checks: [check("core", "daemon"), check("core", "proxy")] },
      { group: "memory", checks: [check("memory", "vector")] },
      { group: "interfaces", checks: [check("interfaces", "album")] },
    ]);
  });

  it("gives no group for a snapshot without checks", () => {
    expect(
      checksByGroup({
        daemon: { pid: 1, version: "v1", socket: "/s" },
        checks: [],
        selfTools: null,
      }),
    ).toEqual([]);
  });
});

describe("snapshotVerdict", () => {
  const snapshotWith = (...states: HealthState[]): HealthSnapshot => ({
    daemon: { pid: 1, version: "v1", socket: "/s" },
    selfTools: null,
    checks: states.map((state, index) => ({
      group: "core",
      name: `check${index}`,
      displayName: "",
      account: "",
      isDefault: false,
      state,
      detail: null,
      remedy: null,
    })),
  });

  it("is healthy when no check needs attention, an off check included", () => {
    expect(snapshotVerdict(snapshotWith("ok", "off"))).toBe("healthy");
    expect(snapshotVerdict(snapshotWith())).toBe("healthy");
  });

  it("is degraded when one check is degraded or failing", () => {
    expect(snapshotVerdict(snapshotWith("ok", "degraded"))).toBe("degraded");
    expect(snapshotVerdict(snapshotWith("down", "ok"))).toBe("degraded");
  });
});

describe("verdictLook", () => {
  it("maps each verdict to its label and tone", () => {
    expect(verdictLook("healthy")).toEqual({ key: "health.verdict.healthy", tone: "ok" });
    expect(verdictLook("degraded")).toEqual({ key: "health.verdict.degraded", tone: "warn" });
  });
});

describe("checkReady", () => {
  it("is true only when the check is ok", () => {
    expect(checkReady("ok")).toBe(true);
    expect(checkReady("degraded")).toBe(false);
    expect(checkReady("down")).toBe(false);
    expect(checkReady("off")).toBe(false);
  });
});

describe("kindsOfGroup", () => {
  const backend = (name: string, state: string, extra = "") =>
    `{"group":"backends","name":"${name}","state":"${state}"${extra}}`;

  it("keeps every backend with its state, so the engine list can show the ones that cannot run", () => {
    const kinds = kindsOfReply(
      snapshotJson(
        [
          daemonRow,
          backend("claude", "ok"),
          backend("codex", "off"),
          backend("cursor", "down"),
        ].join(","),
      ),
      "backends",
    );
    expect(kinds).toEqual([
      { name: "claude", displayName: "", state: "ok", detail: null, remedy: null },
      { name: "codex", displayName: "", state: "off", detail: null, remedy: null },
      { name: "cursor", displayName: "", state: "down", detail: null, remedy: null },
    ]);
  });

  it("lists a backend once when several accounts check it, ready as soon as one account is ok", () => {
    const kinds = kindsOfReply(
      snapshotJson(
        [
          backend("claude", "down", ',"account":"work"'),
          backend("claude", "ok", ',"account":"personal"'),
          backend("codex", "down", ',"account":"work"'),
          backend("codex", "degraded", ',"account":"other"'),
        ].join(","),
      ),
      "backends",
    );
    expect(kinds?.map((kind) => [kind.name, kind.state])).toEqual([
      ["claude", "ok"],
      ["codex", "down"],
    ]);
  });

  it("keeps the remedy the daemon gives for a backend that cannot run", () => {
    const remedy =
      '{\\"code\\":43,\\"args\\":[{\\"name\\":\\"Command\\",\\"kind\\":1,\\"value\\":\\"claude login\\"}]}';
    const kinds = kindsOfReply(
      snapshotJson(backend("claude", "off", `,"remedy":"${remedy}"`)),
      "backends",
    );
    expect(kinds?.[0]?.remedy).toEqual({
      code: 43,
      args: [{ name: "Command", value: "claude login" }],
    });
  });

  it("reads only the checks of the group it is asked for", () => {
    const kinds = kindsOfReply(
      snapshotJson(
        [
          daemonRow,
          '{"group":"gateways","name":"discord","state":"ok"}',
          backend("claude", "ok"),
        ].join(","),
      ),
      "backends",
    );
    expect(kinds?.map((kind) => kind.name)).toEqual(["claude"]);
  });

  it("refuses an answer that is not a health snapshot", () => {
    expect(kindsOfReply("not json", "backends")).toBeNull();
    expect(kindsOfReply('{"pid":1}', "backends")).toBeNull();
  });

  it("turns a health reply into the kinds, and a refused reply into a failure", () => {
    const reply = snapshotJson(backend("claude", "ok"));
    expect(
      readingOutcome(
        { ok: true, reply: { kind: "done", text: reply, notice: null, output: null } },
        (json) => kindsOfReply(json, "backends"),
        "health",
      ),
    ).toEqual({
      ok: true,
      value: [{ name: "claude", displayName: "", state: "ok", detail: null, remedy: null }],
    });
    expect(
      readingOutcome(
        { ok: true, reply: { kind: "refused", reason: "daemon busy", notice: null } },
        (json) => kindsOfReply(json, "backends"),
        "health",
      ),
    ).toEqual({ ok: false, failure: { code: "command_refused", detail: "daemon busy" } });
  });
});

describe("daemonFacts", () => {
  it("names a fact only when the daemon gave its value", () => {
    expect(daemonFacts({ pid: 1, version: "v0.130.1", socket: "" })).toEqual([
      { label: "health.daemon.version", value: "v0.130.1" },
    ]);
  });
});

describe("accountInUse", () => {
  const snapshot = parseHealth(
    snapshotJson(
      '{"group":"backends","name":"claude","account":"Personnel","default":true,"state":"ok"}',
    ),
  );

  it("names the account of the session, or the default one of its vendor", () => {
    expect(accountInUse(snapshot, { agent: "claude", account: "Travail" })).toBe("Travail");
    expect(accountInUse(snapshot, { agent: "claude", account: "" })).toBe("Personnel");
    expect(accountInUse(snapshot, { agent: "codex", account: "" })).toBe("");
  });
});
