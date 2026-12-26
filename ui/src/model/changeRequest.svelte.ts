import type { HeadLock, ReviewedHead } from "./pr";

export type ChangeRequestLock = HeadLock | "diffChanged";

export interface SentChangeRequest {
  headSha: string;
  body: string;
}

export class ChangeRequest {
  body = $state("");
  #writtenOn = $state<string | null>(null);
  readonly #head: () => ReviewedHead;

  constructor(head: () => ReviewedHead) {
    this.#head = head;
  }

  get opened(): boolean {
    return this.#writtenOn !== null;
  }

  get lock(): ChangeRequestLock | null {
    const head = this.#head();
    if (head.kind === "locked") {
      return head.lock;
    }
    return this.opened && head.sha !== this.#writtenOn ? "diffChanged" : null;
  }

  open(): void {
    const head = this.#head();
    if (head.kind === "shown") {
      this.#writtenOn = head.sha;
    }
  }

  close(): void {
    this.#writtenOn = null;
  }

  send(): SentChangeRequest | null {
    const headSha = this.#writtenOn;
    const body = this.body.trim();
    if (headSha === null || this.lock !== null || body === "") {
      return null;
    }
    this.close();
    return { headSha, body };
  }
}
