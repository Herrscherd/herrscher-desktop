import { describe, expect, it } from "vitest";
import {
  activateId,
  type ListboxKeyPress,
  type ListboxOptionState,
  listboxKeyAction,
  moveActive,
  moveEnabledActive,
  type ReviewKeyContext,
  resolveActiveId,
  reviewKeyAction,
  stepActiveId,
} from "./listbox";

function options(
  entries: [id: string, disabled?: boolean, selected?: boolean][],
): ListboxOptionState[] {
  return entries.map(([id, disabled = false, selected = false]) => ({ id, disabled, selected }));
}

function press(key: string, overrides: Partial<ListboxKeyPress> = {}): ListboxKeyPress {
  return { key, isComposing: false, inField: false, modified: false, launch: false, ...overrides };
}

describe("listboxKeyAction", () => {
  it("moves down on ArrowDown and up on ArrowUp", () => {
    expect(listboxKeyAction(press("ArrowDown"))).toBe(1);
    expect(listboxKeyAction(press("ArrowUp"))).toBe(-1);
  });

  it("jumps to the first option on Home and to the last on End", () => {
    expect(listboxKeyAction(press("Home"))).toBe("first");
    expect(listboxKeyAction(press("End"))).toBe("last");
  });

  it("chooses the active option on Enter", () => {
    expect(listboxKeyAction(press("Enter"))).toBe("choose");
  });

  it("ignores Enter while an IME composition is open", () => {
    expect(listboxKeyAction(press("Enter", { isComposing: true }))).toBeNull();
  });

  it("moves down on j and up on k outside a text field", () => {
    expect(listboxKeyAction(press("j"))).toBe(1);
    expect(listboxKeyAction(press("k"))).toBe(-1);
  });

  it("ignores j and k while the focus is in a text field", () => {
    expect(listboxKeyAction(press("j", { inField: true }))).toBeNull();
    expect(listboxKeyAction(press("k", { inField: true }))).toBeNull();
  });

  it("ignores Home and End while the focus is in a text field", () => {
    expect(listboxKeyAction(press("Home", { inField: true }))).toBeNull();
    expect(listboxKeyAction(press("End", { inField: true }))).toBeNull();
  });

  it("keeps the arrows and Enter working while the focus is in a text field", () => {
    expect(listboxKeyAction(press("ArrowDown", { inField: true }))).toBe(1);
    expect(listboxKeyAction(press("ArrowUp", { inField: true }))).toBe(-1);
    expect(listboxKeyAction(press("Enter", { inField: true }))).toBe("choose");
  });

  it("ignores j and k with a modifier held", () => {
    expect(listboxKeyAction(press("j", { modified: true }))).toBeNull();
    expect(listboxKeyAction(press("k", { modified: true }))).toBeNull();
  });

  it("ignores j and k while an IME composition is open", () => {
    expect(listboxKeyAction(press("j", { isComposing: true }))).toBeNull();
  });

  it("ignores every other key", () => {
    expect(listboxKeyAction(press("a"))).toBeNull();
    expect(listboxKeyAction(press("Tab"))).toBeNull();
    expect(listboxKeyAction(press("constructor"))).toBeNull();
    expect(listboxKeyAction(press("J"))).toBeNull();
  });
});

