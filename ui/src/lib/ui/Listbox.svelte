<script lang="ts">
import type { Snippet } from "svelte";
import { setContext } from "svelte";
import { type ListboxContext, listboxKey } from "./listboxContext";
import { ListboxState } from "./listboxState.svelte";

interface Props {
  id: string;
  label: string;
  list?: ListboxState;
  tabbable?: boolean;
  children: Snippet;
}

let { id, label, list = new ListboxState(), tabbable = false, children }: Props = $props();

const context: ListboxContext = {
  get current() {
    return list;
  },
};

setContext(listboxKey, context);

$effect(() => {
  list.reconcile();
});

function keepFocusInPlace(event: MouseEvent) {
  event.preventDefault();
}

function onkeydown(event: KeyboardEvent) {
  if (event.key === " ") {
    event.preventDefault();
    list.choose();
    return;
  }
  list.keydown(event);
}
</script>

<div
  {id}
  class="list"
  role="listbox"
  aria-label={label}
  aria-activedescendant={tabbable ? list.activeId : undefined}
  tabindex={tabbable ? 0 : -1}
  data-autofocus={tabbable ? "" : undefined}
  onmousedown={keepFocusInPlace}
  onkeydown={tabbable ? onkeydown : undefined}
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
    border-radius: 6px;
  }
</style>
