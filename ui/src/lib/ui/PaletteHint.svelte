<script lang="ts">
import Kbd from "./Kbd.svelte";

interface Props {
  keys: string[];
  label: string;
}

let { keys, label }: Props = $props();
</script>

<span class="hint">
  {#each keys as key (key)}
    <Kbd>{key}</Kbd>
  {/each}
  {label}
</span>

<style>
  .hint {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    white-space: nowrap;
  }
</style>
