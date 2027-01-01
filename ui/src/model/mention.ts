import type { Translate } from "../i18n";
import type { ForgeIssue, ForgePull } from "./forge";
import type { ProjectRow } from "./projects";
import type { Session } from "./sessions";
import { agoText } from "./time";
import { repoShortName } from "./worktrees";

export interface MentionPlace {
  name: string;
  project: string;
  repo: string;
  oneOfSeveral: boolean;
}

export type Mentionable = { kind: "pull"; item: ForgePull } | { kind: "issue"; item: ForgeIssue };

export interface PlaceItems {
  pulls: readonly ForgePull[];
  issues: readonly ForgeIssue[];
}

export interface MentionDraft {
  start: number;
  end: number;
  place: MentionPlace;
  query: string;
}

export interface MentionReference {
  start: number;
  end: number;
  place: MentionPlace;
  number: number;
}

export interface NumberParts {
  before: string;
  match: string;
  after: string;
}

export const mentionsPerKind = 5;

const draftPattern = /(^|[^\p{L}\p{N}_#./-])([\p{L}\p{N}_./-]*)#([\p{L}\p{N}-]*)$/u;
const draftRest = /^[\p{L}\p{N}-]*/u;
const referencePattern = /(?<![\p{L}\p{N}_#./-])([\p{L}\p{N}_./-]*)#(\d+)(?![\p{L}\p{N}_-])/gu;

function placesOf(row: ProjectRow): MentionPlace[] {
  const [first = "", ...others] = row.repos;
  if (others.length === 0) {
    return [{ name: row.name, project: row.name, repo: first, oneOfSeveral: false }];
  }
  return row.repos.map((repo) => ({
    name: repoShortName(repo),
    project: row.name,
    repo,
    oneOfSeveral: true,
  }));
}

export function mentionPlaces(projects: readonly ProjectRow[], own: string): MentionPlace[] {
  const places = projects.flatMap(placesOf);
  return [
    ...places.filter((place) => place.project === own),
    ...places.filter((place) => place.project !== own),
  ];
}

function placeNamed(
  prefix: string,
  places: readonly MentionPlace[],
  own: string,
): MentionPlace | null {
  const found =
    prefix === ""
      ? places.find((place) => place.project === own)
      : places.find((place) => place.name === prefix || place.repo === prefix);
  return found ?? null;
}

export function mentionStartAt(text: string, caret: number): number | null {
  const match = draftPattern.exec(text.slice(0, caret));
  return match === null ? null : match.index + (match[1]?.length ?? 0);
}

export function mentionDraftAt(
  text: string,
  caret: number,
  places: readonly MentionPlace[],
  own: string,
): MentionDraft | null {
  const match = draftPattern.exec(text.slice(0, caret));
  if (match === null) {
    return null;
  }
  const [, boundary = "", prefix = "", query = ""] = match;
  const place = placeNamed(prefix, places, own);
  const rest = draftRest.exec(text.slice(caret))?.[0] ?? "";
  return place === null
    ? null
    : { start: match.index + boundary.length, end: caret + rest.length, place, query };
}

export function mentionReferences(
  text: string,
  places: readonly MentionPlace[],
  own: string,
): MentionReference[] {
  return [...text.matchAll(referencePattern)].flatMap((match) => {
    const [whole, prefix = "", digits = ""] = match;
    const place = placeNamed(prefix, places, own);
    return place === null
      ? []
      : [{ start: match.index, end: match.index + whole.length, place, number: Number(digits) }];
  });
}

function rankOf(item: { number: number; title: string }, query: string): number | null {
  if (/^\d*$/.test(query)) {
    const position = String(item.number).indexOf(query);
    return position === -1 ? null : Math.min(position, 1);
  }
  return item.title.toLocaleLowerCase().includes(query.toLocaleLowerCase()) ? 0 : null;
}

function matching<T extends { number: number; title: string }>(
  items: readonly T[],
  query: string,
): T[] {
  return items
    .flatMap((item) => {
      const rank = rankOf(item, query);
      return rank === null ? [] : [{ item, rank }];
    })
    .sort((left, right) => left.rank - right.rank)
    .slice(0, mentionsPerKind)
    .map(({ item }) => item);
}

export function mentionMatches({ pulls, issues }: PlaceItems, query: string): Mentionable[] {
  return [
    ...matching(pulls, query).map((item) => ({ kind: "pull" as const, item })),
    ...matching(issues, query).map((item) => ({ kind: "issue" as const, item })),
  ];
}

export function mentionableNumbered(
  { pulls, issues }: PlaceItems,
  number: number,
): Mentionable | null {
  const pull = pulls.find((item) => item.number === number);
  if (pull !== undefined) {
    return { kind: "pull", item: pull };
  }
  const issue = issues.find((item) => item.number === number);
  return issue === undefined ? null : { kind: "issue", item: issue };
}

export function numberParts(number: number, query: string): NumberParts {
  const digits = String(number);
  const position = query === "" ? -1 : digits.indexOf(query);
  return position === -1
    ? { before: digits, match: "", after: "" }
    : {
        before: digits.slice(0, position),
        match: query,
        after: digits.slice(position + query.length),
      };
}

export function belongsToSession(
  { kind, item }: Mentionable,
  place: MentionPlace,
  session: Session,
): boolean {
  if (place.project !== session.project) {
    return false;
  }
  if (kind === "pull") {
    return item.number === session.pullRequest?.number && item.head === session.branch;
  }
  return !place.oneOfSeveral && item.number === session.issue?.number;
}

export function mentionToken(place: MentionPlace, number: number | string, own: string): string {
  const bare = place.project === own && !place.oneOfSeveral;
  return `${bare ? "" : place.name}#${number}`;
}

export function replaceDraft(
  text: string,
  { start, end }: { start: number; end: number },
  token: string,
): { text: string; caret: number } {
  return { text: `${text.slice(0, start)}${token}${text.slice(end)}`, caret: start + token.length };
}

export function closeMention(written: { text: string; caret: number }): {
  text: string;
  caret: number;
} {
  const { text, caret } = written;
  return text.slice(caret, caret + 1) === " "
    ? { text, caret: caret + 1 }
    : { text: `${text.slice(0, caret)} ${text.slice(caret)}`, caret: caret + 1 };
}

export function placeAfter(places: readonly MentionPlace[], current: MentionPlace): MentionPlace {
  const position = places.findIndex(({ name }) => name === current.name);
  return places[(position + 1) % places.length] ?? current;
}

export function otherPlace(places: readonly MentionPlace[], own: string): MentionPlace | null {
  return places.find((place) => place.project !== own || place.oneOfSeveral) ?? null;
}

export type MentionStanding = "open" | "draft" | "merged" | "closed";

export function mentionStanding({ kind, item }: Mentionable): MentionStanding {
  if (item.state === "merged" || item.state === "closed") {
    return item.state;
  }
  return kind === "pull" && item.draft === true ? "draft" : "open";
}

export function mentionNote(
  mentionable: Mentionable,
  ownToSession: boolean,
  now: number,
  t: Translate,
): string | null {
  const { kind, item } = mentionable;
  if (ownToSession) {
    return t("mention.thisSession");
  }
  if (item.assignedToYou === true) {
    return t("mention.you");
  }
  if (kind === "issue" && item.tasks !== null) {
    return t("mention.tasks", { done: item.tasks.done, total: item.tasks.total });
  }
  return item.updatedAt === undefined ? null : agoText(item.updatedAt, now, t);
}
