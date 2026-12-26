import type { Failure } from "../daemon";
import type { Language, MessageKey } from "../i18n";
import { pluginRead } from "../verbs/call";
import {
  type AgentBot,
  type BotChanges,
  type BotSetting,
  type BotSettings,
  botSetCall,
  botShowCall,
  parseAgentBot,
  pendingChanges,
  problemOf,
  settingsOf,
} from "./agentBot";
import type { AgentWriteFailure } from "./agentFields";
import type { Gateway } from "./agentProfile";
import type { AgentStudio } from "./agentStudio";
import { writeAgent } from "./agentWrite";
import { whileBusy } from "./busy";
import { daemonResource } from "./daemonResource.svelte";
import type { Reading } from "./listing";

export interface BotBenchOptions {
  language: Language;
  online: () => boolean;
  shown: () => boolean;
  studio: () => AgentStudio;
  agent: () => string;
  gateways: () => readonly Gateway[];
}

interface Draft {
  changes: BotChanges;
  refusal: AgentWriteFailure | null;
}

const untouched: Draft = { changes: {}, refusal: null };

function typedSince(sent: BotChanges, changes: BotChanges): BotChanges {
  return Object.fromEntries(
    Object.entries(changes).filter(([setting, value]) => sent[setting as BotSetting] !== value),
  );
}

export class BotBench {
  readonly #options: BotBenchOptions;
  readonly #read;
  #picked = $state<string | null>(null);
  #drafts = $state.raw<Readonly<Record<string, Draft>>>({});
  #saving = $state(false);

  constructor(options: BotBenchOptions) {
    this.#options = options;
    this.#read = daemonResource<AgentBot | null>(() => this.#load(), {
      online: options.online,
      key: () => (this.#readable ? this.#key : ""),
    });
  }

  get gateway(): Gateway | null {
    const gateways = this.#options.gateways();
    return gateways.find((gateway) => gateway.kind === this.#picked) ?? gateways[0] ?? null;
  }

  get bot(): AgentBot | null {
    return this.#read.value;
  }

  get failure(): Failure | null {
    return this.#read.failure;
  }

  get loading(): boolean {
    return this.#readable && this.#read.reading === null;
  }

  get writable(): boolean {
    return this.#options.studio().announced.has("writeBot");
  }

  get saving(): boolean {
    return this.#saving;
  }

  get settings(): BotSettings | null {
    return this.bot === null ? null : { ...settingsOf(this.bot), ...this.#draft.changes };
  }

  get pending(): BotChanges {
    return this.bot === null ? {} : pendingChanges(settingsOf(this.bot), this.#draft.changes);
  }

  get dirty(): boolean {
    return Object.keys(this.pending).length > 0;
  }

  get problem(): MessageKey | null {
    if (!this.dirty) {
      return null;
    }
    return this.writable ? problemOf(this.pending) : "agents.bots.unwritable";
  }

  get refusal(): AgentWriteFailure | null {
    return this.#draft.refusal;
  }

  readonly pick = (kind: string): void => {
    this.#picked = kind;
  };

  readonly change = (changes: BotChanges): void => {
    this.#keep(this.#key, { changes: { ...this.#draft.changes, ...changes }, refusal: null });
  };

  readonly clear = (): void => {
    this.#keep(this.#key, untouched);
  };

  readonly reload = (): Promise<void> => this.#read.reload();

  readonly save = async (): Promise<void> => {
    const gateway = this.gateway;
    const sent = this.pending;
    if (gateway === null || this.#saving || !this.dirty || this.problem !== null) {
      return;
    }
    const key = this.#key;
    const call = botSetCall(this.#options.agent(), gateway.kind, sent);
    await whileBusy(
      (saving) => {
        this.#saving = saving;
      },
      async () => {
        const outcome = await writeAgent(call, this.#options.language);
        if (!outcome.ok) {
          this.#keep(key, { changes: this.#draftOf(key).changes, refusal: outcome });
          return;
        }
        if (key === this.#key) {
          await this.reload();
        }
        this.#keep(key, {
          changes: typedSince(sent, this.#draftOf(key).changes),
          refusal: null,
        });
      },
    );
  };

  get #key(): string {
    return JSON.stringify([this.#options.agent(), this.gateway?.kind ?? ""]);
  }

  get #readable(): boolean {
    return (
      this.#options.shown() &&
      this.gateway?.linked === true &&
      this.#options.studio().announced.has("showBot")
    );
  }

  get #draft(): Draft {
    return this.#draftOf(this.#key);
  }

  #draftOf(key: string): Draft {
    return this.#drafts[key] ?? untouched;
  }

  #keep(key: string, draft: Draft): void {
    this.#drafts = { ...this.#drafts, [key]: draft };
  }

  async #load(): Promise<Reading<AgentBot | null>> {
    const gateway = this.gateway;
    if (!this.#readable || gateway === null) {
      return { ok: true, value: null };
    }
    return pluginRead(
      botShowCall(this.#options.agent(), gateway.kind),
      this.#options.language,
      parseAgentBot,
    );
  }
}
