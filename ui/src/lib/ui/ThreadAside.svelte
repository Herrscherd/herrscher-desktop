<script lang="ts">
import type { Snippet } from "svelte";
import Icon from "./Icon.svelte";
import type { IconGlyph } from "./icons";

interface Props {
  glyph: IconGlyph;
  color?: string | undefined;
  title: string;
  subtitle?: string;
  openLabel?: string | undefined;
  onopen?: (() => void) | undefined;
  actions?: Snippet | undefined;
  facts?: Snippet | undefined;
  children: Snippet;
}

let {
  glyph,
  color = undefined,
  title,
  subtitle = "",
  openLabel = undefined,
  onopen = undefined,
  actions = undefined,
  facts = undefined,
  children,
}: Props = $props();
</script>

<aside class="thread" aria-label={title}>
  <header class="head">
    <span class="glyph" style:color><Icon {glyph} size={16} strokeWidth={2} /></span>
    <span class="names">
      <h2 class="title">
        {#if onopen === undefined}
          {title}
        {:else}
          <button type="button" class="open" aria-label={openLabel} title={openLabel} onclick={onopen}>{title}</button>
        {/if}
      </h2>
      {#if subtitle !== ""}
        <span class="subtitle" title={subtitle}>{subtitle}</span>
      {/if}
    </span>
    {@render actions?.()}
  </header>
  {#if facts !== undefined}
    <div class="facts">{@render facts()}</div>
  {/if}
  {@render children()}
</aside>

<style>
  .thread {
    display: flex;
    flex: 0 1 var(--size-440);
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    border-left: 1px solid var(--line);
    background: var(--side);
  }

  .head {
    display: flex;
    align-items: center;
    flex: none;
    gap: var(--space-8);
    height: var(--size-48);
    padding: 0 var(--space-10) 0 var(--space-14);
    border-bottom: 1px solid var(--line);
  }

  .glyph {
    display: inline-flex;
    flex: none;
  }

  .names {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    min-width: 0;
    line-height: 1.2;
  }

  .title,
  .subtitle {
    margin: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .title {
    color: var(--fg);
    font-size: var(--fs-13);
    font-weight: 600;
  }

  .open {
    max-width: 100%;
    margin: 0;
    padding: 0;
    overflow: hidden;
    border: 0;
    border-radius: var(--r-xs);
    background: none;
    color: inherit;
    font: inherit;
    text-overflow: ellipsis;
    cursor: pointer;
  }

  .open:hover {
    text-decoration: underline;
    text-underline-offset: 2px;
  }

  .subtitle {
    color: var(--di);
    font-size: var(--fs-11);
  }

  .facts {
    display: flex;
    align-items: center;
    flex: none;
    gap: var(--space-8);
    padding: var(--space-8) var(--space-14);
    border-bottom: 1px solid var(--line);
    color: var(--di);
    font-size: var(--fs-11-5);
  }
</style>
