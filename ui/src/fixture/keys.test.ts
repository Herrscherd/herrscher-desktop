import { afterEach, describe, expect, it, vi } from "vitest";
import { declaredVerbs, type VerbShape } from "../verbs/declare";
import { canonicalKey, replyFor } from "./keys";
import { fixtureCommand } from "./mode";
import { fixtureScreens } from "./screens";

import.meta.glob(
  ["../verbs/families.ts", "../model/*.ts", "!../**/*.test.ts", "!../**/*.typecheck.ts"],
  { eager: true },
);

const fixtureReplies = Object.values(fixtureScreens).flatMap((screen) =>
  Object.keys(screen.replies),
);

function verbOf(tokens: readonly string[]): VerbShape | undefined {
  const flags = flagNamesOf(tokens);
  const candidates = declaredVerbs()
    .filter((verb) => verb.kind === "read")
    .filter((verb) => verb.path.every((segment, index) => tokens[index] === segment))
    .filter((verb) =>
      Object.entries(verb.params).every(([name, param]) => !param.required || flags.includes(name)),
    )
    .sort((left, right) => right.path.length - left.path.length);
  const samePath = candidates.filter((verb) => verb.path.length === candidates[0]?.path.length);
  return (
    samePath.find((verb) => flags.every((flag) => Object.hasOwn(verb.params, flag))) ?? samePath[0]
  );
}

function flagNamesOf(tokens: readonly string[]): string[] {
  return tokens
    .filter((token) => token.startsWith("--") && token !== "--json")
    .map((token) => token.slice(2).split("=")[0] ?? "");
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("clés de fixture indépendantes de l'ordre des drapeaux", () => {
  it("répond au résumé de `session changes` quel que soit l'ordre des drapeaux", () => {
    vi.stubEnv("MODE", "fidelity");
    const screens = Object.keys(fixtureScreens);
    const screenName = screens.find((name) =>
      Object.keys(fixtureScreens[name]?.replies ?? {}).some(
        (key) => key.startsWith("session changes ") && key.endsWith("--summary"),
      ),
    );
    const summaryKey = Object.keys(fixtureScreens[screenName ?? ""]?.replies ?? {}).find((key) =>
      key.endsWith("--summary"),
    );
    vi.stubGlobal("location", { search: `?fixture=${screenName}` });
    const emitted = (summaryKey ?? "").split(" ").filter((token) => token !== "--json");
    expect(fixtureCommand([...emitted, "--json"])).toMatchObject({ reply: { kind: "done" } });
  });

  it("retrouve la même réponse pour deux ordres de drapeaux", () => {
    const replies = { "session changes --name=a --json --summary": "résumé" };
    expect(replyFor(replies, ["session", "changes", "--name=a", "--summary", "--json"])).toBe(
      "résumé",
    );
    expect(canonicalKey("session changes --name=a --summary --json")).toBe(
      canonicalKey("session changes --name=a --json --summary"),
    );
  });

  it("ne confond pas une valeur séparée avec un drapeau", () => {
    expect(canonicalKey("usage --range 24h --json")).not.toBe(
      canonicalKey("usage --range 7d --json"),
    );
  });

  it("n'expose aucune clé de verbe déclaré sous une forme que la couche n'émet pas", () => {
    const declaredKeys = fixtureReplies.filter((key) => verbOf(key.split(" ")) !== undefined);
    expect(declaredKeys.length).toBeGreaterThan(0);
    for (const key of declaredKeys) {
      const tokens = key.split(" ");
      const verb = verbOf(tokens);
      if (verb === undefined || verb.open) {
        continue;
      }
      const declared = Object.keys(verb.params);
      for (const flag of flagNamesOf(tokens)) {
        expect(declared, `${key}: drapeau --${flag} non déclaré`).toContain(flag);
      }
      expect(tokens.includes("--json"), `${key}: --json`).toBe(verb.json);
    }
  });
});
