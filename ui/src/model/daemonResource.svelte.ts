import { untrack } from "svelte";
import type { Failure } from "../daemon";
import { applyLatest, latestRequests } from "./latestRequests";
import type { Listing, Reading } from "./listing";

interface Kept<V> {
  value: V;
  readAt: number;
}

export type Settled<V> =
  | { kind: "none" }
  | { kind: "value"; key: string | undefined; value: V; readAt: number }
  | { kind: "failure"; key: string | undefined; failure: Failure; last: Kept<V> | null };

export const readAbandonMilliseconds = 90_000;

export interface DaemonResourceOptions {
  online: () => boolean;
  key?: () => string;
  now?: () => number;
  abandonAfter?: number;
}

const nothing = { kind: "none" } as const;

export class DaemonResource<V> {
  #load: () => Promise<Reading<V>>;
  #online: () => boolean;
  #key: (() => string) | undefined;
  #now: () => number;
  #start = latestRequests();
  #settled = $state.raw<Settled<V>>(nothing);
  #pending = $state(false);
  #seenKey: string | undefined;
  #abandonAfter: number | undefined;
  #startedAt = 0;

  constructor(load: () => Promise<Reading<V>>, options: DaemonResourceOptions) {
    this.#load = load;
    this.#online = options.online;
    this.#key = options.key;
    this.#now = options.now ?? Date.now;
    this.#abandonAfter = options.abandonAfter;
    this.#seenKey = this.#key?.();
    $effect(() => {
      const key = this.#key?.();
      const online = this.#online();
      untrack(() => {
        if (key !== this.#seenKey) {
          this.#seenKey = key;
          this.#pending = false;
        }
        if (online) {
          void this.reload();
        }
      });
    });
  }

  get online(): boolean {
    return this.#online();
  }

  get pending(): boolean {
    return this.#pending;
  }

  #busy(): boolean {
    return this.#pending && !this.#abandoned();
  }

  #abandoned(): boolean {
    return this.#abandonAfter !== undefined && this.#now() - this.#startedAt >= this.#abandonAfter;
  }

  get value(): V | null {
    const settled = this.#current();
    if (settled.kind === "value") {
      return settled.value;
    }
    return settled.kind === "failure" ? (settled.last?.value ?? null) : null;
  }

  get failure(): Failure | null {
    const settled = this.#current();
    return settled.kind === "failure" ? settled.failure : null;
  }

  get readAt(): number | null {
    const settled = this.#current();
    if (settled.kind === "value") {
      return settled.readAt;
    }
    return settled.kind === "failure" ? (settled.last?.readAt ?? null) : null;
  }

  get stale(): boolean {
    return isStale(this.#online(), this.readAt);
  }

  get reading(): Reading<V> | null {
    const settled = this.#current();
    if (settled.kind === "value") {
      return { ok: true, value: settled.value };
    }
    return settled.kind === "failure" ? { ok: false, failure: settled.failure } : null;
  }

  reload(): Promise<void> {
    const key = this.#key?.();
    this.#startedAt = this.#now();
    this.#pending = true;
    return applyLatest(this.#start, this.#readSafely, (reading) => {
      this.#pending = false;
      this.#settle(key, reading);
    });
  }

  refreshEvery(milliseconds: number): () => void {
    const timer = setInterval(() => {
      if (this.online && !this.#busy()) {
        void this.reload();
      }
    }, milliseconds);
    return () => clearInterval(timer);
  }

  #readSafely = async (): Promise<Reading<V>> => {
    try {
      return await this.#load();
    } catch (error) {
      return { ok: false, failure: { code: "pipe_broken", detail: String(error) } };
    }
  };

  #current(): Settled<V> {
    const settled = this.#settled;
    if (settled.kind === "none" || settled.key !== this.#key?.()) {
      return nothing;
    }
    return settled;
  }

  #settle(key: string | undefined, reading: Reading<V>): void {
    const readAt = this.#now();
    if (reading.ok) {
      this.#settled = { kind: "value", key, value: reading.value, readAt };
      return;
    }
    this.#settled = { kind: "failure", key, failure: reading.failure, last: this.#keptFor(key) };
  }

  #keptFor(key: string | undefined): Kept<V> | null {
    const settled = this.#settled;
    if (settled.kind === "none" || settled.key !== key) {
      return null;
    }
    if (settled.kind === "value") {
      return { value: settled.value, readAt: settled.readAt };
    }
    return settled.last;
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
