import type { ComposerCompletion, ComposerMark } from "../lib/ui";
import type { FileCompletion } from "./fileCompletion.svelte";
import type { MentionCompletion } from "./mentionCompletion.svelte";

export type TokenMenu = MentionCompletion | FileCompletion;

export class ComposerCompletions implements ComposerCompletion {
  readonly #mentions: MentionCompletion;
  readonly #files: FileCompletion;

  constructor(mentions: MentionCompletion, files: FileCompletion) {
    this.#mentions = mentions;
    this.#files = files;
  }

  get current(): TokenMenu | null {
    if (this.#mentions.open) {
      return this.#mentions;
    }
    return this.#files.open ? this.#files : null;
  }

  get open(): boolean {
    return this.current !== null;
  }

  get listId(): string {
    return (this.current ?? this.#mentions).listId;
  }

  get activeId(): string | undefined {
    return this.current?.activeId;
  }

  get marks(): readonly ComposerMark[] {
    return [...this.#mentions.marks, ...this.#files.marks];
  }

  keydown(event: KeyboardEvent): boolean {
    return this.current?.keydown(event) ?? false;
  }

  written(caret: number) {
    this.#mentions.written(caret);
    this.#files.written(caret);
  }

  moved(caret: number) {
    this.#mentions.moved(caret);
    this.#files.moved(caret);
  }

  leave() {
    this.#mentions.leave();
    this.#files.leave();
  }
}
