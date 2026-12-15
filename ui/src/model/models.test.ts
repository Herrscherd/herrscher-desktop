import { describe, expect, it } from "vitest";
import {
  contextLabel,
  filterModels,
  modelByKey,
  modelKey,
  normalizeSearch,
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
      {
        id: "opus",
        label: "Opus",
        vendor: "anthropic",
        gateway: false,
        efforts: [],
        contextWindow: 1000000,
      },
      {
        id: "sonnet",
        label: "sonnet",
        vendor: "anthropic",
        gateway: false,
        efforts: [],
        contextWindow: 0,
      },
      { id: "gpt", label: "GPT", vendor: "openai", gateway: false, efforts: [], contextWindow: 0 },
    ]);
  });

  it("reads the efforts a model accepts and keeps only the text ones", () => {
    const json = JSON.stringify({
      models: [{ id: "m", vendor: "v", efforts: ["low", 1, "high"] }],
    });
    expect(parseModelList(json)).toEqual([
      {
        id: "m",
        label: "m",
        vendor: "v",
        gateway: false,
        efforts: ["low", "high"],
        contextWindow: 0,
      },
    ]);
  });

  it("reads a context window only when it is a positive number", () => {
    const json = JSON.stringify({
      models: [{ id: "m", vendor: "v", contextWindow: "200000" }],
    });
    expect(parseModelList(json)).toEqual([
      { id: "m", label: "m", vendor: "v", gateway: false, efforts: [], contextWindow: 0 },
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

describe("vendorsOf", () => {
  it("lists each vendor once, in first-seen order", () => {
    const models = parseModelList(payload) ?? [];
    expect(vendorsOf(models)).toEqual(["anthropic", "openai"]);
  });
});

describe("filterModels", () => {
  const models = [
    {
      id: "claude-opus-5-5",
      label: "Opus 5.5",
      vendor: "anthropic",
      gateway: false,
      efforts: [],
      contextWindow: 0,
    },
    {
      id: "claude-haiku-5-5",
      label: "Haiku 5.5",
      vendor: "anthropic",
      gateway: false,
      efforts: [],
      contextWindow: 0,
    },
    {
      id: "gpt-résumé",
      label: "Résumé",
      vendor: "openai",
      gateway: false,
      efforts: [],
      contextWindow: 0,
    },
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

describe("model keys", () => {
  it("identifies a model by vendor and id together", () => {
    const sameIdOtherVendor = {
      id: "m",
      label: "m",
      vendor: "b",
      gateway: false,
      efforts: [],
      contextWindow: 0,
    };
    const models = [
      { id: "m", label: "m", vendor: "a", gateway: false, efforts: [], contextWindow: 0 },
      sameIdOtherVendor,
    ];
    const key = modelKey(sameIdOtherVendor);
    expect(modelByKey(models, key)).toEqual(sameIdOtherVendor);
    expect(
      modelByKey(
        models,
        modelKey({
          id: "z",
          label: "z",
          vendor: "a",
          gateway: false,
          efforts: [],
          contextWindow: 0,
        }),
      ),
    ).toBeNull();
  });
});
