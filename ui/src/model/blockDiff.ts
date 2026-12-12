export type DiffKind = "added" | "removed" | "hunk" | "meta" | "context";

export interface DiffLine {
  kind: DiffKind;
  text: string;
}

export function diffLines(source: string): DiffLine[] {
  return source.split("\n").map((text) => ({ kind: kindOf(text), text }));
}

function kindOf(line: string): DiffKind {
  if (line.startsWith("@@")) {
    return "hunk";
  }
  if (line.startsWith("+++") || line.startsWith("---")) {
    return "meta";
  }
  if (line.startsWith("+")) {
    return "added";
  }
  if (line.startsWith("-")) {
    return "removed";
  }
  return "context";
}
