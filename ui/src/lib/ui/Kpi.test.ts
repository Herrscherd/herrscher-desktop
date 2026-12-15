import { render } from "svelte/server";
import { describe, expect, it } from "vitest";
import Kpi from "./Kpi.svelte";

describe("Kpi", () => {
  it("gives a hint its full text as a title, so a hint cut by an ellipsis can still be read", () => {
    const hint = "claude, Personnel, semaine";
    const { body } = render(Kpi, { props: { label: "Quota", value: "42 %", hint } });
    expect(body).toContain(`title="${hint}"`);
  });

  it("keeps a hint that wraps readable without a title", () => {
    const hint = "claude, Personnel, semaine";
    const { body } = render(Kpi, {
      props: { label: "Quota", value: "42 %", hint, wrapHint: true },
    });
    expect(body).toContain(hint);
    expect(body).not.toContain(`title="${hint}"`);
  });
});
