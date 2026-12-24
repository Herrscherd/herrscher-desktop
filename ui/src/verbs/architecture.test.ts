import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const sourceDirectory = fileURLToPath(new URL("..", import.meta.url));
const excludedPrefixes: readonly string[] = ["verbs/", "fixture/"];
const excludedFiles: readonly string[] = ["daemon.ts"];
const sourceFile = /\.(ts|svelte)$/;
const testFile = /\.test\.ts$/;
const argvLiteral = /\[[^\]]*["'`]--[a-z]|["'`]--[a-z][a-z_-]*=/;
const directCall = /\brunCommand\b/;
const argvBuilder = /\b(argvOf|pluginArgv|commandArgv)\b/;

function consumerModules(): string[] {
  return readdirSync(sourceDirectory, { recursive: true, encoding: "utf8" })
    .filter((name) => sourceFile.test(name) && !testFile.test(name))
    .filter((name) => !excludedFiles.includes(name))
    .filter((name) => !excludedPrefixes.some((prefix) => name.startsWith(prefix)));
}

function offendersIn(name: string): string[] {
  const lines = readFileSync(`${sourceDirectory}/${name}`, "utf8").split("\n");
  return lines
    .map((line, index) => ({ line, number: index + 1 }))
    .filter(({ line }) => argvLiteral.test(line) || directCall.test(line) || argvBuilder.test(line))
    .map(({ number }) => `${name}:${number}`);
}

describe("consumer architecture", () => {
  it("scans the consumers of the daemon outside the verb layer", () => {
    const modules = consumerModules();
    expect(modules.length).toBeGreaterThan(50);
    expect(modules.some((name) => name.startsWith("model/"))).toBe(true);
    expect(modules.some((name) => name.startsWith("features/"))).toBe(true);
  });

  it("keeps argv literals, runCommand and argv builders out of every consumer", () => {
    const offenders = consumerModules().flatMap(offendersIn);
    expect(offenders).toEqual([]);
  });
});