describe("reviewKeyAction", () => {
  const context: ReviewKeyContext = {
    count: 3,
    dialogOpen: false,
    canOpenPullRequest: true,
    canComment: true,
  };

  it("moves to the next file on j and to the previous one on k", () => {
    expect(reviewKeyAction(press("j"), context)).toBe(1);
    expect(reviewKeyAction(press("k"), context)).toBe(-1);
  });

  it("leaves the arrows, Home, End and Enter to the diff and the page", () => {
    expect(reviewKeyAction(press("ArrowDown"), context)).toBeNull();
    expect(reviewKeyAction(press("ArrowUp"), context)).toBeNull();
    expect(reviewKeyAction(press("Home"), context)).toBeNull();
    expect(reviewKeyAction(press("End"), context)).toBeNull();
    expect(reviewKeyAction(press("Enter"), context)).toBeNull();
  });

  it("opens the pull request dialog on the launch key outside a text field", () => {
    expect(reviewKeyAction(press("Enter", { launch: true, modified: true }), context)).toBe(
      "launch",
    );
  });

  it("refuses the launch key while the focus is in a text field", () => {
    expect(
      reviewKeyAction(press("Enter", { launch: true, modified: true, inField: true }), context),
    ).toBeNull();
  });

  it("refuses the launch key while a dialog is already open", () => {
    expect(
      reviewKeyAction(press("Enter", { launch: true, modified: true }), {
        ...context,
        dialogOpen: true,
      }),
    ).toBeNull();
  });

  it("refuses the launch key when no branch or a pull request already exists", () => {
    expect(
      reviewKeyAction(press("Enter", { launch: true, modified: true }), {
        ...context,
        canOpenPullRequest: false,
      }),
    ).toBeNull();
  });

  it("refuses the launch key during an IME composition", () => {
    expect(
      reviewKeyAction(press("Enter", { launch: true, modified: true, isComposing: true }), context),
    ).toBeNull();
  });

  it("launches even when the file list is empty", () => {
    expect(
      reviewKeyAction(press("Enter", { launch: true, modified: true }), { ...context, count: 0 }),
    ).toBe("launch");
  });

  it("ignores j and k while the focus is in a text field", () => {
    expect(reviewKeyAction(press("j", { inField: true }), context)).toBeNull();
    expect(reviewKeyAction(press("k", { inField: true }), context)).toBeNull();
  });

  it("comments the shown file on c", () => {
    expect(reviewKeyAction(press("c"), context)).toBe("comment");
  });

  it.each([
    ["in a text field", press("c", { inField: true }), context],
    ["with a modifier held", press("c", { modified: true }), context],
    ["while a dialog is open", press("c"), { ...context, dialogOpen: true }],
    ["when the diff has no line to comment", press("c"), { ...context, canComment: false }],
  ])("ignores c %s", (_label, pressed, shown) => {
    expect(reviewKeyAction(pressed, shown)).toBeNull();
  });

  it("ignores j and k with a modifier held", () => {
    expect(reviewKeyAction(press("j", { modified: true }), context)).toBeNull();
    expect(reviewKeyAction(press("k", { modified: true }), context)).toBeNull();
  });

  it("ignores j and k while an IME composition is open", () => {
    expect(reviewKeyAction(press("j", { isComposing: true }), context)).toBeNull();
  });

  it("ignores j and k while a dialog is open over the review", () => {
    expect(reviewKeyAction(press("j"), { ...context, dialogOpen: true })).toBeNull();
  });

  it("ignores j and k when the file list is empty", () => {
    expect(reviewKeyAction(press("j"), { ...context, count: 0 })).toBeNull();
    expect(reviewKeyAction(press("k"), { ...context, count: 0 })).toBeNull();
  });

  it("ignores every other key", () => {
    expect(reviewKeyAction(press("a"), context)).toBeNull();
    expect(reviewKeyAction(press("J"), context)).toBeNull();
  });
});

describe("moveActive", () => {
  it("moves through every slot of a list of the given size", () => {
    expect(moveActive(3, 0, 1)).toBe(1);
    expect(moveActive(3, 2, -1)).toBe(1);
  });

  it("starts on the first slot going down and on the last going up when none is active", () => {
    expect(moveActive(3, -1, 1)).toBe(0);
    expect(moveActive(3, -1, -1)).toBe(2);
  });

  it("jumps to the first and last slot", () => {
    expect(moveActive(4, 2, "first")).toBe(0);
    expect(moveActive(4, 1, "last")).toBe(3);
  });

  it("stops at the ends without wrapping", () => {
    expect(moveActive(3, 2, 1, false)).toBe(2);
    expect(moveActive(3, 0, -1, false)).toBe(0);
  });

  it("has no slot in an empty list", () => {
    expect(moveActive(0, -1, 1)).toBe(-1);
    expect(moveActive(0, -1, "first")).toBe(-1);
    expect(moveActive(0, -1, "last")).toBe(-1);
  });
});

describe("moveEnabledActive", () => {
  it("skips disabled options going down and going up", () => {
    const enabled = [true, false, false, true];
    expect(moveEnabledActive(enabled, 0, 1)).toBe(3);
    expect(moveEnabledActive(enabled, 3, -1)).toBe(0);
  });

  it("wraps past disabled options at the ends of the list", () => {
    const enabled = [true, false, true, false];
    expect(moveEnabledActive(enabled, 2, 1)).toBe(0);
    expect(moveEnabledActive(enabled, 0, -1)).toBe(2);
  });

  it("starts on the first enabled option going down and on the last going up when none is active", () => {
    const enabled = [false, true, false, true];
    expect(moveEnabledActive(enabled, -1, 1)).toBe(1);
    expect(moveEnabledActive(enabled, -1, -1)).toBe(3);
  });

  it("starts from the first option going down when none is active, even if it is enabled", () => {
    expect(moveEnabledActive([true, false, true], -1, 1)).toBe(0);
  });

  it("starts from the last option going up when none is active, even if it is enabled", () => {
    expect(moveEnabledActive([true, false, true], -1, -1)).toBe(2);
  });

  it("jumps to the first and last enabled options", () => {
    const enabled = [false, true, true, false];
    expect(moveEnabledActive(enabled, 2, "first")).toBe(1);
    expect(moveEnabledActive(enabled, 1, "last")).toBe(2);
  });

  it("keeps the only enabled option active", () => {
    expect(moveEnabledActive([false, true, false], 1, 1)).toBe(1);
  });

  it("has no option to move to when every option is disabled or the list is empty", () => {
    expect(moveEnabledActive([false, false], 0, 1)).toBe(-1);
    expect(moveEnabledActive([], -1, "first")).toBe(-1);
    expect(moveEnabledActive([], -1, 1)).toBe(-1);
  });
});

