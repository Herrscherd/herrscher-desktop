import type * as Mode from "./mode";

const fidelityBuild = import.meta.env.MODE === "fidelity";

export function fixtureRequested(): boolean {
  return fidelityBuild && new URLSearchParams(globalThis.location?.search ?? "").has("fixture");
}

export async function loadFixture(): Promise<typeof Mode | null> {
  if (!fidelityBuild) {
    return null;
  }
  return import("./mode");
}
