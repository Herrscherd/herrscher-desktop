import { describe, expect, it } from "vitest";
import { parseProjectList, projectMarkOf, projectMonogram } from "./projects";

describe("parseProjectList", () => {
  it("reads each project with its abbreviation and repositories", () => {
    expect(
      parseProjectList(
        '[{"name":"alpha","abbrev":"AL","repos":["/r/a","/r/b"]},{"name":"beta","repos":[]}]',
      ),
    ).toEqual([
      { name: "alpha", abbrev: "AL", repos: ["/r/a", "/r/b"] },
      { name: "beta", abbrev: "", repos: [] },
    ]);
  });

  it("keeps an empty list as an empty list", () => {
    expect(parseProjectList("[]")).toEqual([]);
  });

  it("drops a row without a name and a row that is not an object", () => {
    expect(parseProjectList('[{"repos":[]},"x",{"name":"gamma"}]')).toEqual([
      { name: "gamma", abbrev: "", repos: [] },
    ]);
  });

  it("drops null, list and number entries before reading names", () => {
    expect(parseProjectList('[null,[],1,{"name":"gamma"}]')).toEqual([
      { name: "gamma", abbrev: "", repos: [] },
    ]);
  });

  it("refuses an answer that is not a list", () => {
    expect(parseProjectList('{"name":"alpha"}')).toBeNull();
    expect(parseProjectList("pas du json")).toBeNull();
  });
});

describe("projectMonogram", () => {
  it("shows the abbreviation when the project has one", () => {
    expect(projectMonogram({ name: "herrscher", abbrev: "HR" })).toBe("HR");
  });

  it("falls back to the word initials when there is no abbreviation", () => {
    expect(projectMonogram({ name: "neublox-desk", abbrev: "" })).toBe("ND");
  });
});

describe("projectMarkOf", () => {
  const listed = [{ name: "herrscher", abbrev: "HR" }];

  it("returns the listed mark of a known project", () => {
    expect(projectMarkOf("herrscher", listed)).toEqual({ name: "herrscher", abbrev: "HR" });
  });

  it("returns a mark without abbreviation for a project the list does not know", () => {
    expect(projectMarkOf("vogt", listed)).toEqual({ name: "vogt", abbrev: "" });
  });
});
