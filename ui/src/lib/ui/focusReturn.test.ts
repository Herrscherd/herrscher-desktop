import { describe, expect, it, vi } from "vitest";
import { firstConnected, focusOnOpen, returnCandidates } from "./focusReturn";

function element(id: string): HTMLElement {
  return { id, isConnected: true } as unknown as HTMLElement;
}

function detached(id: string): HTMLElement {
  return { id, isConnected: false } as unknown as HTMLElement;
}

function lookupWith(
  mounted: HTMLElement[] = [],
  railItem: HTMLElement | null = null,
): Parameters<typeof returnCandidates>[1] {
  return {
    byId: (id) => mounted.find((candidate) => candidate.id === id) ?? null,
    activeRailItem: () => railItem,
  };
}

describe("returnCandidates", () => {
  it("offers the captured trigger first", () => {
    const trigger = element("agent-trigger");
    const [first] = returnCandidates({ returnTo: trigger, fallback: undefined }, lookupWith());
    expect(first).toBe(trigger);
  });

  it("finds a trigger that was re-mounted under the same id", () => {
    const remounted = element("rail-native.settings");
    const candidates = returnCandidates(
      { returnTo: detached("rail-native.settings"), fallback: undefined },
      lookupWith([remounted]),
    );
    expect(firstConnected(candidates)).toBe(remounted);
  });

  it("offers the layer's own fallback before the active rail item", () => {
    const own = element("own");
    const rail = element("rail");
    const candidates = returnCandidates(
      { returnTo: null, fallback: () => own },
      lookupWith([], rail),
    );
    expect(candidates.indexOf(own)).toBeLessThan(candidates.indexOf(rail));
  });

  it("offers the active rail item when the trigger is gone and the layer has no fallback", () => {
    const rail = element("rail");
    const candidates = returnCandidates(
      { returnTo: detached("palette-field"), fallback: undefined },
      lookupWith([], rail),
    );
    expect(firstConnected(candidates)).toBe(rail);
  });
});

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
