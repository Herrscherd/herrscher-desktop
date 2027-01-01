import { expect, it } from "vitest";
import { hostActions } from "./hostActions";
import { parseSessionCap } from "./hostSettings";
import { localHost } from "./hosts";

it.each([
  ["", "0"],
  [" 6 ", "6"],
  ["-1", null],
  ["2,5", null],
  ["six", null],
])("reads the session cap « %s »", (typed, cap) => {
  expect(parseSessionCap(typed)).toBe(cap);
});

it("offers on this machine nothing that needs a remote one", () => {
  expect(hostActions(localHost())).toEqual(["move"]);
});

it("offers to start only a host that can be started", () => {
  const remote = { ...localHost(), name: "runner-eu", local: false };
  expect(hostActions({ ...remote, startable: true })).toContain("start");
  expect(hostActions({ ...remote, startable: false })).not.toContain("start");
});
