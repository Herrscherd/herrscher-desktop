import { describe, expect, it, vi } from "vitest";
import { ScreenActions } from "./screenActions.svelte";

describe("ScreenActions", () => {
  it("lance l'action proposée par l'écran et ignore celle qu'il ne propose pas", () => {
    const actions = new ScreenActions();
    const expand = vi.fn();
    actions.offer({ reviewExpand: expand });
    actions.run("reviewDiscard");
    expect(expand).not.toHaveBeenCalled();
    actions.run("reviewExpand");
    expect(expand).toHaveBeenCalledOnce();
  });

  it("garde l'offre la plus récente quand l'écran précédent retire la sienne", () => {
    const actions = new ScreenActions();
    const withdraw = actions.offer({ reviewExpand: () => {} });
    actions.offer({ reviewLayout: () => {} });
    withdraw();
    expect(actions.offered).toEqual(["reviewLayout"]);
  });

  it("ne propose plus rien une fois l'offre retirée", () => {
    const actions = new ScreenActions();
    actions.offer({ reviewExpand: () => {} })();
    expect(actions.offered).toEqual([]);
  });
});
