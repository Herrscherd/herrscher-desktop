import { describe, expect, it } from "vitest";
import {
  parseHostPlacement,
  projectHostRules,
  projectsWithoutHost,
  sharedFullPolicy,
} from "./hostPlacement";
import { type HostRow, localHost } from "./hosts";

const vogt = { name: "vogt", abbrev: "VG", repos: [], hosts: ["build1"] };
const herrscher = { name: "herrscher", abbrev: "HR", repos: [] };
const emptied = { name: "neublox", abbrev: "NB", repos: [], hosts: [] };

function remote(name: string, whenFull: HostRow["whenFull"]): HostRow {
  return { ...localHost(), name, local: false, whenFull };
}

describe("parseHostPlacement", () => {
  it("leaves an unknown move policy unset instead of picking one", () => {
    expect(parseHostPlacement('{"defaulthost":"build1","move":"always"}')).toEqual({
      defaultHost: "build1",
      move: null,
    });
  });

  it("refuses what is not an object", () => {
    expect(parseHostPlacement("[]")).toBeNull();
  });
});

describe("the host a project imposes", () => {
  const projects = [vogt, herrscher, emptied];

  it("splits the projects between those with a rule and those still free", () => {
    expect(projectHostRules(projects)).toEqual([{ project: vogt, host: "build1" }]);
    expect(projectsWithoutHost(projects)).toEqual([herrscher, emptied]);
  });
});

describe("sharedFullPolicy", () => {
  it("is the one every remote host applies", () => {
    expect(sharedFullPolicy([remote("a", "wait"), remote("b", "wait")])).toBe("wait");
  });

  it("is none when the hosts disagree", () => {
    expect(sharedFullPolicy([remote("a", "wait"), remote("b", "refuse")])).toBeNull();
  });
});
