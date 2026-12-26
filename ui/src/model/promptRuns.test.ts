import { expect, it } from "vitest";
import type { ForgeIssue } from "./forge";
import { promptRuns } from "./promptRuns";

const issues: ForgeIssue[] = [{ number: 277, title: "État", branch: "", tasks: null }];

it("sets apart the issues the project really has and the paths", () => {
  expect(promptRuns("Supprime, voir #277 @core/state/ et #12", issues)).toEqual([
    { kind: "text", text: "Supprime, voir " },
    { kind: "issue", text: "#277" },
    { kind: "text", text: " " },
    { kind: "path", text: "@core/state/" },
    { kind: "text", text: " et #12" },
  ]);
});

it("keeps every character of the prompt, so the drawn text overlays the typed one", () => {
  const prompt = "a#277 #277, #2771\n(#277) @x. fin\n";
  expect(
    promptRuns(prompt, issues)
      .map(({ text }) => text)
      .join(""),
  ).toBe(prompt);
});
