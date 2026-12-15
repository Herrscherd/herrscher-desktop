import type * as Mode from "./mode";

function isFidelityBuild(): boolean {
  return import.meta.env.MODE === "fidelity";
}

export function fixtureRequested(): boolean {
  return isFidelityBuild() && new URLSearchParams(globalThis.location?.search ?? "").has("fixture");
}

export async function loadFixture(): Promise<typeof Mode | null> {
  if (!isFidelityBuild()) {
    return null;
  }
  return import("./mode");
}
