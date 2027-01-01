import type { Language, Translate } from "../i18n";
import type { DiscoveredFile } from "./mcpBoard";
import { countedText } from "./mcpServers";

export interface DiscoveredPart {
  kind: "text" | "file" | "server";
  text: string;
}

const fileSlot = "{files}";
const serverSlot = "{names}";
const slots = /(\{files\}|\{names\})/;

function fileParts(files: readonly DiscoveredFile[], language: Language): DiscoveredPart[] {
  return new Intl.ListFormat(language, { type: "conjunction" })
    .formatToParts(files.map((file) => file.label))
    .map(({ type, value }) => ({ kind: type === "element" ? "file" : "text", text: value }));
}

function serverParts(names: readonly string[], t: Translate): DiscoveredPart[] {
  const separator = t("text.clauses", { before: "", after: "" });
  return names.flatMap((name, index): DiscoveredPart[] => [
    ...(index === 0 ? [] : [{ kind: "text" as const, text: separator }]),
    { kind: "server", text: name },
  ]);
}

export function discoveredParts(
  files: readonly DiscoveredFile[],
  language: Language,
  t: Translate,
): DiscoveredPart[] {
  const names = [...new Set(files.flatMap((file) => file.servers))];
  return countedText("mcp.discovered", names.length, language, t)
    .split(slots)
    .flatMap((piece): DiscoveredPart[] => {
      if (piece === fileSlot) {
        return fileParts(files, language);
      }
      return piece === serverSlot ? serverParts(names, t) : [{ kind: "text", text: piece }];
    });
}
