import { describe, expect, it } from "vitest";
import { settingsBots } from "../fixture/bots";
import { argvOfCall } from "../verbs/call";
import {
  audiences,
  botKey,
  botName,
  botRulesCall,
  duoCall,
  parseBotList,
  parseDaily,
  parseHourly,
  toggled,
} from "./botList";

const bot = { agent: "Herrscher", gateway: "discord", handle: "herrscher" };

describe("parseBotList", () => {
  it("reads the bots, their rules and the duo moment", () => {
    const listed = parseBotList(JSON.stringify(settingsBots));
    expect(listed?.moment).toBe("pr");
    expect(listed?.bots[0]).toMatchObject({
      ...bot,
      answers: 142,
      roles: ["@dev"],
      answersTo: ["mentions", "replies"],
      can: ["code", "memory"],
      hourly: 5,
      daily: 3,
    });
  });

  it("keeps an unannounced fact apart from an empty one", () => {
    const listed = parseBotList(JSON.stringify({ bots: [bot, { ...bot, can: [] }] }));
    expect(listed?.bots[0]).toMatchObject({
      answers: null,
      answersTo: null,
      can: null,
      hourly: null,
      daily: null,
    });
    expect(listed?.bots[1]?.can).toEqual([]);
    expect(listed?.moment).toBeNull();
  });

  it("refuses a list with a bot it cannot address", () => {
    expect(parseBotList(JSON.stringify({ bots: [bot, { agent: "Herrscher" }] }))).toBeNull();
    expect(parseBotList("[]")).toBeNull();
  });
});

describe("a bot name", () => {
  it("is its handle, and the agent when the gateway gave none", () => {
    expect(botName(bot)).toBe("@herrscher");
    expect(botName({ ...bot, handle: "" })).toBe("Herrscher");
  });

  it("does not identify it alone", () => {
    expect(botKey(bot)).not.toBe(botKey({ ...bot, gateway: "telegram" }));
  });
});

describe("toggled", () => {
  it("adds or removes one member and keeps the catalogue order", () => {
    expect(toggled(audiences, ["private"], "mentions")).toEqual(["mentions", "private"]);
    expect(toggled(audiences, ["mentions", "private"], "private")).toEqual(["mentions"]);
  });
});

describe("typed limits", () => {
  it.each([
    ["5 / h / pers.", 5],
    ["12", 12],
    ["9999", 9999],
    ["10000", null],
    ["0", null],
    ["2,5", null],
    ["-3", null],
    ["", null],
  ])("reads %j replies per hour as %j", (typed, count) => {
    expect(parseHourly(typed)).toBe(count);
  });

  it.each([
    ["$3 / jour", 3],
    ["2,50 $ / jour", 2.5],
    ["0", null],
    ["-3", null],
    ["$-3", null],
    ["rien", null],
  ])("reads %j a day as %j", (typed, cost) => {
    expect(parseDaily(typed)).toBe(cost);
  });
});

describe("the calls", () => {
  it("address the bot by agent and gateway, with an empty rule kept", () => {
    expect(argvOfCall(botRulesCall(bot, { can: "" }))).toEqual([
      "bot",
      "set",
      "--name=Herrscher",
      "--gateway=discord",
      "--can=",
    ]);
    expect(argvOfCall(duoCall("turn"))).toEqual(["bot", "duo", "--when=turn"]);
  });
});
