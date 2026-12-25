import type { PatchLine } from "./review";
import { type CodeRun, type CodeSpan, grammarOf, scanLine } from "./syntax";

export type DiffSide = "old" | "new";

export type LineColours = (line: PatchLine, side: DiffSide) => CodeRun[];

type ColouredLine = Record<DiffSide, CodeRun[]>;

export function lineColours(lines: PatchLine[], path: string): LineColours {
  const language = grammarOf(path);
  const coloured = new Map<PatchLine, ColouredLine>();
  let open: Record<DiffSide, CodeSpan | null> = { old: null, new: null };
  let scanned = 0;

  function scanSide(line: PatchLine, side: DiffSide): CodeRun[] {
    const { runs, open: left } = scanLine(line.text.slice(1), language, open[side]);
    open[side] = left;
    return runs;
  }

  function scanNext(line: PatchLine): ColouredLine {
    switch (line.kind) {
      case "removed": {
        const runs = scanSide(line, "old");
        return { old: runs, new: runs };
      }
      case "added": {
        const runs = scanSide(line, "new");
        return { old: runs, new: runs };
      }
      case "context": {
        if (open.old !== open.new) {
          return { old: scanSide(line, "old"), new: scanSide(line, "new") };
        }
        const runs = scanSide(line, "new");
        open.old = open.new;
        return { old: runs, new: runs };
      }
      case "hunk":
        open = { old: null, new: null };
        return plainLine(line);
      case "meta":
        return plainLine(line);
    }
  }

  return (line, side) => {
    for (
      let next = lines[scanned];
      next !== undefined && !coloured.has(line);
      next = lines[scanned]
    ) {
      coloured.set(next, scanNext(next));
      scanned++;
    }
    return coloured.get(line)?.[side] ?? [];
  };
}

function plainLine(line: PatchLine): ColouredLine {
  const runs: CodeRun[] = [{ kind: "plain", text: line.text }];
  return { old: runs, new: runs };
}
