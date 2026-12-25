import { describe, expect, it } from "vitest";
import type { ChannelRow } from "./channel";
import {
  backstageItems,
  type Cast,
  type ChannelItem,
  channelItems,
  humansOf,
  isFirstOfDay,
  recipientsOf,
  voiceOf,
  writingNames,
} from "./channelFeed";
import type { Entry } from "./events";

const cast: Cast = {
  parent: "racine",
  principal: "Claude Code",
  vendor: "claude",
  agents: new Set(["tui", "schema"]),
};
const noon = new Date(2026, 11, 16, 12, 0).getTime();
let serial = 0;

function row(name: string, entry: Entry): ChannelRow {
  serial += 1;
  return { name, entry, order: serial };
}

function said(name: string, author: string, text: string, at: number | null = null): ChannelRow {
  return row(name, {
    kind: "user",
    key: `k${serial}`,
    author,
    text,
    at,
    origin: null,
    delegated: false,
  } as Entry);
}

function answered(name: string, text: string, at: number | null = null, done = true): ChannelRow {
  return row(name, { kind: "assistant", key: `k${serial}`, text, at, done } as Entry);
}

function tool(name: string, detail: string, state = "done"): ChannelRow {
  return row(name, { kind: "tool", key: `k${serial}`, tool: "Read", detail, state } as Entry);
}

function outline(items: ChannelItem[]): string[] {
  return items.map((item) =>
    item.kind === "tools"
      ? `${item.name} [${item.tools.map((entry) => entry.detail).join(" ")}]`
      : `${item.name}: ${item.text}`,
  );
}

describe("voiceOf", () => {
  it.each([
    ["racine", { name: "Claude Code", speaker: "principal" }],
    ["claude code", { name: "Claude Code", speaker: "principal" }],
    ["Claude", { name: "Claude Code", speaker: "principal" }],
    ["tui", { name: "tui", speaker: "agent" }],
    ["Shan", { name: "Shan", speaker: "human" }],
  ])("reads %s", (name, voice) => {
    expect(voiceOf(name, cast)).toEqual(voice);
  });

  it("reads an unnamed author as a person when the session has no agent", () => {
    expect(voiceOf("", { ...cast, vendor: "" })).toEqual({ name: "", speaker: "human" });
  });
});

describe("channelItems", () => {
  it("gathers the tools an agent runs in a row", () => {
    const rows = [
      said("tui", "Claude", "lis"),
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
      said("tui", "Claude", "lis"),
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

  it("keeps in a quote the mention of somebody else", () => {
    const rows = [
      said("tui", "Claude", "lis"),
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
      said("tui", "Shan", "stop", noon + 60_000),
    ];
    expect(outline(channelItems(rows, cast))).toEqual(["Shan: stop", "Shan: stop"]);
  });

  it("shows the same words from two people at the same time", () => {
    const rows = [said("tui", "Shan", "ok", noon), said("schema", "Lou", "ok", noon)];
    expect(outline(channelItems(rows, cast))).toEqual(["Shan: ok", "Lou: ok"]);
  });

  it("does not quote the brief that opens a thread", () => {
    const rows = [said("tui", "Claude", "@tui lis le client"), answered("tui", "compris")];
    expect(channelItems(rows, cast).at(-1)).toMatchObject({ text: "compris", quote: null });
  });

  it("drops an answer that has no text yet", () => {
    expect(channelItems([answered("tui", "  ")], cast)).toEqual([]);
  });
});

describe("backstageItems", () => {
  it("keeps the exchanges and hides briefs, finished tools and what agents tell the parent", () => {
    const rows = [
      said("racine", "Shan", "fais l’inventaire"),
      answered("racine", "je découpe"),
      said("tui", "Claude", "lis le client"),
      tool("tui", "fini"),
      answered("tui", "liste prête"),
      said("racine", "tui", "résumé automatique"),
      said("schema", "Claude", "écris le schéma"),
      tool("schema", "en cours", "started"),
      said("racine", "Shan", "garde le champ"),
      said("tui", "schema", "lequel ?"),
    ];
    expect(outline(backstageItems(rows, cast))).toEqual([
      "Claude Code: je découpe",
      "tui: liste prête",
      "schema [en cours]",
      "Shan: garde le champ",
      "schema: lequel ?",
    ]);
  });
});

describe("writingNames", () => {
  it("lists the working agents, the latest asked first", () => {
    const rows = [said("tui", "Claude", "a"), said("schema", "Claude", "b"), answered("tui", "c")];
    expect(writingNames(["tui", "schema", "revue"], rows, (name) => name !== "revue")).toEqual([
      "schema",
      "tui",
    ]);
  });
});

describe("isFirstOfDay", () => {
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
    expect(items.map((_, index) => isFirstOfDay(items, index))).toEqual([true, false, false, true]);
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
      said("tui", "Claude", "d"),
    ];
    expect(humansOf(rows, cast)).toEqual([{ name: "Shan", origins: ["discord", null] }]);
  });
});
