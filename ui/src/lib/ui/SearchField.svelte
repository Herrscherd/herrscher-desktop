<script lang="ts">
import type { Snippet } from "svelte";
import type { Fidable } from "./fid";
import Icon from "./Icon.svelte";
import { Search } from "./icons";

interface Props extends Fidable {
  value: string;
  label: string;
  placeholder: string;
  width?: number;
  height?: string;
  raised?: boolean;
  iconSize?: 13 | 14;
  hint?: Snippet;
  ref?: HTMLInputElement | null;
}

let { fid = undefined, value = $bindable(""), label, placeholder, width, height = undefined, raised = false, iconSize = 14, hint, ref = $bindable(null) }: Props = $props();

function clearOnEscape(event: KeyboardEvent) {
  if (event.key === "Escape" && value !== "") {
    event.preventDefault();
    value = "";
  }
}
</script>

<div
  class="search"
  class:sized={height !== undefined}
  class:raised
  data-fid={fid}
  style:width={width === undefined ? undefined : `${width}px`}
  style:flex={width === undefined ? undefined : "none"}
  style:height={height}
  style:max-height={height}
>
  <Icon glyph={Search} size={iconSize} tone="di" />
  <input
    class="field"
    type="search"
    aria-label={label}
    {placeholder}
    autocomplete="off"
    spellcheck="false"
    bind:value
    bind:this={ref}
    onkeydown={clearOnEscape}
    style:height={height === undefined ? undefined : "100%"}
  />
  {#if hint !== undefined}
    <span class="hint">{@render hint()}</span>
  {/if}
</div>

<style>
  .search {
    flex: 1 1 auto;
    min-width: 0;
    height: 28px;
    max-height: 28px;
    padding: 0 var(--space-4) 0 var(--space-8);
    border-radius: 7px;
    border: 1px solid var(--search-line);
    background: var(--search);
    display: flex;
    align-items: center;
    gap: var(--space-7);
    color: var(--di);
    font-size: var(--fs-12-5);
    transition: box-shadow var(--motion) ease-out;
  }

  .search.sized {
    border: 0;
    box-shadow: inset 0 0 0 1px var(--search-line);
  }

  .search:focus-within {
    box-shadow: 0 0 0 2px var(--focus);
  }

  .search.sized:focus-within {
    box-shadow: inset 0 0 0 1px var(--search-line), 0 0 0 2px var(--focus);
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

  .search.raised .field {
    padding-bottom: var(--space-1);
  }

  .hint {
    display: inline-flex;
    gap: calc(var(--space-7) + var(--space-2));
    flex: none;
  }

  .field::placeholder {
    color: var(--di);
  }

  .field::-webkit-search-cancel-button {
    display: none;
  }
</style>
