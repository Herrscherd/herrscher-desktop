import type { CommandOutcome } from "../daemon";
import type { ZoomLevel } from "../model/zoom";
import { interleavedLines } from "./events";
import { fixtureRequested } from "./gate";
import { isUnanswered, replyFor } from "./keys";
import { type FixtureScreen, fixtureScreens } from "./screens";

export function fixtureOf(search: string): FixtureScreen | null {
  const name = new URLSearchParams(search).get("fixture");
  if (name === null || !Object.hasOwn(fixtureScreens, name)) {
    return null;
  }
  return fixtureScreens[name] ?? null;
}

export function currentFixture(): FixtureScreen | null {
  if (!fixtureRequested()) {
    return null;
  }
  return fixtureOf(globalThis.location?.search ?? "");
}

export function fixtureDelivery(): Array<[string, string]> {
  const turns = currentFixture()?.events;
  return turns === undefined ? [] : interleavedLines(turns);
}

export function acceptZoom(level: ZoomLevel): Promise<boolean> {
  return Promise.resolve(level > 0);
}

export function fixtureCommand(argv: string[]): CommandOutcome | Promise<CommandOutcome> | null {
  const fixture = currentFixture();
  if (fixture === null) {
    return null;
  }
  if (isUnanswered(fixture.unanswered, argv)) {
    return new Promise(() => undefined);
  }
  const text = replyFor(fixture.replies, argv);
  if (text === undefined) {
    return {
      ok: true,
      reply: { kind: "refused", reason: `fixture: ${argv.join(" ")}`, notice: null },
    };
  }
  return { ok: true, reply: { kind: "done", text, notice: null, output: null } };
}
