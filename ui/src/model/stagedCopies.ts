import { commands, type StagedFile } from "../bridge/commands";

export type { StagedFile } from "../bridge/commands";

const pathsOf = (files: readonly StagedFile[]) => files.map((file) => file.path);

async function tell(
  command: (paths: string[]) => Promise<unknown>,
  files: readonly StagedFile[],
): Promise<void> {
  if (files.length === 0) {
    return;
  }
  try {
    await command(pathsOf(files));
  } catch {
    return;
  }
}

export function discardCopies(files: readonly StagedFile[]): Promise<void> {
  return tell(commands.discardFiles, files);
}

export function handOverCopies(files: readonly StagedFile[]): Promise<void> {
  return tell(commands.handOverFiles, files);
}

export function attachmentsParam(files: readonly StagedFile[]): string | undefined {
  return files.length === 0 ? undefined : JSON.stringify(pathsOf(files));
}
