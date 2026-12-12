export class DaemonClock {
  #offset: number | null = null;
  #live = false;

  settle(): void {
    this.#live = true;
  }

  observe(observedAt: number, daemonAt: number | null): void {
    if (this.#live && this.#offset === null && daemonAt !== null) {
      this.#offset = observedAt - daemonAt;
    }
  }

  at(localAt: number): number {
    return this.#offset === null ? localAt : localAt - this.#offset;
  }
}
