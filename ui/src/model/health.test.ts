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
      daemon: { pid: 1128, version: "v0.130.1", socket: "/run/x.sock" },
      checks: [
        {
          group: "core",
          name: "daemon",
          account: "",
          isDefault: false,
          state: "ok",
          detail: null,
          remedy: null,
        },
      ],
    });
  });

  it("rejects a check whose state is not one the daemon sends", () => {
    expect(
      parseHealth(snapshotJson('{"group":"core","name":"daemon","state":"maybe"}')),
    ).toBeNull();
  });

  it("rejects a check whose group is unknown", () => {
    expect(parseHealth(snapshotJson('{"group":"forge","name":"github","state":"ok"}'))).toBeNull();
  });

  it("rejects an answer that is not JSON or has no checks list", () => {
    expect(parseHealth("not json")).toBeNull();
    expect(parseHealth('{"pid":1}')).toBeNull();
  });

  it("keeps the account and the default flag of a backend check", () => {
    const snapshot = parseHealth(
      snapshotJson(
        '{"group":"backends","name":"claude","account":"work","default":true,"state":"ok"}',
      ),
    );
    expect(snapshot?.checks[0]).toMatchObject({ account: "work", isDefault: true });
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
