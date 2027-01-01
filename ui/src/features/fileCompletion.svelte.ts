import type { Language } from "../i18n";
import { type FileDraft, fileDraftAt, fileStartAt, fileToken } from "../model/fileMention";
import type { Session } from "../model/sessions";
import { type FileClock, FileListing } from "./fileListing.svelte";
import { TokenCompletion, type TokenSource } from "./tokenCompletion.svelte";

export interface FileSource extends TokenSource {
  readonly session: Session;
}

export class FileCompletion extends TokenCompletion<FileDraft, string> {
  readonly listing: FileListing;
  readonly #source: FileSource;
  readonly choices = $derived.by(() => (this.draft === null ? [] : this.listing.read.files));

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

  override leave() {
    super.leave();
    this.listing.reset();
  }
}
