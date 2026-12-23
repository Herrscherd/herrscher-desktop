import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const modelDirectory = fileURLToPath(new URL("../model", import.meta.url));
const exceptions: readonly string[] = ["workspace.svelte.ts"];
const argvLiteral = /["'`]--[a-z]/;
const directCall = /\brunCommand\s*\(/;

function productionModules(): string[] {
  return readdirSync(modelDirectory)
    .filter((name) => name.endsWith(".ts") && !name.endsWith(".test.ts"))
    .filter((name) => !exceptions.includes(name));
}

function offendersIn(name: string): string[] {
  const lines = readFileSync(`${modelDirectory}/${name}`, "utf8").split("\n");
  return lines
    .map((line, index) => ({ line, number: index + 1 }))
    .filter(({ line }) => argvLiteral.test(line) || directCall.test(line))
    .map(({ number }) => `${name}:${number}`);
}

describe("model architecture", () => {
  it("scans the model folder", () => {
    expect(productionModules().length).toBeGreaterThan(10);
  });

  it("keeps argv literals and direct runCommand calls out of the model", () => {
    const offenders = productionModules().flatMap(offendersIn);
    expect(offenders).toEqual([]);
  });

  it("only exempts the workspace store, and only while it still exists", () => {
    const names = readdirSync(modelDirectory);
    for (const exception of exceptions) {
      expect(names).toContain(exception);
    }
    expect(exceptions.every((exception) => exception === "workspace.svelte.ts")).toBe(true);
  });
});
