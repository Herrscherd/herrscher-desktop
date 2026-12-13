<script lang="ts">
import Icon from "./Icon.svelte";
import { Search } from "./icons";

interface Props {
  value: string;
  label: string;
  placeholder: string;
  width?: number;
}

let { value = $bindable(""), label, placeholder, width }: Props = $props();

function clearOnEscape(event: KeyboardEvent) {
  if (event.key === "Escape" && value !== "") {
    event.preventDefault();
    value = "";
  }
}
</script>

<div class="search" style:width={width === undefined ? undefined : `${width}px`} style:flex={width === undefined ? undefined : "none"}>
  <Icon glyph={Search} size={14} tone="di" />
  <input
    class="field"
    type="search"
    aria-label={label}
    {placeholder}
    autocomplete="off"
    spellcheck="false"
    bind:value
    onkeydown={clearOnEscape}
  />
</div>

<style>
  .search {
    flex: 1 1 auto;
    min-width: 0;
    height: 28px;
    padding: 0 4px 0 8px;
    border-radius: 7px;
    border: 1px solid var(--search-line);
    background: var(--search);
    display: flex;
    align-items: center;
    gap: 7px;
    color: var(--di);
    font-size: 12.5px;
    transition: box-shadow var(--motion) ease-out;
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

  .field::-webkit-search-cancel-button {
    display: none;
  }
</style>
