import type { Language } from "../i18n";
import { parseContent } from "./gallery";
import { type BankAddress, contentArgv } from "./galleryArgv";
import { reading } from "./listing";

const contentLanes = 6;

export class GalleryImages {
  shown = $state<Record<string, string>>({});

  readonly #language: Language;
  readonly #wanted = new Set<string>();
  #waiting: string[] = [];
  #lanes = 0;

  constructor(language: Language) {
    this.#language = language;
  }

  want(address: BankAddress, hashes: readonly string[]): void {
    for (const hash of hashes) {
      if (hash !== "" && !this.#wanted.has(hash)) {
        this.#wanted.add(hash);
        this.#waiting.push(hash);
      }
    }
    this.hasten(hashes);
    while (this.#lanes < contentLanes && this.#waiting.length > 0) {
      this.#lanes += 1;
      void this.#drain(address);
    }
  }

  hasten(hashes: readonly string[]): void {
    if (this.#waiting.length > 0) {
      const waiting = new Set(this.#waiting);
      const first = new Set(hashes.filter((hash) => waiting.has(hash)));
      this.#waiting = [...first, ...this.#waiting.filter((hash) => !first.has(hash))];
    }
  }

  keepOnly(hashes: readonly string[]): void {
    const kept = new Set(hashes);
    this.#waiting = this.#waiting.filter((hash) => kept.has(hash));
    for (const hash of this.#wanted) {
      if (!kept.has(hash)) {
        this.#wanted.delete(hash);
        delete this.shown[hash];
      }
    }
  }

  async #drain(address: BankAddress): Promise<void> {
    for (let hash = this.#waiting.shift(); hash !== undefined; hash = this.#waiting.shift()) {
      const read = await reading(
        contentArgv(address, hash),
        this.#language,
        parseContent,
        `${address.family} content`,
      );
      if (!read.ok) {
        this.#wanted.delete(hash);
      } else if (this.#wanted.has(hash)) {
        this.shown[hash] = read.value;
      }
    }
    this.#lanes -= 1;
  }
}
