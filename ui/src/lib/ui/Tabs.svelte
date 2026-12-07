<script lang="ts" generics="Id extends string">
import type { Snippet } from "svelte";
import Stack from "./Stack.svelte";
import { nextTabIndex } from "./tabsKeys";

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
  children: Snippet;
}

let { id, label, tabs, active, onselect, children }: Props = $props();

let buttons: (HTMLButtonElement | undefined)[] = [];

const panelId = $derived(`${id}-panel`);

function tabId(tab: Id): string {
  return `${id}-tab-${tab}`;
}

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

<Stack direction="column" gap={3} grow>
  <Stack direction="row" gap={1} align="center" wrap>
    <div class="list" role="tablist" aria-label={label}>
      {#each tabs as tab, index (tab.id)}
        <button
          bind:this={buttons[index]}
          id={tabId(tab.id)}
          class="tab"
          type="button"
          role="tab"
          aria-selected={active === tab.id}
          aria-controls={panelId}
          tabindex={active === tab.id ? 0 : -1}
          onclick={() => onselect(tab.id)}
          onkeydown={(event) => moveFocus(event, index)}
        >
          {tab.label}
        </button>
      {/each}
    </div>
  </Stack>
  <div id={panelId} class="panel" role="tabpanel" aria-labelledby={tabId(active)}>
    {@render children()}
  </div>
</Stack>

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

  .panel {
    min-width: 0;
  }

  .tab:focus-visible {
    outline: none;
    box-shadow: inset 0 0 0 2px var(--focus);
  }
</style>
