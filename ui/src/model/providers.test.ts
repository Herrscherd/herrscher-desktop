import { describe, expect, it } from "vitest";
import type { Language } from "../i18n";
import { accountLimits } from "./accountLimits.testing";
import type { HealthCheck, HealthSnapshot } from "./health";
import { catalogModel } from "./modelOption.testing";
import type { CatalogModel } from "./models";
import {
  type AccountLimits,
  accountInitialOf,
  accountTitle,
  buildProviderCards,
  limitsView,
  type ProviderReadings,
  type ProviderSources,
  parseUsageLimits,
  percentText,
  providerPage,
  quotaRatio,
} from "./providers";

function check(overrides: Partial<HealthCheck>): HealthCheck {
  return {
    group: "backends",
    name: "claude",
    displayName: "",
    account: "",
    isDefault: false,
    state: "ok",
    detail: null,
    remedy: null,
    ...overrides,
  };
}

function snapshot(checks: HealthCheck[]): HealthSnapshot {
  return { daemon: { pid: 1, version: "0.130.1", socket: "" }, checks, selfTools: null };
}

function model(vendor: string, label: string): CatalogModel {
  return catalogModel({ id: label.toLowerCase(), label, vendor });
}

function usageJson(accounts: unknown[]): string {
  return JSON.stringify({ at: "2026-12-07T10:00:00Z", limits: accounts });
}

const weeklyLimit = {
  window: "weekly",
  usedPercent: 62,
  resetsAt: "2026-12-11T00:00:00Z",
  span: 604800000000000,
};

describe("parseUsageLimits", () => {
  it("reads the status, the reading of each account and its limit windows", () => {
    const json = usageJson([
      {
        vendor: "claude",
        account: "personal",
        default: true,
        status: "ready",
        readAt: "2026-12-07T10:00:00Z",
        plan: "Claude Max",
        limits: [{ ...weeklyLimit, scope: "opus" }],
      },
    ]);
    expect(parseUsageLimits(json)).toEqual([
      {
        vendor: "claude",
        account: "personal",
        plan: "Claude Max",
        status: "ready",
        limits: [
          { window: "weekly", scope: "opus", usedPercent: 62, resetsAt: "2026-12-11T00:00:00Z" },
        ],
        projectCount: 0,
      },
    ]);
  });

  it("reads the number of projects of an account, and no project when the daemon leaves it out", () => {
    const parsed = parseUsageLimits(
      usageJson([
        { vendor: "claude", account: "studio", status: "ready", projectCount: 2 },
        { vendor: "claude", account: "personnel", status: "ready" },
        { vendor: "claude", account: "zero", status: "ready", projectCount: 0 },
        { vendor: "claude", account: "fraction", status: "ready", projectCount: 1.5 },
      ]),
    );
    expect(parsed?.map((entry) => entry.projectCount)).toEqual([2, 0, 0, 0]);
  });

  it("reads how an account signs in, and drops a mode it does not know", () => {
    const parsed = parseUsageLimits(
      usageJson([
        {
          vendor: "claude",
          account: "a",
          status: "ready",
          authMode: "subscription",
          seat: "dev",
          label: "Studio",
          issuer: "claude.ai",
          renewedAt: "2026-12-05T10:00:00Z",
          projects: ["karamon", "neublox"],
        },
        {
          vendor: "claude",
          account: "b",
          status: "ready",
          authMode: "key",
        },
        { vendor: "claude", account: "c", status: "ready", authMode: "fax" },
      ]),
    );
    expect(parsed).toEqual([
      accountLimits({
        vendor: "claude",
        account: "a",
        authMode: "subscription",
        seat: "dev",
        label: "Studio",
        issuer: "claude.ai",
        renewedAt: Date.parse("2026-12-05T10:00:00Z"),
        projects: ["karamon", "neublox"],
      }),
      accountLimits({
        vendor: "claude",
        account: "b",
        authMode: "key",
      }),
      accountLimits({ vendor: "claude", account: "c" }),
    ]);
  });

  it("prend l’initiale de l’identifiant connecté, et à défaut celle du compte", () => {
    expect(accountInitialOf({ account: "personnel", login: "sam@example.com" })).toBe("S");
    expect(accountInitialOf({ account: "vsk-studio" })).toBe("V");
  });

  it("nomme un compte par son libellé, et à défaut par son nom technique", () => {
    const accounts = [accountLimits({ vendor: "claude", account: "key", label: "Clé API" })];
    expect(accountTitle(accounts, "claude", "key")).toBe("Clé API");
    expect(accountTitle(accounts, "claude", "studio")).toBe("studio");
    expect(accountTitle(accounts, "codex", "key")).toBe("key");
  });

  it("keeps an account whose reading failed, with no limit", () => {
    const parsed = parseUsageLimits(
      usageJson([{ vendor: "codex", status: "failed", readAt: "2026-12-07T10:00:00Z" }]),
    );
    expect(parsed).toEqual([accountLimits({ vendor: "codex", account: "", status: "failed" })]);
  });

  it("reads no plan when the account does not report one", () => {
    const parsed = parseUsageLimits(usageJson([{ vendor: "claude", status: "ready" }]));
    expect(parsed?.[0]?.plan).toBe("");
  });

  it("drops a limit window it does not know", () => {
    const parsed = parseUsageLimits(
      usageJson([
        {
          vendor: "claude",
          status: "ready",
          limits: [{ ...weeklyLimit, window: "daily" }, weeklyLimit],
        },
      ]),
    );
    expect(parsed?.[0]?.limits.map((row) => row.window)).toEqual(["weekly"]);
  });

  it("reads an unset reset instant as no instant", () => {
    const parsed = parseUsageLimits(
      usageJson([
        {
          vendor: "claude",
          status: "ready",
          limits: [{ ...weeklyLimit, resetsAt: "0001-01-01T00:00:00Z" }],
        },
      ]),
    );
    expect(parsed?.[0]?.limits[0]?.resetsAt).toBe("");
  });

  it("refuses an account with a status it does not know", () => {
    expect(parseUsageLimits(usageJson([{ vendor: "claude", status: "stale" }]))).toBeNull();
  });

  it("refuses an account without a vendor", () => {
    expect(parseUsageLimits(usageJson([{ status: "ready" }]))).toBeNull();
  });

  it("refuses a reply without a limits list", () => {
    expect(parseUsageLimits('{"at":"2026-12-07T10:00:00Z"}')).toBeNull();
    expect(parseUsageLimits("not json")).toBeNull();
  });

  it("reads an empty limits list as no account", () => {
    expect(parseUsageLimits(usageJson([]))).toEqual([]);
  });
});

