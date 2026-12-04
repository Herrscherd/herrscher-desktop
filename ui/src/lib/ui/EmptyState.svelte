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
    padding: 24px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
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
    margin-bottom: 4px;
  }

  .empty[data-variant="err"] .badge {
    color: #fca5a5;
    box-shadow: inset 0 0 0 1px rgba(248, 113, 113, 0.3);
  }

  .title {
    margin: 0;
    font-size: 14px;
    font-weight: 500;
    color: var(--fg);
  }

  .description {
    margin: 0;
    font-size: 12.5px;
    color: var(--mu);
  }

  .actions {
    margin-top: 8px;
    display: flex;
    gap: 8px;
  }
</style>
