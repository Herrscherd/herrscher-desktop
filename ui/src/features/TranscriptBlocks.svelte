<script lang="ts">
import type { GatewayCheck } from "../model/gateways";
import type { Block } from "../model/transcript";
import AgentTurn from "./AgentTurn.svelte";
import UserTurn from "./UserTurn.svelte";

interface Props {
  blocks: Block[];
  agent: string;
  account: string;
  model: string;
  effort: string;
  liveActivity: string | null;
  daemonNow: number | null;
  gatewayChecks?: GatewayCheck[];
}

let { blocks, agent, account, model, effort, liveActivity, daemonNow, gatewayChecks = [] }: Props = $props();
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
      {daemonNow}
    />
  {/if}
{/each}
