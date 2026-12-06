import { describe, expect, it } from "vitest";
import { queuedTexts, settleQueued } from "./queue";

const pending = [
  { session: "legacy", text: "un" },
  { session: "scout", text: "deux" },
  { session: "legacy", text: "un" },
];

describe("queuedTexts", () => {
  it("lists the messages still waiting for one session, in order", () => {
    expect(queuedTexts(pending, "legacy")).toEqual(["un", "un"]);
  });

  it("lists nothing for a session with no waiting message", () => {
    expect(queuedTexts(pending, "context")).toEqual([]);
  });
});

describe("settleQueued", () => {
  it("removes only the first waiting message with that text", () => {
    expect(settleQueued(pending, "legacy", "un")).toEqual([
      { session: "scout", text: "deux" },
      { session: "legacy", text: "un" },
    ]);
  });

  it("leaves another session's message with the same text in place", () => {
    expect(settleQueued([{ session: "scout", text: "un" }], "legacy", "un")).toEqual([
      { session: "scout", text: "un" },
    ]);
  });

  it("returns the same list when nothing matches", () => {
    expect(settleQueued(pending, "legacy", "absent")).toBe(pending);
  });
});
