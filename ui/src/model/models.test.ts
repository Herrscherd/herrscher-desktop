import { describe, expect, it } from "vitest";
import { groupByVendor, modelByKey, modelKey, parseModelList } from "./models";

const payload = JSON.stringify({
  models: [
    { id: "opus", label: "Opus", vendor: "anthropic", efforts: [], hidden: false },
    { id: "sonnet", label: "", vendor: "anthropic", efforts: [], hidden: false },
    { id: "gpt", label: "GPT", vendor: "openai", efforts: [], hidden: false },
    { id: "legacy", label: "Legacy", vendor: "anthropic", efforts: [], hidden: true },
  ],
});

describe("parseModelList", () => {
  it("drops hidden models and falls back to the id when the label is empty", () => {
    expect(parseModelList(payload)).toEqual([
      { id: "opus", label: "Opus", vendor: "anthropic" },
      { id: "sonnet", label: "sonnet", vendor: "anthropic" },
      { id: "gpt", label: "GPT", vendor: "openai" },
    ]);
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

describe("groupByVendor", () => {
  it("groups models under their vendor in first-seen order", () => {
    const models = parseModelList(payload) ?? [];
    expect(groupByVendor(models).map((group) => group.vendor)).toEqual(["anthropic", "openai"]);
    expect(groupByVendor(models)[0]?.models.map((model) => model.id)).toEqual(["opus", "sonnet"]);
  });
});

describe("model keys", () => {
  it("identifies a model by vendor and id together", () => {
    const sameIdOtherVendor = { id: "m", label: "m", vendor: "b" };
    const models = [{ id: "m", label: "m", vendor: "a" }, sameIdOtherVendor];
    const key = modelKey(sameIdOtherVendor);
    expect(modelByKey(models, key)).toEqual(sameIdOtherVendor);
    expect(modelByKey(models, modelKey({ id: "z", label: "z", vendor: "a" }))).toBeNull();
  });
});
