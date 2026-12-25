import type { Failure } from "../daemon";

export class SettingsWrite {
  failure = $state<Failure | null>(null);
  busy = $state<string | null>(null);
  readonly #reload: () => Promise<unknown>;

  constructor(reload: () => Promise<unknown>) {
    this.#reload = reload;
  }

  async run(key: string, write: () => Promise<Failure | null>): Promise<boolean> {
    if (this.busy !== null) {
      return false;
    }
    this.busy = key;
    try {
      this.failure = await write();
      if (this.failure === null) {
        await this.#reload();
      }
      return this.failure === null;
    } finally {
      this.busy = null;
    }
  }
}
