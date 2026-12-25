import { type EventFollow, type FollowEnd, followEvents } from "../daemon";
import { DaemonClock } from "./clock.svelte";
import { decodeEventLine, sessionOf } from "./eventFrame";
import {
  daemonInstantOf,
  emptyTranscript,
  foldEvent,
  isTurnRunning,
  type Transcript,
} from "./events";

export type OpenFollow = (name: string, onLine: (line: string) => void) => EventFollow;

export type Link = "following" | "reconnecting" | "lost";

const retryDelaysMs = [1_000, 2_000, 4_000, 8_000, 16_000] as const;

export function followSession(name: string, onLine: (line: string) => void): EventFollow {
  return followEvents({ session: name, since: 0 }, onLine);
}

interface Flow {
  follow: EventFollow | null;
  live: boolean;
  retries: number;
  timer: ReturnType<typeof setTimeout> | null;
  clock: DaemonClock;
}

export class Salon {
  transcripts: Record<string, Transcript> = $state({});
  links: Record<string, Link> = $state({});
  arrivals: Record<string, Record<string, number>> = $state({});
  readonly #newClock: (name: string) => DaemonClock;
  readonly #open: OpenFollow;
  readonly #flows = new Map<string, Flow>();
  #folded = 0;

  constructor(
    open: OpenFollow = followSession,
    newClock: (name: string) => DaemonClock = () => new DaemonClock(),
  ) {
    this.#newClock = newClock;
    this.#open = open;
  }

  get following(): string[] {
    return [...this.#flows.keys()];
  }

  isWorking(name: string): boolean {
    const transcript = this.transcripts[name];
    return transcript !== undefined && isTurnRunning(transcript);
  }

  sync(names: readonly string[]) {
    for (const name of this.following) {
      if (!names.includes(name)) {
        this.#stop(name);
      }
    }
    for (const name of names) {
      if (!this.#flows.has(name)) {
        this.#start(name, 0);
      }
    }
  }

  close() {
    this.sync([]);
  }

  #start(name: string, retries: number) {
    this.transcripts[name] = emptyTranscript();
    this.arrivals[name] ??= {};
    this.links[name] = retries === 0 ? "following" : "reconnecting";
    const flow: Flow = {
      follow: null,
      live: false,
      retries,
      timer: null,
      clock: this.#newClock(name),
    };
    this.#flows.set(name, flow);
    flow.follow = this.#open(name, (line) => this.#receive(name, flow, line));
    void flow.follow.ended.then((end) => this.#ended(name, flow, end));
  }

  #stop(name: string) {
    const flow = this.#flows.get(name);
    this.#flows.delete(name);
    delete this.transcripts[name];
    delete this.links[name];
    delete this.arrivals[name];
    if (flow === undefined) {
      return;
    }
    if (flow.timer !== null) {
      clearTimeout(flow.timer);
    }
    void flow.follow?.stop().catch(() => false);
  }

  #ended(name: string, flow: Flow, end: FollowEnd) {
    if (this.#flows.get(name) !== flow || end.kind !== "failed") {
      return;
    }
    flow.follow = null;
    if (flow.retries >= retryDelaysMs.length) {
      this.links[name] = "lost";
      return;
    }
    this.links[name] = "reconnecting";
    const delay = retryDelaysMs[flow.retries] ?? retryDelaysMs[retryDelaysMs.length - 1] ?? 0;
    flow.timer = setTimeout(() => {
      flow.timer = null;
      if (this.#flows.get(name) === flow) {
        this.#start(name, flow.retries + 1);
      }
    }, delay);
  }

  #receive(name: string, flow: Flow, line: string) {
    const transcript = this.transcripts[name];
    const decoded = decodeEventLine(line);
    if (this.#flows.get(name) !== flow || transcript === undefined || decoded.kind !== "frame") {
      return;
    }
    const session = sessionOf(decoded);
    if (session !== null && session !== "" && session !== name) {
      return;
    }
    if (decoded.frame.t === "caught_up") {
      flow.live = true;
      flow.retries = 0;
      this.links[name] = "following";
    }
    const observedAt = Date.now();
    flow.clock.observe(observedAt, daemonInstantOf(decoded.frame), flow.live);
    this.#folded += 1;
    foldEvent(transcript, decoded.frame, flow.clock.at(observedAt));
    this.#stamp(name, transcript, this.#folded);
  }

  #stamp(name: string, transcript: Transcript, folded: number) {
    const known = this.arrivals[name];
    if (known === undefined) {
      return;
    }
    for (const entry of transcript.entries) {
      if (!(entry.key in known)) {
        known[entry.key] = folded;
      }
    }
  }
}
