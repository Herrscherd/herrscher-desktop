import type { ComposerCompletion, ComposerMark } from "../lib/ui";
import { ListboxState } from "../lib/ui/listboxState.svelte";
import { listboxKeyAction } from "../model/listbox";
import { closeMention, replaceDraft } from "../model/mention";

export interface TokenDraft {
  start: number;
  end: number;
  query: string;
}

export interface TokenSource {
  readonly text: string;
  write(text: string, caret: number): void;
}

export function isPlainKey(event: KeyboardEvent): boolean {
  return !(event.altKey || event.ctrlKey || event.metaKey || event.shiftKey);
}

export abstract class TokenCompletion<D extends TokenDraft, O> implements ComposerCompletion {
  readonly list = new ListboxState();
  readonly listId: string;
  protected readonly source: TokenSource;
  #caret = $state(0);
  #openAt = $state<number | null>(null);
  #dismissedAt: number | null = null;

  readonly draft: D | null = $derived.by(() => {
    if (this.#openAt === null) {
      return null;
    }
    const draft = this.draftAt(this.source.text, this.#caret);
    return draft?.start === this.#openAt ? draft : null;
  });
  abstract readonly choices: readonly O[];
  readonly active: O | null = $derived.by(
    () => this.choices.find((choice) => this.optionId(choice) === this.list.activeId) ?? null,
  );
  readonly marks: readonly ComposerMark[] = $derived.by(() => {
    const references = this.referenceMarks();
    const draft = this.draft;
    return draft === null
      ? references
      : [...references, { kind: "draft" as const, start: draft.start, end: draft.end }];
  });

  constructor(listId: string, source: TokenSource) {
    this.listId = listId;
    this.source = source;
  }

  protected abstract draftAt(text: string, caret: number): D | null;
  protected abstract startAt(text: string, caret: number): number | null;
  protected abstract tokenFor(option: O, draft: D): string;
  abstract optionId(option: O): string;

  protected referenceMarks(): readonly ComposerMark[] {
    return [];
  }

  get open(): boolean {
    return this.draft !== null;
  }

  get activeId(): string | undefined {
    return this.active === null ? undefined : this.list.activeId;
  }

  written(caret: number) {
    this.#caret = caret;
    const start = this.startAt(this.source.text, caret);
    if (start === null || start !== this.#dismissedAt) {
      this.#dismissedAt = null;
      this.#openAt = start;
    }
  }

  moved(caret: number) {
    this.#caret = caret;
    if (this.startAt(this.source.text, caret) !== this.#openAt) {
      this.#openAt = null;
    }
  }

  leave() {
    this.#openAt = null;
    this.#dismissedAt = null;
  }

  dismiss() {
    this.#dismissedAt = this.#openAt;
    this.#openAt = null;
  }

  choose(option: O) {
    const draft = this.draft;
    if (draft === null) {
      return;
    }
    const written = closeMention(
      replaceDraft(this.source.text, draft, this.tokenFor(option, draft)),
    );
    this.#openAt = null;
    this.write(written);
  }

  keydown(event: KeyboardEvent): boolean {
    if (this.draft === null || !isPlainKey(event)) {
      return false;
    }
    if (event.key === "Escape") {
      this.dismiss();
      return true;
    }
    const press = {
      key: event.key,
      isComposing: false,
      inField: true,
      modified: false,
      launch: false,
    };
    if (this.choices.length === 0 || listboxKeyAction(press) === null) {
      return false;
    }
    this.list.keydown(event);
    return true;
  }

  protected write({ text, caret }: { text: string; caret: number }) {
    this.source.write(text, caret);
    this.#caret = caret;
  }
}
