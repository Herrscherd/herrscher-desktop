import { render } from "svelte/server";
import { describe, expect, it } from "vitest";
import AgentImageCardHarness from "../../test/AgentImageCard.harness.svelte";
import { type Language, translator } from "../i18n";

function chooseButton(language: Language, online: boolean): string {
  const { body } = render(AgentImageCardHarness, { props: { language, online } });
  const label = translator(language)("agents.image.choose");
  return body.match(/<button.*?<\/button>/gs)?.find((button) => button.includes(label)) ?? "";
}

describe.each(["fr", "en"] as const)("AgentImageCard (%s)", (language) => {
  it("offers to choose a file in the upload tab", () => {
    expect(chooseButton(language, true)).toMatch(/^<button(?![^>]* disabled)/);
  });

  it("offers no file while the daemon is away", () => {
    expect(chooseButton(language, false)).toMatch(/^<button[^>]* disabled/);
  });
});
