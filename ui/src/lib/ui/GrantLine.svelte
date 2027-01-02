<script lang="ts">
import type { Snippet } from "svelte";
import Icon from "./Icon.svelte";
import { ShieldCheck } from "./icons";

interface Props {
  children: Snippet;
  source?: Snippet | undefined;
  actions?: Snippet | undefined;
}

let { children, source = undefined, actions = undefined }: Props = $props();
</script>

<div class="grant">
  <Icon glyph={ShieldCheck} size={14} tone="sage" />
  <span class="label">{@render children()}</span>
  {#if source}
    <span class="source">{@render source()}</span>
  {/if}
  {@render actions?.()}
</div>

<style>
  .grant {
    min-height: 40px;
    padding: var(--space-6) var(--space-12);
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-4) var(--space-12);
    border-radius: 10px;
    background: var(--sage-wash);
    box-shadow: inset 0 0 0 1px var(--sage-edge);
  }

  .label {
    flex: 1 1 14em;
    min-width: 0;
    font-size: var(--fs-12-5);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .source {
    display: inline-flex;
    align-items: center;
    gap: var(--space-4);
    min-width: 0;
    flex: 0 1 auto;
    font-size: var(--fs-11);
    color: var(--di);
    white-space: nowrap;
  }
</style>
