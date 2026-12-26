import type { Language } from "../i18n";
import {
  type AgentEdit,
  type AgentValues,
  type AgentWriteFailure,
  agentEdits,
  saveAgentEdits,
  valueKeyOf,
  valuesOf,
} from "./agentFields";
import type { AgentProfile } from "./agentProfile";
import { whileBusy } from "./busy";

type Changes = Partial<AgentValues>;
type ValueKey = keyof AgentValues;

export interface DraftRefusal {
  edit: AgentEdit;
  failure: AgentWriteFailure;
}

export class ProfileDraft {
  #changes = $state.raw<Changes>({});
  #refusal = $state.raw<DraftRefusal | null>(null);
  #saving = $state(false);

  get saving(): boolean {
    return this.#saving;
  }

  get touched(): boolean {
    return Object.keys(this.#changes).length > 0;
  }

  valuesOr(saved: AgentValues): AgentValues {
    return { ...saved, ...this.#changes };
  }

  refusalAmong(edits: readonly AgentEdit[]): DraftRefusal | null {
    const refusal = this.#refusal;
    return refusal !== null && edits.some((edit) => valueKeyOf(edit) === valueKeyOf(refusal.edit))
      ? refusal
      : null;
  }

  readonly change = (changes: Changes): void => {
    this.#changes = { ...this.#changes, ...changes };
    if (this.#refusal !== null && valueKeyOf(this.#refusal.edit) in changes) {
      this.#refusal = null;
    }
  };

  readonly clear = (): void => {
    this.#changes = {};
    this.#refusal = null;
  };

  async save(
    profile: AgentProfile,
    language: Language,
    reread: (name: string) => Promise<void>,
  ): Promise<void> {
    if (this.#saving) {
      return;
    }
    const sent = this.#changes;
    const edits = agentEdits(profile, { ...valuesOf(profile), ...sent });
    this.#refusal = null;
    await whileBusy(
      (saving) => {
        this.#saving = saving;
      },
      () => this.#send(profile, sent, edits, language, reread),
    );
  }

  async #send(
    profile: AgentProfile,
    sent: Changes,
    edits: readonly AgentEdit[],
    language: Language,
    reread: (name: string) => Promise<void>,
  ): Promise<void> {
    const outcome = await saveAgentEdits(profile.name, edits, language);
    const accepted = outcome.ok ? edits : edits.slice(0, outcome.refusedAt);
    const refused = outcome.ok ? undefined : edits[outcome.refusedAt];
    await reread(nameAfter(profile.name, accepted));
    this.#changes = unsettled(this.#changes, sent, edits.slice(accepted.length));
    if (!outcome.ok && refused !== undefined) {
      this.#refusal = { edit: refused, failure: outcome };
    }
  }
}

function nameAfter(name: string, accepted: readonly AgentEdit[]): string {
  return accepted.find((edit) => edit.kind === "rename")?.to ?? name;
}

function unsettled(current: Changes, sent: Changes, unsaved: readonly AgentEdit[]): Changes {
  const held = new Set(unsaved.map(valueKeyOf));
  const kept = (Object.keys(current) as ValueKey[]).filter(
    (key) => held.has(key) || current[key] !== sent[key],
  );
  return Object.fromEntries(kept.map((key) => [key, current[key]]));
}

export class AgentDrafts {
  readonly #byName = new Map<string, ProfileDraft>();

  of(name: string): ProfileDraft {
    const known = this.#byName.get(name);
    if (known !== undefined) {
      return known;
    }
    const fresh = new ProfileDraft();
    this.#byName.set(name, fresh);
    return fresh;
  }

  alias(before: string, after: string): void {
    this.#byName.set(after, this.of(before));
  }

  drop(name: string): void {
    this.#byName.delete(name);
  }
}
