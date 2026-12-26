import { expect, it, vi } from "vitest";
import { DraftText } from "./draftText.svelte";

it("saves the trimmed text, then follows the stored value again", async () => {
  let stored = "a";
  const save = vi.fn(async (text: string) => {
    stored = text;
    return true;
  });
  const draft = new DraftText(() => stored, save);
  draft.text = " b ";
  await draft.commit();
  expect(save).toHaveBeenCalledExactlyOnceWith("b");
  stored = "c";
  expect(draft.text).toBe("c");
});

it("keeps the typed text when the daemon refuses it", async () => {
  const draft = new DraftText(
    () => "a",
    async () => false,
  );
  draft.text = "b..";
  await draft.commit();
  expect(draft.text).toBe("b..");
});

it("keeps what is typed while the save is on its way", async () => {
  let accept = (_kept: boolean) => {};
  const answer = new Promise<boolean>((resolve) => {
    accept = resolve;
  });
  const draft = new DraftText(
    () => "a",
    () => answer,
  );
  draft.text = "b";
  const committed = draft.commit();
  draft.text = "bc";
  accept(true);
  await committed;
  expect(draft.text).toBe("bc");
});

it("saves nothing when the text is back to the stored value", async () => {
  const save = vi.fn(async () => true);
  const draft = new DraftText(() => "a", save);
  draft.text = "a ";
  await draft.commit();
  expect(save).not.toHaveBeenCalled();
  expect(draft.text).toBe("a");
});
