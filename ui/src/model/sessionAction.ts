import type { Failure } from "../daemon";

const running = new Set<string>();

export type SessionActionOutcome = { status: "busy" } | { status: "done"; failure: Failure | null };

export async function settleSessionAction(
  target: string,
  current: () => string,
  failure: Failure | null,
  refresh: (name: string) => Promise<void>,
  showFailure: (failure: Failure | null) => void,
): Promise<void> {
  if (target === current()) {
    showFailure(failure);
  }
  await refresh(current());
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
