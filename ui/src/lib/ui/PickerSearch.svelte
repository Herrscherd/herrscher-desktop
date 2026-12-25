<script lang="ts">
import Icon from "./Icon.svelte";
import { Search } from "./icons";

interface Props {
  value?: string;
  label: string;
  placeholder: string;
  controls: string;
  activeId?: string | undefined;
  heading?: boolean;
  oninput?: () => void;
  onkeydown?: (event: KeyboardEvent) => void;
}

let {
  value = $bindable(""),
  label,
  placeholder,
  controls,
  activeId,
  heading = false,
  oninput,
  onkeydown,
}: Props = $props();
</script>

<label class="search" class:heading>
  <Icon glyph={Search} size={heading ? 15 : 14} tone={heading ? "mu" : "di"} />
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

  .search.heading {
    flex: 1 1 0;
    min-width: 0;
    height: 100%;
    padding: 0;
    border: 0;
    border-radius: 0;
    background: none;
    gap: var(--space-8);
  }

  .search.heading:focus-within {
    box-shadow: none;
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
    text-overflow: ellipsis;
  }

  .heading .field {
    padding-bottom: var(--space-2);
  }

  .heading .field:not(:placeholder-shown) {
    color: var(--fg);
    font-family: var(--mono);
  }

  .field::placeholder {
    color: var(--di);
  }
</style>
