import { type AttachmentCode, commands, type StagedFile } from "../bridge/commands";
import { type Refusal, refusalOf } from "./refusal";

export type { StagedFile } from "../bridge/commands";

export const mostAttachments = 8;

export type AttachmentRefusal = Refusal<AttachmentCode | "too_many">;

const refusalCodes: Record<AttachmentCode, true> = {
  unreadable: true,
  unsupported: true,
  too_large: true,
  not_unicode: true,
  picker_gone: true,
};

export function attachmentsParam(files: readonly StagedFile[]): string | undefined {
  return files.length === 0 ? undefined : JSON.stringify(files.map((file) => file.path));
}

export class Attachments {
  files = $state.raw<readonly StagedFile[]>([]);
  refusal = $state.raw<AttachmentRefusal | null>(null);
  choosing = $state(false);
  #message = 0;

  async choose() {
    if (this.choosing) {
      return;
    }
    const message = this.#message;
    this.choosing = true;
    this.refusal = null;
    try {
      const chosen = await commands.attachFiles();
      if (message === this.#message) {
        this.add(chosen);
      }
    } catch (error) {
      if (message === this.#message) {
        this.refusal = refusalOf(error, refusalCodes, "unreadable");
      }
    } finally {
      this.choosing = false;
    }
  }

  add(files: readonly StagedFile[]) {
    const all = [...this.files, ...files];
    this.files = all.slice(0, mostAttachments);
    this.refusal =
      all.length > mostAttachments ? { code: "too_many", detail: String(mostAttachments) } : null;
  }

  remove(path: string) {
    this.files = this.files.filter((file) => file.path !== path);
    this.refusal = null;
  }

  clear() {
    this.#message += 1;
    this.files = [];
    this.refusal = null;
  }
}
