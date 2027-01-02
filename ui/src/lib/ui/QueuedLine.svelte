<script lang="ts">
import type { Snippet } from "svelte";
import Icon from "./Icon.svelte";
import type { IconGlyph } from "./icons";

interface Props {
  icon: IconGlyph;
  label: string;
  text: string;
  actions?: Snippet;
  fid?: string | undefined;
}

let { icon, label, text, actions, fid }: Props = $props();
</script>

<div class="queued" data-fid={fid}>
  <Icon glyph={icon} size={13} tone="mu" />
  <span class="label">{label}</span>
  <span class="text">{text}</span>
  {#if actions}
    <span class="actions">{@render actions()}</span>
  {/if}
</div>

<style>
  .queued {
    min-height: 36px;
    padding: 0 var(--space-6) 0 var(--space-12);
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-8);
    border-radius: 10px;
    background: var(--card);
    box-shadow: inset 0 0 0 1px var(--line);
  }

  .label {
    flex: none;
    margin-block: var(--space-8);
    font-size: var(--fs-11);
    color: var(--mu);
    white-space: nowrap;
  }

  .text {
    flex: 1 1 8em;
    min-width: 0;
    margin-block: var(--space-8);
    font-size: var(--fs-12-5);
    color: var(--queued);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .actions {
    flex: none;
    display: flex;
    align-items: center;
    gap: var(--space-8);
    margin-block: var(--space-6);
    margin-inline-start: auto;
  }

  @media (max-width: 560px) {
    .queued {
      row-gap: 0;
    }
  }
</style>
