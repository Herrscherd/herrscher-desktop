import { describe, expect, it, vi } from "vitest";
import { firstConnected, focusOnOpen } from "./focusReturn";

describe("firstConnected", () => {
  it("returns the first candidate still in the document", () => {
    const attached = { isConnected: true };
    expect(firstConnected([{ isConnected: false }, attached])).toBe(attached);
  });

  it("skips missing candidates", () => {
    const attached = { isConnected: true };
    expect(firstConnected([null, undefined, attached])).toBe(attached);
  });

  it("prefers the earlier candidate when several are still attached", () => {
    const first = { isConnected: true };
    expect(firstConnected([first, { isConnected: true }])).toBe(first);
  });

  it("returns nothing when no candidate is still in the document", () => {
    expect(firstConnected([{ isConnected: false }, null])).toBeUndefined();
  });
});

interface Probe {
  focus: () => void;
  field: boolean;
}

function probe(field: boolean): Probe {
  return { focus: vi.fn(), field };
}

describe("focusOnOpen", () => {
  it("focuses the first field before any other focusable element", () => {
    const button = probe(false);
    const field = probe(true);
    const panel = probe(false);
    focusOnOpen(panel, [button, field, probe(true)], (target) => target.field);
    expect(field.focus).toHaveBeenCalledOnce();
    expect(button.focus).not.toHaveBeenCalled();
    expect(panel.focus).not.toHaveBeenCalled();
  });

  it("falls back to the first focusable element when there is no field", () => {
    const first = probe(false);
    focusOnOpen(probe(false), [first, probe(false)], (target) => target.field);
    expect(first.focus).toHaveBeenCalledOnce();
  });

  it("falls back to the panel when nothing inside it can take focus", () => {
    const panel = probe(false);
    focusOnOpen(panel, [], (target) => target.field);
    expect(panel.focus).toHaveBeenCalledOnce();
  });
});
