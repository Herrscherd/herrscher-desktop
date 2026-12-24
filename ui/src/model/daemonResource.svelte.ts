import { untrack } from "svelte";
import type { Failure } from "../daemon";
import { applyLatest, latestRequests } from "./latestRequests";
import type { Listing, Reading } from "./listing";

export type Settled<V> =
  | { kind: "none" }
  | { kind: "value"; value: V; readAt: number }
  | { kind: "failure"; failure: Failure; last: { value: V; readAt: number } | null };

export interface DaemonResourceOptions {
  online: () => boolean;
  now?: () => number;
}

export class DaemonResource<V> {
  #load: () => Promise<Reading<V>>;
  #online: () => boolean;
  #now: () => number;
  #start = latestRequests();
  #settled = $state.raw<Settled<V>>({ kind: "none" });
  #pending = $state(false);

  constructor(load: () => Promise<Reading<V>>, options: DaemonResourceOptions) {
    this.#load = load;
    this.#online = options.online;
    this.#now = options.now ?? Date.now;
    $effect(() => {
      if (this.#online()) {
        untrack(() => {
          void this.reload();
        });
      }
    });
  }

  get online(): boolean {
    return this.#online();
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

  get stale(): boolean {
    return isStale(this.#online(), this.readAt);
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

  #readSafely = async (): Promise<Reading<V>> => {
    try {
      return await this.#load();
    } catch (error) {
      return { ok: false, failure: { code: "pipe_broken", detail: String(error) } };
    }
  };

  #settle(reading: Reading<V>): void {
    const readAt = this.#now();
    if (reading.ok) {
      this.#settled = { kind: "value", value: reading.value, readAt };
      return;
    }
    this.#settled = { kind: "failure", failure: reading.failure, last: this.#settledValue() };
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
  options: DaemonResourceOptions,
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
