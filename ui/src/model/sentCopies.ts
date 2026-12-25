import type { EventFrame } from "./eventFrame";
import type { HeldMessage } from "./queue";
import { discardCopies, handOverCopies } from "./stagedCopies";

interface Reading {
  message: HeldMessage;
  begun: boolean;
}

export class SentCopies {
  #readings: Reading[] = [];

  expect(message: HeldMessage) {
    if (message.attached.length > 0) {
      this.#readings = [...this.#readings, { message, begun: false }];
    }
  }

  accept(message: HeldMessage) {
    void handOverCopies(message.attached);
  }

  forget(message: HeldMessage) {
    this.#readings = this.#readings.filter((reading) => reading.message !== message);
  }

  hear(frame: EventFrame) {
    if (frame.t === "human") {
      this.#begin(frame.session, frame.text);
    } else if (frame.t === "abandoned" || (frame.t === "reply" && frame.done)) {
      this.#end(frame.session);
    }
  }

  #begin(session: string, text: string) {
    const begins = this.#readings.find(
      ({ message, begun }) => !begun && message.session === session && message.text === text,
    );
    if (begins !== undefined) {
      begins.begun = true;
    }
  }

  #end(session: string) {
    const ended = this.#readings.filter(
      ({ message, begun }) => begun && message.session === session,
    );
    this.#readings = this.#readings.filter((reading) => !ended.includes(reading));
    const stillRead = new Set(
      this.#readings.flatMap(({ message }) => message.attached.map((file) => file.path)),
    );
    void discardCopies(
      ended.flatMap(({ message }) => message.attached).filter((file) => !stillRead.has(file.path)),
    );
  }
}
