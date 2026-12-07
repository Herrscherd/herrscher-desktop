<script lang="ts">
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
}: Props = $props();
</script>

<label class="search">
  <Icon glyph={Search} size={14} tone="di" />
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
</label>

<style>
  .search {
    width: 100%;
    height: 100%;
    padding: 0 16px;
    display: flex;
    align-items: center;
    gap: 10px;
    color: var(--di);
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
    font-size: 14px;
  }

  .field::placeholder {
    color: var(--di);
  }
</style>
