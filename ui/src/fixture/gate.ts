import type * as Mode from "./mode";

export function fixtureRequested(): boolean {
  return (
    import.meta.env.MODE === "fidelity" &&
    new URLSearchParams(globalThis.location?.search ?? "").has("fixture")
  );
}

export async function loadFixture(): Promise<typeof Mode | null> {
  if (import.meta.env.MODE !== "fidelity") {
    return null;
  }
  return import("./mode");
}
