import { describe, expect, it } from "vitest";
import { noticeLook, parseHealth, parseNotice, remedyCommand, stateLook } from "./health";

const daemonRow = '{"group":"core","name":"daemon","state":"ok","socket":"/run/x.sock"}';

function snapshotJson(checks: string): string {
  return `{"pid":1128,"version":"v0.130.1","socket":"/run/x.sock","checks":[${checks}]}`;
}

describe("parseHealth", () => {
  it("reads the daemon and its checks", () => {
    const snapshot = parseHealth(snapshotJson(daemonRow));
    expect(snapshot).toEqual({
      daemon: { pid: 1128, started: "", version: "v0.130.1", socket: "/run/x.sock" },
      probedAt: "",
      checks: [
        {
          group: "core",
          name: "daemon",
          account: "",
          isDefault: false,
          state: "ok",
          latencyNs: 0,
          detail: null,
          remedy: null,
          forge: null,
        },
      ],
    });
  });

  it("skips a check whose state is not one the daemon sends and keeps the others", () => {
    const snapshot = parseHealth(
      snapshotJson(`${daemonRow},{"group":"core","name":"rtk","state":"maybe"}`),
    );
    expect(snapshot?.checks.map((check) => check.name)).toEqual(["daemon"]);
  });

  it("skips a check whose group is unknown and keeps the others", () => {
    const snapshot = parseHealth(
      snapshotJson(`${daemonRow},{"group":"future","name":"thing","state":"ok"}`),
    );
    expect(snapshot?.checks.map((check) => check.name)).toEqual(["daemon"]);
  });

  it("rejects an answer that is not JSON or has no checks list", () => {
    expect(parseHealth("not json")).toBeNull();
    expect(parseHealth('{"pid":1}')).toBeNull();
    expect(parseHealth('{"pid":1,"checks":{}}')).toBeNull();
  });

  it("reads the login, repository and quota of the forge check", () => {
    const snapshot = parseHealth(
      snapshotJson(
        '{"group":"forge","name":"github","state":"ok","forge":{"source":4,"login":"octocat","quota":{"remaining":4778,"reset":"2026-12-06T20:19:19+01:00"},"repo":"example/sample-repo","permission":5}}',
      ),
    );
    expect(snapshot?.checks[0]).toMatchObject({
      group: "forge",
      forge: {
        login: "octocat",
        repo: "example/sample-repo",
        quota: { remaining: 4778, reset: "2026-12-06T20:19:19+01:00" },
      },
    });
  });

  it("reads no quota when the forge state has none", () => {
    const snapshot = parseHealth(
      snapshotJson('{"group":"forge","name":"github","state":"ok","forge":{"login":"octocat"}}'),
    );
    expect(snapshot?.checks[0]).toMatchObject({
      forge: { login: "octocat", repo: "", quota: null },
    });
  });

  it("reads no quota when its remaining count is not a number", () => {
    const snapshot = parseHealth(
      snapshotJson(
        '{"group":"forge","name":"github","state":"ok","forge":{"login":"octocat","quota":{"remaining":"many"}}}',
      ),
    );
    expect(snapshot?.checks[0]).toMatchObject({ forge: { quota: null } });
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
    expect(stateLook("ok")).toEqual({ key: "firstRun.state.ok", tone: "ok" });
    expect(stateLook("degraded")).toEqual({ key: "firstRun.state.degraded", tone: "warn" });
    expect(stateLook("down")).toEqual({ key: "firstRun.state.down", tone: "err" });
    expect(stateLook("off")).toEqual({ key: "firstRun.state.off", tone: "idle" });
  });
});

