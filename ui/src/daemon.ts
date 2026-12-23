import { Channel, invoke } from "@tauri-apps/api/core";
import { fixtureRequested, loadFixture } from "./fixture/gate";
import type { Language } from "./i18n";

export type FailureCode =
  | "proxy_missing"
  | "request_invalid"
  | "pipe_broken"
  | "daemon_unreachable"
  | "reply_unreadable"
  | "command_refused"
  | "stream_ended"
  | "listener_gone"
  | "service_refused"
  | "service_silent"
  | "command_silent"
  | "protocol_unsupported";

export interface Failure {
  code: FailureCode;
  detail: string;
}

export type CommandReply =
  | { kind: "done"; text: string; notice: string | null; output: string | null }
  | { kind: "refused"; reason: string; notice: string | null };

export type FollowEnd = { kind: "stopped" } | ({ kind: "failed" } & Failure);

export interface EventCursor {
  session: string;
  since?: number;
}

export type CommandOutcome = { ok: true; reply: CommandReply } | { ok: false; failure: Failure };

function asFailure(error: unknown): Failure {
  if (typeof error === "object" && error !== null && "code" in error && "detail" in error) {
    return error as Failure;
  }
  return { code: "pipe_broken", detail: String(error) };
}

export async function runCommand(argv: string[], lang: Language): Promise<CommandOutcome> {
  const fixtureOutcome = (await loadFixture())?.fixtureCommand(argv) ?? null;
  if (fixtureOutcome !== null) {
    return fixtureOutcome;
  }
  try {
    const reply = await invoke<CommandReply>("daemon_command", { argv, lang });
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

export async function runCommandFailure(argv: string[], lang: Language): Promise<Failure | null> {
  return outcomeFailure(await runCommand(argv, lang));
}

export type StartOutcome = { ok: true } | { ok: false; failure: Failure };

export async function startDaemon(): Promise<StartOutcome> {
  if (fixtureRequested()) {
    return { ok: true };
  }
  try {
    await invoke<null>("daemon_start");
    return { ok: true };
  } catch (error) {
    return { ok: false, failure: asFailure(error) };
  }
}

export interface EventFollow {
  ended: Promise<FollowEnd>;
  stop: () => Promise<boolean>;
}

const fixtureListeners = new Map<string, (line: string) => void>();
let fixtureScheduled = false;

export function followEvents(
  cursor: EventCursor | null,
  onEvent: (line: string) => void,
): EventFollow {
  if (fixtureRequested()) {
    const session = cursor?.session ?? "";
    fixtureListeners.set(session, onEvent);
    if (!fixtureScheduled) {
      fixtureScheduled = true;
      void loadFixture().then((fixture) =>
        setTimeout(() => {
          for (const [name, line] of fixture?.fixtureDelivery() ?? []) {
            fixtureListeners.get(name)?.(line);
          }
        }, 0),
      );
    }
    return { ended: new Promise<FollowEnd>(() => undefined), stop: () => Promise.resolve(true) };
  }
  const events = new Channel<string>(onEvent);
  const ended = invoke<FollowEnd>("daemon_events", { cursor, events }).catch(
    (error: unknown): FollowEnd => ({ kind: "failed", ...asFailure(error) }),
  );
  const stop = () => invoke<boolean>("daemon_events_stop", { followId: events.id });
  return { ended, stop };
}
