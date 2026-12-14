export const learnSetting = "TERMINAL_LEARN";

const defaultEnabled = true;
const trueWords: readonly string[] = ["1", "t", "T", "TRUE", "true", "True"];
const falseWords: readonly string[] = ["0", "f", "F", "FALSE", "false", "False"];

export function parseLearnSetting(text: string): boolean {
  const line = text.split("\n").find((candidate) => candidate.startsWith(`${learnSetting}=`));
  if (line === undefined) {
    return defaultEnabled;
  }
  const word = line.slice(learnSetting.length + 1).trim();
  if (trueWords.includes(word)) {
    return true;
  }
  if (falseWords.includes(word)) {
    return false;
  }
  return defaultEnabled;
}

export function learnReadArgv(): string[] {
  return ["env", "get", learnSetting];
}

export function learnWriteArgv(enabled: boolean): string[] {
  return ["env", "set", `--key=${learnSetting}`, `--value=${enabled ? "true" : "false"}`];
}
