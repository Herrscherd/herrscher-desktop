import { Channel } from "./bridge/channel";
import type {
  AvatarFileCode,
  Failure as BridgeFailure,
  FailureCode as BridgeFailureCode,
  CommandReply,
  TextExportCode,
} from "./bridge/commands";
import { commands, tauriEvents } from "./bridge/commands";
import { fixtureRequested, loadFixture } from "./fixture/gate";
import type { Language } from "./i18n";
import type { EventCursor } from "./protocol/types";

export type { CommandReply };

const bridgeFailureCodes: Record<BridgeFailureCode, true> = {
  proxy_missing: true,
  request_invalid: true,
  pipe_broken: true,
  daemon_unreachable: true,
  reply_unreadable: true,
  stream_ended: true,
  listener_gone: true,
  service_refused: true,
  service_silent: true,
  command_silent: true,
  protocol_unsupported: true,
};

type InterfaceFailureCode =
  | "command_refused"
  | "bridge_rejected"
  | "session_row_dropped"
  | AvatarFileCode
  | TextExportCode;

export type FailureCode = BridgeFailureCode | InterfaceFailureCode;

export type Failure = Omit<BridgeFailure, "code"> & { code: FailureCode };

export type FollowEnd = { kind: "stopped" } | ({ kind: "failed" } & Failure);

export type CommandOutcome = { ok: true; reply: CommandReply } | { ok: false; failure: Failure };

function isBridgeFailureCode(code: unknown): code is BridgeFailureCode {
  return typeof code === "string" && Object.hasOwn(bridgeFailureCodes, code);
}

function isBridgeFailure(error: unknown): error is BridgeFailure {
  if (typeof error !== "object" || error === null) {
    return false;
  }
  const { code, detail } = error as { code?: unknown; detail?: unknown };
  return isBridgeFailureCode(code) && typeof detail === "string";
}

function asFailure(error: unknown): Failure {
  if (isBridgeFailure(error)) {
    return error;
  }
  return { code: "bridge_rejected", detail: String(error) };
}

export async function runCommand(argv: string[], lang: Language): Promise<CommandOutcome> {
  const fixtureOutcome = (await loadFixture())?.fixtureCommand(argv) ?? null;
  if (fixtureOutcome !== null) {
    return fixtureOutcome;
  }
  try {
    const reply = await commands.daemonCommand(argv, lang);
    return { ok: true, reply };
  } catch (error) {
    return { ok: false, failure: asFailure(error) };
  }
}

export function outcomeFailure(outcome: CommandOutcome): Failure | null {
  if (!outcome.ok) {
    return outcome.failure;
  }
  if (outcome.reply.kind === "refused") {
    return { code: "command_refused", detail: outcome.reply.reason };
  }
  return null;
}

export type StartOutcome = { ok: true } | { ok: false; failure: Failure };

export async function startDaemon(): Promise<StartOutcome> {
  if (fixtureRequested()) {
    return { ok: true };
  }
  try {
    await commands.daemonStart();
    return { ok: true };
  } catch (error) {
    return { ok: false, failure: asFailure(error) };
  }
}

export type FileDrag = { kind: "over" } | { kind: "left" } | { kind: "dropped"; paths: string[] };

export function followFileDrags(onDrag: (drag: FileDrag) => void): () => void {
  if (fixtureRequested()) {
    return () => undefined;
  }
  const listening = [
    tauriEvents.dragEnter.listen(() => onDrag({ kind: "over" })),
    tauriEvents.dragLeave.listen(() => onDrag({ kind: "left" })),
    tauriEvents.dragDrop.listen(({ payload }) => onDrag({ kind: "dropped", paths: payload.paths })),
  ];
  return () => {
    for (const listener of listening) {
      void listener.then((stop) => stop());
    }
  };
}

export interface EventFollow {
  ended: Promise<FollowEnd>;
  stop: () => Promise<boolean>;
}

type FixtureListener = (line: string) => void;

const fixtureListeners = new Map<string, Set<FixtureListener>>();
let fixtureScheduled = false;

export function followEvents(
  cursor: EventCursor | null,
  onEvent: (line: string) => void,
): EventFollow {
  if (fixtureRequested()) {
    const session = cursor?.session ?? "";
    const listeners = fixtureListeners.get(session) ?? new Set<FixtureListener>();
    fixtureListeners.set(session, listeners.add(onEvent));
    if (!fixtureScheduled) {
      fixtureScheduled = true;
      void loadFixture().then((fixture) =>
        setTimeout(() => {
          for (const [name, line] of fixture?.fixtureDelivery() ?? []) {
            for (const listener of fixtureListeners.get(name) ?? []) {
              listener(line);
            }
          }
        }, 0),
      );
    }
    return {
      ended: new Promise<FollowEnd>(() => undefined),
      stop: () => Promise.resolve(listeners.delete(onEvent)),
    };
  }
  const events = new Channel<string>(onEvent);
  const ended = commands
    .daemonEvents(cursor, events)
    .catch((error: unknown): FollowEnd => ({ kind: "failed", ...asFailure(error) }));
  const stop = () => commands.daemonEventsStop(events.id);
  return { ended, stop };
}
