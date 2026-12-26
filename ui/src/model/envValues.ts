import type { Language } from "../i18n";
import { read } from "../verbs/call";
import { family, text } from "../verbs/declare";
import type { Reading } from "./listing";

function parseVariable(line: string): string | null {
  const separator = line.indexOf("=");
  return separator === -1 ? null : line.slice(separator + 1).trim();
}

const envGetVerb = family("env").read("get", parseVariable, { params: { key: text() } });

export function loadVariable(name: string, language: Language): Promise<Reading<string>> {
  return read(envGetVerb, { key: name }, language);
}
