import { describe, expect, it } from "vitest";
import type { Translate } from "../i18n";
import type { HealthCheck, HealthSnapshot, HealthState } from "./health";
import {
  faultNotice,
  groupSummary,
  instantMilliseconds,
  latencyText,
  memoryChecks,
  noticeText,
  systemGroups,
  uptimeMilliseconds,
  uptimeText,
} from "./system";

const echo: Translate = (key, params) =>
  params === undefined ? key : `${key}${JSON.stringify(params)}`;

function check(group: HealthCheck["group"], name: string, state: HealthState): HealthCheck {
  return {
    group,
    name,
    account: "",
    isDefault: false,
    state,
    latencyNs: 0,
    detail: null,
    remedy: null,
    forge: null,
  };
}

function snapshotOf(checks: HealthCheck[]): HealthSnapshot {
  return {
    daemon: { pid: 1, started: "", version: "v1", socket: "/run/x.sock" },
    probedAt: "",
    checks,
  };
}

describe("groupSummary", () => {
  it("shows the most severe state of the group", () => {
    expect(groupSummary([check("core", "a", "ok"), check("core", "b", "degraded")])).toBe(
      "degraded",
    );
    expect(groupSummary([check("core", "a", "ok"), check("core", "b", "down")])).toBe("down");
  });

  it("ignores checks that are off when another one answers", () => {
    expect(groupSummary([check("core", "a", "off"), check("core", "b", "ok")])).toBe("ok");
  });

  it("is off when every check is off, and off for an empty group", () => {
    expect(groupSummary([check("core", "a", "off")])).toBe("off");
    expect(groupSummary([])).toBe("off");
  });
});

describe("systemGroups", () => {
  it("lists the groups in the daemon order and skips the empty ones", () => {
    const groups = systemGroups(
      snapshotOf([
        check("forge", "github", "ok"),
        check("core", "daemon", "ok"),
        check("core", "rtk", "degraded"),
      ]),
    );
    expect(groups.map((group) => group.group)).toEqual(["core", "forge"]);
    expect(groups[0]?.checks.map((item) => item.name)).toEqual(["daemon", "rtk"]);
    expect(groups[0]?.summary).toBe("degraded");
    expect(groups[1]?.summary).toBe("ok");
  });

  it("gives no group for a snapshot without checks", () => {
    expect(systemGroups(snapshotOf([]))).toEqual([]);
  });
});

describe("instantMilliseconds", () => {
  it("reads an RFC 3339 instant whose fraction is finer than a millisecond", () => {
    expect(instantMilliseconds("2026-12-06T20:20:34.377934281+01:00")).toBe(
      Date.parse("2026-12-06T20:20:34.377+01:00"),
    );
  });

  it("gives null for a value that is not an instant", () => {
    expect(instantMilliseconds("")).toBeNull();
    expect(instantMilliseconds("hier")).toBeNull();
  });
});

describe("uptimeMilliseconds", () => {
  it("measures the time between the start and the probe", () => {
    expect(
      uptimeMilliseconds("2026-12-06T20:20:34.377934281+01:00", "2026-12-06T23:20:34.377+01:00"),
    ).toBe(3 * 60 * 60 * 1000);
  });

  it("is null when one of the two instants is missing", () => {
    expect(uptimeMilliseconds("", "2026-12-06T23:20:34+01:00")).toBeNull();
    expect(uptimeMilliseconds("2026-12-06T20:20:34+01:00", "")).toBeNull();
  });

  it("is never negative when the clocks disagree", () => {
    expect(uptimeMilliseconds("2026-12-06T21:00:00+01:00", "2026-12-06T20:00:00+01:00")).toBe(0);
  });
});

describe("uptimeText", () => {
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;

  it("shows minutes under an hour", () => {
    expect(uptimeText(42 * minute, echo)).toBe('system.uptime.minutes{"minutes":42}');
  });

  it("shows hours and the remaining minutes under a day", () => {
    expect(uptimeText(3 * hour + 5 * minute, echo)).toBe(
      'system.uptime.hours{"hours":3,"minutes":5}',
    );
  });

  it("shows days and the remaining hours from a day on", () => {
    expect(uptimeText(2 * day + 7 * hour + 30 * minute, echo)).toBe(
      'system.uptime.days{"days":2,"hours":7}',
    );
    expect(uptimeText(day, echo)).toBe('system.uptime.days{"days":1,"hours":0}');
  });
});

describe("latencyText", () => {
  it("gives no latency when the daemon sent none", () => {
    expect(latencyText(0, echo)).toBeNull();
  });

  it("shows a latency under a millisecond as such", () => {
    expect(latencyText(21_627, echo)).toBe("system.latency.under");
  });

  it("rounds a latency to whole milliseconds", () => {
    expect(latencyText(215_048_188, echo)).toBe('system.latency{"ms":215}');
    expect(latencyText(1_500_000, echo)).toBe('system.latency{"ms":2}');
  });
});

describe("noticeText", () => {
  it("gives nothing without a notice", () => {
    expect(noticeText(null, echo)).toBeNull();
  });

  it("translates the notice the daemon sent, with its arguments", () => {
    expect(noticeText({ code: 41, args: [{ name: "Reason", value: "compte refusé" }] }, echo)).toBe(
      'health.notice.unreachable{"reason":"compte refusé"}',
    );
  });
});

describe("memoryChecks", () => {
  it("keeps only the memory checks", () => {
    const memories = memoryChecks(
      snapshotOf([check("memory", "obsidian", "ok"), check("backends", "claude", "ok")]),
    );
    expect(memories.map((item) => item.name)).toEqual(["obsidian"]);
  });
});

describe("faultNotice", () => {
  it("reports a refused command with the reason the daemon gave", () => {
    expect(faultNotice({ kind: "refused", reason: "pas de session" })).toEqual({
      code: "service_refused",
      detail: "pas de session",
    });
  });

  it("reports a failed command with its own code and detail", () => {
    expect(
      faultNotice({
        kind: "failed",
        failure: { code: "daemon_unreachable", detail: "socket absent" },
      }),
    ).toEqual({ code: "daemon_unreachable", detail: "socket absent" });
  });
});