const noSources: ProviderSources = { models: [], limits: [], spend: [] };

describe("buildProviderCards", () => {
  it("rattache à un compte sa dépense du mois, par provider et par nom", () => {
    const [card] = buildProviderCards(
      snapshot([check({ name: "claude" }), check({ name: "claude", account: "API" })]),
      {
        ...noSources,
        spend: [
          { vendor: "codex", account: "API", cost: 3 },
          { vendor: "claude", account: "API", cost: 41.2 },
        ],
      },
    );
    expect(card?.accounts[0]?.monthCost).toBe(41.2);
  });

  it("garde ce que le daemon dit de la CLI d’un provider", () => {
    const cli = { command: "codex", version: "0.98.0", path: "/usr/bin/codex", install: ["npm"] };
    const [card] = buildProviderCards(snapshot([check({ name: "codex", cli })]), noSources);
    expect(card?.cli).toEqual(cli);
  });

  it("makes one card per provider, from its account-less check", () => {
    const cards = buildProviderCards(
      snapshot([
        check({ name: "claude", state: "ok" }),
        check({ name: "claude", account: "personal", state: "down" }),
        check({ name: "ollama", state: "off" }),
      ]),
      noSources,
    );
    expect(cards.map((card) => [card.name, card.state])).toEqual([
      ["claude", "ok"],
      ["ollama", "off"],
    ]);
  });

  it("lists the named accounts of a provider, with the default one flagged", () => {
    const [card] = buildProviderCards(
      snapshot([
        check({ name: "claude" }),
        check({ name: "claude", account: "personal", isDefault: true, state: "ok" }),
        check({ name: "claude", account: "team", state: "off" }),
      ]),
      noSources,
    );
    expect(
      card?.accounts.map((account) => [account.name, account.isDefault, account.state]),
    ).toEqual([
      ["personal", true, "ok"],
      ["team", false, "off"],
    ]);
  });

  it("shows the CLI's own login as the only account when none is named", () => {
    const [card] = buildProviderCards(
      snapshot([check({ name: "codex", state: "down", remedy: null })]),
      noSources,
    );
    expect(card?.accounts).toEqual([
      {
        name: "",
        isDefault: false,
        state: "down",
        detail: null,
        remedy: null,
        limits: null,
        monthCost: null,
      },
    ]);
  });

  it("ignores accounts whose provider has no account-less check", () => {
    const cards = buildProviderCards(
      snapshot([check({ name: "grok", account: "work" })]),
      noSources,
    );
    expect(cards).toEqual([]);
  });

  it("ignores checks outside the backends group", () => {
    const cards = buildProviderCards(
      snapshot([check({ group: "core", name: "claude" })]),
      noSources,
    );
    expect(cards).toEqual([]);
  });

  it("lists the models of the provider's own vendor only", () => {
    const [card] = buildProviderCards(snapshot([check({ name: "claude" })]), {
      ...noSources,
      models: [model("claude", "Opus 5.5"), model("codex", "GPT"), model("claude", "Haiku 5.5")],
    });
    expect(card?.models.map((item) => item.label)).toEqual(["Opus 5.5", "Haiku 5.5"]);
  });

  it("keeps two models of the same label apart, by identifier and route", () => {
    const native = { ...model("claude", "Fable 5.1"), id: "claude-fable-5-1" };
    const gateway = { ...model("claude", "Fable 5.1"), id: "gw-claude-fable-5-1", gateway: true };
    const [card] = buildProviderCards(snapshot([check({ name: "claude" })]), {
      ...noSources,
      models: [native, gateway],
    });
    expect(card?.models).toEqual([native, gateway]);
    expect(card?.models.map((item) => item.id)).toEqual([
      "claude-fable-5-1",
      "gw-claude-fable-5-1",
    ]);
  });

  it("attaches each account's limits by vendor and account name", () => {
    const limits: AccountLimits[] = [
      accountLimits({ vendor: "codex", account: "personal", status: "failed" }),
      accountLimits({ vendor: "claude", account: "personal" }),
    ];
    const [card] = buildProviderCards(
      snapshot([check({ name: "claude" }), check({ name: "claude", account: "personal" })]),
      { ...noSources, limits },
    );
    expect(card?.accounts.map((account) => account.name)).toEqual(["personal"]);
    expect(card?.accounts[0]?.limits).toEqual(limits[1]);
  });

  it("leaves an account without a matching reading with no limits", () => {
    const [card] = buildProviderCards(
      snapshot([check({ name: "claude" }), check({ name: "claude", account: "team" })]),
      { ...noSources, limits: [accountLimits({ vendor: "claude", account: "personal" })] },
    );
    expect(card?.accounts.map((account) => account.limits)).toEqual([null]);
  });

  it("carries the health notice and its remedy of the provider", () => {
    const notice = { code: 43, args: [{ name: "Command", value: "claude login" }] };
    const [card] = buildProviderCards(
      snapshot([check({ name: "claude", state: "off", remedy: notice })]),
      noSources,
    );
    expect(card?.remedy).toEqual(notice);
  });
});

