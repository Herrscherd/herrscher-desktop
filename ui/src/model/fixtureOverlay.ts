import { getContext, setContext } from "svelte";

export interface FixtureOverlay {
  newSession?: boolean;
  branch?: boolean;
  follow?: boolean;
  surfaces?: boolean;
  agent?: string;
  nowMs?: number;
}

const overlayKey = Symbol();

export function provideFixtureOverlay(overlay: FixtureOverlay): void {
  setContext(overlayKey, overlay);
}

export function fixtureOverlay(): FixtureOverlay | null {
  if (import.meta.env.MODE !== "fidelity") {
    return null;
  }
  return getContext<FixtureOverlay | undefined>(overlayKey) ?? null;
}
