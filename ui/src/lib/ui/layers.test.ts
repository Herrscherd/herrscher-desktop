import { describe, expect, it } from "vitest";
import { createLayerStack } from "./layers";

describe("layer stack", () => {
  it("puts the most recently pushed layer on top", () => {
    const stack = createLayerStack();
    const bottom = stack.push();
    const top = stack.push();
    expect(stack.isTop(top)).toBe(true);
    expect(stack.isTop(bottom)).toBe(false);
  });

  it("reveals the layer below when the top one is released", () => {
    const stack = createLayerStack();
    const bottom = stack.push();
    const top = stack.push();
    stack.release(top);
    expect(stack.isTop(bottom)).toBe(true);
  });

  it("keeps the top layer when a lower one is released", () => {
    const stack = createLayerStack();
    const bottom = stack.push();
    const top = stack.push();
    stack.release(bottom);
    expect(stack.isTop(top)).toBe(true);
    expect(stack.isTop(bottom)).toBe(false);
  });

  it("treats a released layer as never on top, even when released twice", () => {
    const stack = createLayerStack();
    const only = stack.push();
    stack.release(only);
    stack.release(only);
    expect(stack.isTop(only)).toBe(false);
    expect(stack.isEmpty()).toBe(true);
  });

  it("is empty only when every layer has been released", () => {
    const stack = createLayerStack();
    expect(stack.isEmpty()).toBe(true);
    const first = stack.push();
    const second = stack.push();
    expect(stack.isEmpty()).toBe(false);
    stack.release(first);
    expect(stack.isEmpty()).toBe(false);
    stack.release(second);
    expect(stack.isEmpty()).toBe(true);
  });

  it("has no top layer when nothing is open", () => {
    const stack = createLayerStack();
    const stranger = Symbol("stranger");
    expect(stack.isTop(stranger)).toBe(false);
  });

  it("keeps separate stacks independent", () => {
    const first = createLayerStack();
    const second = createLayerStack();
    const token = first.push();
    expect(second.isEmpty()).toBe(true);
    expect(second.isTop(token)).toBe(false);
  });
});
