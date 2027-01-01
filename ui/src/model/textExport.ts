import { commands, type TextExportCode } from "../bridge/commands";
import type { Failure } from "../daemon";
import { fixtureRequested } from "../fixture/gate";
import { refusalOf, unexpected } from "./refusal";

export type TextExport =
  | { kind: "written"; path: string }
  | { kind: "cancelled" }
  | { kind: "demonstration" }
  | { kind: "failed"; failure: Failure };

const refusalCodes: Record<TextExportCode, true> = { not_written: true, picker_gone: true };

function failureOf(error: unknown): Failure {
  const { code, detail } = refusalOf(error, refusalCodes);
  return code === unexpected
    ? { code: "bridge_rejected", detail: String(error) }
    : { code, detail };
}

export async function exportText(
  title: string,
  name: string,
  content: string,
): Promise<TextExport> {
  if (fixtureRequested()) {
    return { kind: "demonstration" };
  }
  try {
    const path = await commands.saveTextFile(title, name, content);
    return path === null ? { kind: "cancelled" } : { kind: "written", path };
  } catch (error) {
    return { kind: "failed", failure: failureOf(error) };
  }
}

export function datedFileName(stem: string, now: number): string {
  const day = new Date(now);
  const figures = [day.getFullYear(), day.getMonth() + 1, day.getDate()].map((figure) =>
    String(figure).padStart(2, "0"),
  );
  return `${stem}-${figures.join("-")}.json`;
}
