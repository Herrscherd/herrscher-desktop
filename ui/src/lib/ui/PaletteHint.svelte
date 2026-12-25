<script lang="ts">
import type { Fidable } from "./fid";
import Kbd from "./Kbd.svelte";

interface Props extends Fidable {
  keys: string[];
  label: string;
}

let { fid = undefined, keys, label }: Props = $props();
</script>

<span class="hint" data-fid={fid}>
  {#each keys as key (key)}
    <Kbd>{key}</Kbd>
  {/each}
  {label}
</span>

<style>
  .hint {
    display: inline-flex;
    align-items: center;
    gap: var(--space-4);
    white-space: nowrap;
  }
</style>
