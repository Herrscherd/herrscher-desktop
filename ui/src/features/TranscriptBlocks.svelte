<script lang="ts">
import type { Snippet } from "svelte";
import type { GatewayCheck } from "../model/gateways";
import type { Block, GrantEntry } from "../model/transcript";
import AgentTurn from "./AgentTurn.svelte";
import UserTurn from "./UserTurn.svelte";

interface Props {
  blocks: Block[];
  agent: string;
  account: string;
  model: string;
  effort: string;
  liveActivity: string | null;
  runningFor?: string | null;
  lastKnown?: string | null;
  daemonNow: number | null;
  gatewayChecks?: GatewayCheck[];
  afterSteps?: Snippet<[string]> | undefined;
  threadCountAfter?: (stepsKey: string) => number;
  grantRow?: Snippet<[GrantEntry]> | undefined;
}

let {
  blocks,
  agent,
  account,
  model,
  effort,
  liveActivity,
  runningFor = null,
  lastKnown = null,
  daemonNow,
  gatewayChecks = [],
  afterSteps = undefined,
  threadCountAfter = () => 0,
  grantRow = undefined,
}: Props = $props();
</script>

{#each blocks as block, index (block.key)}
  {#if block.kind === "user"}
    <UserTurn text={block.entry.text} at={block.entry.at} origin={block.entry.origin} checks={gatewayChecks} />
  {:else}
    <AgentTurn
      {agent}
      {account}
      {model}
      {effort}
      items={block.items}
      live={index === blocks.length - 1 ? liveActivity : null}
      {runningFor}
      lastKnown={index === blocks.length - 1 ? lastKnown : null}
      {daemonNow}
      {afterSteps}
      {threadCountAfter}
      {grantRow}
    />
  {/if}
{/each}
