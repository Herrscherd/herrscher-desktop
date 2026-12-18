<script lang="ts">
import Icon from "./Icon.svelte";
import { Search } from "./icons";

interface Props {
  value?: string;
  label: string;
  placeholder: string;
  controls: string;
  activeId?: string | undefined;
  oninput?: () => void;
  onkeydown?: (event: KeyboardEvent) => void;
}

let {
  value = $bindable(""),
  label,
  placeholder,
  controls,
  activeId,
  oninput,
  onkeydown,
}: Props = $props();
</script>

<label class="search">
  <Icon glyph={Search} size={14} tone="di" />
  <input
    class="field"
    type="text"
    role="combobox"
    aria-label={label}
    aria-expanded="true"
    aria-autocomplete="list"
    aria-controls={controls}
    aria-activedescendant={activeId}
    {placeholder}
    autocomplete="off"
    spellcheck="false"
    data-autofocus
    bind:value
    {oninput}
    {onkeydown}
  />
</label>

<style>
  .search {
    height: 28px;
    padding: 0 var(--space-8);
    border-radius: 7px;
    border: 1px solid var(--search-line);
    background: var(--search);
    display: flex;
    align-items: center;
    gap: var(--space-7);
    color: var(--di);
    font-size: var(--fs-12-5);
  }

  .search:focus-within {
    box-shadow: 0 0 0 2px var(--focus);
  }

  .field {
    flex: 1 1 auto;
    min-width: 0;
    height: 100%;
    padding: 0;
    border: 0;
    outline: none;
    background: none;
    color: var(--tx);
    font: inherit;
  }

  .field::placeholder {
    color: var(--di);
  }
</style>
