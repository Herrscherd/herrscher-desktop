import { describe, expect, it } from "vitest";
import { filterByFields, filterByQuery, fuzzyScore, startsWords } from "./fuzzy";

describe("fuzzyScore", () => {
  it("matches everything for an empty query", () => {
    expect(fuzzyScore("", "New session")).toBe(0);
    expect(fuzzyScore("   ", "New session")).toBe(0);
  });

  it("matches letters in order with gaps between them", () => {
    expect(fuzzyScore("ns", "New session")).not.toBeNull();
  });

  it("rejects a query whose letters do not appear in order", () => {
    expect(fuzzyScore("ba", "abc")).toBeNull();
  });

  it("rejects a letter that is absent", () => {
    expect(fuzzyScore("z", "New session")).toBeNull();
  });

  it("ignores case", () => {
    expect(fuzzyScore("NEW", "new session")).toBe(fuzzyScore("new", "New Session"));
  });

  it("ranks a word-start match above a match in the middle of a word", () => {
    const start = fuzzyScore("ses", "Session list");
    const middle = fuzzyScore("ses", "Racesses");
    expect(start).not.toBeNull();
    expect(middle).not.toBeNull();
    expect(start ?? -1).toBeGreaterThan(middle ?? -1);
  });

  it("gives a letter that starts a word more weight than one inside a word", () => {
    expect(fuzzyScore("s", "one station") ?? -1).toBeGreaterThan(
      fuzzyScore("s", "onestation") ?? -1,
    );
  });

  it("ranks a contiguous run above scattered letters", () => {
    const run = fuzzyScore("rec", "reconnect");
    const scattered = fuzzyScore("rec", "r-e-x-c");
    expect(run ?? -1).toBeGreaterThan(scattered ?? -1);
  });

  it("requires every word of the query to match", () => {
    expect(fuzzyScore("new zebra", "New session")).toBeNull();
    expect(fuzzyScore("new sess", "New session")).not.toBeNull();
  });
});

describe("startsWords", () => {
  it.each([
    ["tele", "Suivre sur Telegram", true],
    ["sui tele", "Suivre sur Telegram", true],
    ["gram", "Suivre sur Telegram", false],
    ["sui gram", "Suivre sur Telegram", false],
  ])("%s on %s", (query, candidate, expected) => {
    expect(startsWords(query, candidate)).toBe(expected);
  });
});

describe("filterByQuery", () => {
  const labels = ["Reconnect", "New session", "Toggle focus", "Session overview"];

  it("keeps every item in order for an empty query", () => {
    expect(filterByQuery(labels, "", (label) => label)).toEqual(labels);
  });

  it("orders the matches from the best score down", () => {
    expect(filterByQuery(["Racesses", "Session"], "ses", (label) => label)).toEqual([
      "Session",
      "Racesses",
    ]);
  });

  it("drops the items that do not match", () => {
    expect(filterByQuery(labels, "focus", (label) => label)).toEqual(["Toggle focus"]);
  });

  it("puts the best match first", () => {
    expect(filterByQuery(labels, "ses", (label) => label)).toEqual([
      "New session",
      "Session overview",
    ]);
  });

  it("keeps the original order between equal scores", () => {
    const sessions = ["alpha", "alpha"].map((name, index) => ({ name, index }));
    expect(filterByQuery(sessions, "al", (session) => session.name)).toEqual(sessions);
  });

  it("ranks a multi-word query by the total of its words", () => {
    const strongFirstWord = "ab xxcd";
    const strongLastWord = "xaxb cd";
    expect(filterByQuery([strongLastWord, strongFirstWord], "ab cd", (label) => label)).toEqual([
      strongFirstWord,
      strongLastWord,
    ]);
  });

  it("returns nothing when no item matches", () => {
    expect(filterByQuery(labels, "qqq", (label) => label)).toEqual([]);
  });
});

describe("filterByFields", () => {
  const rows = [
    { label: "Ouvrir", detail: "Passerelle Telegram" },
    { label: "Autre", detail: "rien" },
  ];

  it("matches the query against any of the fields", () => {
    expect(filterByFields(rows, "tele", (row) => [row.label, row.detail])).toEqual([rows[0]]);
  });

  it("matches a field only inside its own text", () => {
    expect(filterByFields(rows, "ouvr rien", (row) => [row.label, row.detail])).toEqual([]);
  });

  it("does not let one query word span two fields", () => {
    const row = { label: "Ouvrir", detail: "Passerelle" };
    expect(filterByFields([row], "ouvr passe", (item) => [item.label, item.detail])).toEqual([]);
  });

  it("ranks an item by its best field, not its weakest one", () => {
    const weakLabel = { label: "xa b", detail: "" };
    const strongDetail = { label: "xab", detail: "ab" };
    expect(
      filterByFields([weakLabel, strongDetail], "ab", (item) => [item.label, item.detail]),
    ).toEqual([strongDetail, weakLabel]);
  });
});
