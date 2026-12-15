import { type FixtureScreen, fixtureScreens } from "./screens";

export function fixtureOf(search: string): FixtureScreen | null {
  const name = new URLSearchParams(search).get("fixture");
  if (name === null || !Object.hasOwn(fixtureScreens, name)) {
    return null;
  }
  return fixtureScreens[name] ?? null;
}

export function currentFixture(): FixtureScreen | null {
  if (import.meta.env.MODE !== "fidelity") {
    return null;
  }
  return fixtureOf(globalThis.location?.search ?? "");
}
