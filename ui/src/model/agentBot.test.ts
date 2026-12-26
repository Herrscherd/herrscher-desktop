import { describe, expect, it } from "vitest";
import { discordBot } from "../fixture/agentProfile";
import { argvOfCall } from "../verbs/call";
import {
  type AgentBot,
  botSetCall,
  botSetLine,
  botTokenLine,
  parseAgentBot,
  pendingChanges,
  problemOf,
  settingsOf,
} from "./agentBot";
import { bareStudio } from "./agentStudio";

function read(row: object): AgentBot {
  const bot = parseAgentBot(JSON.stringify(row));
  if (bot === null) {
    throw new Error("unreadable bot");
  }
  return bot;
}

describe("parseAgentBot", () => {
  it("leaves out each section the daemon does not announce", () => {
    expect(read({ gateway: "discord" })).toEqual({
      gateway: "discord",
      handle: "",
      server: "",
      active: false,
      connectedAt: null,
      latencyMs: null,
      profile: null,
      presence: null,
      application: null,
      access: null,
      places: [],
      commands: null,
      limits: null,
      permissions: [],
      events: [],
    });
  });

  it("answers in a place unless the daemon says otherwise", () => {
    expect(read(discordBot).places.map(({ name, answers }) => [name, answers])).toEqual([
      ["#revue", true],
      ["#dev", true],
      ["Privé", true],
      ["#général", false],
    ]);
  });

  it("ignores strangers when the rule is unknown to the app", () => {
    expect(read({ gateway: "discord", access: { unknown: "obey" } }).access?.unknown).toBe(
      "ignore",
    );
  });

  it("shows a permission as missing unless the daemon grants it", () => {
    const permissions = [{ name: "lire" }, { name: "écrire", granted: true }];
    expect(
      read({ gateway: "discord", permissions }).permissions.map(({ granted }) => granted),
    ).toEqual([false, true]);
  });

  it("hides a token the daemon did not mask", () => {
    const shown = ["MTMx••••••a8Qz", "MTMx.clear.a8Qz", "MTMxMjg4NDAy•••"].map(
      (token) => read({ gateway: "discord", application: { token } }).application?.token,
    );
    expect(shown).toEqual(["MTMx••••••a8Qz", "••••••", "••••••"]);
  });

  it("refuses a bot without a gateway", () => {
    expect(parseAgentBot("{}")).toBeNull();
  });
});

describe("the changes of a bot", () => {
  const bot = read(discordBot);

  it("drop a field put back to its saved value", () => {
    const saved = settingsOf(bot);
    expect(pendingChanges(saved, { nickname: saved.nickname, about: "Autre" })).toEqual({
      about: "Autre",
    });
  });

  it.each(["0", "", "10000", "2.5", "vite"])("refuse %j replies per minute", (rate) => {
    expect(problemOf({ "per-minute": rate })).toBe("agents.bots.rateProblem");
  });

  it("accept a rate in range and a change that leaves it alone", () => {
    expect(problemOf({ "per-minute": "9999" })).toBeNull();
    expect(problemOf({ about: "" })).toBeNull();
  });

  it("go together in one command, the same as the one shown", () => {
    const changes = { status: "dnd", "activity-text": "les PR d’Ada" };
    expect(argvOfCall(botSetCall("Rin", "discord", changes))).toEqual([
      "bot",
      "set",
      "--name=Rin",
      "--gateway=discord",
      "--status=dnd",
      "--activity-text=les PR d’Ada",
    ]);
    expect(botSetLine(bareStudio, bot, "Rin", changes)).toBe(
      "herrscher bot set --name=rin --gateway=discord --status dnd --activity-text 'les PR d’Ada'",
    );
  });
});

describe("botTokenLine", () => {
  it("names the bot and leaves the token to the terminal", () => {
    expect(botTokenLine(bareStudio, "Rin", "discord")).toBe(
      "herrscher bot token --name=rin --gateway=discord",
    );
  });
});
