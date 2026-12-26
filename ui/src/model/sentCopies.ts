import type { EventFrame } from "./eventFrame";
import type { HeldMessage } from "./queue";
import { discardCopies, handOverCopies } from "./stagedCopies";

type Stage = "sending" | "refused" | "queued" | "read";

interface Reading {
  readonly message: HeldMessage;
  readonly queuedBefore: readonly Reading[];
  stage: Stage;
}

export class SentCopies {
  #readings: readonly Reading[] = [];

  expect(message: HeldMessage) {
    this.forget(message);
    if (message.attached.length > 0) {
      const queuedBefore = this.#readings.filter(
        (reading) => reading.stage === "queued" && reading.message.session === message.session,
      );
      this.#readings = [...this.#readings, { message, queuedBefore, stage: "sending" }];
    }
  }

  accept(message: HeldMessage) {
    const reading = this.#readingOf(message);
    if (reading?.stage === "sending") {
      reading.stage = "queued";
    }
    void handOverCopies(message.attached);
  }

  refuse(message: HeldMessage) {
    const reading = this.#readingOf(message);
    if (reading !== undefined) {
      reading.stage = "refused";
    }
  }

  forget(message: HeldMessage) {
    this.#readings = this.#readings.filter((reading) => reading.message !== message);
  }

  release(message: HeldMessage) {
    this.#drop((reading) => reading.message === message);
  }

  keepSessions(isListed: (name: string) => boolean) {
    this.#drop(
      ({ message, stage }) =>
        (stage === "queued" || stage === "read") && !isListed(message.session),
    );
  }

  hear(frame: EventFrame) {
    if (frame.t === "human") {
      this.#begin(frame.session, frame.text);
    } else if (frame.t === "abandoned" || (frame.t === "reply" && frame.done)) {
      this.#drop(({ message, stage }) => stage === "read" && message.session === frame.session);
    }
  }

  #readingOf(message: HeldMessage): Reading | undefined {
    return this.#readings.find((reading) => reading.message === message);
  }

  #begin(session: string, text: string) {
    const begins = this.#readings.find(
      ({ message, stage }) =>
        (stage === "sending" || stage === "queued") &&
        message.session === session &&
        message.text === text,
    );
    if (begins !== undefined) {
      begins.stage = "read";
      this.#drop((reading) => reading.stage === "queued" && begins.queuedBefore.includes(reading));
    }
  }

  #drop(isOver: (reading: Reading) => boolean) {
    const over = this.#readings.filter(isOver);
    this.#readings = this.#readings.filter((reading) => !over.includes(reading));
    const stillNeeded = new Set(
      this.#readings.flatMap(({ message }) => message.attached.map((file) => file.path)),
    );
    void discardCopies(
      over.flatMap(({ message }) => message.attached).filter((file) => !stillNeeded.has(file.path)),
    );
  }
}
