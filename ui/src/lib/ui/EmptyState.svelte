<script lang="ts">
import type { Snippet } from "svelte";
import Icon from "./Icon.svelte";
import type { IconGlyph } from "./icons";

interface Props {
  glyph: IconGlyph;
  title: string;
  description?: string;
  tone?: "neutral" | "err";
  spin?: boolean;
  actions?: Snippet;
}

let { glyph, title, description, tone = "neutral", spin = false, actions }: Props = $props();
</script>

<div class="empty" data-variant={tone}>
  <span class="badge"><Icon {glyph} size={20} {spin} /></span>
  <h2 class="title">{title}</h2>
  {#if description}
    <p class="description">{description}</p>
  {/if}
  {#if actions}
    <div class="actions">{@render actions()}</div>
  {/if}
</div>

<style>
  .empty {
    margin: auto;
    max-width: 380px;
    padding: var(--space-24);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-8);
    text-align: center;
  }

  .badge {
    width: 40px;
    height: 40px;
    border-radius: 10px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: var(--card);
    box-shadow: inset 0 0 0 1px var(--line);
    color: var(--mu);
    margin-bottom: var(--space-4);
  }

  .empty[data-variant="err"] .badge {
    color: var(--err-soft);
    box-shadow: inset 0 0 0 1px var(--err-edge);
  }

  .title {
    margin: 0;
    font-size: var(--fs-14);
    font-weight: 500;
    color: var(--fg);
  }

  .description {
    margin: 0;
    font-size: var(--fs-12-5);
    color: var(--mu);
  }

  .actions {
    margin-top: var(--space-8);
    display: flex;
    gap: var(--space-8);
  }
</style>
