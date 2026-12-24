import type { Language, Translate } from "../i18n";
import { read } from "../verbs/call";
import { session } from "../verbs/families";
import type { Reading } from "./listing";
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

const sessionCommitsVerb = session.read("commits", parseCommits, { json: true });

export function loadCommits(name: string, language: Language): Promise<Reading<SessionCommits>> {
  return read(sessionCommitsVerb, { name }, language);
}

export function truncationNotice(commits: SessionCommits, translate: Translate): string | null {
  if (!commits.truncated) {
    return null;
  }
  const count = commits.commits.length;
  return count === 1
    ? translate("review.commits.truncated.one")
    : translate("review.commits.truncated.many", { count });
}
