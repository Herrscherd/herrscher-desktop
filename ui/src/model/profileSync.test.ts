import { describe, expect, it, vi } from "vitest";
import { defaultProfile, type UIProfile } from "./profile";
import {
  absentRevision,
  applyWithRevision,
  isRevision,
  maxRevisionAttempts,
  parseRevisionRead,
  type Snapshot,
  type WriteResult,
} from "./profileSync";

const rev = (n: number) => n.toString(16).padStart(64, "0");

const start: Snapshot = {
  revision: rev(1),
  profile: defaultProfile,
  writable: true,
  issue: null,
  ignoredShortcuts: [],
};
const compact = (profile: UIProfile): UIProfile => ({
  ...profile,
  appearance: { ...profile.appearance, density: "compact" },
});

describe("parseRevisionRead", () => {
  it("reads the revision and the profile of a stored profile", () => {
    const parsed = parseRevisionRead(
      JSON.stringify({ revision: rev(7), profile: { version: 1, theme: "dark" } }),
    );
    expect(parsed).toEqual({ revision: rev(7), profileText: '{"version":1,"theme":"dark"}' });
  });

  it("reads an absent profile as an empty text under the absent revision", () => {
    expect(parseRevisionRead(JSON.stringify({ revision: absentRevision, profile: null }))).toEqual({
      revision: absentRevision,
      profileText: "",
    });
  });

  it("reads an unreadable stored profile under its known revision, without text", () => {
    expect(
      parseRevisionRead(JSON.stringify({ revision: rev(9), profile: null, unreadable: true })),
    ).toEqual({ revision: rev(9), profileText: null });
  });

  it("refuses anything that is not a revision, so no write is guarded by a guess", () => {
    expect(parseRevisionRead("not json")).toBeNull();
    expect(parseRevisionRead("[]")).toBeNull();
    expect(parseRevisionRead(JSON.stringify({ profile: null }))).toBeNull();
    expect(parseRevisionRead(JSON.stringify({ revision: "ABC", profile: null }))).toBeNull();
    expect(
      parseRevisionRead(JSON.stringify({ revision: rev(1).slice(1), profile: null })),
    ).toBeNull();
  });

  it("accepts only 64 lowercase hexadecimal characters as a revision", () => {
    expect(isRevision(rev(255))).toBe(true);
    expect(isRevision(rev(255).toUpperCase())).toBe(false);
    expect(isRevision(`${rev(1)}0`)).toBe(false);
  });
});