describe("providerPage", () => {
  const healthy = { ok: true as const, value: snapshot([check({ name: "claude" })]) };
  const quota = { ok: true as const, value: [] };
  const offered = { ok: true as const, items: [model("claude", "Opus 5.5")] };
  const failure = { code: "command_refused" as const, detail: "refused" };
  const readings: ProviderReadings = {
    health: healthy,
    usage: quota,
    models: offered,
    monthSpend: { ok: false, failure },
    defaultProvider: { ok: false, failure },
  };

  it("garde les providers quand les lectures d’appoint sont refusées", () => {
    const page = providerPage(readings);
    expect(page).toMatchObject({ ok: true, defaultProvider: null });
    expect(page.ok && page.cards.map((card) => card.name)).toEqual(["claude"]);
  });

  it("donne le provider par défaut", () => {
    const page = providerPage({
      ...readings,
      defaultProvider: { ok: true, value: "codex" },
    });
    expect(page).toMatchObject({ defaultProvider: "codex" });
  });

  it("fails with the health failure when the providers cannot be read", () => {
    const failure = { code: "daemon_unreachable" as const, detail: "socket" };
    expect(providerPage({ ...readings, health: { ok: false, failure } })).toEqual({
      ok: false,
      failure,
    });
  });

  it("keeps the providers and reports the failure when the quota cannot be read", () => {
    const failure = { code: "service_refused" as const, detail: "usage refused" };
    const page = providerPage({ ...readings, usage: { ok: false, failure } });
    expect(page).toMatchObject({ ok: true, limitsFailure: failure });
    expect(page.ok && page.cards.map((card) => card.name)).toEqual(["claude"]);
  });

  it("shows the providers without models when the model list cannot be read", () => {
    const failure = { code: "reply_unreadable" as const, detail: "models list" };
    const page = providerPage({ ...readings, models: { ok: false, failure } });
    expect(page.ok && page.cards[0]?.models).toEqual([]);
  });

  it("reports no quota failure when every reading succeeded", () => {
    expect(providerPage(readings)).toMatchObject({
      ok: true,
      limitsFailure: null,
    });
  });
});

