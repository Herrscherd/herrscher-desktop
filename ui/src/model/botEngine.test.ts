import { describe, expect, it } from "vitest";
import { botEngines, currentEngine, engineEdits } from "./botEngine";
import type { ModelOption } from "./models";

const bot = { vendor: "claude", model: "opus", account: "Studio" };
const models = [
  { vendor: "claude", id: "opus" },
  { vendor: "claude", id: "haiku" },
  { vendor: "grok", id: "grok-4" },
] as ModelOption[];
const logins = [
  { vendor: "claude", name: "Personnel", login: "" },
  { vendor: "grok", name: "Autre", login: "" },
];

describe("the engines of a bot", () => {
  it("cross its vendor's models and accounts, the current pair once", () => {
    expect(
      botEngines(bot, models, logins).map(({ model, account }) => `${model}/${account}`),
    ).toEqual(["opus/Studio", "opus/Personnel", "haiku/Studio", "haiku/Personnel"]);
  });

  it("still offer the current pair when nothing is listed", () => {
    expect(botEngines(bot, [], [])).toEqual([currentEngine(bot)]);
  });

  it("write only the half that changed", () => {
    expect(engineEdits(bot, { value: "", model: "haiku", account: "Studio" })).toEqual([
      { kind: "field", field: "model", value: "haiku" },
    ]);
    expect(engineEdits(bot, { value: "", model: "opus", account: "Personnel" })).toEqual([
      { kind: "field", field: "account", value: "Personnel" },
    ]);
  });
});
