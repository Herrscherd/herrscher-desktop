import { SvelteMap } from "svelte/reactivity";
import type { Failure } from "../daemon";
import type { Language } from "../i18n";
import { loadAgents, loadMCPServers } from "./creation";
import { type DaemonResource, daemonResource, readingOfListing } from "./daemonResource.svelte";
import type { HealthSource } from "./health.svelte";
import type { Reading } from "./listing";
import { loadMCPRegistry } from "./mcp";
import { connectServer, restartServer, setSessionUse } from "./mcpActions";
import {
  askedServer,
  type SessionToolCounts,
  type SessionToolFacts,
  type SessionToolSet,
  sessionTokens,
  sessionToolSet,
  type ToolOwner,
  toolCounts,
  toolOwner,
} from "./sessionMcp";
import type { Session } from "./sessions";
import { SettingsWrite } from "./settingsWrite.svelte";

export interface SessionToolsOptions {
  language: Language;
  health: Pick<HealthSource, "readSelfTools">;
  online: () => boolean;
  session: () => Session;
  ancestors: () => Session[];
  refresh: () => Promise<unknown>;
  opened?: boolean;
}

const rememberedCuts = new SvelteMap<string, ReadonlySet<string>>();

function rememberCut(session: string, server: string, cut: boolean): void {
  const cuts = new Set(rememberedCuts.get(session));
  if (cut) {
    cuts.add(server);
  } else {
    cuts.delete(server);
  }
  rememberedCuts.set(session, cuts);
}

export async function loadSessionTools(
  options: Pick<SessionToolsOptions, "language" | "health">,
  session: Session,
  ancestors: readonly Session[],
  weighed: boolean,
): Promise<Reading<SessionToolFacts>> {
  const { health, language } = options;
  const [self, agents, registry] = await Promise.all([
    health.readSelfTools(language),
    loadAgents(language).then(readingOfListing),
    loadMCPRegistry(language).then(readingOfListing),
  ]);
  if (!self.ok) {
    return self;
  }
  if (!agents.ok) {
    return agents;
  }
  if (!registry.ok) {
    return registry;
  }
  const facts = { self: self.value, agents: agents.value, registry: registry.value };
  const { agent } = toolOwner(session, ancestors, agents.value);
  if (!weighed || agent === "") {
    return { ok: true, value: { ...facts, given: null } };
  }
  const given = await loadMCPServers(language, agent);
  return given.ok ? { ok: true, value: { ...facts, given: given.value } } : given;
}

export class SessionTools {
  readonly #options: SessionToolsOptions;
  #openFor = $state<string | null>(null);
  readonly facts: DaemonResource<SessionToolFacts>;
  readonly write: SettingsWrite;

  readonly session = $derived.by(() => this.#options.session());
  readonly open = $derived.by(() => this.#openFor === this.session.name);
  readonly owner = $derived.by((): ToolOwner | null =>
    this.facts.value === null
      ? null
      : toolOwner(this.session, this.#options.ancestors(), this.facts.value.agents),
  );
  readonly set = $derived.by((): SessionToolSet | null =>
    this.facts.value === null || this.owner === null
      ? null
      : sessionToolSet(this.session, this.owner, this.facts.value),
  );
  readonly cutsAnnounced = $derived.by(() => (this.session.mcp?.off ?? null) !== null);
  readonly off = $derived.by(
    (): ReadonlySet<string> =>
      new Set(this.session.mcp?.off ?? rememberedCuts.get(this.session.name) ?? []),
  );
  readonly counts = $derived.by((): SessionToolCounts | null =>
    this.set === null ? null : toolCounts(this.set, this.off),
  );
  readonly tokens = $derived.by(() =>
    this.set === null ? null : sessionTokens(this.set, this.off, this.facts.value?.given ?? null),
  );
  readonly asked = $derived.by(() =>
    this.set === null ? null : askedServer(this.session.mcp?.wanted, this.set, this.off),
  );
  readonly shown = $derived.by(() => {
    if (this.open || this.facts.failure !== null) {
      return true;
    }
    return (
      this.facts.value !== null &&
      (this.set === null || this.set.self !== null || this.set.servers.length > 0)
    );
  });

  constructor(options: SessionToolsOptions) {
    this.#options = options;
    if (options.opened) {
      this.#openFor = options.session().name;
    }
    this.facts = daemonResource(
      () => loadSessionTools(options, this.session, options.ancestors(), this.open),
      { online: options.online, key: () => this.session.name },
    );
    this.write = new SettingsWrite(() => Promise.all([options.refresh(), this.facts.reload()]));
  }

  get online(): boolean {
    return this.#options.online();
  }

  show(): void {
    this.#openFor = this.session.name;
    this.write.failure = null;
    if (this.online) {
      void this.facts.reload();
    }
  }

  close(): void {
    this.#openFor = null;
  }

  connect(server: string): Promise<boolean> {
    return this.write.run(server, () => connectServer(server, this.#options.language));
  }

  restart(server: string): Promise<boolean> {
    return this.write.run(server, () => restartServer(server, this.#options.language));
  }

  use(server: string, available: boolean): Promise<boolean> {
    const session = this.session.name;
    return this.write.run(server, async (): Promise<Failure | null> => {
      const failure = await setSessionUse(server, session, available, this.#options.language);
      if (failure === null) {
        rememberCut(session, server, !available);
      }
      return failure;
    });
  }
}
