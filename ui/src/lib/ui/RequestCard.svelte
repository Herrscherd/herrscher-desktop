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
  element?: HTMLElement | undefined;
}

let { glyph, label, title, subject = "", deadline, mark = undefined, actions, children = undefined, element = $bindable() }: Props = $props();
</script>

<section class="request" aria-label={label} bind:this={element}>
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
    border: 1px solid var(--request-edge);
    border-radius: var(--r-md);
    background: linear-gradient(180deg, var(--request-wash), transparent 60%), var(--card);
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
    width: var(--space-28);
    height: var(--space-28);
    border-radius: var(--r-sm);
    background: var(--request-tile);
    box-shadow: inset 0 0 0 1px var(--request-tile-edge);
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
    max-height: var(--size-200);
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