describe("parseHealth on a full daemon answer", () => {
  const daemonAnswer = `{"pid":1128,"started":"2026-12-06T20:20:34.377934281+01:00","socket":"/run/sample/herrscher-command.sock","version":"v0.130.1","probed_at":"2026-12-06T19:31:55.890065684+01:00","elapsed_ns":1062304234,"checks":[{"group":"core","name":"daemon","state":"ok","latency_ns":21627,"socket":"/run/sample/herrscher-command.sock"},{"group":"gateways","name":"telegram","state":"off","latency_ns":41867},{"group":"gateways","name":"discord","state":"ok","latency_ns":215048188,"detail":"{\\"code\\":37,\\"args\\":[{\\"name\\":\\"Name\\",\\"kind\\":1,\\"value\\":\\"Herrscher\\"}]}"},{"group":"gateways","name":"terminal","state":"ok","latency_ns":28894},{"group":"backends","name":"claude","state":"ok","latency_ns":125742978,"detail":"{\\"code\\":36}"},{"group":"backends","name":"antigravity","state":"ok","latency_ns":1062040795,"detail":"{\\"code\\":36}"},{"group":"backends","name":"codex","state":"ok","latency_ns":39630573,"detail":"{\\"code\\":36}"},{"group":"backends","name":"cursor","state":"degraded","latency_ns":684446328,"detail":"{\\"code\\":41,\\"args\\":[{\\"name\\":\\"Reason\\",\\"kind\\":1,\\"value\\":\\"account check failed\\"}]}","remedy":"{\\"code\\":43,\\"args\\":[{\\"name\\":\\"Command\\",\\"kind\\":1,\\"value\\":\\"cursor-agent login\\"}]}"},{"group":"backends","name":"grok","state":"ok","latency_ns":758456400,"detail":"{\\"code\\":36}"},{"group":"backends","name":"pixellab","state":"ok","latency_ns":403193,"detail":"{\\"code\\":36}"},{"group":"memory","name":"obsidian","state":"ok","latency_ns":14462},{"group":"forge","name":"github","state":"ok","latency_ns":707808957,"detail":"{\\"code\\":37,\\"args\\":[{\\"name\\":\\"Name\\",\\"kind\\":1,\\"value\\":\\"octocat\\"}]}","forge":{"source":4,"login":"octocat","quota":{"remaining":4778,"reset":"2026-12-06T20:19:19+01:00"},"repo":"example/sample-repo","permission":5}},{"group":"core","name":"self-tools","state":"ok","latency_ns":10123,"self_tools":{"plugin_writes":"allow","enabled":true,"exposure":"core","tools":23,"schema_bytes":14423}},{"group":"core","name":"rtk","state":"ok","latency_ns":6875,"rtk":{"present":true,"version":"1.0.1","user_hook":true}},{"group":"core","name":"drives","state":"ok","latency_ns":41779554,"connector":{"name":"drives","count":0}},{"group":"compaction","name":"jev","state":"ok","latency_ns":145889904,"detail":"{\\"code\\":36}"},{"group":"compaction","name":"backend","state":"ok","latency_ns":5623}],"compact_stack":["jev","backend"]}`;

  it("reads every check of the daemon, including the forge group and the extra fields", () => {
    const snapshot = parseHealth(daemonAnswer);
    expect(snapshot?.daemon).toEqual({
      pid: 1128,
      started: "2026-12-06T20:20:34.377934281+01:00",
      version: "v0.130.1",
      socket: "/run/sample/herrscher-command.sock",
    });
    expect(snapshot?.probedAt).toBe("2026-12-06T19:31:55.890065684+01:00");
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

  it("reads the forge check with its login, repository and quota", () => {
    const github = parseHealth(daemonAnswer)?.checks.find((check) => check.name === "github");
    expect(github).toMatchObject({
      group: "forge",
      state: "ok",
      forge: {
        login: "octocat",
        repo: "example/sample-repo",
        quota: { remaining: 4778, reset: "2026-12-06T20:19:19+01:00" },
      },
    });
    expect(github?.detail).toEqual({ code: 37, args: [{ name: "Name", value: "octocat" }] });
  });

  it("reads the remedy of a degraded backend as a copyable command", () => {
    const cursor = parseHealth(daemonAnswer)?.checks.find((check) => check.name === "cursor");
    expect(cursor?.state).toBe("degraded");
    expect(remedyCommand(cursor?.remedy ?? { code: 0, args: [] })).toBe("cursor-agent login");
  });
});
