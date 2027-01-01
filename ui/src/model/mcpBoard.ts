import type { Language } from "../i18n";
import { type PluginCall, pluginRead } from "../verbs/call";
import type { AgentOption } from "./agents";
import { type DaemonVerb, loadDaemonVerbs, verbAt } from "./commands";
import { loadAgents, loadMCPServers } from "./creation";
import { readingOfListing } from "./daemonResource.svelte";
import { oneOf } from "./health";
import type { HealthSource } from "./health.svelte";
import type { Reading } from "./listing";
import { loadMCPRegistry, type MCPRegistryRow, type SelfToolsCheck } from "./mcp";
import { mcpDiscoverCall, mcpPaths, mcpProvidersCall } from "./mcpPaths";
import type { AgentUses } from "./mcpServers";
import { weightsByAgent } from "./mcpWeights";
import { decodeJson, parseAll, type Row, text, textList } from "./wire";

export type MCPCapability = keyof typeof mcpPaths;

export interface DiscoveredFile {
  file: string;
  label: string;
  servers: string[];
}

export const providerFileStates = ["current", "stale", "consent", "failed"] as const;
export type ProviderFileState = (typeof providerFileStates)[number];

export interface ProviderFile {
  provider: string;
  name: string;
  file: string;
  section: string;
  worktree: boolean;
  tracked: boolean;
  state: ProviderFileState;
}

export interface MCPBoard {
  announced: ReadonlySet<MCPCapability>;
  self: SelfToolsCheck;
  agents: AgentOption[];
  registry: MCPRegistryRow[];
  uses: AgentUses;
  discovered: Reading<DiscoveredFile[]>;
  providers: Reading<ProviderFile[]>;
}

const worktreeScope = "worktree";

function discoveredFileOf(row: Row): DiscoveredFile | null {
  const file = text(row, "file");
  return file === ""
    ? null
    : { file, label: text(row, "label") || file, servers: textList(row, "servers") };
}

function providerFileOf(row: Row): ProviderFile | null {
  const provider = text(row, "provider");
  const file = text(row, "file");
  const state = oneOf(text(row, "state"), providerFileStates);
  return provider === "" || file === "" || state === null
    ? null
    : {
        provider,
        file,
        state,
        name: text(row, "name") || provider,
        section: text(row, "section"),
        worktree: text(row, "scope") === worktreeScope,
        tracked: row.tracked === true,
      };
}

export function parseDiscovered(json: string): DiscoveredFile[] | null {
  return parseAll(decodeJson(json), discoveredFileOf);
}

export function parseProviderFiles(json: string): ProviderFile[] | null {
  return parseAll(decodeJson(json), providerFileOf);
}

export function undeclaredFiles(
  files: readonly DiscoveredFile[],
  registry: readonly MCPRegistryRow[],
): DiscoveredFile[] {
  return files
    .map((file) => ({
      ...file,
      servers: file.servers.filter((name) => !registry.some((server) => server.name === name)),
    }))
    .filter((file) => file.servers.length > 0);
}

function announcedCapabilities(verbs: readonly DaemonVerb[]): ReadonlySet<MCPCapability> {
  const capabilities = Object.keys(mcpPaths) as MCPCapability[];
  return new Set(capabilities.filter((capability) => verbAt(verbs, mcpPaths[capability]) !== null));
}

export async function loadMCPBoard(
  health: Pick<HealthSource, "readSelfTools">,
  language: Language,
): Promise<Reading<MCPBoard>> {
  const [self, verbs, agents, registry] = await Promise.all([
    health.readSelfTools(language),
    loadDaemonVerbs(language).then(readingOfListing),
    loadAgents(language).then(readingOfListing),
    loadMCPRegistry(language).then(readingOfListing),
  ]);
  if (!self.ok) {
    return self;
  }
  if (!verbs.ok) {
    return verbs;
  }
  if (!agents.ok) {
    return agents;
  }
  if (!registry.ok) {
    return registry;
  }
  const announced = announcedCapabilities(verbs.value);
  const readAnnounced = <T>(
    capability: MCPCapability,
    call: PluginCall,
    parse: (json: string) => T[] | null,
  ): Promise<Reading<T[]>> =>
    announced.has(capability)
      ? pluginRead(call, language, parse)
      : Promise.resolve({ ok: true, value: [] });
  const [uses, discovered, providers] = await Promise.all([
    weightsByAgent(
      agents.value.map((agent) => agent.name),
      (name) => loadMCPServers(language, name),
    ),
    readAnnounced("discover", mcpDiscoverCall, parseDiscovered),
    readAnnounced("providers", mcpProvidersCall, parseProviderFiles),
  ]);
  return uses.ok
    ? {
        ok: true,
        value: {
          announced,
          self: self.value,
          agents: agents.value,
          registry: registry.value,
          uses: uses.value,
          discovered,
          providers,
        },
      }
    : uses;
}
