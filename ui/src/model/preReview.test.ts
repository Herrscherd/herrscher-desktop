import { describe, expect, it } from "vitest";
import { translator } from "../i18n";
import { axesText, lineNotesOf, preReviewOf } from "./preReview";

describe("preReviewOf", () => {
  it("reads the axes and the local check", () => {
    expect(
      preReviewOf({
        axes: [{ axis: "bugs", blocking: 2 }],
        check: { command: "scripts/check.sh", state: "failed" },
      }),
    ).toEqual({
      axes: [{ axis: "bugs", blocking: 2 }],
      check: { command: "scripts/check.sh", state: "failed" },
    });
  });

  it("drops an axis it does not know or whose blocking count is not served", () => {
    const read = preReviewOf({
      axes: [{ axis: "style", blocking: 0 }, { axis: "docs" }, { axis: "ci", blocking: 0 }],
    });
    expect(read?.axes).toEqual([{ axis: "ci", blocking: 0 }]);
  });

  it("does not show a check whose state it does not know", () => {
    const check = { command: "scripts/check.sh", state: "skipped" };
    expect(preReviewOf({ axes: [{ axis: "ci", blocking: 0 }], check })?.check).toBeNull();
  });

  it.each([undefined, null, {}, { axes: [] }])("shows nothing for %j", (served) => {
    expect(preReviewOf(served)).toBeNull();
  });
});

describe("lineNotesOf", () => {
  const note = {
    path: "a.go",
    line: 47,
    agent: "Claude",
    body: "lu",
    createdAt: "2026-12-13T09:00:00Z",
  };

  it("reads a note, and one without a line as a note on the file", () => {
    expect(lineNotesOf([note, { ...note, line: 0 }])).toEqual([note, { ...note, line: null }]);
  });

  it("drops a note without a file, an author or a text", () => {
    expect(
      lineNotesOf([
        { ...note, path: "" },
        { ...note, agent: "" },
        { ...note, body: "" },
      ]),
    ).toEqual([]);
  });

  it("reads no note when the daemon serves none", () => {
    expect(lineNotesOf(undefined)).toEqual([]);
  });
});

describe("axesText", () => {
  const t = translator("fr");

  it.each([
    [[0, 0], "2 axes, aucun bloquant"],
    [[0, 1], "2 axes, 1 bloquant"],
    [[2, 1], "2 axes, 3 bloquants"],
    [[2], "1 axe, 2 bloquants"],
  ])("sums the blocking remarks %j as %s", (counts, words) => {
    const axes = counts.map((blocking) => ({ axis: "bugs" as const, blocking }));
    expect(axesText(axes, t)).toBe(words);
  });
});
