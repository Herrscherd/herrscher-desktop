import { describe, expect, it } from "vitest";
import type { Reading } from "./listing";
import { weightsByAgent } from "./mcpWeights";

const failure = { code: "daemon_unreachable" as const, detail: "" };

describe("weightsByAgent", () => {
  it("keeps the other agents fresh when the chosen agent fails", async () => {
    const reads: Record<string, Reading<string[]>> = {
      alpha: { ok: true, value: ["a"] },
      beta: { ok: false, failure },
      gamma: { ok: true, value: ["g"] },
    };
    const result = await weightsByAgent(
      ["alpha", "beta", "gamma"],
      async (name) => reads[name] as Reading<string[]>,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    expect(result.value.get("alpha")).toEqual({ ok: true, value: ["a"] });
    expect(result.value.get("gamma")).toEqual({ ok: true, value: ["g"] });
    expect(result.value.get("beta")).toEqual({ ok: false, failure });
  });
});
