import { describe, expect, it } from "vitest";
import { translator } from "../i18n";
import type { ForgeIssue, ForgePull } from "./forge";
import {
  belongsToSession,
  closeMention,
  mentionDraftAt,
  mentionMatches,
  mentionNote,
  mentionPlaces,
  mentionReferences,
  mentionStanding,
  mentionToken,
  numberParts,
  otherPlace,
  placeAfter,
  replaceDraft,
} from "./mention";
import type { Session } from "./sessions";

const projects = [
  { name: "vogt", abbrev: "VG", repos: ["Studio/vogt", "Studio/vogt-docs"] },
  { name: "neublox", abbrev: "NB", repos: [] },
  { name: "herrscher", abbrev: "HR", repos: ["Herrscherd/herrscher"] },
];
const places = mentionPlaces(projects, "herrscher");
const t = translator("fr");
const now = Date.parse("2026-12-16T14:00:00Z");
const hour = 3_600_000;

function pull(number: number, fields: Partial<ForgePull> = {}): ForgePull {
  return { number, title: `PR ${number}`, head: `feat/${number}`, author: "", ...fields };
}

function issue(number: number, fields: Partial<ForgeIssue> = {}): ForgeIssue {
  return { number, title: `Issue ${number}`, branch: "", tasks: null, ...fields };
}

function draftIn(marked: string) {
  const caret = marked.indexOf("|");
  return mentionDraftAt(marked.replace("|", ""), caret, places, "herrscher");
}

describe("mentionPlaces", () => {
  it("puts the session's project first and names each repository of a project with several", () => {
    expect(places.map(({ name, project }) => [name, project])).toEqual([
      ["herrscher", "herrscher"],
      ["vogt", "vogt"],
      ["vogt-docs", "vogt"],
      ["neublox", "neublox"],
    ]);
  });
});

describe("mentionDraftAt", () => {
  it("reads the token before the caret, up to its end after the caret", () => {
    expect(draftIn("Et la PR #2|86 ?")).toMatchObject({ start: 9, end: 13, query: "2" });
    expect(draftIn("#|")).toMatchObject({ start: 0, end: 1, query: "" });
  });

  it("reads the project or the repository written before the sign", () => {
    expect(draftIn("voir neublox#1|")?.place.project).toBe("neublox");
    expect(draftIn("voir Studio/vogt-docs#|")?.place.name).toBe("vogt-docs");
  });

  it.each(["# Titre|", "C#|", "https://a.b/c#1|", "##2|", "#28 |"])("ignores %s", (text) => {
    expect(draftIn(text)).toBeNull();
  });
});

describe("mentionReferences", () => {
  it("finds whole numbers of known places only", () => {
    const found = mentionReferences("#97, neublox#12, autre#3, #4a", places, "herrscher");
    expect(found.map(({ start, end, place, number }) => [start, end, place.name, number])).toEqual([
      [0, 3, "herrscher", 97],
      [5, 15, "neublox", 12],
    ]);
  });
});

describe("mentionMatches", () => {
  const items = {
    pulls: [pull(128), pull(286), pull(284)],
    issues: [issue(30, { title: "Budget de Jetons" }), issue(283)],
  };
  const numbers = (query: string) => mentionMatches(items, query).map(({ item }) => item.number);

  it("keeps the numbers holding the digits, those that start with them first", () => {
    expect(numbers("28")).toEqual([286, 284, 128, 283]);
  });

  it("searches the titles for anything else", () => {
    expect(numbers("jetons")).toEqual([30]);
  });

  it("offers at most five of each kind", () => {
    const many = Array.from({ length: 9 }, (_, index) => pull(index + 1));
    expect(mentionMatches({ pulls: many, issues: [] }, "")).toHaveLength(5);
  });
});

it("splits a number around the typed digits", () => {
  expect(numberParts(128, "28")).toEqual({ before: "1", match: "28", after: "" });
  expect(numberParts(128, "bud")).toEqual({ before: "128", match: "", after: "" });
});

describe("writing a mention", () => {
  it("names the place only outside the session's project or in a project of several repositories", () => {
    const written = places.map((place) => mentionToken(place, 12, "herrscher"));
    expect(written).toEqual(["#12", "vogt#12", "vogt-docs#12", "neublox#12"]);
  });

  it("replaces the whole token and leaves the caret after one space", () => {
    const draft = draftIn("voir #2|8 vite");
    expect(draft && closeMention(replaceDraft("voir #28 vite", draft, "#286"))).toEqual({
      text: "voir #286 vite",
      caret: 10,
    });
    expect(closeMention({ text: "#286", caret: 4 })).toEqual({ text: "#286 ", caret: 5 });
  });

  it("goes round the places and shows one from elsewhere as example", () => {
    const [own, , , last] = places;
    expect(last && placeAfter(places, last)).toBe(own);
    expect(otherPlace(places, "herrscher")?.name).toBe("vogt");
    expect(otherPlace(places.slice(0, 1), "herrscher")).toBeNull();
  });
});

describe("a row of the menu", () => {
  const session = {
    project: "herrscher",
    branch: "feat/286",
    pullRequest: { number: 286 },
    issue: { number: 276 },
  } as Session;
  const [own, , , neublox] = places;

  it("belongs to the session through its number and its branch, in its own project", () => {
    const belongs = (item: ForgePull, place = own) =>
      place !== undefined && belongsToSession({ kind: "pull", item }, place, session);
    expect(belongs(pull(286))).toBe(true);
    expect(belongs(pull(286, { head: "autre" }))).toBe(false);
    expect(belongs(pull(286), neublox)).toBe(false);
  });

  it("says the closest link first, then the progress, then the age", () => {
    const item = issue(1, {
      assignedToYou: true,
      tasks: { done: 3, total: 5 },
      updatedAt: now - 24 * hour,
    });
    const note = (fields: Partial<ForgeIssue>, isOwn = false) =>
      mentionNote({ kind: "issue", item: { ...item, ...fields } }, isOwn, now, t);
    expect(note({}, true)).toBe("cette session");
    expect(note({})).toBe("Toi");
    expect(note({ assignedToYou: undefined })).toBe("3 / 5");
    expect(note({ assignedToYou: undefined, tasks: null })).toBe("hier");
    expect(note({ assignedToYou: undefined, tasks: null, updatedAt: undefined })).toBeNull();
  });

  it("stands as merged or closed even when it was a draft", () => {
    const standing = (fields: Partial<ForgePull>) =>
      mentionStanding({ kind: "pull", item: pull(1, { draft: true, ...fields }) });
    expect(standing({})).toBe("draft");
    expect(standing({ state: "merged" })).toBe("merged");
    expect(standing({ state: "closed", draft: undefined })).toBe("closed");
    expect(standing({ draft: undefined })).toBe("open");
  });
});
