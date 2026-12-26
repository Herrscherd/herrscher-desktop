export type TerminalInk = "plain" | "dim" | "quiet" | "ok" | "warn" | "err" | "info" | "agent";

export interface TerminalRun {
  text: string;
  ink: TerminalInk;
}

export type TerminalLine = readonly TerminalRun[];

const escapeCode = String.fromCharCode(27);
const bell = String.fromCharCode(7);
const controls = new RegExp(
  `${escapeCode}\\[([0-9;?]*)([A-Za-z])|${escapeCode}\\][^${bell}${escapeCode}]*(?:${bell}|${escapeCode}\\\\)`,
);

const inksByCode = new Map<string, TerminalInk>([
  ["2", "dim"],
  ["90", "quiet"],
  ["31", "err"],
  ["91", "err"],
  ["32", "ok"],
  ["92", "ok"],
  ["33", "warn"],
  ["93", "warn"],
  ["34", "info"],
  ["94", "info"],
  ["36", "info"],
  ["96", "info"],
  ["35", "agent"],
  ["95", "agent"],
  ["", "plain"],
  ["0", "plain"],
  ["22", "plain"],
  ["39", "plain"],
]);

function inkAfter(ink: TerminalInk, codes: string): TerminalInk {
  return codes
    .split(";")
    .reduce<TerminalInk>((current, code) => inksByCode.get(code) ?? current, ink);
}

function shownPart(line: string): string {
  const whole = line.endsWith("\r") ? line.slice(0, -1) : line;
  return whole.slice(whole.lastIndexOf("\r") + 1);
}

export function terminalLines(output: string): TerminalLine[] {
  let ink: TerminalInk = "plain";
  return output.split("\n").map((line) => {
    const runs: TerminalRun[] = [];
    let rest = shownPart(line);
    while (rest !== "") {
      const control = controls.exec(rest);
      const end = control?.index ?? rest.length;
      if (end > 0) {
        runs.push({ text: rest.slice(0, end), ink });
      }
      if (control === null) {
        break;
      }
      if (control[2] === "m") {
        ink = inkAfter(ink, control[1] ?? "");
      }
      rest = rest.slice(end + control[0].length);
    }
    return runs;
  });
}
