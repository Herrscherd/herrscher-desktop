import { commands, type EditorCode } from "../bridge/commands";
import { type Refusal, refusalOf, type unexpected } from "./refusal";
import type { Session } from "./sessions";

const refusalCodes: Record<EditorCode, true> = {
  not_absolute: true,
  not_a_folder: true,
  none_installed: true,
  launch: true,
};

export function editableFolder(session: Pick<Session, "host" | "worktree">): string | null {
  return session.host === "" && session.worktree !== "" ? session.worktree : null;
}

export async function openInEditor(
  folder: string,
): Promise<Refusal<EditorCode | typeof unexpected> | null> {
  try {
    await commands.openInEditor(folder);
    return null;
  } catch (error) {
    return refusalOf(error, refusalCodes);
  }
}
