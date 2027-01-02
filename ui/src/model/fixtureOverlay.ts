import { getContext, setContext } from "svelte";
import type { AgentValues } from "./agentFields";
import type { AgentTab } from "./agentTabs";
import type { FirstRunStep } from "./firstRun";
import type { Place } from "./navigation.svelte";
import type { SessionForm } from "./newSession";
import type { HeldMessage } from "./queue";
import type { PanelSurface } from "./surfaceLayout";

export type SessionFormSeed = SessionForm & { branchQuery?: string };

export interface AgentFormSeed {
  name: string;
  color: string;
  template: string;
  vendor: string;
  model: string;
  account: string;
  gateway: string;
}

export interface FixtureOverlay {
  firstRunStep?: FirstRunStep;
  newSession?: boolean;
  palette?: { query: string };
  branch?: boolean;
  modelMenu?: boolean;
  agentMenu?: boolean;
  form?: SessionFormSeed;
  follow?: boolean;
  hostMove?: boolean;
  surfaces?: boolean;
  sessionTools?: boolean;
  surfaceMenu?: boolean;
  surfacePanel?: { session: string; opened: readonly PanelSurface[] };
  mention?: string;
  held?: readonly HeldMessage[];
  agent?: string;
  newAgent?: AgentFormSeed;
  agentTab?: AgentTab;
  agentDraft?: Partial<AgentValues>;
  agentMemoryQuery?: string;
  visited?: readonly Place[];
  notifications?: { read: readonly string[]; toastLeft: number };
}

const overlayKey = Symbol();

export function provideFixtureOverlay(overlay: FixtureOverlay): void {
  setContext(overlayKey, overlay);
}

export function fixtureOverlay(): FixtureOverlay | null {
  if (import.meta.env.MODE !== "fidelity") {
    return null;
  }
  return getContext<FixtureOverlay | undefined>(overlayKey) ?? null;
}