describe("applyWithRevision", () => {
  it("writes the change under the revision it read and saves in one attempt", async () => {
    const write = vi.fn(async (): Promise<WriteResult> => ({ kind: "saved", revision: rev(2) }));
    const read = vi.fn(async () => null);
    const result = await applyWithRevision(start, compact, write, read);
    expect(write).toHaveBeenCalledTimes(1);
    expect(write).toHaveBeenCalledWith(compact(defaultProfile), rev(1));
    expect(read).not.toHaveBeenCalled();
    expect(result).toEqual({
      kind: "saved",
      snapshot: {
        revision: rev(2),
        profile: compact(defaultProfile),
        writable: true,
        issue: null,
        ignoredShortcuts: [],
      },
    });
  });

  it("re-reads after a stale refusal and re-applies the change to the fresh profile", async () => {
    const other: UIProfile = { ...defaultProfile, theme: "dark" };
    const write = vi
      .fn<(profile: UIProfile, revision: string) => Promise<WriteResult>>()
      .mockResolvedValueOnce({ kind: "refused", reason: "stale" })
      .mockResolvedValueOnce({ kind: "saved", revision: rev(3) });
    const read = vi.fn(
      async (): Promise<Snapshot> => ({
        revision: rev(2),
        profile: other,
        writable: true,
        issue: null,
        ignoredShortcuts: [],
      }),
    );
    const result = await applyWithRevision(start, compact, write, read);
    expect(write).toHaveBeenNthCalledWith(2, compact(other), rev(2));
    expect(result).toEqual({
      kind: "saved",
      snapshot: {
        revision: rev(3),
        profile: compact(other),
        writable: true,
        issue: null,
        ignoredShortcuts: [],
      },
    });
  });

  it("stops after the bounded number of writes and hands back the disk profile as a conflict", async () => {
    const other: UIProfile = { ...defaultProfile, theme: "light" };
    const write = vi.fn(async (): Promise<WriteResult> => ({ kind: "refused", reason: "stale" }));
    let revision = 1;
    const read = vi.fn(async (): Promise<Snapshot> => {
      revision += 1;
      return {
        revision: rev(revision),
        profile: other,
        writable: true,
        issue: null,
        ignoredShortcuts: [],
      };
    });
    const result = await applyWithRevision(start, compact, write, read);
    expect(write).toHaveBeenCalledTimes(maxRevisionAttempts);
    expect(result).toEqual({
      kind: "conflict",
      snapshot: {
        revision: rev(maxRevisionAttempts + 1),
        profile: other,
        writable: true,
        issue: null,
        ignoredShortcuts: [],
      },
    });
  });

  it("reports a genuine refusal without retrying when the revision did not move", async () => {
    const write = vi.fn(
      async (): Promise<WriteResult> => ({ kind: "refused", reason: "bad profile" }),
    );
    const read = vi.fn(async (): Promise<Snapshot> => start);
    const result = await applyWithRevision(start, compact, write, read);
    expect(write).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ kind: "refused", reason: "bad profile" });
  });

  it("keeps a refusal that gives no reason as a refusal, distinct from a write never sent", async () => {
    const write = vi.fn(async (): Promise<WriteResult> => ({ kind: "refused", reason: "" }));
    const read = vi.fn(async (): Promise<Snapshot> => start);
    expect(await applyWithRevision(start, compact, write, read)).toEqual({
      kind: "refused",
      reason: "",
    });
  });

  it("reports a write never sent for its size as oversized when the revision did not move", async () => {
    const write = vi.fn(async (): Promise<WriteResult> => ({ kind: "oversized" }));
    const read = vi.fn(async (): Promise<Snapshot> => start);
    expect(await applyWithRevision(start, compact, write, read)).toEqual({ kind: "oversized" });
    expect(write).toHaveBeenCalledTimes(1);
  });

  it("stops with a failure when the write fails, without retrying", async () => {
    const write = vi.fn(async (): Promise<WriteResult> => ({ kind: "failed" }));
    const read = vi.fn(async () => null);
    expect(await applyWithRevision(start, compact, write, read)).toEqual({ kind: "failed" });
    expect(write).toHaveBeenCalledTimes(1);
    expect(read).not.toHaveBeenCalled();
  });

  it("stops with a failure when the re-read after a refusal cannot be made", async () => {
    const write = vi.fn(async (): Promise<WriteResult> => ({ kind: "refused", reason: "stale" }));
    const read = vi.fn(async () => null);
    expect(await applyWithRevision(start, compact, write, read)).toEqual({ kind: "failed" });
    expect(write).toHaveBeenCalledTimes(1);
  });

  it("lets a change through when the predicate allows it, even for a profile that is not writable", async () => {
    const corrupt: Snapshot = {
      revision: rev(1),
      profile: defaultProfile,
      writable: false,
      issue: "corrupt",
      ignoredShortcuts: [],
    };
    const write = vi.fn(async (): Promise<WriteResult> => ({ kind: "saved", revision: rev(2) }));
    const result = await applyWithRevision(
      corrupt,
      () => defaultProfile,
      write,
      async () => null,
      (snapshot) => snapshot.issue === "corrupt",
    );
    expect(write).toHaveBeenCalledWith(defaultProfile, rev(1));
    expect(result.kind).toBe("saved");
  });

  it("refuses a reset of a profile the predicate does not allow, without writing", async () => {
    const future: Snapshot = {
      revision: rev(1),
      profile: defaultProfile,
      writable: false,
      issue: "future",
      ignoredShortcuts: [],
    };
    const write = vi.fn(async (): Promise<WriteResult> => ({ kind: "saved", revision: rev(2) }));
    const result = await applyWithRevision(
      future,
      () => defaultProfile,
      write,
      async () => null,
      (snapshot) => snapshot.issue === "corrupt",
    );
    expect(result).toEqual({ kind: "readonly", snapshot: future });
    expect(write).not.toHaveBeenCalled();
  });

  it("never writes a profile that is not writable, and hands back the state it read", async () => {
    const write = vi.fn(async (): Promise<WriteResult> => ({ kind: "failed" }));
    const read = vi.fn(
      async (): Promise<Snapshot> => ({
        ...start,
        writable: false,
        issue: null,
        ignoredShortcuts: [],
      }),
    );
    expect(
      await applyWithRevision(
        { ...start, writable: false, issue: null, ignoredShortcuts: [] },
        compact,
        write,
        read,
      ),
    ).toEqual({
      kind: "readonly",
      snapshot: { ...start, writable: false, issue: null, ignoredShortcuts: [] },
    });
    expect(write).not.toHaveBeenCalled();
  });

  it("reports readonly when the other window made the profile unwritable before the retry", async () => {
    const frozen: Snapshot = {
      revision: rev(2),
      profile: defaultProfile,
      writable: false,
      issue: null,
      ignoredShortcuts: [],
    };
    const write = vi.fn(async (): Promise<WriteResult> => ({ kind: "refused", reason: "stale" }));
    const read = vi.fn(async (): Promise<Snapshot> => frozen);
    expect(await applyWithRevision(start, compact, write, read)).toEqual({
      kind: "readonly",
      snapshot: frozen,
    });
    expect(write).toHaveBeenCalledTimes(1);
  });
});
