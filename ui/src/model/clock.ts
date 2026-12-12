export class DaemonClock {
  #offset: number | null = null;

  observe(observedAt: number, daemonAt: number | null, live: boolean): void {
    if (live && this.#offset === null && daemonAt !== null) {
      this.#offset = observedAt - daemonAt;
    }
  }

  reset(): void {
    this.#offset = null;
  }

  at(localAt: number): number | null {
    return this.#offset === null ? null : localAt - this.#offset;
  }
}
