import { describe, expect, it } from "vitest";
import type { ChannelRow } from "./channel";
import {
  backstageItems,
  type Cast,
  type ChannelItem,
  channelItems,
  firstOfDayKeys,
  humansOf,
  mentionVoice,
  recipientsOf,
  writingNames,
} from "./channelFeed";
import type { Entry } from "./events";

const cast: Cast = {
  parent: "racine",
  principal: "Claude Code",
  vendor: "claude",
  operator: "Alex",
  launchers: new Map([
    ["tui", "racine"],
    ["schema", "racine"],
    ["relecture", "schema"],
  ]),
};
const noon = new Date(2026, 11, 16, 12, 0).getTime();
let serial = 0;

function row(name: string, entry: Entry): ChannelRow {
  serial += 1;
  return { name, entry, order: serial };
}

type UserEntry = Extract<Entry, { kind: "user" }>;

function said(
  name: string,
  author: string,
  text: string,
  at: number | null = null,
  provenance: Partial<Pick<UserEntry, "origin" | "delegated" | "from" | "authorId">> = {},
): ChannelRow {
  return row(name, {
    kind: "user",
    key: `k${serial}`,
    author,
    text,
    at,
    origin: null,
    delegated: false,
    from: null,
    authorId: null,
    ...provenance,
  } as Entry);
}

function assigned(name: string, text: string): ChannelRow {
  return said(name, "handoff", text, null, { delegated: true });
}

function speakers(items: ChannelItem[]): string[] {
  return items.map((item) =>
    item.kind === "tools" ? item.name : `${item.speaker} ${item.name}: ${item.text}`,
  );
}

function answered(name: string, text: string, at: number | null = null, done = true): ChannelRow {
  return row(name, {
    kind: "assistant",
    key: `k${serial}`,
    text,
    tables: [],
    quote: null,
    at,
    done,
    cost: 0,
    outcome: "completed",
  });
}

function tool(name: string, detail: string, state = "succeeded"): ChannelRow {
  return row(name, { kind: "tool", key: `k${serial}`, tool: "Read", detail, state } as Entry);
}

function outline(items: ChannelItem[]): string[] {
  return items.map((item) =>
    item.kind === "tools"
      ? `${item.name} [${item.tools.map((entry) => entry.detail).join(" ")}]`
      : `${item.name}: ${item.text}`,
  );
}

describe("mentionVoice", () => {
  it.each([
    ["racine", { name: "Claude Code", speaker: "principal" }],
    ["claude code", { name: "Claude Code", speaker: "principal" }],
    ["Claude", { name: "Claude Code", speaker: "principal" }],
    ["tui", { name: "tui", speaker: "agent" }],
    ["Shan", { name: "Shan", speaker: "human" }],
  ])("reads %s", (name, voice) => {
    expect(mentionVoice(name, cast)).toEqual(voice);
  });

  it("reads an unnamed mention as a person when the session has no agent", () => {
    expect(mentionVoice("", { ...cast, vendor: "" })).toEqual({ name: "", speaker: "human" });
  });

  it("prefers the sub-agent that carries the vendor name", () => {
    const homonym = { ...cast, launchers: new Map([["claude", "racine"]]) };
    expect(mentionVoice("claude", homonym)).toEqual({ name: "claude", speaker: "agent" });
  });
});

