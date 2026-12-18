import { getContext } from "svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fixtureOverlay } from "./fixtureOverlay";

vi.mock("svelte", () => ({
  getContext: vi.fn(),
  setContext: vi.fn(),
}));

describe("fixtureOverlay", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.mocked(getContext).mockReset();
  });

  it.each(["production", "development", "test"])(
    "returns null outside the fidelity mode (%s)",
    (mode) => {
      vi.stubEnv("MODE", mode);
      vi.mocked(getContext).mockReturnValue({ newSession: true });
      expect(fixtureOverlay()).toBeNull();
    },
  );

  it("returns the overlay of the context in the fidelity mode", () => {
    vi.stubEnv("MODE", "fidelity");
    vi.mocked(getContext).mockReturnValue({ newSession: true, agent: "claude" });
    expect(fixtureOverlay()).toEqual({ newSession: true, agent: "claude" });
  });
});
