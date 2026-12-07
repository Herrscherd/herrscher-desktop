import type { Failure } from "../daemon";
import type { AgentOption } from "./agents";
import type { Listing } from "./listing";

export interface AgentListState {
  agents: AgentOption[];
  failure: Failure | null;
  loaded: boolean;
}

export const emptyAgentList: AgentListState = { agents: [], failure: null, loaded: false };

export function applyAgentListing(
  previous: AgentListState,
  listing: Listing<AgentOption>,
): AgentListState {
  if (listing.ok) {
    return { agents: listing.items, failure: null, loaded: true };
  }
  return { agents: previous.agents, failure: listing.failure, loaded: true };
}
