import { family } from "../verbs/declare";
import { decodeJson, isRow, textList, text as textOf } from "./wire";

export interface Person {
  name: string | null;
  role: string | null;
  organisations: string[];
}

export function parsePerson(json: string): Person | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded)) {
    return null;
  }
  const chosen = textOf(decoded, "personName");
  const name = chosen === textOf(decoded, "person") ? textOf(decoded, "name") : chosen;
  return {
    name: name || null,
    role: textOf(decoded, "role") || null,
    organisations: textList(decoded, "organisations"),
  };
}

export const whoamiVerb = family("whoami").read("", parsePerson, { json: true });
