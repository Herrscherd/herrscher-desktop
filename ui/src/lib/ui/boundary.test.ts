import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const sourceRoot = join(import.meta.dirname, "..", "..");
const libraryRoot = join(sourceRoot, "lib", "ui");

function svelteFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      return path === libraryRoot ? [] : svelteFiles(path);
    }
    return entry.name.endsWith(".svelte") ? [path] : [];
  });
}

function markupOf(source: string): string {
  return source.replace(/<script[\s\S]*?<\/script>/g, "");
}

function nativeTags(markup: string): string[] {
  return [...markup.matchAll(/<([a-z][a-z0-9-]*)[\s/>]/g)].map((match) => match[1] ?? "");
}

function rawColours(source: string): string[] {
  return [...source.matchAll(/#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(|\boklch\(/g)].map(
    (match) => match[0],
  );
}

describe("app code outside lib/ui", () => {
  const files = svelteFiles(sourceRoot);

  it("has screens to check", () => {
    expect(files.length).toBeGreaterThan(0);
  });

  it.each(files.map((file) => [relative(sourceRoot, file), file]))(
    "%s uses only library components",
    (_, file) => {
      const markup = markupOf(readFileSync(file, "utf8"));
      expect(nativeTags(markup)).toEqual([]);
    },
  );

  it.each(files.map((file) => [relative(sourceRoot, file), file]))(
    "%s uses no raw colour, only tokens or Hue",
    (_, file) => {
      expect(rawColours(readFileSync(file, "utf8"))).toEqual([]);
    },
  );

  it("finds a raw colour when there is one", () => {
    expect(rawColours('<span style="color: #fff; background: rgba(0, 0, 0, 0.5)"></span>')).toEqual(
      ["#fff", "rgba("],
    );
  });

  it("finds a native tag and a style block when they are there", () => {
    expect(
      nativeTags(
        markupOf('<script>let a = "<div>";</script><Stack><div></div><style></style></Stack>'),
      ),
    ).toEqual(["div", "style"]);
  });
});
