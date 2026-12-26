import { render } from "svelte/server";
import { describe, expect, it } from "vitest";
import ReviewDecisionHarness from "../../test/ReviewDecision.harness.svelte";
import { type Language, translator } from "../i18n";
import type { ReviewedHead } from "../model/pr";

const decisions = ["review.requestChanges", "review.approve"] as const;

function decisionButtons(language: Language, head: ReviewedHead): string[] {
  const { body } = render(ReviewDecisionHarness, { props: { language, head } });
  const buttons = body.match(/<button.*?<\/button>/gs) ?? [];
  return decisions.map(
    (key) => buttons.find((button) => button.includes(translator(language)(key))) ?? "",
  );
}

describe.each(["fr", "en"] as const)("ReviewDecision (%s)", (language) => {
  it("laisse décider quand le diff affiché est celui de la pull request", () => {
    for (const button of decisionButtons(language, { kind: "shown", sha: "43501bf" })) {
      expect(button).toMatch(/^<button(?![^>]* (?:disabled|aria-disabled))/);
    }
  });

  it.each(["headMoved", "headUnknown"] as const)("verrouille avec son motif (%s)", (lock) => {
    const reason = translator(language)(`review.head.${lock}`);
    for (const button of decisionButtons(language, { kind: "locked", lock })) {
      expect(button).toMatch(/^<button[^>]* aria-disabled="true"/);
      expect(button).toContain(`title="${reason}"`);
    }
  });
});
