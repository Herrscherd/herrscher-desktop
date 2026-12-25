import { describe, expect, it } from "vitest";
import { readPointer, resolveParams, resolveValue, type Scope, scopeOf } from "./blockRefs";

const row = { name: "alpha", size: 4, tags: ["x", "y"], nested: { "a/b": 1, "c~d": 2 } };

const inRow: Scope = { view: { id: "42" }, row, object: undefined };
const inObject: Scope = { view: {}, row: undefined, object: { owner: "alice" } };

describe("resolveValue", () => {
  it("keeps a literal as it is", () => {
    expect(resolveValue("plain text", inRow)).toBe("plain text");
    expect(resolveValue("https://example.com", scopeOf({}))).toBe("https://example.com");
  });

  it("reads a view param of the route", () => {
    expect(resolveValue("$view.id", scopeOf({ id: "42" }))).toBe("42");
  });

  it("gives no value for a view param the route does not carry", () => {
    expect(resolveValue("$view.missing", scopeOf({ id: "42" }))).toBeUndefined();
  });

  it("reads a field of the row under a list, table or timeline", () => {
    expect(resolveValue("$row/name", inRow)).toBe("alpha");
    expect(resolveValue("$row/tags/1", inRow)).toBe("y");
  });

  it("gives no value for a row reference outside a collection", () => {
    expect(resolveValue("$row/name", scopeOf({}))).toBeUndefined();
  });

  it("reads a field of the object of a panel", () => {
    expect(resolveValue("$object/owner", inObject)).toBe("alice");
  });

  it("gives no value for an object reference outside a panel", () => {
    expect(resolveValue("$object/owner", inRow)).toBeUndefined();
  });

  it("gives no value for a row reference that does not resolve", () => {
    expect(resolveValue("$row/absent/deeper", inRow)).toBeUndefined();
  });
});

describe("readPointer", () => {
  it("returns the whole value for an empty pointer", () => {
    expect(readPointer(row, "")).toBe(row);
  });

  it("refuses a pointer that does not start with a slash", () => {
    expect(readPointer(row, "name")).toBeUndefined();
  });

  it("unescapes a slash written ~1 and a tilde written ~0", () => {
    expect(readPointer(row, "/nested/a~1b")).toBe(1);
    expect(readPointer(row, "/nested/c~0d")).toBe(2);
  });

  it("refuses an array index that is out of range, signed, or padded", () => {
    expect(readPointer(row, "/tags/2")).toBeUndefined();
    expect(readPointer(row, "/tags/-")).toBeUndefined();
    expect(readPointer(row, "/tags/01")).toBeUndefined();
  });

  it("does not follow a key that the object does not own", () => {
    expect(readPointer(row, "/constructor")).toBeUndefined();
  });
});

describe("resolveParams", () => {
  it("keeps the strings and the finite numbers, and drops what has no value", () => {
    expect(
      resolveParams(
        { id: "$view.id", size: "$row/size", tags: "$row/tags", owner: "$object/owner" },
        inRow,
      ),
    ).toEqual({ id: "42", size: "4" });
  });
});