describe("the author of a message", () => {
  it.each(["Claude", "Claude Code", "claude"])("stays a person when called %s", (author) => {
    const rows = [said("tui", author, "bonjour")];
    expect(speakers(channelItems(rows, cast))).toEqual([`human ${author}: bonjour`]);
    expect(humansOf(rows, cast)).toMatchObject([{ name: author, onApp: true, gateways: [] }]);
  });

  it("stays a person on a gateway, even under the name of a session", () => {
    const rows = [
      said("tui", "racine", "a", null, { origin: "discord" }),
      said("tui", "handoff", "b", null, { origin: "discord" }),
    ];
    expect(speakers(channelItems(rows, cast))).toEqual(["human racine: a", "human handoff: b"]);
  });

  it("is the principal when the parent session writes", () => {
    const rows = [said("tui", "racine", "continue")];
    expect(speakers(channelItems(rows, cast))).toEqual(["principal Claude Code: continue"]);
    expect(humansOf(rows, cast)).toEqual([]);
  });

  it("is whoever launched the thread for the task given at launch", () => {
    const rows = [assigned("tui", "lis"), assigned("relecture", "relis")];
    expect(speakers(channelItems(rows, cast))).toEqual([
      "principal Claude Code: lis",
      "agent schema: relis",
    ]);
  });

  it("is the operator for what is written from this computer", () => {
    const rows = [said("tui", "you", "bonjour")];
    expect(speakers(channelItems(rows, cast))).toEqual(["human Alex: bonjour"]);
    expect(speakers(channelItems(rows, { ...cast, operator: "" }))).toEqual(["human you: bonjour"]);
  });

  it("is the operator for the text that seeds a session", () => {
    const rows = [said("racine", "seed", "amorce")];
    expect(speakers(channelItems(rows, cast))).toEqual(["human Alex: amorce"]);
    expect(humansOf(rows, cast)).toMatchObject([{ name: "Alex", onApp: true }]);
  });

  it("is the session that sent the report the daemon hands over", () => {
    const rows = [
      said("racine", "handoff", "fini", null, { from: "tui" }),
      said("schema", "handoff", "relu", null, { from: "racine" }),
      said("racine", "handoff", "fusionné", null, { from: "ailleurs" }),
    ];
    expect(speakers(channelItems(rows, cast))).toEqual([
      "agent tui: fini",
      "principal Claude Code: relu",
      "agent ailleurs: fusionné",
    ]);
    expect(humansOf(rows, cast)).toEqual([]);
  });

  it("stays neutral for a report without a sender, and counts nobody", () => {
    const rows = [said("racine", "handoff", "fini"), said("schema", "handoff", "relu")];
    expect(speakers(channelItems(rows, cast))).toEqual(["relay : fini", "relay : relu"]);
    expect(humansOf(rows, cast)).toEqual([]);
  });

  it("is never a session when the frame carries the id of a person", () => {
    const rows = [
      said("racine", "tui", "a", null, { authorId: "7" }),
      said("racine", "handoff", "b", null, { authorId: "8", from: "tui" }),
    ];
    expect(speakers(channelItems(rows, cast))).toEqual(["human tui: a", "human handoff: b"]);
    expect(humansOf(rows, cast)).toMatchObject([{ name: "tui" }, { name: "handoff" }]);
  });
});

