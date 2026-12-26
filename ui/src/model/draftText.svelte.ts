export class DraftText {
  #draft = $state<string | null>(null);
  readonly #stored: () => string;
  readonly #save: (text: string) => Promise<boolean>;

  constructor(stored: () => string, save: (text: string) => Promise<boolean>) {
    this.#stored = stored;
    this.#save = save;
  }

  get text(): string {
    return this.#draft ?? this.#stored();
  }

  set text(typed: string) {
    this.#draft = typed;
  }

  async commit(): Promise<void> {
    const draft = this.#draft;
    if (draft === null) {
      return;
    }
    const settled = draft.trim() === this.#stored() || (await this.#save(draft.trim()));
    if (settled && this.#draft === draft) {
      this.#draft = null;
    }
  }
}
