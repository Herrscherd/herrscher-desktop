import { type AttachmentCode, commands } from "../bridge/commands";
import { type Refusal, refusalOf, type unexpected } from "./refusal";
import { discardCopies, type StagedFile } from "./stagedCopies";

export const mostAttachments = 8;

export type AttachmentRefusal = Refusal<AttachmentCode | "needs_text" | typeof unexpected>;

const refusalCodes: Record<AttachmentCode, true> = {
  unreadable: true,
  unsupported: true,
  too_large: true,
  not_unicode: true,
  not_copied: true,
  too_many: true,
  no_private_folder: true,
  picker_gone: true,
};

const tooMany: AttachmentRefusal = { code: "too_many", detail: String(mostAttachments) };

export class Attachments {
  files = $state.raw<readonly StagedFile[]>([]);
  refusals = $state.raw<readonly AttachmentRefusal[]>([]);
  choosing = $state(false);
  #closed = false;

  async choose() {
    if (this.choosing) {
      return;
    }
    this.choosing = true;
    this.refusals = [];
    try {
      const picked = await commands.attachFiles(this.files.length);
      this.#hold([...this.files, ...picked.files], picked.refusals);
    } catch (error) {
      this.refusals = [refusalOf(error, refusalCodes)];
    } finally {
      this.choosing = false;
    }
  }

  add(files: readonly StagedFile[]) {
    this.#hold([...this.files, ...files], []);
  }

  remove(path: string) {
    const removed = this.files.filter((file) => file.path === path);
    this.files = this.files.filter((file) => file.path !== path);
    this.refusals = [];
    void discardCopies(removed);
  }

  take(): readonly StagedFile[] {
    const taken = this.files;
    this.files = [];
    this.refusals = [];
    return taken;
  }

  discard() {
    void discardCopies(this.take());
  }

  close(sent: readonly StagedFile[] = []) {
    this.#closed = true;
    const kept = new Set(sent);
    void discardCopies(this.take().filter((file) => !kept.has(file)));
  }

  giveBack(files: readonly StagedFile[]) {
    this.#hold([...files, ...this.files], this.refusals);
  }

  needText() {
    if (this.files.length > 0) {
      this.refusals = [{ code: "needs_text", detail: "" }];
    }
  }

  #hold(files: readonly StagedFile[], refusals: readonly AttachmentRefusal[]) {
    if (this.#closed) {
      void discardCopies(files);
      return;
    }
    const extra = files.slice(mostAttachments);
    this.files = files.slice(0, mostAttachments);
    this.refusals =
      extra.length > 0 && refusals.every((refusal) => refusal.code !== "too_many")
        ? [...refusals, tooMany]
        : refusals;
    void discardCopies(extra);
  }
}
