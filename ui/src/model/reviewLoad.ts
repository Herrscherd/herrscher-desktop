import type { Failure } from "../daemon";

export type ReviewLoad<R> =
  | { state: "loading" }
  | { state: "offline" }
  | { state: "ready"; review: R }
  | { state: "failed"; failure: Failure };

export interface ReviewLoadInput<R> {
  named: boolean;
  online: boolean;
  value: R | null;
  failure: Failure | null;
}

export function reviewLoadOf<R>(input: ReviewLoadInput<R>): ReviewLoad<R> {
  if (input.value !== null) {
    return { state: "ready", review: input.value };
  }
  if (!input.named) {
    return { state: "loading" };
  }
  if (!input.online) {
    return { state: "offline" };
  }
  if (input.failure !== null) {
    return { state: "failed", failure: input.failure };
  }
  return { state: "loading" };
}
