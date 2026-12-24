import type { AgentOption } from "./agents";
import { type DaemonResource, daemonResource, readingOfListing } from "./daemonResource.svelte";
import type { Listing } from "./listing";

export function agentDirectory(
  load: () => Promise<Listing<AgentOption>>,
  online: () => boolean,
): DaemonResource<AgentOption[]> {
  return daemonResource(() => load().then(readingOfListing), { online });
}