const localInstant = new Date(2026, 11, 11, 13, 0).toISOString();

describe("limitsView", () => {
  const readyAccount = (limits: AccountLimits["limits"]): AccountLimits =>
    accountLimits({ vendor: "claude", account: "", limits });

  it("says the quota is unreadable when the account has no reading", () => {
    expect(limitsView(null, "en")).toEqual({
      kind: "unread",
      key: "providers.limits.unavailable",
    });
  });

  it("says the reading failed when the status is failed", () => {
    expect(limitsView({ ...readyAccount([]), status: "failed" }, "en")).toEqual({
      kind: "unread",
      key: "providers.limits.failed",
    });
  });

  it("says the vendor publishes no quota when the reading is empty", () => {
    expect(limitsView(readyAccount([]), "en")).toEqual({ kind: "none" });
  });

  it("gives each window its percentage used, and its reset when it has one", () => {
    const view = limitsView(
      readyAccount([
        { window: "weekly", scope: "opus", usedPercent: 62, resetsAt: localInstant },
        { window: "five-hour", scope: "", usedPercent: 4, resetsAt: "" },
      ]),
      "en",
    );
    expect(view).toEqual({
      kind: "lines",
      lines: [
        {
          window: "providers.window.weekly",
          scope: "opus",
          percent: "62%",
          resets: "Dec 11, 2026, 1:00 PM",
        },
        { window: "providers.window.fiveHour", scope: "", percent: "4%", resets: null },
      ],
    });
  });

  it("formats the reset instant in the chosen language", () => {
    const resetsIn = (language: Language) => {
      const view = limitsView(
        readyAccount([{ window: "weekly", scope: "", usedPercent: 10, resetsAt: localInstant }]),
        language,
      );
      return view.kind === "lines" ? view.lines[0]?.resets : null;
    };
    expect(resetsIn("fr")).toBe("11 déc. 2026, 13:00");
    expect(resetsIn("en")).toBe("Dec 11, 2026, 1:00 PM");
  });
});

describe("quotaRatio", () => {
  it("turns a used percentage into a share between 0 and 1", () => {
    expect(quotaRatio(18)).toBe(0.18);
    expect(quotaRatio(62)).toBe(0.62);
    expect(quotaRatio(100)).toBe(1);
    expect(quotaRatio(0)).toBe(0);
  });

  it("keeps the share inside the progress bar bounds", () => {
    expect(quotaRatio(250)).toBe(1);
    expect(quotaRatio(-4)).toBe(0);
  });
});

describe("percentText", () => {
  it("rounds the share used to a whole percentage", () => {
    expect(percentText(62.4, "en")).toBe("62%");
    expect(percentText(62.6, "en")).toBe("63%");
  });

  it("formats the percentage in the chosen language", () => {
    expect(percentText(62.4, "fr")).toBe("62 %");
  });
});
