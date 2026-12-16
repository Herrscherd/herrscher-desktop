import type { Language, Translate } from "../i18n";
import { type Reading, reading } from "./listing";
import { decodeJson, isRow, text } from "./wire";

export interface SessionCommit {
  sha: string;
  shortSha: string;
  subject: string;
  author: string;
  authoredAt: string;
}

export interface SessionCommits {
  commits: SessionCommit[];
  total: number;
  truncated: boolean;
}

export function parseCommits(json: string): SessionCommits | null {
  const decoded = decodeJson(json);
  if (
    !isRow(decoded) ||
    !Array.isArray(decoded.commits) ||
    typeof decoded.total !== "number" ||
    typeof decoded.truncated !== "boolean"
  ) {
    return null;
  }
  return {
    commits: decoded.commits.flatMap((row) =>
      isRow(row)
        ? [
            {
              sha: text(row, "sha"),
              shortSha: text(row, "shortSha"),
              subject: text(row, "subject"),
              author: text(row, "author"),
              authoredAt: text(row, "authoredAt"),
            },
          ]
        : [],
    ),
    total: decoded.total,
    truncated: decoded.truncated,
  };
}

export function loadCommits(name: string, language: Language): Promise<Reading<SessionCommits>> {
  return reading(
    ["session", "commits", `--name=${name}`, "--json"],
    language,
    parseCommits,
    "session commits",
  );
}

export function truncationNotice(commits: SessionCommits, translate: Translate): string | null {
  if (!commits.truncated) {
    return null;
  }
  const count = commits.commits.length;
  return count === 1
    ? translate("review.commits.truncated.one")
    : translate("review.commits.truncated.other", { count });
}
