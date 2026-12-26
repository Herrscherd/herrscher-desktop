<script lang="ts" generics="Id extends string">
import type { Snippet } from "svelte";
import Stack from "./Stack.svelte";
import TabPanel from "./TabPanel.svelte";
import { nextTabIndex, panelElementId, tabElementId } from "./tabsKeys";

interface Tab {
  id: Id;
  label: string;
  count?: number;
}

interface Props {
  id: string;
  label: string;
  tabs: Tab[];
  active: Id;
  onselect: (id: Id) => void;
  variant?: "stacked" | "bar" | "underline" | "pill" | "flat";
  compact?: boolean;
  wrap?: boolean;
  airy?: boolean;
  fill?: boolean;
  lead?: Snippet<[Id]>;
  trail?: Snippet<[Id]>;
  children?: Snippet;
}

let { id, label, tabs, active, onselect, variant = "stacked", compact = false, wrap = false, airy = false, fill = false, lead, trail, children }: Props = $props();

const buttons = $state<(HTMLButtonElement | undefined)[]>([]);

function moveFocus(event: KeyboardEvent, index: number) {
  const next = nextTabIndex(index, tabs.length, event.key);
  const target = next === null ? undefined : tabs[next];
  if (next === null || target === undefined) {
    return;
  }
  event.preventDefault();
  onselect(target.id);
  buttons[next]?.focus();
}
</script>

{#snippet tablist()}
  <div class="list" class:airy class:bar={variant === "bar"} class:underline={variant === "underline"} class:wrap class:pill={variant === "pill"} class:flat={variant === "flat"} class:compact role="tablist" aria-label={label}>
    {#each tabs as tab, index (tab.id)}
      <button
        bind:this={buttons[index]}
        id={tabElementId(id, tab.id)}
        class="tab"
        type="button"
        role="tab"
        aria-selected={active === tab.id}
        aria-controls={panelElementId(id)}
        tabindex={active === tab.id ? 0 : -1}
        onclick={() => onselect(tab.id)}
        onkeydown={(event) => moveFocus(event, index)}
      >{#if lead !== undefined}{@render lead(tab.id)}{/if}{tab.label}{#if trail !== undefined}{@render trail(tab.id)}{/if}{#if tab.count !== undefined}<span class="count">{tab.count}</span>{/if}</button>
    {/each}
  </div>
{/snippet}

{#if variant === "bar" || variant === "pill" || variant === "flat"}
  {@render tablist()}
{:else}
  <Stack direction="column" gap={variant === "underline" ? 0 : 3} grow>
    {#if variant === "underline"}
      {@render tablist()}
    {:else}
      <Stack direction="row" gap={1} align="center" wrap>
        {@render tablist()}
      </Stack>
    {/if}
    <TabPanel id={panelElementId(id)} labelledBy={tabElementId(id, active)} grow={fill}>
      {@render children?.()}
    </TabPanel>
  </Stack>
{/if}

<style>
  .list {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-4);
  }

  .tab {
    height: 24px;
    padding: 0 var(--space-8);
    border: 0;
    border-radius: 6px;
    font: 400 var(--fs-12) / 1 var(--font);
    white-space: nowrap;
    color: var(--mu);
    background: none;
    cursor: pointer;
    transition:
      background-color var(--motion) ease-out,
      color var(--motion) ease-out,
      box-shadow var(--motion) ease-out;
  }

  .tab:hover {
    background: var(--hover);
  }

  .tab[aria-selected="true"] {
    color: var(--fg);
    background: var(--active);
  }

  .tab:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }

  .list.bar {
    height: 26px;
    padding: var(--space-2);
    box-sizing: border-box;
    flex-wrap: nowrap;
    gap: var(--space-2);
    flex: none;
    align-items: center;
    border-radius: var(--r-sm);
    background: var(--seg);
  }

  .list.underline {
    max-width: 100%;
    height: 38px;
    padding: 0 var(--space-14);
    box-sizing: border-box;
    flex-wrap: nowrap;
    gap: var(--space-2);
    flex: none;
    align-items: center;
    overflow-x: auto;
    scrollbar-width: none;
    border-bottom: 1px solid var(--line);
  }

  .list.underline.wrap {
    height: auto;
    min-height: 38px;
    flex-wrap: wrap;
    row-gap: 0;
    overflow-x: visible;
    border-bottom: 0;
    box-shadow: inset 0 -1px 0 var(--line);
  }

  .list.pill {
    flex-wrap: nowrap;
    gap: var(--space-4);
    flex: none;
    align-items: center;
  }

  .list.pill .tab {
    height: 30px;
    padding: 0 var(--space-10);
    display: inline-flex;
    align-items: center;
    gap: var(--space-7);
    border-radius: 7px;
    font: 400 var(--fs-12-5) / 1 var(--font);
    color: var(--mu);
  }

  .list.flat {
    min-width: 0;
    flex: 0 1 auto;
    flex-wrap: nowrap;
    gap: var(--space-2);
    align-items: center;
    overflow-x: auto;
    scrollbar-width: none;
  }

  .list.flat .tab {
    height: var(--tab-height, 28px);
    padding: 0 var(--space-10);
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: var(--space-8);
    font: 400 var(--fs-12) / 1.45 var(--font);
  }

  .list.flat.compact {
    --tab-height: 26px;
  }

  .list.bar .tab {
    height: 22px;
    padding: 0 var(--space-8);
    border-radius: var(--r-xs);
    font: 400 var(--fs-12) / 1.45 var(--font);
    color: var(--mu);
    background: none;
  }

  .list.underline .tab {
    height: 38px;
    padding: 0 var(--space-10);
    display: inline-flex;
    align-items: center;
    gap: var(--space-4);
    border-radius: 0;
    font: 400 var(--fs-12-5) / 1 var(--font);
    color: var(--di);
  }

  .list.flat .tab:focus-visible {
    outline-offset: -2px;
  }

  .list.flat .tab[aria-selected="true"] {
    background: var(--chip);
  }

  .list.bar .tab:hover {
    color: var(--tx);
    background: none;
  }

  .list.underline .tab:hover {
    color: var(--tx);
    background: none;
  }

  .list.bar .tab[aria-selected="true"] {
    color: var(--fg);
    background: var(--seg-on);
  }

  .list.underline .tab[aria-selected="true"] {
    color: var(--fg);
    background: none;
    box-shadow: inset 0 -2px 0 var(--fg);
  }

  .count {
    font-size: var(--fs-11);
    font-variant-numeric: tabular-nums;
    color: var(--di);
  }

  .list.pill .tab:hover {
    color: var(--tx);
  }

  .list.pill .tab[aria-selected="true"] {
    color: var(--fg);
    background: var(--active);
  }

  .list.underline.airy .tab {
    padding-bottom: var(--space-1);
    line-height: var(--lh-18-125);
  }

  .list.airy .count {
    line-height: var(--lh-15-95);
  }
</style>
