import { repoShortName, type WorktreeRow } from "./worktrees";

export interface RepoDisk {
  repo: string;
  bytes: number;
  measured: number;
  worktrees: number;
}

export function diskByRepo(rows: readonly WorktreeRow[]): RepoDisk[] {
  const totals = new Map<string, RepoDisk>();
  for (const row of rows) {
    const repo = repoShortName(row.repo);
    const total = totals.get(repo) ?? { repo, bytes: 0, measured: 0, worktrees: 0 };
    totals.set(repo, {
      repo,
      bytes: total.bytes + (row.size ?? 0),
      measured: total.measured + (row.size === null ? 0 : 1),
      worktrees: total.worktrees + 1,
    });
  }
  return [...totals.values()].sort((left, right) => right.bytes - left.bytes);
}
