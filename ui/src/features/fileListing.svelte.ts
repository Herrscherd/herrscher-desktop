import type { Failure } from "../daemon";
import type { Language } from "../i18n";
import { fileRows } from "../model/fileMention";
import { loadSessionFiles } from "../model/sessionFiles";

export interface FileRead {
  files: readonly string[];
  truncated: boolean;
  failure: Failure | null;
  pending: boolean;
  answered: boolean;
}

export interface FileClock {
  wait(milliseconds: number): Promise<void>;
}

export const typingPauseMilliseconds = 150;

const nothingRead: FileRead = {
  files: [],
  truncated: false,
  failure: null,
  pending: false,
  answered: false,
};

export const systemClock: FileClock = {
  wait: (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds)),
};

export class FileListing {
  #read = $state.raw<FileRead>(nothingRead);
  #stamp = 0;
  readonly #language: Language;
  readonly #clock: FileClock;

  constructor(language: Language, clock: FileClock = systemClock) {
    this.#language = language;
    this.#clock = clock;
  }

  get read(): FileRead {
    return this.#read;
  }

  async ask(session: string, query: string): Promise<void> {
    const stamp = ++this.#stamp;
    this.#read = { ...this.#read, pending: true };
    await this.#clock.wait(typingPauseMilliseconds);
    if (stamp !== this.#stamp) {
      return;
    }
    const reading = await loadSessionFiles(session, this.#language, {
      query: query === "" ? undefined : query,
      limit: fileRows,
    });
    if (stamp !== this.#stamp) {
      return;
    }
    this.#read = reading.ok
      ? {
          files: reading.value.files,
          truncated: reading.value.truncated,
          failure: null,
          pending: false,
          answered: true,
        }
      : { files: [], truncated: false, failure: reading.failure, pending: false, answered: true };
  }

  reset() {
    this.#stamp++;
    this.#read = nothingRead;
  }
}
