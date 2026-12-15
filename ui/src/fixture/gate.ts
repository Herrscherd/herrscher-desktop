import type * as Mode from "./mode";

export function fixtureRequested(): boolean {
  return (
    import.meta.env.MODE === "fidelity" &&
    new URLSearchParams(globalThis.location?.search ?? "").has("fixture")
  );
}

export async function loadFixture(): Promise<typeof Mode | null> {
  return import.meta.env.MODE === "fidelity" ? import("./mode") : null;
}
