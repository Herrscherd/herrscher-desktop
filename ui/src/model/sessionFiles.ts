import type { Language } from "../i18n";
import { read } from "../verbs/call";
import { number, text } from "../verbs/declare";
import { session } from "../verbs/families";
import type { Reading } from "./listing";
import { decodeJson, isRow, textList } from "./wire";

export interface SessionFiles {
  files: string[];
  truncated: boolean;
}

export interface SessionFilesSearch {
  query?: string | undefined;
  limit?: number | undefined;
}

export function parseSessionFiles(json: string): SessionFiles | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded) || !Array.isArray(decoded.files)) {
    return null;
  }
  return { files: textList(decoded, "files"), truncated: decoded.truncated === true };
}

const sessionFilesVerb = session.read("files", parseSessionFiles, {
  json: true,
  params: { query: text(), limit: number() },
});

export function loadSessionFiles(
  name: string,
  language: Language,
  search: SessionFilesSearch = {},
): Promise<Reading<SessionFiles>> {
  return read(sessionFilesVerb, { name, ...search }, language);
}
