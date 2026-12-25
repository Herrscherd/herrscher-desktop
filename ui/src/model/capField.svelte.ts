import type { Language } from "../i18n";
import { costFromDraft } from "./executionDefaults";
import { formatAmountInput } from "./format";

export interface StoredCap {
  amount: number;
  max: number;
}

export class CapField {
  #draft = $state<string | null>(null);
  readonly #language: Language;
  readonly #stored: () => StoredCap | null;
  readonly #save: (amount: number) => Promise<boolean>;

  constructor(
    language: Language,
    stored: () => StoredCap | null,
    save: (amount: number) => Promise<boolean>,
  ) {
    this.#language = language;
    this.#stored = stored;
    this.#save = save;
  }

  get text(): string {
    return this.#draft ?? this.#shown();
  }

  set text(typed: string) {
    this.#draft = typed;
  }

  get refused(): boolean {
    const stored = this.#stored();
    return (
      stored !== null && this.#draft !== null && costFromDraft(this.#draft, stored.max) === null
    );
  }

  async commit(): Promise<void> {
    const stored = this.#stored();
    const draft = this.#draft;
    if (stored === null || draft === null) {
      return;
    }
    const amount = costFromDraft(draft, stored.max);
    if (amount === null) {
      return;
    }
    const settled = amount === stored.amount || (await this.#save(amount));
    if (settled && this.#draft === draft) {
      this.#draft = null;
    }
  }

  #shown(): string {
    const amount = this.#stored()?.amount ?? 0;
    return amount === 0 ? "" : formatAmountInput(this.#language, amount);
  }
}
