import { describe, expect, it } from "vitest";
import { translator } from "../i18n";
import type { ProviderCard } from "./providers";
import { joinedAccountNames, providerLayout, providerTitle } from "./providers";

function card(overrides: Partial<ProviderCard>): ProviderCard {
  return {
    name: "ollama",
    state: "ok",
    detail: null,
    remedy: null,
    accounts: [
      { name: "", isDefault: false, state: "ok", detail: null, remedy: null, limits: null },
    ],
    models: [],
    ...overrides,
  };
}

const namedAccount = {
  name: "Personnel",
  isDefault: true,
  state: "ok" as const,
  detail: null,
  remedy: null,
  limits: null,
};

describe("providerLayout", () => {
  it("lists a settled provider with only its implicit account as a compact row", () => {
    expect(providerLayout(card({ state: "ok" }))).toBe("compact");
    expect(providerLayout(card({ state: "off" }))).toBe("compact");
  });

  it("keeps a degraded or down implicit provider as a card so its warning shows", () => {
    expect(providerLayout(card({ state: "degraded" }))).toBe("card");
    expect(providerLayout(card({ state: "down" }))).toBe("card");
  });

  it("keeps a provider with named accounts as a card", () => {
    expect(providerLayout(card({ accounts: [namedAccount] }))).toBe("card");
  });

  it("has no account at all and still shows as a card", () => {
    expect(providerLayout(card({ accounts: [] }))).toBe("card");
  });
});

describe("providerTitle", () => {
  it("names a known CLI in the catalog language and keeps an unknown identifier", () => {
    const fr = translator("fr");
    expect(providerTitle("claude", fr)).toBe("Claude Code");
    expect(providerTitle("inconnu", fr)).toBe("inconnu");
  });
});

describe("joinedAccountNames", () => {
  it("joins the account names with the language's conjunction", () => {
    expect(joinedAccountNames(["ChatGPT Plus", "API"], "fr")).toBe("ChatGPT Plus et API");
    expect(joinedAccountNames(["ChatGPT Plus", "API"], "en")).toBe("ChatGPT Plus and API");
  });
});
