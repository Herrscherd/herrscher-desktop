import { describe, expect, it } from "vitest";
import { joinedNames } from "../i18n";
import type { ProviderCard } from "./providers";
import { providerLayout } from "./providers";

function card(overrides: Partial<ProviderCard>): ProviderCard {
  return {
    name: "ollama",
    displayName: "ollama",
    state: "ok",
    detail: null,
    remedy: null,
    accounts: [
      {
        name: "",
        isDefault: false,
        state: "ok",
        detail: null,
        remedy: null,
        limits: null,
        monthCost: null,
      },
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
  monthCost: null,
};

describe("providerLayout", () => {
  it("lists a settled provider with only its implicit account as a compact row", () => {
    expect(providerLayout(card({ state: "ok" }), null)).toBe("compact");
    expect(providerLayout(card({ state: "off" }), null)).toBe("compact");
  });

  it("keeps a degraded or down implicit provider as a card so its warning shows", () => {
    expect(providerLayout(card({ state: "degraded" }), null)).toBe("card");
    expect(providerLayout(card({ state: "down" }), null)).toBe("card");
  });

  it("keeps a provider with named accounts as a card", () => {
    expect(providerLayout(card({ accounts: [namedAccount] }), null)).toBe("card");
  });

  it("has no account at all and still shows as a card", () => {
    expect(providerLayout(card({ accounts: [] }), null)).toBe("card");
  });

  it("montre toujours en carte le provider par défaut", () => {
    expect(providerLayout(card({ state: "ok" }), "ollama")).toBe("card");
    expect(providerLayout(card({ state: "ok" }), "claude")).toBe("compact");
  });

  it("deux comptes, le premier sans nom, reste une carte", () => {
    expect(providerLayout(card({ accounts: [...card({}).accounts, namedAccount] }), null)).toBe(
      "card",
    );
  });
});

describe("joinedNames", () => {
  it("joins the names with the language's conjunction", () => {
    expect(joinedNames(["ChatGPT Plus", "API"], "fr")).toBe("ChatGPT Plus et API");
    expect(joinedNames(["ChatGPT Plus", "API"], "en")).toBe("ChatGPT Plus and API");
  });
});
