<script lang="ts">
import { Bot, Icon, SvgMark } from "../lib/ui";
import type { AgentOption } from "../model/agents";
import { brandRegistry } from "../model/brandRegistry";
import { vendorNames } from "../model/vendors";

interface Props {
  agent: string;
  agents: AgentOption[];
  size: 11 | 13 | 18;
}

let { agent, agents, size }: Props = $props();

const registry = brandRegistry();
const vendorName = vendorNames();
const backend = $derived(agents.find((option) => option.name === agent)?.backend ?? agent);
const svg = $derived(registry?.brandMark(backend) ?? null);
</script>

{#if svg === null}
  <Icon glyph={Bot} {size} tone="agent" />
{:else}
  <SvgMark {svg} {size} label={vendorName(backend)} />
{/if}
