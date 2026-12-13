import { describe, expect, it } from "vitest";
import { parseProjectList } from "./projects";

describe("parseProjectList", () => {
  it("reads each project with its repository count", () => {
    expect(
      parseProjectList('[{"name":"alpha","repos":["/r/a","/r/b"]},{"name":"beta","repos":[]}]'),
    ).toEqual([
      { name: "alpha", repos: 2 },
      { name: "beta", repos: 0 },
    ]);
  });

  it("keeps an empty list as an empty list", () => {
    expect(parseProjectList("[]")).toEqual([]);
  });

  it("drops a row without a name and a row that is not an object", () => {
    expect(parseProjectList('[{"repos":[]},"x",{"name":"gamma"}]')).toEqual([
      { name: "gamma", repos: 0 },
    ]);
  });

  it("drops null, list and number entries before reading names", () => {
    expect(parseProjectList('[null,[],1,{"name":"gamma"}]')).toEqual([{ name: "gamma", repos: 0 }]);
  });

  it("refuses an answer that is not a list", () => {
    expect(parseProjectList('{"name":"alpha"}')).toBeNull();
    expect(parseProjectList("pas du json")).toBeNull();
  });
});
