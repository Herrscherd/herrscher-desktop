import { expect, it } from "vitest";
import { attachmentsParam } from "./stagedCopies";

it("lists the paths for the daemon, and nothing at all without a file", () => {
  expect(attachmentsParam([])).toBeUndefined();
  expect(
    attachmentsParam([
      { name: "a.log", path: "/staged/a.log" },
      { name: "b.log", path: "/staged/b.log" },
    ]),
  ).toBe('["/staged/a.log","/staged/b.log"]');
});
