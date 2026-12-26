<script lang="ts">
import Code from "./Code.svelte";
import type { Fidable } from "./fid";
import Kbd from "./Kbd.svelte";

interface Props extends Fidable {
  keys?: string[];
  prefix?: string | undefined;
  label: string;
}

let { fid = undefined, keys = [], prefix = undefined, label }: Props = $props();
</script>

<span class="hint" data-fid={fid}>
  {#each keys as key (key)}
    <Kbd>{key}</Kbd>
  {/each}
  {#if prefix !== undefined}
    <Code size="sm">{prefix}</Code>
  {/if}
  {label}
</span>

<style>
  .hint {
    display: inline-flex;
    align-items: center;
    gap: var(--space-4);
    white-space: nowrap;
  }

  .hint :global(.kbd + .kbd) {
    margin-left: var(--space-2);
  }
</style>
