<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  title: string;
  count: string;
  basis?: number;
  children: Snippet;
}

let { title, count, basis = 260, children }: Props = $props();
</script>

<aside class="side" style:flex-basis="{basis}px">
  <div class="side-h">
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;stroke:var(--mu)" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>
    <span class="title">{title}</span>
    <span class="count">{count}</span>
  </div>
  <div class="sections">
    {@render children()}
  </div>
</aside>

<style>
  .side {
    flex: 0 0 260px;
    min-width: 0;
    border-left: 1px solid var(--line);
    background: var(--side);
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }

  .side-h {
    height: 44px;
    padding: 0 var(--space-10) 0 var(--space-14);
    border-bottom: 1px solid var(--line);
    display: flex;
    align-items: center;
    gap: var(--space-8);
    flex-shrink: 0;
  }

  .title {
    flex: 1 1 auto;
    min-width: 0;
    font-size: var(--fs-12-5);
    font-weight: 500;
    color: var(--fg);
  }

  .count {
    font-size: var(--fs-11);
    color: var(--di);
  }

  .sections {
    padding: var(--space-12) var(--space-14);
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    overflow: hidden;
  }
</style>
