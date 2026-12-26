import { describe, expect, it } from "vitest";
import { accountLimits } from "./accountLimits.testing";
import type { HealthCheck, HealthSnapshot } from "./health";
import { providerEntries } from "./modelMenu";
import { modelOption } from "./modelOption.testing";
import type { AccountLimits } from "./providers";

function check(fields: Partial<HealthCheck>): HealthCheck {
  return {
    group: "backends",
    name: "claude",
    displayName: "",
    account: "",
    isDefault: false,
    state: "ok",
    detail: null,
    remedy: null,
    ...fields,
  };
}

function snapshotOf(...checks: HealthCheck[]): HealthSnapshot {
  return { daemon: { pid: 1, version: "", socket: "" }, checks, selfTools: null };
}

function claudeAccount(account: string, fields: Partial<AccountLimits> = {}): AccountLimits {
  return accountLimits({ vendor: "claude", account, authMode: "subscription", ...fields });
}

describe("providerEntries", () => {
  it("lists the enabled providers in the order of the daemon, then the vendors only models name", () => {
    const snapshot = snapshotOf(
      check({ name: "codex" }),
      check({ name: "claude" }),
      check({ name: "claude", account: "Studio" }),
      check({ name: "grok", state: "off" }),
      check({ group: "gateways", name: "discord" }),
    );
    const models = [
      modelOption({ id: "g", vendor: "grok" }),
      modelOption({ id: "o", vendor: "claude" }),
      modelOption({ id: "m", vendor: "mistral" }),
    ];
    expect(providerEntries(snapshot, models, []).map((entry) => entry.name)).toEqual([
      "codex",
      "claude",
      "mistral",
    ]);
  });

  it.each(["degraded", "down"] as const)("puts the trouble of a %s provider first", (state) => {
    const detail = { code: "backend.missing", args: [] };
    const snapshot = snapshotOf(check({ state, detail, maker: "Anthropic" }));
    const accounts = [claudeAccount("a"), claudeAccount("b")];
    expect(providerEntries(snapshot, [], accounts)).toEqual([
      { name: "claude", note: { kind: "trouble" }, detail },
    ]);
  });

  it("counts the subscriptions of a provider, without its billed keys", () => {
    const accounts = [
      claudeAccount("a"),
      claudeAccount("b"),
      claudeAccount("k", { authMode: "key" }),
    ];
    expect(providerEntries(snapshotOf(check({})), [], accounts)[0]?.note).toEqual({
      kind: "accounts",
      count: 2,
    });
  });

  it.each([
    ["its plan", { maker: "OpenAI", access: "api" }, "Plus", { kind: "label", label: "Plus" }],
    ["its access", { maker: "Google", access: "api" }, "", { kind: "access", access: "api" }],
    ["its maker", { maker: "xAI" }, "", { kind: "label", label: "xAI" }],
    ["nothing", {}, "", { kind: "none" }],
  ] as [string, Partial<HealthCheck>, string, unknown][])(
    "says %s for a provider with one subscription at most",
    (_, fields, plan, expected) => {
      const entries = providerEntries(
        snapshotOf(check(fields)),
        [],
        [claudeAccount("a", { plan })],
      );
      expect(entries[0]?.note).toEqual(expected);
    },
  );
});
