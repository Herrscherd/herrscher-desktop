import { describe, expect, it } from "vitest";
import type { AgentValues } from "./agentFields";
import { ProfileDraft } from "./profileDraft.svelte";

const saved: AgentValues = {
  name: "rin",
  description: "",
  color: "",
  avatar: "",
  avatarFrame: null,
  visibility: "",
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

const edited = { reply: "channels", color: "#fca5a5" };

describe("ProfileDraft", () => {
  it("garde le brouillon quand l'agent affiché ne change pas", () => {
    const draft = new ProfileDraft();
    draft.follow("rin");
    draft.change(edited);

    draft.follow("rin");

    expect(draft.valuesOr(saved)).toEqual({ ...saved, ...edited });
  });

  it("garde le brouillon donné à l'ouverture pour le premier agent affiché", () => {
    const draft = new ProfileDraft(edited);

    draft.follow("rin");

    expect(draft.valuesOr(saved)).toEqual({ ...saved, ...edited });
  });

  it("réinitialise le brouillon quand l'agent affiché change", () => {
    const draft = new ProfileDraft(edited);
    draft.follow("rin");

    draft.follow("bob");

    expect(draft.valuesOr(saved)).toEqual(saved);
  });

  it("suit une valeur enregistrée ailleurs pour les champs non modifiés", () => {
    const draft = new ProfileDraft();
    draft.follow("rin");
    draft.change({ color: "#fca5a5" });

    expect(draft.valuesOr({ ...saved, reply: "never" })).toEqual({
      ...saved,
      reply: "never",
      color: "#fca5a5",
    });
  });

  it("revient aux valeurs sauvegardées quand le brouillon est effacé", () => {
    const draft = new ProfileDraft();
    draft.follow("rin");
    draft.change(edited);

    draft.clear();

    expect(draft.valuesOr(saved)).toEqual(saved);
  });
});
