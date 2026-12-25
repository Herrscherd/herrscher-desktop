import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import "./catalog";
import { type AnyVerb, declaredVerbs } from "./declare";

const dispatchedOutsideGolden: readonly string[] = ["worktree remove", "host start"];

interface GoldenParams {
  required: string[];
  named: string[];
}

function goldenVerbs(): Map<string, GoldenParams> {
  const text = readFileSync(new URL("../../../schema/command_golden.txt", import.meta.url), "utf8");
  const verbs = new Map<string, GoldenParams>();
  for (const line of text.split("\n")) {
    const [kind, path, , , , params] = line.split("\t");
    if (kind !== "node" || path === undefined || params === undefined) {
      continue;
    }
    const entries = params
      .replace(/^params=/, "")
      .split(",")
      .filter((entry) => entry !== "");
    verbs.set(path, {
      required: entries.filter((entry) => entry.endsWith("*")).map((entry) => entry.slice(0, -1)),
      named: entries.map((entry) => entry.replace(/\*$/, "")),
    });
  }
  return verbs;
}

function declaredParams(verb: AnyVerb): { required: string[]; named: string[] } {
  const entries = Object.entries(verb.params);
  return {
    required: entries
      .filter(([, param]) => param.required)
      .map(([name]) => name)
      .sort(),
    named: entries.map(([name]) => name).sort(),
  };
}

describe("declared verbs against the daemon golden", () => {
  const golden = goldenVerbs();
  const verbs = declaredVerbs();

  it("declares at least one verb", () => {
    expect(verbs.length).toBeGreaterThan(0);
  });

  for (const verb of verbs) {
    const path = verb.path.join(" ");

    if (dispatchedOutsideGolden.includes(path)) {
      it(`${path} is absent from the daemon golden`, () => {
        expect(golden.has(path)).toBe(false);
      });
      continue;
    }

    it(`${path} exists in the daemon`, () => {
      expect(golden.has(path)).toBe(true);
    });

    it(`${path} declares only parameters the daemon knows`, () => {
      const known = golden.get(path)?.named ?? [];
      const unknown = declaredParams(verb).named.filter((name) => !known.includes(name));
      expect(unknown).toEqual([]);
    });

    it(`${path} requires exactly the parameters the daemon requires`, () => {
      const required = golden.get(path)?.required.slice().sort() ?? [];
      expect(declaredParams(verb).required).toEqual(required);
    });
  }
});
