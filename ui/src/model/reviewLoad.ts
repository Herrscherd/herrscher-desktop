import type { Failure } from "../daemon";
import { sectionState } from "./daemonResource.svelte";

export type ReviewLoad<R> =
  | { state: "loading" }
  | { state: "offline" }
  | { state: "ready"; review: R; failure: Failure | null }
  | { state: "failed"; failure: Failure };

export interface ReviewLoadInput<R> {
  named: boolean;
  online: boolean;
  value: R | null;
  failure: Failure | null;
}

export function reviewLoadOf<R>({
  named,
  online,
  value,
  failure,
}: ReviewLoadInput<R>): ReviewLoad<R> {
  if (!named) {
    return { state: "loading" };
  }
  if (value !== null) {
    return { state: "ready", review: value, failure };
  }
  if (failure !== null) {
    return { state: "failed", failure };
  }
  return sectionState(online, value, failure) === "offline"
    ? { state: "offline" }
    : { state: "loading" };
}
