<script lang="ts">
import type { Snippet } from "svelte";
import Icon from "./Icon.svelte";
import type { IconGlyph } from "./icons";

interface Props {
  icon: IconGlyph;
  label: string;
  text: string;
  actions?: Snippet;
}

let { icon, label, text, actions }: Props = $props();
</script>

<div class="queued">
  <Icon glyph={icon} size={13} tone="mu" />
  <span class="label">{label}</span>
  <span class="text">{text}</span>
  {#if actions}
    {@render actions()}
  {/if}
</div>

<style>
  .queued {
    height: 36px;
    padding: 0 var(--space-6) 0 var(--space-12);
    display: flex;
    align-items: center;
    gap: var(--space-8);
    border-radius: 10px;
    background: var(--card);
    box-shadow: inset 0 0 0 1px var(--line);
  }

  .label {
    flex: none;
    font-size: var(--fs-11);
    color: var(--mu);
    white-space: nowrap;
  }

  .text {
    flex: 1 1 auto;
    min-width: 0;
    font-size: var(--fs-12-5);
    color: var(--queued);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
</style>
