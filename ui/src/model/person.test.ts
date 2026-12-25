import { describe, expect, it } from "vitest";
import { parsePerson } from "./person";

const local = { name: "Akaya", person: "local", personName: "local", role: "owner" };

describe("parsePerson", () => {
  it("prefers the chosen name over the git one", () => {
    expect(parsePerson(JSON.stringify({ ...local, personName: "Shan" }))?.name).toBe("Shan");
  });

  it("falls back on the git name while the person keeps its identifier as name", () => {
    expect(parsePerson(JSON.stringify(local))?.name).toBe("Akaya");
  });

  it("has no name when the daemon knows none", () => {
    expect(parsePerson(JSON.stringify({ role: "owner" }))).toEqual({ name: null, role: "owner" });
  });

  it("reads the role and leaves an empty one unknown", () => {
    expect(parsePerson(JSON.stringify(local))?.role).toBe("owner");
    expect(parsePerson(JSON.stringify({ role: "" }))?.role).toBeNull();
  });

  it("refuses an unreadable reply", () => {
    expect(parsePerson("not json")).toBeNull();
  });
});
