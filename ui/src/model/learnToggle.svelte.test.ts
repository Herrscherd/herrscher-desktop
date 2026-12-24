import { describe, expect, it } from "vitest";
import type { Failure } from "../daemon";
import { LearnToggle } from "./learnToggle.svelte";

const refusal: Failure = { code: "command_refused", detail: "le démon refuse l'écriture" };
const unreachable: Failure = { code: "daemon_unreachable", detail: "socket" };

function toggleWith(outcome: Failure | null) {
  let reloads = 0;
  const toggle = new LearnToggle(
    async () => outcome,
    async () => {
      reloads += 1;
    },
  );
  return { toggle, reloads: () => reloads };
}

describe("LearnToggle", () => {
  it.each([refusal, unreachable])(
    "keeps the failure of a write that did not land: %o",
    async (failure) => {
      const { toggle, reloads } = toggleWith(failure);
      await toggle.set(false);
      expect(toggle.failure).toEqual(failure);
      expect(reloads()).toBe(1);
    },
  );

  it("clears a failure once a write lands", async () => {
    const { toggle } = toggleWith(null);
    await toggle.set(true);
    expect(toggle.failure).toBeNull();
  });
});
