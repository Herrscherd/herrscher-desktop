import { type Failure, runCommand } from "../daemon";
import type { Language } from "../i18n";

export type SoulSave =
  | { ok: true }
  | { ok: false; failure: Failure }
  | { ok: false; refused: string };

export async function saveSoul(name: string, soul: string, language: Language): Promise<SoulSave> {
  const outcome = await runCommand(
    ["agent", "set-soul", `--name=${name}`, `--soul=${soul}`],
    language,
  );
  if (!outcome.ok) {
    return { ok: false, failure: outcome.failure };
  }
  if (outcome.reply.kind === "refused") {
    return { ok: false, refused: outcome.reply.reason };
  }
  return { ok: true };
}

export function changedLines(saved: string, draft: string): number[] {
  const before = saved.split("\n");
  const after = draft.split("\n");
  const total = Math.max(before.length, after.length);
  const changed: number[] = [];
  for (let index = 0; index < total; index++) {
    if (before[index] !== after[index]) {
      changed.push(index + 1);
    }
  }
  return changed;
}
