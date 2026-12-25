<script lang="ts">
import type { Snippet } from "svelte";
import Icon from "./Icon.svelte";
import type { IconGlyph } from "./icons";

interface Props {
  glyph: IconGlyph;
  color?: string | undefined;
  title: string;
  subtitle?: string;
  actions?: Snippet | undefined;
  facts?: Snippet | undefined;
  children: Snippet;
}

let { glyph, color = undefined, title, subtitle = "", actions = undefined, facts = undefined, children }: Props = $props();
</script>

<aside class="thread" aria-label={title}>
  <header class="head">
    <span class="glyph" style:color><Icon {glyph} size={16} strokeWidth={2} /></span>
    <span class="names">
      <h2 class="title">{title}</h2>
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
    flex: 0 0 440px;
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
    height: 48px;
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
