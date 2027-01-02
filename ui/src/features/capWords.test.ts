import { describe, expect, it } from "vitest";
import { translator } from "../i18n";
import { stoppedSentence } from "./capWords";

describe("stoppedSentence", () => {
  const t = translator("fr");

  it("names the last step and the worktree when both are known", () => {
    expect(stoppedSentence({ step: 11, inWorktree: true }, t)).toBe(
      "Le tour s’est arrêté proprement après l’étape 11, rien n’est perdu : le worktree et le fil sont intacts.",
    );
  });

  it("promises only the thread to a session without a worktree", () => {
    expect(stoppedSentence({ step: 11, inWorktree: false }, t)).not.toContain("worktree");
    expect(stoppedSentence({ step: 0, inWorktree: false }, t)).not.toContain("worktree");
  });

  it("names no step when none was seen", () => {
    expect(stoppedSentence({ step: 0, inWorktree: true }, t)).not.toContain("étape");
  });
});
