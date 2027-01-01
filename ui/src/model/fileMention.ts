export interface FileDraft {
  start: number;
  end: number;
  query: string;
}

export interface PathPart {
  text: string;
  matched: boolean;
}

export interface PathParts {
  name: PathPart[];
  folder: PathPart[];
}

export const fileRows = 8;

const fileDraftPattern = /(^|\s)@([\p{L}\p{N}_./-]*)$/u;
const fileDraftRest = /^[\p{L}\p{N}_./-]*/u;

export function fileStartAt(text: string, caret: number): number | null {
  const match = fileDraftPattern.exec(text.slice(0, caret));
  return match === null ? null : match.index + (match[1]?.length ?? 0);
}

export function fileDraftAt(text: string, caret: number): FileDraft | null {
  const match = fileDraftPattern.exec(text.slice(0, caret));
  if (match === null) {
    return null;
  }
  const [, boundary = "", before = ""] = match;
  const rest = fileDraftRest.exec(text.slice(caret))?.[0] ?? "";
  return {
    start: match.index + boundary.length,
    end: caret + rest.length,
    query: before + rest,
  };
}

export function holdsQuery(path: string, query: string): boolean {
  return path.toLocaleLowerCase().includes(query.toLocaleLowerCase());
}

export function fileToken(path: string): string {
  return `@${path}`;
}

function partsOf(text: string, offset: number, matchStart: number, matchEnd: number): PathPart[] {
  const from = Math.max(matchStart, offset) - offset;
  const to = Math.min(matchEnd, offset + text.length) - offset;
  if (from >= to) {
    return [{ text, matched: false }];
  }
  return [
    { text: text.slice(0, from), matched: false },
    { text: text.slice(from, to), matched: true },
    { text: text.slice(to), matched: false },
  ].filter((part) => part.text !== "");
}

export function pathParts(path: string, query: string): PathParts {
  const position = query === "" ? -1 : path.toLocaleLowerCase().indexOf(query.toLocaleLowerCase());
  const nameStart = path.lastIndexOf("/") + 1;
  const matchStart = position === -1 ? 0 : position;
  const matchEnd = position === -1 ? 0 : position + query.length;
  return {
    name: partsOf(path.slice(nameStart), nameStart, matchStart, matchEnd),
    folder: partsOf(path.slice(0, nameStart), 0, matchStart, matchEnd),
  };
}
