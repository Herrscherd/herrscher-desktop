<script lang="ts">
import type { Snippet } from "svelte";
import Icon from "./Icon.svelte";
import { Search } from "./icons";

interface Props {
  value?: string;
  label: string;
  placeholder: string;
  controls: string;
  expanded: boolean;
  activeId?: string | undefined;
  oninput?: () => void;
  onkeydown?: (event: KeyboardEvent) => void;
  context?: Snippet | undefined;
}

let {
  value = $bindable(""),
  label,
  placeholder,
  controls,
  expanded,
  activeId,
  oninput,
  onkeydown,
  context,
}: Props = $props();
</script>

<label class="search">
  <Icon glyph={Search} size={16} tone="mu" />
  <input
    class="field"
    type="text"
    role="combobox"
    aria-label={label}
    aria-expanded={expanded ? "true" : "false"}
    aria-autocomplete="list"
    aria-controls={expanded ? controls : undefined}
    aria-activedescendant={activeId}
    {placeholder}
    autocomplete="off"
    spellcheck="false"
    data-autofocus
    bind:value
    {oninput}
    {onkeydown}
  />
  {#if context !== undefined}
    <span class="context">{@render context()}</span>
  {/if}
</label>

<style>
  .search {
    flex: 1 1 auto;
    min-width: 0;
    height: 100%;
    padding: 0 var(--space-14);
    display: flex;
    align-items: center;
    gap: var(--space-8);
    color: var(--mu);
  }

  .field {
    flex: 1 1 auto;
    min-width: 0;
    height: 100%;
    padding: 0 0 var(--space-2);
    border: 0;
    outline: none;
    background: none;
    color: var(--fg);
    font: inherit;
    font-size: var(--fs-14);
  }

  .context {
    flex: none;
    display: flex;
    align-items: center;
  }

  .field::placeholder {
    color: var(--di);
  }
</style>
