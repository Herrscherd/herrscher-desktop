import type { CommandOutcome } from "../daemon";
import type { Language } from "../i18n";
import { list, reply, sendCall } from "../verbs/call";
import { loadDaemonVerbs } from "./commands";
import { announcesSwitchAndResume } from "./engineSwitch";
import type { EventFrame } from "./eventFrame";
import {
  announcesSendNow,
  announcesSendWaitingNow,
  queueDropVerb,
  queueListVerb,
  sendWaitingNowCall,
  type WaitingMessage,
} from "./waiting";

export type WaitingAction = "editWaiting" | "sendWaitingNow";

type Applied = (session: string, outcome: CommandOutcome, about: WaitingAction) => boolean;

export class WaitingMessages {
  messages = $state.raw<readonly WaitingMessage[]>([]);
  busy = $state(false);
  sendsNow = $state(false);
  sendsWaitingNow = $state(false);
  switchesEngine = $state(false);
  #session: string | null = null;
  #reading = 0;
  readonly #language: Language;
  readonly #applied: Applied;

  constructor(language: Language, applied: Applied) {
    this.#language = language;
    this.#applied = applied;
  }

  open(session: string) {
    this.#session = session;
    void this.#readAbilities();
    void this.load();
  }

  close() {
    this.#session = null;
    this.#reading += 1;
    this.messages = [];
  }

  async #readAbilities() {
    const verbs = await loadDaemonVerbs(this.#language);
    if (verbs.ok) {
      this.sendsNow = announcesSendNow(verbs.items);
      this.sendsWaitingNow = announcesSendWaitingNow(verbs.items);
      this.switchesEngine = announcesSwitchAndResume(verbs.items);
    }
  }

  async load() {
    const session = this.#session;
    if (session === null) {
      return;
    }
    const reading = ++this.#reading;
    const listing = await list(queueListVerb, { name: session }, this.#language);
    if (reading === this.#reading && listing.ok) {
      this.messages = listing.items;
    }
  }

  hear(frame: Extract<EventFrame, { t: "queue" }>) {
    if (frame.op === "taken" || frame.op === "dropped") {
      this.#remove(frame.value);
    }
    void this.load();
  }

  #remove(id: string | null) {
    this.messages = this.messages.filter((message) => message.id !== id);
  }

  drop(id: string): Promise<boolean> {
    return this.#act("editWaiting", id, (name) =>
      reply(queueDropVerb, { name, id }, this.#language),
    );
  }

  sendNow(id: string): Promise<boolean> {
    return this.#act("sendWaitingNow", id, (name) =>
      sendCall(sendWaitingNowCall(name, id), this.#language),
    );
  }

  async #act(
    about: WaitingAction,
    id: string,
    run: (session: string) => Promise<CommandOutcome>,
  ): Promise<boolean> {
    const session = this.#session;
    if (session === null || this.busy) {
      return false;
    }
    this.busy = true;
    try {
      const done = this.#applied(session, await run(session), about);
      if (session === this.#session) {
        if (done) {
          this.#remove(id);
        }
        void this.load();
      }
      return done;
    } finally {
      this.busy = false;
    }
  }
}
