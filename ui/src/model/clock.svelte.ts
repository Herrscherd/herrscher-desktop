export interface RoundTrip {
  sentAt: number;
  receivedAt: number;
  daemonAt: number;
  probe: "shallow" | "deep";
}

interface BestSample {
  roundTrip: number;
  sampledAt: number;
}

export const bestSampleLifetimeMs = 10 * 60 * 1000;

function isFresh(sampledAt: number, now: number): boolean {
  const age = now - sampledAt;
  return age >= 0 && age < bestSampleLifetimeMs;
}

export class DaemonClock {
  #offset = $state<number | null>(null);
  #best: BestSample | null = null;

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
    if (roundTrip < 0) {
      return;
    }
    const best = this.#best;
    if (
      best !== null &&
      roundTrip >= best.roundTrip &&
      isFresh(best.sampledAt, sample.receivedAt)
    ) {
      return;
    }
    this.#offset = (sample.sentAt + sample.receivedAt) / 2 - sample.daemonAt;
    this.#best = { roundTrip, sampledAt: sample.receivedAt };
  }

  get uncertaintyMs(): number | null {
    return this.#best === null ? null : this.#best.roundTrip / 2;
  }

  reset(): void {
    this.#offset = null;
    this.#best = null;
  }

  at(localAt: number): number | null {
    return this.#offset === null ? null : localAt - this.#offset;
  }
}
