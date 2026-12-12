import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const sourceRoot = join(import.meta.dirname, "..");

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      return sourceFiles(path);
    }
    return /\.(ts|svelte)$/.test(entry.name) && !/\.test\.ts$/.test(entry.name) ? [path] : [];
  });
}

const pluginKind = String.raw`\b(?:bundle|plugin|owner|contribution|manifest)\.kind\b`;
const literal = String.raw`["'\x60]`;
const literalKindBranch = new RegExp(
  String.raw`${pluginKind}\s*(?:===|!==|==|!=)\s*${literal}|${literal}\s*(?:===|!==|==|!=)\s*${pluginKind}`,
);
const literalKindSwitch = new RegExp(
  String.raw`switch\s*\(\s*${pluginKind}\s*\)\s*\{[\s\S]*?case\s+${literal}`,
);

function branchesOnLiteralKind(source: string): boolean {
  return literalKindBranch.test(source) || literalKindSwitch.test(source);
}

describe("the interface names no plugin", () => {
  const files = sourceFiles(sourceRoot);

  it("has source files to check", () => {
    expect(files.length).toBeGreaterThan(0);
  });

  it.each(files.map((file) => [relative(sourceRoot, file), file]))(
    "%s does not branch on a literal plugin kind",
    (_, file) => {
      expect(branchesOnLiteralKind(readFileSync(file, "utf8"))).toBe(false);
    },
  );

  it("sees a comparison of a plugin kind with a literal when there is one", () => {
    expect(branchesOnLiteralKind('if (bundle.kind === "terminal") {}')).toBe(true);
    expect(branchesOnLiteralKind('if ("terminal" !== plugin.kind) {}')).toBe(true);
    expect(branchesOnLiteralKind("switch (owner.kind) { case 'drive': break; }")).toBe(true);
  });

  it("lets a comparison with a variable, or an event kind, pass", () => {
    expect(branchesOnLiteralKind("if (bundle.kind === expected) {}")).toBe(false);
    expect(branchesOnLiteralKind('if (reply.kind === "refused") {}')).toBe(false);
  });
});
