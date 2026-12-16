<script lang="ts">
import Preformatted from "./Preformatted.svelte";

interface Props {
  lead: string;
  detail?: string | undefined;
}

let { lead, detail }: Props = $props();
</script>

<div class="notice" role="alert">
  <span class="lead">{lead}</span>
  {#if detail !== undefined}
    <Preformatted text={detail} />
  {/if}
</div>

<style>
  .notice {
    padding: var(--space-10) var(--space-12);
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
    border-radius: 8px;
    font-size: var(--fs-12-5);
    color: var(--err-soft);
    background: var(--err-wash);
    box-shadow: inset 0 0 0 1px var(--err-edge);
  }

  .lead {
    color: var(--fg);
    font-weight: 500;
  }
</style>
