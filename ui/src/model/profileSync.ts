import type { ProfileIssue, UIProfile } from "./profile";

export const absentRevision = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";

export const maxRevisionAttempts = 3;

const revisionPattern = /^[0-9a-f]{64}$/;

export function isRevision(text: string): boolean {
  return revisionPattern.test(text);
}

export interface RevisionedProfile {
  revision: string;
  profileText: string | null;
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
  const { revision, profile, unreadable } = decoded as {
    revision?: unknown;
    profile?: unknown;
    unreadable?: unknown;
  };
  if (typeof revision !== "string" || !isRevision(revision)) {
    return null;
  }
  if (unreadable === true) {
    return { revision, profileText: null };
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
  issue: ProfileIssue | null;
  ignoredShortcuts: string[];
}

export type WriteResult =
  | { kind: "saved"; revision: string }
  | { kind: "refused"; reason: string }
  | { kind: "oversized" }
  | { kind: "failed" };

export type ApplyResult =
  | { kind: "saved"; snapshot: Snapshot }
  | { kind: "refused"; reason: string }
  | { kind: "oversized" }
  | { kind: "conflict"; snapshot: Snapshot }
  | { kind: "readonly"; snapshot: Snapshot }
  | { kind: "failed" };

export async function applyWithRevision(
  start: Snapshot,
  change: (profile: UIProfile) => UIProfile,
  write: (profile: UIProfile, revision: string) => Promise<WriteResult>,
  read: () => Promise<Snapshot | null>,
  canWrite: (snapshot: Snapshot) => boolean = (snapshot) => snapshot.writable,
): Promise<ApplyResult> {
  let current = start;
  for (let attempt = 1; attempt <= maxRevisionAttempts; attempt += 1) {
    if (!canWrite(current)) {
      return { kind: "readonly", snapshot: current };
    }
    const next = change(current.profile);
    const result = await write(next, current.revision);
    switch (result.kind) {
      case "saved":
        return {
          kind: "saved",
          snapshot: {
            revision: result.revision,
            profile: next,
            writable: true,
            issue: null,
            ignoredShortcuts: [],
          },
        };
      case "failed":
        return { kind: "failed" };
      case "oversized":
        return { kind: "oversized" };
      case "refused":
        break;
      default: {
        const unhandled: never = result;
        return unhandled;
      }
    }
    const fresh = await read();
    if (fresh === null) {
      return { kind: "failed" };
    }
    if (!canWrite(fresh)) {
      return { kind: "readonly", snapshot: fresh };
    }
    if (fresh.revision === current.revision) {
      return { kind: "refused", reason: result.reason };
    }
    current = fresh;
  }
  return { kind: "conflict", snapshot: current };
}
