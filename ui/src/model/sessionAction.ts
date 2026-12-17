import { SvelteSet } from "svelte/reactivity";
import type { Failure } from "../daemon";

const running = new SvelteSet<string>();

export function isSessionBusy(name: string): boolean {
  return running.has(name);
}

export type SessionActionOutcome = { status: "busy" } | { status: "done"; failure: Failure | null };

export async function settleSessionAction(
  target: string,
  current: () => string,
  failure: Failure | null,
  refresh: (name: string) => Promise<void>,
  showFailure: (failure: Failure | null) => void,
  after: () => void = () => {},
): Promise<void> {
  if (target === current()) {
    showFailure(failure);
    if (failure === null) {
      after();
    }
  }
  const onScreen = current();
  if (onScreen !== "") {
    await refresh(onScreen);
  }
}

export async function applyIfOnScreen<T>(
  target: string,
  current: () => string,
  load: () => Promise<T>,
  apply: (value: T) => void,
): Promise<void> {
  const value = await load();
  if (target === current()) {
    apply(value);
  }
}

export async function runSessionAction(
  name: string,
  action: () => Promise<Failure | null>,
): Promise<SessionActionOutcome> {
  if (running.has(name)) {
    return { status: "busy" };
  }
  running.add(name);
  try {
    return { status: "done", failure: await action() };
  } finally {
    running.delete(name);
  }
}
