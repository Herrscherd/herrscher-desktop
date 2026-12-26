<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  fid?: string | undefined;
  children: Snippet;
  detail?: Snippet | undefined;
  detailFid?: string | undefined;
  footer: Snippet;
}

let { fid = undefined, children, detail = undefined, detailFid = undefined, footer }: Props = $props();
</script>

<div class="panel" data-fid={fid}>
  <div class="columns">
    <div class="choices">{@render children()}</div>
    {#if detail !== undefined}
      <div class="detail" data-fid={detailFid}>{@render detail()}</div>
    {/if}
  </div>
  <div class="foot">{@render footer()}</div>
</div>

<style>
  .panel {
    position: absolute;
    left: var(--space-12);
    bottom: max(72px, 100% - var(--space-8));
    z-index: 5;
    width: calc(100% + var(--space-12));
    overflow: hidden;
    container-type: inline-size;
    border: 1px solid var(--line2);
    border-radius: 10px;
    background: var(--pop);
    box-shadow: var(--popover-shadow);
  }

  .columns {
    display: flex;
  }

  .choices {
    flex: 0 0 var(--size-372);
    min-width: 0;
    padding: var(--space-4);
    border-right: 1px solid var(--line);
  }

  .choices:last-child {
    flex: 1 1 auto;
    border-right: 0;
  }

  .detail {
    flex: 1 1 auto;
    min-width: 0;
    padding: var(--space-12) var(--space-14);
    display: flex;
    flex-direction: column;
    gap: var(--space-10);
  }

  .foot {
    height: 32px;
    padding: 0 var(--space-12);
    display: flex;
    align-items: center;
    gap: var(--space-12);
    border-top: 1px solid var(--line);
    background: var(--foot);
    color: var(--di);
    font-size: var(--fs-11);
    white-space: nowrap;
    overflow: hidden;
  }

  @container (max-width: 620px) {
    .choices {
      flex: 1 1 auto;
      border-right: 0;
    }

    .detail {
      display: none;
    }
  }
</style>
