import type { AgentValues } from "./agentFields";

export class ProfileDraft {
  #agent = $state<string | null>(null);
  #values = $state<AgentValues | null>(null);

  follow(agent: string): void {
    if (agent !== this.#agent) {
      this.#agent = agent;
      this.#values = null;
    }
  }

  valuesOr(saved: AgentValues): AgentValues {
    return this.#values ?? saved;
  }

  set(values: AgentValues | null): void {
    this.#values = values;
  }
}