describe("channelItems", () => {
  it("gathers the tools an agent runs in a row", () => {
    const rows = [
      assigned("tui", "lis"),
      tool("tui", "a"),
      tool("tui", "b"),
      answered("tui", "lu"),
      tool("tui", "c"),
    ];
    expect(outline(channelItems(rows, cast))).toEqual([
      "Claude Code: lis",
      "tui [a b]",
      "tui: lu",
      "tui [c]",
    ]);
  });

  it("never mixes the tools of two agents", () => {
    expect(outline(channelItems([tool("tui", "a"), tool("schema", "b")], cast))).toEqual([
      "tui [a]",
      "schema [b]",
    ]);
  });

  it("quotes the message that named the agent answering it", () => {
    const rows = [
      assigned("tui", "lis"),
      answered("tui", "lu"),
      said("tui", "schema", "@tui lequel ?"),
      answered("tui", "le premier"),
      answered("tui", "et rien d’autre"),
    ];
    const quotes = channelItems(rows, cast).map((item) =>
      item.kind === "message" ? item.quote : undefined,
    );
    expect(quotes).toEqual([
      null,
      null,
      null,
      { name: "schema", speaker: "agent", text: "lequel ?" },
      null,
    ]);
  });

  it("prefers the quote the reply carries to the message before it", () => {
    const carried = answered("tui", "bonne idée");
    const rows = [
      assigned("tui", "lis"),
      answered("tui", "lu"),
      said("tui", "schema", "@tui lequel ?"),
      {
        ...carried,
        entry: { ...carried.entry, quote: { who: "Claude", text: "regarde le web" } } as Entry,
      },
    ];
    expect(channelItems(rows, cast).at(-1)).toMatchObject({
      quote: { name: "Claude Code", speaker: "principal", text: "regarde le web" },
    });
  });

  it("keeps in a quote the mention of somebody else", () => {
    const rows = [
      assigned("tui", "lis"),
      answered("tui", "lu"),
      said("tui", "Shan", "@schema et @tui, stop"),
      answered("tui", "ok"),
    ];
    expect(channelItems(rows, cast).at(-1)).toMatchObject({
      quote: { text: "@schema et @tui, stop" },
    });
  });

  it("quotes nothing when the message named somebody else", () => {
    const rows = [
      said("racine", "Shan", "vas-y"),
      answered("racine", "ok"),
      said("racine", "Shan", "@schema garde le champ"),
      answered("racine", "noté"),
    ];
    expect(channelItems(rows, cast).at(-1)).toMatchObject({ text: "noté", quote: null });
  });

  it("shows once a message sent to several agents", () => {
    const rows = [
      said("tui", "Shan", "stop", noon),
      said("schema", "Shan", "stop", noon + 4_000),
      said("relecture", "Shan", "stop", noon + 60_000),
    ];
    expect(outline(channelItems(rows, cast))).toEqual(["Shan: stop", "Shan: stop"]);
  });

  it("keeps the same words sent twice in one thread", () => {
    const rows = [said("tui", "Shan", "ok", noon), said("tui", "Shan", "ok", noon + 1_000)];
    expect(outline(channelItems(rows, cast))).toEqual(["Shan: ok", "Shan: ok"]);
  });

  it("shows twice what was sent twice to several agents", () => {
    const rows = [
      said("tui", "Shan", "ok", noon),
      said("tui", "Shan", "ok", noon + 1_000),
      said("schema", "Shan", "ok", noon + 1_500),
      said("schema", "Shan", "ok", noon + 2_000),
    ];
    expect(outline(channelItems(rows, cast))).toEqual(["Shan: ok", "Shan: ok"]);
  });

  it("shows the same words from two people at the same time", () => {
    const rows = [said("tui", "Shan", "ok", noon), said("schema", "Lou", "ok", noon)];
    expect(outline(channelItems(rows, cast))).toEqual(["Shan: ok", "Lou: ok"]);
  });

  it("shows the same words from two people who share a name", () => {
    const rows = [
      said("tui", "Shan", "ok", noon, { authorId: "1" }),
      said("schema", "Shan", "ok", noon, { authorId: "2" }),
      said("relecture", "Shan", "ok", noon, { authorId: "2" }),
    ];
    expect(outline(channelItems(rows, cast))).toEqual(["Shan: ok", "Shan: ok"]);
  });

  it("never merges two reports without a sender", () => {
    const rows = [
      said("racine", "handoff", "fini", noon),
      said("schema", "handoff", "fini", noon + 1_000),
    ];
    expect(channelItems(rows, cast)).toHaveLength(2);
  });

  it("does not quote the brief that opens a thread", () => {
    const rows = [assigned("tui", "@tui lis le client"), answered("tui", "compris")];
    expect(channelItems(rows, cast).at(-1)).toMatchObject({ text: "compris", quote: null });
  });

  it("drops an answer that has no text yet", () => {
    expect(channelItems([answered("tui", "  ")], cast)).toEqual([]);
  });
});

describe("backstageItems", () => {
  it("keeps the exchanges and hides briefs and finished tools", () => {
    const rows = [
      said("racine", "Shan", "fais l’inventaire"),
      answered("racine", "je découpe"),
      assigned("tui", "lis le client"),
      tool("tui", "fini"),
      answered("tui", "liste prête"),
      said("racine", "tui", "résumé automatique"),
      assigned("schema", "écris le schéma"),
      tool("schema", "en cours", "started"),
      said("racine", "Shan", "garde le champ"),
      said("tui", "schema", "lequel ?"),
    ];
    expect(outline(backstageItems(rows, cast))).toEqual([
      "Claude Code: je découpe",
      "tui: liste prête",
      "tui: résumé automatique",
      "schema [en cours]",
      "Shan: garde le champ",
      "schema: lequel ?",
    ]);
  });

  it("shows a report or a seed even when it opens the thread", () => {
    const rows = [
      said("racine", "seed", "amorce"),
      said("schema", "handoff", "relu"),
      said("tui", "handoff", "fusionné", null, { from: "schema" }),
    ];
    expect(outline(backstageItems(rows, cast))).toEqual([
      "Alex: amorce",
      ": relu",
      "schema: fusionné",
    ]);
  });
});

