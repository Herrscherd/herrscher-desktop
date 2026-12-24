import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const featuresDirectory = fileURLToPath(new URL(".", import.meta.url));
const retiringViews: readonly string[] = [
  "FleetView.svelte",
  "PluginSettingsForm.svelte",
  "ReviewView.svelte",
  "SessionGitBlock.svelte",
];
const oldReadPattern = /\b(applyLatest|latestRequests)\b/;

function featureViews(): string[] {
  return readdirSync(featuresDirectory, { encoding: "utf8" }).filter(
    (name) => /\.(svelte|ts)$/.test(name) && !name.endsWith(".test.ts"),
  );
}

function usesOldReadPattern(name: string): boolean {
  return oldReadPattern.test(readFileSync(`${featuresDirectory}${name}`, "utf8"));
}

describe("features architecture", () => {
  const users = featureViews().filter(usesOldReadPattern);

  it("keeps applyLatest and latestRequests out of every view except the ones waiting to be retired", () => {
    expect(users.filter((name) => !retiringViews.includes(name))).toEqual([]);
  });

  it("fails once a view listed as waiting to be retired no longer uses the old pattern", () => {
    expect(retiringViews.filter((name) => !users.includes(name))).toEqual([]);
  });
});
