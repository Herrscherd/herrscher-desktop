import type { Language, MessageKey } from "../i18n";
import { agentDirectory } from "./agentDirectory.svelte";
import {
  type AgentEdit,
  type AgentValues,
  agentEdits,
  valueProblems,
  valuesOf,
} from "./agentFields";
import { type AgentProfile, loadAgentProfile } from "./agentProfile";
import { type AgentOption, currentAgent, filterAgents } from "./agents";
import { loadAgents } from "./creation";
import { type DaemonResource, daemonResource } from "./daemonResource.svelte";
import type { AgentDrafts, DraftRefusal } from "./profileDraft.svelte";

export interface PendingProfile {
  values: AgentValues;
  edits: readonly AgentEdit[];
  problem: MessageKey | null;
  refusal: DraftRefusal | null;
  dirty: boolean;
}

export interface WorkbenchOptions {
  language: Language;
  online: () => boolean;
  drafts: AgentDrafts;
  opened?: string | null;
}

export class AgentWorkbench {
  query = $state("");
  #picked = $state.raw<readonly string[]>([]);
  readonly #language: Language;
  readonly #drafts: AgentDrafts;
  readonly directory: DaemonResource<AgentOption[]>;
  readonly profile: DaemonResource<AgentProfile>;

  readonly agents = $derived.by(() => this.directory.value ?? []);
  readonly visible = $derived.by(() => filterAgents(this.agents, this.query));
  readonly current = $derived.by(() => {
    const listed = this.#picked.find((name) => this.visible.some((agent) => agent.name === name));
    return currentAgent(this.visible, listed ?? null);
  });
  readonly #shown = $derived.by(() => this.current?.name ?? null);
  readonly draft = $derived.by(() => (this.#shown === null ? null : this.#drafts.of(this.#shown)));
  readonly pending = $derived.by((): PendingProfile | null => {
    const profile = this.profile.value;
    const draft = this.draft;
    if (profile === null || draft === null) {
      return null;
    }
    const values = draft.valuesOr(valuesOf(profile));
    const edits = agentEdits(profile, values);
    const others = this.agents.map((agent) => agent.name).filter((name) => name !== profile.name);
    const problem = valueProblems(values, others)[0] ?? null;
    return {
      values,
      edits,
      problem,
      refusal: draft.refusalAmong(edits),
      dirty: edits.length > 0 || (draft.touched && problem !== null),
    };
  });

  constructor({ language, online, drafts, opened = null }: WorkbenchOptions) {
    this.#language = language;
    this.#drafts = drafts;
    this.#picked = opened === null ? [] : [opened];
    this.directory = agentDirectory(() => loadAgents(language), online);
    this.profile = daemonResource(
      async () => {
        const outcome = await loadAgentProfile(this.#shown ?? "", language);
        return outcome.ok ? { ok: true, value: outcome.profile } : outcome;
      },
      { online: () => online() && this.#shown !== null, key: () => this.#shown ?? "" },
    );
  }

  pick(name: string): void {
    this.#picked = [name];
  }

  async show(name: string): Promise<void> {
    this.query = "";
    this.#picked = this.#shown === null ? [name] : [name, this.#shown];
    await this.directory.reload();
  }

  async deleted(name: string): Promise<void> {
    this.#drafts.drop(name);
    if (this.#shown === name) {
      this.query = "";
      this.#picked = [];
    }
    await this.directory.reload();
  }

  async refresh(): Promise<void> {
    await this.directory.reload();
    await this.#rereadProfile();
  }

  async save(): Promise<void> {
    const profile = this.profile.value;
    const draft = this.draft;
    if (profile === null || draft === null || this.pending?.problem !== null) {
      return;
    }
    await draft.save(profile, this.#language, (after) => this.#rereadSaved(profile.name, after));
  }

  async #rereadSaved(before: string, after: string): Promise<void> {
    if (this.#shown === before) {
      this.query = "";
      this.#picked = [after, before];
    }
    if (after !== before) {
      this.#drafts.alias(before, after);
    }
    await this.directory.reload();
    if (after !== before) {
      this.#drafts.drop(before);
    }
    if (this.#shown === before || this.#shown === after) {
      await this.#rereadProfile();
    }
  }

  async #rereadProfile(): Promise<void> {
    if (this.#shown !== null) {
      await this.profile.reload();
    }
  }
}
