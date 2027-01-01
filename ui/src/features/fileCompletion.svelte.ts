import type { Language } from "../i18n";
import {
  type FileDraft,
  fileDraftAt,
  fileStartAt,
  fileToken,
  holdsQuery,
} from "../model/fileMention";
import type { Session } from "../model/sessions";
import { type FileClock, FileListing } from "./fileListing.svelte";
import { isPlainKey, TokenCompletion, type TokenSource } from "./tokenCompletion.svelte";

export interface FileSource extends TokenSource {
  readonly session: Session;
}

export class FileCompletion extends TokenCompletion<FileDraft, string> {
  readonly listing: FileListing;
  readonly #source: FileSource;
  readonly choices = $derived.by(() => {
    const draft = this.draft;
    return draft === null
      ? []
      : this.listing.read.files.filter((path) => holdsQuery(path, draft.query));
  });

  constructor(listId: string, language: Language, source: FileSource, clock?: FileClock) {
    super(listId, source);
    this.#source = source;
    this.listing = new FileListing(language, clock);
  }

  optionId(path: string): string {
    return `${this.listId}-file-${this.choices.indexOf(path)}`;
  }

  protected draftAt(text: string, caret: number): FileDraft | null {
    return fileDraftAt(text, caret);
  }

  protected startAt(text: string, caret: number): number | null {
    return fileStartAt(text, caret);
  }

  protected tokenFor(path: string): string {
    return fileToken(path);
  }

  override written(caret: number) {
    super.written(caret);
    const draft = this.draft;
    if (draft !== null) {
      void this.listing.ask(this.#source.session.name, draft.query);
    }
  }

  override choose(path: string) {
    super.choose(path);
    this.listing.reset();
  }

  override keydown(event: KeyboardEvent): boolean {
    return super.keydown(event) || this.#awaitsRows(event);
  }

  #awaitsRows(event: KeyboardEvent): boolean {
    return this.open && event.key === "Enter" && isPlainKey(event) && this.listing.read.pending;
  }

  override leave() {
    super.leave();
    this.listing.reset();
  }
}