describe("moveEnabledActive without wrapping", () => {
  it("stops on the last enabled option going down instead of wrapping", () => {
    expect(moveEnabledActive([true, true, true], 2, 1, false)).toBe(2);
  });

  it("stops on the first enabled option going up instead of wrapping", () => {
    expect(moveEnabledActive([true, true, true], 0, -1, false)).toBe(0);
  });

  it("moves inside the list when the next option is in range", () => {
    expect(moveEnabledActive([true, false, true], 0, 1, false)).toBe(2);
    expect(moveEnabledActive([true, false, true], 2, -1, false)).toBe(0);
  });

  it("starts from the first enabled option going down and the last going up when none is active", () => {
    expect(moveEnabledActive([false, true, true], -1, 1, false)).toBe(1);
    expect(moveEnabledActive([true, true, false], -1, -1, false)).toBe(1);
  });

  it("keeps the active option when nothing lies beyond it", () => {
    expect(moveEnabledActive([true, false], 0, 1, false)).toBe(0);
  });

  it("has no option when the list is empty or the active one is disabled with nothing beyond", () => {
    expect(moveEnabledActive([], -1, 1, false)).toBe(-1);
    expect(moveEnabledActive([true, false], 1, 1, false)).toBe(-1);
  });

  it("jumps to the ends regardless of wrapping", () => {
    expect(moveEnabledActive([false, true, true], 2, "first", false)).toBe(1);
    expect(moveEnabledActive([true, true, false], 0, "last", false)).toBe(1);
  });
});

describe("activateId", () => {
  const list = options([["a"], ["b", true], ["c"]]);

  it("activates an enabled option", () => {
    expect(activateId(list, "a", "c")).toBe("c");
  });

  it("keeps the active option when the target is disabled", () => {
    expect(activateId(list, "a", "b")).toBe("a");
  });

  it("keeps the active option when the target is unknown", () => {
    expect(activateId(list, "a", "z")).toBe("a");
  });
});

describe("stepActiveId", () => {
  const list = options([["a"], ["b", true], ["c"]]);

  it("moves to the next enabled option", () => {
    expect(stepActiveId(list, "a", 1)).toBe("c");
  });

  it("moves back to the previous enabled option", () => {
    expect(stepActiveId(list, "c", -1)).toBe("a");
  });

  it("starts from the first option when nothing is active", () => {
    expect(stepActiveId(list, undefined, 1)).toBe("a");
  });

  it("returns undefined when no option can be reached", () => {
    expect(stepActiveId(options([["a", true]]), undefined, "last")).toBeUndefined();
    expect(stepActiveId([], undefined, 1)).toBeUndefined();
  });
});

describe("resolveActiveId", () => {
  it("keeps the active option while it is still enabled", () => {
    expect(resolveActiveId(options([["a"], ["b"]]), "b", "first")).toBe("b");
  });

  it("moves to the first enabled option when the active one disappeared", () => {
    expect(resolveActiveId(options([["a", true], ["b"], ["c"]]), "gone", "none")).toBe("b");
  });

  it("moves to the first enabled option when the active one is now disabled", () => {
    expect(resolveActiveId(options([["a"], ["b", true]]), "b", "selected")).toBe("a");
  });

  it("highlights nothing when the start is none", () => {
    expect(resolveActiveId(options([["a"], ["b"]]), undefined, "none")).toBeUndefined();
  });

  it("highlights the first enabled option when the start is first", () => {
    expect(resolveActiveId(options([["a", true], ["b"]]), undefined, "first")).toBe("b");
  });

  it("highlights the selected option when the start is selected", () => {
    expect(resolveActiveId(options([["a"], ["b", false, true]]), undefined, "selected")).toBe("b");
  });

  it("highlights the next enabled option when the selected one is disabled", () => {
    expect(resolveActiveId(options([["a"], ["b", true, true], ["c"]]), undefined, "selected")).toBe(
      "c",
    );
  });

  it("falls back to the first enabled option when nothing is selected", () => {
    expect(resolveActiveId(options([["a", true], ["b"]]), undefined, "selected")).toBe("b");
  });

  it("has no active option in an empty list", () => {
    expect(resolveActiveId([], undefined, "first")).toBeUndefined();
    expect(resolveActiveId([], "gone", "first")).toBeUndefined();
  });
});
