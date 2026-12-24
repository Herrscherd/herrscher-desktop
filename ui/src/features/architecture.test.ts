import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const featuresDirectory = fileURLToPath(new URL(".", import.meta.url));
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
  it("keeps applyLatest and latestRequests out of every view", () => {
    expect(featureViews().filter(usesOldReadPattern)).toEqual([]);
  });
});
