import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const sourceDirectory = fileURLToPath(new URL("..", import.meta.url));
const excludedPrefixes: readonly string[] = ["verbs/", "fixture/"];
const excludedFiles: readonly string[] = ["daemon.ts", "bridge/commands.ts"];
const sourceFile = /\.(ts|svelte)$/;
const testFile = /\.test\.ts$/;
const cssCustomProperty = /css(?:Pixels|Color)\(\s*(["'])--[a-z][a-z0-9-]*\1\s*\)/g;
const dashPrefixLiteral = /["'`]--[a-zA-Z$]/;
const bareDashConcatenation = /["'`]--["'`]\s*\+|\+\s*["'`]--["'`]/;
const directCall = /\brunCommand(Failure)?\b/;
const daemonCommand = /\b(daemon_command|daemonCommand)\b/;
const argvBuilder = /\b(argvOf|pluginArgv|commandArgv)\b/;

function consumerModules(): string[] {
  return readdirSync(sourceDirectory, { recursive: true, encoding: "utf8" })
    .filter((name) => sourceFile.test(name) && !testFile.test(name))
    .filter((name) => !excludedFiles.includes(name))
    .filter((name) => !excludedPrefixes.some((prefix) => name.startsWith(prefix)));
}

function offenceOf(line: string): string | null {
  if (directCall.test(line)) {
    return "direct daemon call";
  }
  if (daemonCommand.test(line)) {
    return "direct tauri daemon call";
  }
  if (argvBuilder.test(line)) {
    return "argv builder";
  }
  const withoutCssProperties = line.replace(cssCustomProperty, "");
  if (
    dashPrefixLiteral.test(withoutCssProperties) ||
    bareDashConcatenation.test(withoutCssProperties)
  ) {
    return "literal beginning with --";
  }
  return null;
}

function offendersIn(name: string): string[] {
  const lines = readFileSync(`${sourceDirectory}/${name}`, "utf8").split("\n");
  return lines.flatMap((line, index) => {
    const offence = offenceOf(line);
    return offence === null ? [] : [`${name}:${index + 1} (${offence})`];
  });
}

const faultyLines: readonly string[] = [
  'const argv = ["session", "list", "--json"];',
  'const flag = "--name=refonte";',
  'const flag = "--" + "force";',
  'const flag = "--" + value;',
  'const flag = value + "--";',
  "const single = '--force';",
  "const flag = `--\u0024{name}`;",
  "const lift = cssPixels(`--popover-beside-lift`);",
  'const lift = cssPixels("--popover-beside-lift") + "--force";',
  'await invoke("daemon_command", { argv });',
  "await commands.daemonCommand(argv, lang);",
  "await runCommand(argv, language);",
  "await runCommandFailure(argv, language);",
  "const argv = argvOf(verb, input);",
  "const argv = pluginArgv(path, params, true);",
  "const argv = commandArgv(path, input, false);",
];

const allowedLines: readonly string[] = [
  'const lift = cssPixels("--popover-beside-lift");',
  'return cssColor("--swatch-ink");',
  'const dash = "--";',
  'const label = "session list";',
  "const hint = `\u0024{value} --`;",
  'const path = "/srv/x";',
  'throw new Error("a - b");',
];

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

  it.each(faultyLines)("flags %s", (line) => {
    expect(offenceOf(line)).not.toBeNull();
  });

  it.each(allowedLines)("lets %s through", (line) => {
    expect(offenceOf(line)).toBeNull();
  });
});
