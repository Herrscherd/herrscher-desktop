import type { Failure } from "../daemon";

export class SettingsWrite {
  failure = $state<Failure | null>(null);
  busy = $state<string | null>(null);
  readonly #reload: () => Promise<unknown>;
  readonly #waiting: (() => void)[] = [];

  constructor(reload: () => Promise<unknown>) {
    this.#reload = reload;
  }

  async run(key: string, write: () => Promise<Failure | null>): Promise<boolean> {
    const queued = this.busy !== null;
    if (queued) {
      await new Promise<void>((resolve) => this.#waiting.push(resolve));
    }
    this.busy = key;
    try {
      const failure = await write();
      if (failure !== null || !queued) {
        this.failure = failure;
      }
      if (failure === null) {
        await this.#reload();
      }
      return failure === null;
    } finally {
      this.#startNext();
    }
  }

  #startNext() {
    const next = this.#waiting.shift();
    if (next === undefined) {
      this.busy = null;
      return;
    }
    next();
  }
}
