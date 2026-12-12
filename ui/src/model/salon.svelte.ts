import { type EventFollow, followEvents } from "../daemon";
import type { DaemonClock } from "./clock";
import { decodeEventLine, sessionOf } from "./eventFrame";
import { daemonInstantOf, emptyTranscript, foldEvent, type Transcript } from "./events";

export type OpenFollow = (name: string, onLine: (line: string) => void) => EventFollow;

export function followSession(name: string, onLine: (line: string) => void): EventFollow {
  return followEvents({ session: name, since: 0 }, onLine);
}

export class Salon {
  transcripts: Record<string, Transcript> = $state({});
  readonly #clock: DaemonClock;
  readonly #open: OpenFollow;
  readonly #follows = new Map<string, EventFollow>();

  constructor(clock: DaemonClock, open: OpenFollow = followSession) {
    this.#clock = clock;
    this.#open = open;
  }

  get following(): string[] {
    return [...this.#follows.keys()];
  }

  sync(names: readonly string[]) {
    for (const name of this.following) {
      if (!names.includes(name)) {
        this.#stop(name);
      }
    }
    for (const name of names) {
      if (!this.#follows.has(name)) {
        this.#start(name);
      }
    }
  }

  close() {
    this.sync([]);
  }

  #start(name: string) {
    this.transcripts[name] = emptyTranscript();
    this.#follows.set(
      name,
      this.#open(name, (line) => this.#receive(name, line)),
    );
  }

  #stop(name: string) {
    const follow = this.#follows.get(name);
    this.#follows.delete(name);
    delete this.transcripts[name];
    void follow?.stop();
  }

  #receive(name: string, line: string) {
    const transcript = this.transcripts[name];
    const decoded = decodeEventLine(line);
    if (transcript === undefined || decoded.kind !== "frame") {
      return;
    }
    const session = sessionOf(decoded);
    if (session !== null && session !== "" && session !== name) {
      return;
    }
    if (decoded.frame.t === "caught_up") {
      this.#clock.settle();
    }
    const observedAt = Date.now();
    this.#clock.observe(observedAt, daemonInstantOf(decoded.frame));
    foldEvent(transcript, decoded.frame, this.#clock.at(observedAt));
  }
}
