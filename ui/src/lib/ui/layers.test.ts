import { describe, expect, it, vi } from "vitest";
import { createLayerStack, type LayerEntry } from "./layers";

function element(id: string): HTMLElement {
  return { id } as unknown as HTMLElement;
}

function stackWith(focused: HTMLElement | null = null) {
  const restored: LayerEntry[] = [];
  const focus = { current: focused };
  const stack = createLayerStack({
    focused: () => focus.current,
    restore: (entry) => restored.push(entry),
  });
  return { stack, restored, focus };
}

describe("layer stack", () => {
  it("puts the most recently pushed layer on top", () => {
    const { stack } = stackWith();
    const bottom = stack.push({});
    const top = stack.push({});
    expect(stack.isTop(top)).toBe(true);
    expect(stack.isTop(bottom)).toBe(false);
  });

  it("reveals the layer below when the top one is released", () => {
    const { stack } = stackWith();
    const bottom = stack.push({});
    const top = stack.push({});
    stack.release(top);
    expect(stack.isTop(bottom)).toBe(true);
  });

  it("keeps the top layer when a lower one is released", () => {
    const { stack } = stackWith();
    const bottom = stack.push({});
    const top = stack.push({});
    stack.release(bottom);
    expect(stack.isTop(top)).toBe(true);
    expect(stack.isTop(bottom)).toBe(false);
  });

  it("treats a released layer as never on top, even when released twice", () => {
    const { stack } = stackWith();
    const only = stack.push({});
    stack.release(only);
    stack.release(only);
    expect(stack.isTop(only)).toBe(false);
    expect(stack.isEmpty()).toBe(true);
  });

  it("is empty only when every layer has been released", () => {
    const { stack } = stackWith();
    expect(stack.isEmpty()).toBe(true);
    const first = stack.push({});
    const second = stack.push({});
    expect(stack.isEmpty()).toBe(false);
    stack.release(first);
    expect(stack.isEmpty()).toBe(false);
    stack.release(second);
    expect(stack.isEmpty()).toBe(true);
  });

  it("has no top layer when nothing is open", () => {
    const { stack } = stackWith();
    expect(stack.isTop(Symbol("stranger"))).toBe(false);
  });

  it("keeps separate stacks independent", () => {
    const first = stackWith().stack;
    const second = stackWith().stack;
    const token = first.push({});
    expect(second.isEmpty()).toBe(true);
    expect(second.isTop(token)).toBe(false);
  });

  it("restores the trigger captured at push when the top layer is released", () => {
    const trigger = element("rail-native.settings");
    const { stack, restored } = stackWith(trigger);
    const token = stack.push({});
    stack.release(token);
    expect(restored).toHaveLength(1);
    expect(restored[0]?.returnTo).toBe(trigger);
  });

  it("hands focus back to the trigger exactly once when Escape closes a picker layer", () => {
    const trigger = element("agent-trigger");
    const { stack, restored } = stackWith(trigger);
    let open = true;
    const token = stack.push({
      dismiss: () => {
        open = false;
        stack.release(token);
        return true;
      },
    });
    expect(stack.dismissTop({ key: "Escape" } as KeyboardEvent)).toBe(true);
    expect(open).toBe(false);
    expect(stack.isEmpty()).toBe(true);
    expect(restored).toHaveLength(1);
    expect(restored[0]?.returnTo).toBe(trigger);
  });

  it("hands the fallback of a released layer to the restore", () => {
    const fallback = () => element("active-page");
    const { stack, restored } = stackWith(element("trigger"));
    const token = stack.push({ fallback });
    stack.release(token);
    expect(restored[0]?.fallback).toBe(fallback);
  });

  it("does not restore focus when a lower layer is released under a top one", () => {
    const { stack, restored } = stackWith(element("trigger"));
    const bottom = stack.push({});
    stack.push({});
    stack.release(bottom);
    expect(restored).toHaveLength(0);
  });

  it("dismisses only the top layer", () => {
    const { stack } = stackWith();
    const lower = vi.fn(() => true);
    const upper = vi.fn(() => true);
    stack.push({ dismiss: lower });
    stack.push({ dismiss: upper });
    const event = { key: "Escape" } as KeyboardEvent;
    expect(stack.dismissTop(event)).toBe(true);
    expect(upper).toHaveBeenCalledWith(event);
    expect(lower).not.toHaveBeenCalled();
  });

  it("reports nothing dismissed when the top layer declines or none exists", () => {
    const { stack } = stackWith();
    const event = { key: "Escape" } as KeyboardEvent;
    expect(stack.dismissTop(event)).toBe(false);
    stack.push({ dismiss: () => false });
    expect(stack.dismissTop(event)).toBe(false);
  });
});
