import { describe, expect, it } from "vitest";
import type { AgentValues } from "./agentFields";
import { ProfileDraft } from "./profileDraft.svelte";

const saved: AgentValues = {
  name: "rin",
  description: "",
  color: "",
  avatar: "",
  language: "",
  tags: "",
  model: "",
  host: "",
  account: "",
  accountFallback: "inherit",
  fallbackModel: "",
  sessionCost: "",
  isDefault: false,
  reply: "mention",
};

const edited: AgentValues = { ...saved, reply: "channels", color: "#fca5a5" };

describe("ProfileDraft", () => {
  it("garde le brouillon quand l'agent affiché ne change pas", () => {
    const draft = new ProfileDraft();
    draft.follow("rin");
    draft.set(edited);

    draft.follow("rin");

    expect(draft.valuesOr(saved)).toEqual(edited);
  });

  it("réinitialise le brouillon quand l'agent affiché change", () => {
    const draft = new ProfileDraft();
    draft.follow("rin");
    draft.set(edited);

    draft.follow("bob");

    expect(draft.valuesOr(saved)).toEqual(saved);
  });

  it("revient aux valeurs sauvegardées quand le brouillon est effacé", () => {
    const draft = new ProfileDraft();
    draft.follow("rin");
    draft.set(edited);

    draft.set(null);

    expect(draft.valuesOr(saved)).toEqual(saved);
  });
});
