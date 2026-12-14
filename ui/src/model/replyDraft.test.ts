import { describe, expect, it } from "vitest";
import { ReplyDraft } from "./replyDraft.svelte";

describe("ReplyDraft", () => {
  it("garde le brouillon quand l'agent affiché ne change pas", () => {
    const draft = new ReplyDraft();
    draft.follow("rin");
    draft.set("channels");

    draft.follow("rin");

    expect(draft.valueOr("mention")).toBe("channels");
  });

  it("réinitialise le brouillon quand l'agent affiché change", () => {
    const draft = new ReplyDraft();
    draft.follow("rin");
    draft.set("channels");

    draft.follow("bob");

    expect(draft.valueOr("mention")).toBe("mention");
  });

  it("revient à la valeur sauvegardée quand le brouillon est effacé", () => {
    const draft = new ReplyDraft();
    draft.follow("rin");
    draft.set("never");

    draft.set(null);

    expect(draft.valueOr("mention")).toBe("mention");
  });
});
