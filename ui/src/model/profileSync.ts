import type { UIProfile } from "./profile";

export const absentRevision = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";

export const maxRevisionAttempts = 3;

const revisionPattern = /^[0-9a-f]{64}$/;

export function isRevision(text: string): boolean {
  return revisionPattern.test(text);
}

export interface RevisionedProfile {
  revision: string;
  profileText: string;
}

export function parseRevisionRead(text: string): RevisionedProfile | null {
  let decoded: unknown;
  try {
    decoded = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof decoded !== "object" || decoded === null || Array.isArray(decoded)) {
    return null;
  }
  const { revision, profile } = decoded as { revision?: unknown; profile?: unknown };
  if (typeof revision !== "string" || !isRevision(revision)) {
    return null;
  }
  return {
    revision,
    profileText: profile === null || profile === undefined ? "" : JSON.stringify(profile),
  };
}

export interface Snapshot {
  revision: string;
  profile: UIProfile;
  writable: boolean;
}

export type WriteResult =
  | { kind: "saved"; revision: string }
  | { kind: "refused"; reason: string }
  | { kind: "failed" };

export type ApplyResult =
  | { kind: "saved"; snapshot: Snapshot }
  | { kind: "refused"; reason: string }
  | { kind: "conflict"; snapshot: Snapshot }
  | { kind: "readonly"; snapshot: Snapshot }
  | { kind: "failed" };

export async function applyWithRevision(
  start: Snapshot,
  change: (profile: UIProfile) => UIProfile,
  write: (profile: UIProfile, revision: string) => Promise<WriteResult>,
  read: () => Promise<Snapshot | null>,
): Promise<ApplyResult> {
  let current = start;
  for (let attempt = 1; attempt <= maxRevisionAttempts; attempt += 1) {
    if (!current.writable) {
      return { kind: "readonly", snapshot: current };
    }
    const next = change(current.profile);
    const result = await write(next, current.revision);
    if (result.kind === "saved") {
      return {
        kind: "saved",
        snapshot: { revision: result.revision, profile: next, writable: true },
      };
    }
    if (result.kind === "failed") {
      return { kind: "failed" };
    }
    const fresh = await read();
    if (fresh === null) {
      return { kind: "failed" };
    }
    if (!fresh.writable) {
      return { kind: "readonly", snapshot: fresh };
    }
    if (fresh.revision === current.revision) {
      return { kind: "refused", reason: result.reason };
    }
    current = fresh;
  }
  return { kind: "conflict", snapshot: current };
}
