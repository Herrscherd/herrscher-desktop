import type { AgentValues } from "./agentFields";

export class ProfileDraft {
  #agent = $state<string | null>(null);
  #changes = $state.raw<Partial<AgentValues>>({});

  constructor(opened: Partial<AgentValues> = {}) {
    this.#changes = opened;
  }

  follow(agent: string): void {
    if (this.#agent !== null && agent !== this.#agent) {
      this.#changes = {};
    }
    this.#agent = agent;
  }

  valuesOr(saved: AgentValues): AgentValues {
    return { ...saved, ...this.#changes };
  }

  change(changes: Partial<AgentValues>): void {
    this.#changes = { ...this.#changes, ...changes };
  }

  clear(): void {
    this.#changes = {};
  }
}
