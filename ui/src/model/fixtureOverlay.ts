import { getContext, setContext } from "svelte";
import type { AgentValues } from "./agentFields";
import type { AgentTab } from "./agentTabs";
import type { Place } from "./navigation.svelte";
import type { ModelChoice, SessionDraft } from "./newSession";

export type SessionFormSeed = Partial<
  Pick<SessionDraft, "prompt" | "account" | "approvals" | "costCap" | "host" | "gateways">
> & { model?: ModelChoice; branchQuery?: string };

export interface FixtureOverlay {
  newSession?: boolean;
  palette?: boolean;
  branch?: boolean;
  modelMenu?: boolean;
  agentMenu?: boolean;
  project?: string;
  form?: SessionFormSeed;
  follow?: boolean;
  surfaces?: boolean;
  agent?: string;
  agentTab?: AgentTab;
  agentDraft?: Partial<AgentValues>;
  agentMemoryQuery?: string;
  visited?: readonly Place[];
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
