import type { CommandOutcome } from "../daemon";
import type { ZoomLevel } from "../model/zoom";
import { holdTimers, runClock, stopClock } from "./clock";
import { interleavedLines } from "./events";
import { fixtureRequested } from "./gate";
import { isListed, replyFor } from "./keys";
import { type FixtureOutage, type FixtureScreen, fixtureScreens } from "./screens";

export { stopClock } from "./clock";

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
  const fixture = currentFixture();
  if (fixture?.cuttable) {
    watchLink();
  }
  if (fixture?.outage !== undefined) {
    setTimeout(() => {
      linkCut = true;
    }, settledMs);
  }
  const turns = fixture?.events;
  return turns === undefined ? [] : interleavedLines(turns);
}

export function acceptZoom(level: ZoomLevel): Promise<boolean> {
  return Promise.resolve(level > 0);
}

export const releaseEvent = "fixture-release";
export const cutEvent = "fixture-cut";
export const restoreEvent = "fixture-restore";

const sessionList = "session list --json";
const settledMs = 1500;
const heldTimerMs = 1000;
const unreachable: CommandOutcome = {
  ok: false,
  failure: { code: "daemon_unreachable", detail: "connect ECONNREFUSED 127.0.0.1:7717" },
};

let linkCut = false;
let linkWatched = false;
let missedReadings = 0;

function watchLink() {
  if (linkWatched) {
    return;
  }
  linkWatched = true;
  globalThis.addEventListener(cutEvent, () => {
    runClock();
    linkCut = true;
  });
  globalThis.addEventListener(restoreEvent, () => {
    linkCut = false;
  });
}

function missedReading(outage: FixtureOutage | undefined) {
  missedReadings += 1;
  if (outage === undefined) {
    return;
  }
  stopClock(missedReadings === 1 ? outage.lostAtMs : outage.nowMs);
  if (missedReadings > 1) {
    holdTimers(heldTimerMs);
  }
}

let release: Promise<void> | undefined;
let isReleased = false;

function released(): Promise<void> {
  release ??= new Promise((resolve) => {
    globalThis.addEventListener(
      releaseEvent,
      () => {
        isReleased = true;
        resolve();
      },
      { once: true },
    );
  });
  return release;
}

function isHeld(argv: readonly string[]): boolean {
  const held = new URLSearchParams(globalThis.location?.search ?? "").get("held");
  return held?.split(",").includes(argv[0] ?? "") ?? false;
}

export function fixtureCommand(argv: string[]): CommandOutcome | Promise<CommandOutcome> | null {
  const fixture = currentFixture();
  if (fixture === null) {
    return null;
  }
  if (linkCut) {
    if (isListed([sessionList], argv)) {
      missedReading(fixture.outage);
    }
    return unreachable;
  }
  const outcome = fixtureOutcome(fixture, argv);
  return isHeld(argv) ? released().then(() => outcome) : outcome;
}

function repliesNow({ replies, repliesOnceReleased }: FixtureScreen): Record<string, string> {
  if (repliesOnceReleased === undefined) {
    return replies;
  }
  void released();
  return isReleased ? { ...replies, ...repliesOnceReleased } : replies;
}

function fixtureOutcome(
  fixture: FixtureScreen,
  argv: string[],
): CommandOutcome | Promise<CommandOutcome> {
  if (isListed(fixture.unanswered, argv)) {
    return new Promise(() => undefined);
  }
  const refused = isListed(fixture.refused, argv);
  const text = refused ? undefined : replyFor(repliesNow(fixture), argv);
  if (text === undefined) {
    const reason = `fixture: ${argv.join(" ")}`;
    if (!refused) {
      console.error(reason);
    }
    return { ok: true, reply: { kind: "refused", reason, notice: null } };
  }
  return { ok: true, reply: { kind: "done", text, notice: null, output: null } };
}
