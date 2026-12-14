<script lang="ts" generics="Id extends string">
import type { Snippet } from "svelte";
import Stack from "./Stack.svelte";
import TabPanel from "./TabPanel.svelte";
import { nextTabIndex, panelElementId, tabElementId } from "./tabsKeys";

interface Tab {
  id: Id;
  label: string;
}

interface Props {
  id: string;
  label: string;
  tabs: Tab[];
  active: Id;
  onselect: (id: Id) => void;
  variant?: "stacked" | "bar";
  children?: Snippet;
}

let { id, label, tabs, active, onselect, variant = "stacked", children }: Props = $props();

let buttons: (HTMLButtonElement | undefined)[] = [];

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
  <div class="list" class:bar={variant === "bar"} role="tablist" aria-label={label}>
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
      >
        {tab.label}
      </button>
    {/each}
  </div>
{/snippet}

{#if variant === "bar"}
  {@render tablist()}
{:else}
  <Stack direction="column" gap={3} grow>
    <Stack direction="row" gap={1} align="center" wrap>
      {@render tablist()}
    </Stack>
    <TabPanel id={panelElementId(id)} labelledBy={tabElementId(id, active)}>
      {@render children?.()}
    </TabPanel>
  </Stack>
{/if}

<style>
  .list {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }

  .tab {
    height: 24px;
    padding: 0 8px;
    border: 0;
    border-radius: 6px;
    font: 400 12px / 1 var(--font);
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
    padding: 2px;
    box-sizing: border-box;
    flex-wrap: nowrap;
    gap: 2px;
    flex: none;
    align-items: center;
    border-radius: var(--r-sm);
    background: var(--seg);
  }

  .list.bar .tab {
    height: 22px;
    padding: 0 8px;
    border-radius: var(--r-xs);
    font: 400 12px / 17.4px var(--font);
    color: var(--mu);
    background: none;
  }

  .list.bar .tab:hover {
    color: var(--tx);
    background: none;
  }

  .list.bar .tab[aria-selected="true"] {
    color: var(--fg);
    background: var(--seg-on);
  }
</style>
