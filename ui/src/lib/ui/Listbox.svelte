<script lang="ts">
import type { Snippet } from "svelte";

interface Props {
  id: string;
  label: string;
  activeId?: string | undefined;
  tabbable?: boolean;
  children: Snippet;
}

let { id, label, activeId, tabbable = false, children }: Props = $props();

function keepFocusInPlace(event: MouseEvent) {
  event.preventDefault();
}
</script>

<div
  {id}
  class="list"
  role="listbox"
  aria-label={label}
  aria-activedescendant={activeId}
  tabindex={tabbable ? 0 : -1}
  data-autofocus={tabbable ? "" : undefined}
  onmousedown={keepFocusInPlace}
>
  {@render children()}
</div>

<style>
  .list {
    max-height: 300px;
    overflow-y: auto;
    outline: none;
  }

  .list:focus-visible {
    box-shadow: inset 0 0 0 2px var(--focus);
    border-radius: 8px;
  }
</style>
