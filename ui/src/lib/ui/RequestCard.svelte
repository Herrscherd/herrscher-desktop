<script lang="ts">
import type { Snippet } from "svelte";
import Icon from "./Icon.svelte";
import type { IconGlyph } from "./icons";

interface Props {
  glyph: IconGlyph;
  label: string;
  title: string;
  subject?: string;
  deadline: string;
  mark?: Snippet | undefined;
  actions: Snippet;
  children?: Snippet | undefined;
}

let { glyph, label, title, subject = "", deadline, mark = undefined, actions, children = undefined }: Props = $props();
</script>

<section class="request" aria-label={label}>
  <header class="head">
    <span class="tile"><Icon {glyph} size={14} /></span>
    <div class="what">
      <h3 class="title">{title}</h3>
      {#if subject !== ""}<pre class="subject">{subject}</pre>{/if}
    </div>
    {@render mark?.()}
    <span class="deadline">{deadline}</span>
  </header>
  <div class="actions">{@render actions()}</div>
  {@render children?.()}
</section>

<style>
  .request {
    overflow: hidden;
    border: 1px solid color-mix(in srgb, var(--warn) 28%, transparent);
    border-radius: 10px;
    background: linear-gradient(180deg, color-mix(in srgb, var(--warn) 5%, transparent), transparent 60%), var(--card);
  }

  .head {
    display: flex;
    align-items: center;
    gap: var(--space-12);
    padding: var(--space-12) var(--space-14) var(--space-10);
  }

  .tile {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
    width: 28px;
    height: 28px;
    border-radius: 7px;
    background: color-mix(in srgb, var(--warn) 8%, transparent);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--warn) 25%, transparent);
    color: var(--warn);
  }

  .what {
    flex: 1 1 auto;
    min-width: 0;
  }

  .title {
    margin: 0;
    color: var(--fg);
    font-size: var(--fs-13);
    font-weight: 500;
  }

  .subject {
    max-height: 200px;
    margin: var(--space-2) 0 0;
    overflow: auto;
    color: var(--queued);
    font-family: var(--mono);
    font-size: var(--fs-11-5);
    overflow-wrap: anywhere;
    white-space: pre-wrap;
  }

  .deadline {
    flex: none;
    color: var(--di);
    font-size: var(--fs-11);
    font-variant-numeric: tabular-nums;
  }

  .actions {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--space-8);
    padding: 0 var(--space-14) var(--space-12);
  }
</style>
