import { describe, expect, it } from "vitest";
import { modelOption } from "./modelOption.testing";
import {
  contextLabel,
  filterModels,
  longContextLabel,
  modelByKey,
  modelKey,
  normalizeSearch,
  parseModelCatalog,
  parseModelList,
  vendorsOf,
} from "./models";

const payload = JSON.stringify({
  models: [
    {
      id: "opus",
      label: "Opus",
      vendor: "anthropic",
      efforts: [],
      hidden: false,
      contextWindow: 1000000,
    },
    { id: "sonnet", label: "", vendor: "anthropic", efforts: [], hidden: false },
    { id: "gpt", label: "GPT", vendor: "openai", efforts: [], hidden: false, contextWindow: 0 },
    { id: "legacy", label: "Legacy", vendor: "anthropic", efforts: [], hidden: true },
  ],
});

describe("parseModelList", () => {
  it("drops hidden models and falls back to the id when the label is empty", () => {
    expect(parseModelList(payload)).toEqual([
      modelOption({ id: "opus", label: "Opus", vendor: "anthropic", contextWindow: 1000000 }),
      modelOption({ id: "sonnet", vendor: "anthropic" }),
      modelOption({ id: "gpt", label: "GPT", vendor: "openai" }),
    ]);
  });

  it("reads the efforts a model accepts and keeps only the text ones", () => {
    const json = JSON.stringify({
      models: [{ id: "m", vendor: "v", efforts: ["low", 1, "high"] }],
    });
    expect(parseModelList(json)).toEqual([
      modelOption({ id: "m", vendor: "v", efforts: ["low", "high"] }),
    ]);
  });

  it("reads a context window only when it is a positive number", () => {
    const json = JSON.stringify({
      models: [{ id: "m", vendor: "v", contextWindow: "200000" }],
    });
    expect(parseModelList(json)).toEqual([modelOption({ id: "m", vendor: "v" })]);
  });

  it("reads the description and the known role of a model, and drops any other role", () => {
    const json = JSON.stringify({
      models: [
        { id: "a", vendor: "v", description: "Rapide", role: "subagents" },
        { id: "b", vendor: "v", role: "pilot" },
      ],
    });
    expect(parseModelList(json)).toEqual([
      modelOption({ id: "a", vendor: "v", description: "Rapide", role: "subagents" }),
      modelOption({ id: "b", vendor: "v" }),
    ]);
  });

  it("marks a model listed through a gateway route", () => {
    const json = JSON.stringify({
      models: [
        { id: "claude-fable-5-1", label: "Fable 5.1", vendor: "claude", route: "native" },
        { id: "gw-claude-fable-5-1", label: "Fable 5.1", vendor: "claude", route: "gateway" },
      ],
    });
    expect(parseModelList(json)?.map((model) => model.gateway)).toEqual([false, true]);
  });

  it("turns a negative or zero context window into 0", () => {
    const json = JSON.stringify({
      models: [
        { id: "neg", vendor: "v", contextWindow: -5 },
        { id: "zero", vendor: "v", contextWindow: 0 },
      ],
    });
    expect(parseModelList(json)?.map((model) => model.contextWindow)).toEqual([0, 0]);
  });

  it("rejects a reply that is not a models object", () => {
    expect(parseModelList("[]")).toBeNull();
    expect(parseModelList("not json")).toBeNull();
    expect(parseModelList(JSON.stringify({ models: "nope" }))).toBeNull();
  });

  it("rejects a model without an id or a vendor", () => {
    expect(parseModelList(JSON.stringify({ models: [{ id: "x" }] }))).toBeNull();
    expect(parseModelList(JSON.stringify({ models: [{ vendor: "v" }] }))).toBeNull();
  });
});

