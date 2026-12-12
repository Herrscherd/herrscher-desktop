import { decodeJson, isRow, text } from "./wire";

export function parseDaemonProbedAt(json: string): number | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded)) {
    return null;
  }
  const probed = Date.parse(text(decoded, "probed_at"));
  return Number.isNaN(probed) ? null : probed;
}

export function parseDaemonVersion(json: string): string | null {
  const decoded = decodeJson(json);
  if (!isRow(decoded)) {
    return null;
  }
  const version = text(decoded, "version");
  return version === "" ? null : version;
}
