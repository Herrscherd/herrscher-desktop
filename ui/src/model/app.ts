import { decodeJson, isRow, text } from "./wire";

export function parseDaemonVersion(json: string): string | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded)) {
    return null;
  }
  const version = text(decoded, "version");
  return version === "" ? null : version;
}
