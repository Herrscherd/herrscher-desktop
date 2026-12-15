import { describe, expect, it, vi } from "vitest";
import { ignoreConsumed } from "./consumedKeys";

function keyEvent(consume: boolean): Event {
  const event = new Event("keydown", { cancelable: true });
  if (consume) {
    event.preventDefault();
  }
  return event;
}

describe("ignoreConsumed", () => {
  it("runs the handler for a key nobody consumed", () => {
    const handler = vi.fn();
    const event = keyEvent(false);

    ignoreConsumed(handler)(event);

    expect(handler).toHaveBeenCalledOnce();
    expect(handler).toHaveBeenCalledWith(event);
  });

  it("skips an event whose default was already prevented", () => {
    const handler = vi.fn();

    ignoreConsumed(handler)(keyEvent(true));

    expect(handler).not.toHaveBeenCalled();
  });
});
