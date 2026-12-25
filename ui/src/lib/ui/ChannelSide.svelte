<script lang="ts">
import type { Snippet } from "svelte";
import Icon from "./Icon.svelte";
import type { IconGlyph } from "./icons";

interface Props {
  glyph: IconGlyph;
  title: string;
  count: string;
  children: Snippet;
}

let { glyph, title, count, children }: Props = $props();
</script>

<aside class="side" aria-label={title}>
  <div class="head">
    <span class="glyph"><Icon {glyph} size={14} /></span>
    <span class="title">{title}</span>
    <span class="count">{count}</span>
  </div>
  <div class="sections">
    {@render children()}
  </div>
</aside>

<style>
  .side {
    display: flex;
    flex: 0 0 260px;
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
    height: 44px;
    padding: 0 var(--space-10) 0 var(--space-14);
    border-bottom: 1px solid var(--line);
  }

  .glyph {
    display: inline-flex;
    color: var(--mu);
  }

  .title {
    flex: 1 1 auto;
    min-width: 0;
    color: var(--fg);
    font-size: var(--fs-12-5);
    font-weight: 500;
  }

  .count {
    color: var(--di);
    font-size: var(--fs-11);
  }

  .sections {
    display: flex;
    flex: 1 1 auto;
    flex-direction: column;
    gap: var(--space-2);
    min-height: 0;
    padding: var(--space-12) var(--space-14);
    overflow-y: auto;
  }
</style>