describe("writingNames", () => {
  it("lists the working agents, the latest asked first", () => {
    const rows = [assigned("tui", "a"), assigned("schema", "b"), answered("tui", "c")];
    expect(writingNames(["tui", "schema", "revue"], rows, (name) => name !== "revue")).toEqual([
      "schema",
      "tui",
    ]);
  });
});

describe("firstOfDayKeys", () => {
  it("marks the first message of each day", () => {
    const nextDay = new Date(2026, 11, 17, 9, 0).getTime();
    const items = channelItems(
      [
        answered("tui", "a", noon),
        answered("tui", "b", noon + 1000),
        answered("tui", "sans heure"),
        answered("tui", "c", nextDay),
      ],
      cast,
    );
    const firsts = firstOfDayKeys(items);
    expect(items.map((item) => firsts.has(item.key))).toEqual([true, false, false, true]);
  });
});

describe("recipientsOf", () => {
  it.each([
    ["bonjour", ["racine"]],
    ["@tui regarde", ["tui"]],
    ["@tui et @schema, puis @tui", ["tui", "schema"]],
    ["@claude résume", ["racine"]],
    ["@Shan tu confirmes ?", ["racine"]],
    ["écris `@tui` tel quel", ["racine"]],
  ])("sends %s to the right sessions", (text, names) => {
    expect(recipientsOf(text, cast, "racine")).toEqual(names);
  });

  it("answers in the open thread when nobody is named", () => {
    expect(recipientsOf("continue", cast, "tui")).toEqual(["tui"]);
  });
});

describe("humansOf", () => {
  it("lists each human once with the places they wrote from", () => {
    const fromDiscord = said("racine", "Shan", "a");
    const rows = [
      { ...fromDiscord, entry: { ...fromDiscord.entry, origin: "discord" } as Entry },
      said("tui", "Shan", "b"),
      said("tui", "Shan", "c"),
      assigned("tui", "d"),
    ];
    expect(humansOf(rows, cast)).toMatchObject([
      { name: "Shan", onApp: true, gateways: ["discord"] },
    ]);
  });

  it("places the operator on the app even when they only wrote from a gateway", () => {
    const rows = [
      said("racine", "Alex", "a", null, { origin: "discord" }),
      said("racine", "Sam", "b", null, { origin: "discord" }),
    ];
    expect(humansOf(rows, cast)).toMatchObject([
      { name: "Alex", onApp: true, gateways: ["discord"] },
      { name: "Sam", onApp: false, gateways: ["discord"] },
    ]);
  });

  it("tells apart two people who share a name", () => {
    const rows = [
      said("racine", "Alex", "a", null, { origin: "discord", authorId: "1" }),
      said("racine", "Alex", "b", null, { origin: "telegram", authorId: "2" }),
      said("racine", "Alex", "c"),
    ];
    const humans = humansOf(rows, cast);
    expect(humans).toMatchObject([
      { name: "Alex", onApp: false, gateways: ["discord"] },
      { name: "Alex", onApp: false, gateways: ["telegram"] },
      { name: "Alex", onApp: true, gateways: [] },
    ]);
    expect(new Set(humans.map((human) => human.key)).size).toBe(3);
  });

  it("gathers one person who changes name under the same id", () => {
    const rows = [
      said("racine", "Sam", "a", null, { origin: "discord", authorId: "1" }),
      said("tui", "Samuel", "b", null, { origin: "telegram", authorId: "1" }),
    ];
    expect(humansOf(rows, cast)).toMatchObject([
      { name: "Sam", onApp: false, gateways: ["discord", "telegram"] },
    ]);
  });
});
