import type { CommandOutcome } from "../daemon";
import type { Translate } from "../i18n";
import type { PluginCall } from "../verbs/call";
import { readPointer } from "./blockRefs";
import { detailOrNoDetail, failureDetail } from "./failure";
import { decodeJson } from "./wire";

export type FeedState =
  | { kind: "loading" }
  | { kind: "ready"; value: unknown }
  | { kind: "empty" }
  | { kind: "failed"; cause: "daemon" | "refused" | "unreadable" | "timeout"; detail: string };

export const minRefreshSeconds = 5;
export const maxReadMilliseconds = 10_000;

export function readTimeoutMilliseconds(everySeconds: number): number {
  const period = refreshMilliseconds(everySeconds);
  return period === null ? maxReadMilliseconds : Math.min(maxReadMilliseconds, period - 1);
}

export function refreshMilliseconds(everySeconds: number): number | null {
  if (!Number.isFinite(everySeconds) || everySeconds <= 0) {
    return null;
  }
  return Math.max(minRefreshSeconds, everySeconds) * 1000;
}

export function isEmptyValue(value: unknown): boolean {
  return value === undefined || value === null || (Array.isArray(value) && value.length === 0);
}

export function feedStateOf(
  outcome: CommandOutcome,
  select: string,
  translate: Translate,
): FeedState {
  if (!outcome.ok) {
    return { kind: "failed", cause: "daemon", detail: failureDetail(outcome.failure, translate) };
  }
  if (outcome.reply.kind === "refused") {
    return {
      kind: "failed",
      cause: "refused",
      detail: detailOrNoDetail(outcome.reply.reason, translate),
    };
  }
  const decoded = decodeJson(outcome.reply.text);
  if (decoded === undefined) {
    return { kind: "failed", cause: "unreadable", detail: detailOrNoDetail("", translate) };
  }
  const selected = readPointer(decoded, select);
  return isEmptyValue(selected) ? { kind: "empty" } : { kind: "ready", value: selected };
}

export interface FeedOptions {
  call: PluginCall;
  select: string;
  everySeconds: number;
  read: (call: PluginCall) => Promise<CommandOutcome>;
  publish: (state: FeedState) => void;
  translate: Translate;
}

export function feedKey(
  verb: string[],
  params: Record<string, string>,
  select: string,
  everySeconds: number,
): string {
  const sortedParams = Object.keys(params)
    .sort()
    .map((name) => [name, params[name]]);
  return JSON.stringify([verb, sortedParams, select, everySeconds]);
}

export class Feed {
  readonly #options: FeedOptions;
  readonly #timeoutMilliseconds: number;
  #active = false;
  #reading = false;
  #timer: ReturnType<typeof setInterval> | null = null;

  constructor(options: FeedOptions) {
    this.#options = options;
    this.#timeoutMilliseconds = readTimeoutMilliseconds(options.everySeconds);
  }

  start(): void {
    this.stop();
    this.#active = true;
    void this.#load();
    const period = refreshMilliseconds(this.#options.everySeconds);
    if (period !== null) {
      this.#timer = setInterval(() => void this.#load(), period);
    }
  }

  stop(): void {
    this.#active = false;
    if (this.#timer !== null) {
      clearInterval(this.#timer);
      this.#timer = null;
    }
  }

  async #load(): Promise<void> {
    if (this.#reading) {
      return;
    }
    this.#reading = true;
    const state = await this.#readWithinDeadline();
    this.#reading = false;
    if (this.#active) {
      this.#options.publish(state);
    }
  }

  #readWithinDeadline(): Promise<FeedState> {
    let deadline: ReturnType<typeof setTimeout> | undefined;
    const expired = new Promise<FeedState>((resolve) => {
      deadline = setTimeout(
        () =>
          resolve({
            kind: "failed",
            cause: "timeout",
            detail: detailOrNoDetail("", this.#options.translate),
          }),
        this.#timeoutMilliseconds,
      );
    });
    const answered = this.#options
      .read(this.#options.call)
      .then((outcome) => feedStateOf(outcome, this.#options.select, this.#options.translate));
    return Promise.race([answered, expired]).finally(() => clearTimeout(deadline));
  }
}
