import { afterEach, describe, expect, it, vi } from "vitest";
import { fixtureOverlay } from "./fixtureOverlay";

describe("fixtureOverlay", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each(["production", "development", "test"])(
    "returns null outside the fidelity mode (%s)",
    (mode) => {
      vi.stubEnv("MODE", mode);
      expect(fixtureOverlay()).toBeNull();
    },
  );
});
