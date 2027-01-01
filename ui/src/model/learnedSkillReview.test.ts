import { describe, expect, it } from "vitest";
import { translator } from "../i18n";
import { commandLine } from "../verbs/call";
import { parseSkillText, proposalText, skillVerdictCall } from "./learnedSkillReview";
import type { SkillOption } from "./skills";

const t = translator("fr");

function proposal(description: string, sessions: number | null): SkillOption {
  return { description, sessions } as SkillOption;
}

describe("proposalText", () => {
  it("says in how many sessions the skill was seen, only when the daemon says it", () => {
    expect(proposalText(proposal("Poser le tag", 3), t)).toBe("Poser le tag, vue dans 3 sessions");
    expect(proposalText(proposal("", 1), t)).toBe("vue dans 1 session");
    expect(proposalText(proposal("Poser le tag", null), t)).toBe("Poser le tag");
  });
});

describe("parseSkillText", () => {
  it("keeps an empty text apart from an unreadable answer", () => {
    expect(parseSkillText('{"body":""}')).toBe("");
    expect(parseSkillText("{}")).toBeNull();
  });
});

describe("skillVerdictCall", () => {
  it("never activates a skill the person refused", () => {
    expect(commandLine(skillVerdictCall("tag", "approve"))).toContain("skill approve --name=tag");
    expect(commandLine(skillVerdictCall("tag", "refuse"))).toContain("skill reject --name=tag");
  });
});