describe("parseModelCatalog", () => {
  it("keeps the hidden models, with who hid them and which one is the default", () => {
    const catalog = parseModelCatalog(
      JSON.stringify({
        models: [
          { id: "opus", vendor: "claude", default: true },
          { id: "fable", vendor: "claude", hidden: true, hiddenBy: "user" },
          { id: "legacy", vendor: "claude", hidden: true, hiddenBy: "vendor" },
          { id: "old", vendor: "claude", hidden: true },
        ],
      }),
    );
    expect(catalog?.map(({ id, hiddenBy, isDefault }) => [id, hiddenBy, isDefault])).toEqual([
      ["opus", null, true],
      ["fable", "user", false],
      ["legacy", "vendor", false],
      ["old", "vendor", false],
    ]);
  });
});

describe("vendorsOf", () => {
  it("lists each vendor once, in first-seen order", () => {
    const models = parseModelList(payload) ?? [];
    expect(vendorsOf(models)).toEqual(["anthropic", "openai"]);
  });
});

describe("filterModels", () => {
  const models = [
    modelOption({ id: "claude-opus-5-5", label: "Opus 5.5", vendor: "anthropic" }),
    modelOption({ id: "claude-haiku-5-5", label: "Haiku 5.5", vendor: "anthropic" }),
    modelOption({ id: "gpt-résumé", label: "Résumé", vendor: "openai" }),
  ];

  it("keeps every model for an empty query and no vendor", () => {
    expect(filterModels(models, "", "")).toEqual(models);
    expect(filterModels(models, "   ", "")).toEqual(models);
  });

  it("matches the label and the id, ignoring case", () => {
    expect(filterModels(models, "OPUS", "").map((model) => model.id)).toEqual(["claude-opus-5-5"]);
    expect(filterModels(models, "haiku-5", "").map((model) => model.id)).toEqual([
      "claude-haiku-5-5",
    ]);
  });

  it("ignores accents on either side of the match", () => {
    expect(filterModels(models, "resume", "").map((model) => model.id)).toEqual(["gpt-résumé"]);
    expect(filterModels(models, "RÉSUMÉ", "").map((model) => model.id)).toEqual(["gpt-résumé"]);
  });

  it("restricts the list to one vendor", () => {
    expect(filterModels(models, "", "openai").map((model) => model.id)).toEqual(["gpt-résumé"]);
    expect(filterModels(models, "5-5", "anthropic")).toHaveLength(2);
  });

  it("combines the query and the vendor", () => {
    expect(filterModels(models, "opus", "openai")).toEqual([]);
  });
});

describe("normalizeSearch", () => {
  it("strips combining marks and lowercases", () => {
    expect(normalizeSearch("Élève ÇA")).toBe("eleve ca");
  });
});

describe("contextLabel", () => {
  it("shows nothing for an unknown window", () => {
    expect(contextLabel(0)).toBe("");
  });

  it("shows millions as M", () => {
    expect(contextLabel(1_000_000)).toBe("1M");
    expect(contextLabel(1_500_000)).toBe("1.5M");
  });

  it("shows thousands as k", () => {
    expect(contextLabel(200_000)).toBe("200k");
    expect(contextLabel(128_000)).toBe("128k");
  });

  it("shows a small window as a plain count", () => {
    expect(contextLabel(512)).toBe("512");
  });
});

describe("longContextLabel", () => {
  it("names a window only from one million tokens", () => {
    expect(longContextLabel(1_000_000)).toBe("1M");
    expect(longContextLabel(999_999)).toBe("");
  });
});

describe("model keys", () => {
  it("identifies a model by vendor and id together", () => {
    const sameIdOtherVendor = modelOption({ id: "m", vendor: "b" });
    const models = [modelOption({ id: "m", vendor: "a" }), sameIdOtherVendor];
    const key = modelKey(sameIdOtherVendor);
    expect(modelByKey(models, key)).toEqual(sameIdOtherVendor);
    expect(modelByKey(models, modelKey(modelOption({ id: "z", vendor: "a" })))).toBeNull();
  });
});
