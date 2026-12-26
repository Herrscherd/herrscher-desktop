import { commands, type EditorCode } from "../bridge/commands";
import { fixtureRequested } from "../fixture/gate";
import { type Refusal, refusalOf, type unexpected } from "./refusal";
import type { Session } from "./sessions";

const editorNames = new Map([
  ["code", "VS Code"],
  ["cursor", "Cursor"],
  ["zed", "Zed"],
  ["codium", "VSCodium"],
  ["windsurf", "Windsurf"],
]);

export function editorName(editor: string | null): string {
  return editor === null ? "" : (editorNames.get(editor) ?? editor);
}

export async function installedEditor(): Promise<string | null> {
  if (fixtureRequested()) {
    return "code";
  }
  try {
    return await commands.installedEditor();
  } catch {
    return null;
  }
}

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
