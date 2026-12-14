export class ReplyDraft {
  #agent = $state<string | null>(null);
  #value = $state<string | null>(null);

  follow(agent: string): void {
    if (agent !== this.#agent) {
      this.#agent = agent;
      this.#value = null;
    }
  }

  valueOr(saved: string): string {
    return this.#value ?? saved;
  }

  set(value: string | null): void {
    this.#value = value;
  }
}
