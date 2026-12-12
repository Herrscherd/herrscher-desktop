export const maxRoundTripMs = 250;

export interface RoundTrip {
  sentAt: number;
  receivedAt: number;
  daemonAt: number;
  probe: "shallow" | "deep";
}

export class DaemonClock {
  #offset: number | null = null;
  #bestRoundTrip: number | null = null;

  observe(observedAt: number, daemonAt: number | null, live: boolean): void {
    if (live && this.#offset === null && daemonAt !== null) {
      this.#offset = observedAt - daemonAt;
    }
  }

  measure(sample: RoundTrip): void {
    if (sample.probe === "deep") {
      return;
    }
    const roundTrip = sample.receivedAt - sample.sentAt;
    if (roundTrip < 0 || roundTrip > maxRoundTripMs) {
      return;
    }
    if (this.#bestRoundTrip !== null && roundTrip >= this.#bestRoundTrip) {
      return;
    }
    this.#offset = (sample.sentAt + sample.receivedAt) / 2 - sample.daemonAt;
    this.#bestRoundTrip = roundTrip;
  }

  get uncertaintyMs(): number | null {
    return this.#bestRoundTrip === null ? null : this.#bestRoundTrip / 2;
  }

  reset(): void {
    this.#offset = null;
    this.#bestRoundTrip = null;
  }

  at(localAt: number): number | null {
    return this.#offset === null ? null : localAt - this.#offset;
  }
}
