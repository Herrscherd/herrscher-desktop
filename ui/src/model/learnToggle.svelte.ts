import type { Failure } from "../daemon";

export class LearnToggle {
  failure = $state<Failure | null>(null);
  readonly #write: (enabled: boolean) => Promise<Failure | null>;
  readonly #reload: () => Promise<unknown>;

  constructor(
    write: (enabled: boolean) => Promise<Failure | null>,
    reload: () => Promise<unknown>,
  ) {
    this.#write = write;
    this.#reload = reload;
  }

  async set(enabled: boolean): Promise<void> {
    this.failure = await this.#write(enabled);
    await this.#reload();
  }
}
