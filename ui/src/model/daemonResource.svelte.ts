import type { Failure } from "../daemon";
import { applyLatest, latestRequests } from "./latestRequests";
import type { Listing, Reading } from "./listing";
import { maxRevisionAttempts } from "./profileSync";

export type Settled<V> =
  | { kind: "none" }
  | { kind: "value"; value: V; readAt: number }
  | { kind: "failure"; failure: Failure; last: { value: V; readAt: number } | null };

export type RevisionWrite =
  | { kind: "saved" }
  | { kind: "refused"; reason: string }
  | { kind: "failed"; failure: Failure };

export type WriteSettlement =
  | { kind: "saved" }
  | { kind: "refused"; reason: string }
  | { kind: "conflict" }
  | { kind: "failed"; failure: Failure };

export interface DaemonResourceOptions<V> {
  revisionOf?: (value: V) => string | null;
  now?: () => number;
}

export class DaemonResource<V> {
  #load: () => Promise<Reading<V>>;
  #options: DaemonResourceOptions<V>;
  #start = latestRequests();
  #settled = $state.raw<Settled<V>>({ kind: "none" });
  #pending = $state(false);
  #queue: Promise<unknown> = Promise.resolve();

  constructor(load: () => Promise<Reading<V>>, options: DaemonResourceOptions<V> = {}) {
    this.#load = load;
    this.#options = options;
  }

  get pending(): boolean {
    return this.#pending;
  }

  get value(): V | null {
    const settled = this.#settled;
    if (settled.kind === "value") {
      return settled.value;
    }
    return settled.kind === "failure" ? (settled.last?.value ?? null) : null;
  }

  get failure(): Failure | null {
    return this.#settled.kind === "failure" ? this.#settled.failure : null;
  }

  get readAt(): number | null {
    const settled = this.#settled;
    if (settled.kind === "value") {
      return settled.readAt;
    }
    return settled.kind === "failure" ? (settled.last?.readAt ?? null) : null;
  }

  get reading(): Reading<V> | null {
    const settled = this.#settled;
    if (settled.kind === "value") {
      return { ok: true, value: settled.value };
    }
    return settled.kind === "failure" ? { ok: false, failure: settled.failure } : null;
  }

  reload(): Promise<void> {
    this.#pending = true;
    return applyLatest(this.#start, this.#readSafely, (reading) => {
      this.#pending = false;
      this.#settle(reading);
    });
  }

  write(attempt: (revision: string) => Promise<RevisionWrite>): Promise<WriteSettlement> {
    const run = this.#queue.then(() => this.#writeRevisioned(attempt));
    this.#queue = run.catch(() => undefined);
    return run;
  }

  async #writeRevisioned(
    attempt: (revision: string) => Promise<RevisionWrite>,
  ): Promise<WriteSettlement> {
    for (let round = 1; round <= maxRevisionAttempts; round += 1) {
      const known = this.#revision();
      if (known === null) {
        return { kind: "failed", failure: { code: "reply_unreadable", detail: "revision" } };
      }
      const result = await attempt(known);
      if (result.kind === "failed") {
        return result;
      }
      await this.reload();
      if (result.kind === "saved") {
        return { kind: "saved" };
      }
      if (this.#revision() === known) {
        return { kind: "refused", reason: result.reason };
      }
    }
    return { kind: "conflict" };
  }

  #revision(): string | null {
    const value = this.value;
    return value === null || this.#options.revisionOf === undefined
      ? null
      : this.#options.revisionOf(value);
  }

  #readSafely = async (): Promise<Reading<V>> => {
    try {
      return await this.#load();
    } catch (error) {
      return { ok: false, failure: { code: "pipe_broken", detail: String(error) } };
    }
  };

  #settle(reading: Reading<V>): void {
    const readAt = (this.#options.now ?? Date.now)();
    if (reading.ok) {
      this.#settled = { kind: "value", value: reading.value, readAt };
      return;
    }
    const last = this.#settledValue();
    this.#settled = { kind: "failure", failure: reading.failure, last };
  }

  #settledValue(): { value: V; readAt: number } | null {
    const settled = this.#settled;
    if (settled.kind === "value") {
      return { value: settled.value, readAt: settled.readAt };
    }
    return settled.kind === "failure" ? settled.last : null;
  }
}

export function daemonResource<V>(
  load: () => Promise<Reading<V>>,
  options: DaemonResourceOptions<V> = {},
): DaemonResource<V> {
  return new DaemonResource(load, options);
}

export function readingOfListing<T>(listing: Listing<T>): Reading<T[]> {
  return listing.ok ? { ok: true, value: listing.items } : listing;
}

export type SectionState = "loading" | "offline" | "failure" | "content";

export function sectionState<V>(
  daemonOnline: boolean,
  value: V | null,
  failure: Failure | null,
): SectionState {
  if (failure !== null) {
    return "failure";
  }
  if (value !== null) {
    return "content";
  }
  return daemonOnline ? "loading" : "offline";
}

export function isStale(daemonOnline: boolean, readAt: number | null): boolean {
  return !daemonOnline && readAt !== null;
}
