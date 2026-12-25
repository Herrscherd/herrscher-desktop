import { describe, expect, it } from "vitest";
import { defaultAccountOf, healthGroups, parseHealth, vendorNameOf } from "./health";
import { vendorHealthGroup } from "./vendors";

interface PublishedCheck {
  group?: string;
  account?: string;
  default?: boolean;
  display_name?: string;
}

function snapshotOf(...checks: PublishedCheck[]) {
  return parseHealth(
    JSON.stringify({
      pid: 1,
      version: "v",
      socket: "/s",
      checks: checks.map((check) => ({
        group: vendorHealthGroup,
        name: "claude",
        account: "",
        state: "ok",
        ...check,
      })),
    }),
  );
}

describe("vendor health group", () => {
  it("is one of the groups the daemon publishes", () => {
    expect(healthGroups).toContain(vendorHealthGroup);
  });
});

describe("vendor default account", () => {
  it("reads the default account from the vendor health group", () => {
    expect(defaultAccountOf(snapshotOf({ account: "work", default: true }), "claude")).toBe("work");
  });

  it("ignores a default entry of another health group with the same name", () => {
    const snapshot = snapshotOf({ group: "gateways", account: "work", default: true });
    expect(defaultAccountOf(snapshot, "claude")).toBe("");
  });
});

describe("vendor display name", () => {
  it("shows the name the daemon publishes", () => {
    expect(vendorNameOf(snapshotOf({ display_name: "Claude Code" }), "claude")).toBe("Claude Code");
  });

  it("ignores the name of another health group", () => {
    const snapshot = snapshotOf({ group: "compaction", display_name: "Compaction" });
    expect(vendorNameOf(snapshot, "claude")).toBe("claude");
  });

  it("keeps the vendor identifier while the daemon gives no name", () => {
    expect(vendorNameOf(snapshotOf({}), "claude")).toBe("claude");
    expect(vendorNameOf(snapshotOf({ display_name: "Claude Code" }), "grok")).toBe("grok");
    expect(vendorNameOf(null, "claude")).toBe("claude");
  });
});
