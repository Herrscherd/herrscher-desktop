<script lang="ts">
import type { Snippet } from "svelte";
import { onMount, setContext } from "svelte";
import { listboxKeyAction, moveEnabledActive } from "../../model/listbox";
import { type ListboxContext, listboxKey } from "./listboxContext";

interface Props {
  id: string;
  label: string;
  activeId?: string | undefined;
  tabbable?: boolean;
  children: Snippet;
}

let { id, label, activeId = $bindable(undefined), tabbable = false, children }: Props = $props();

let element: HTMLDivElement | undefined = $state();

setContext<ListboxContext>(listboxKey, {
  get activeId() {
    return activeId;
  },
  activate(optionId) {
    activeId = optionId;
  },
});

function options(): HTMLButtonElement[] {
  return [...(element?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? [])];
}

function indexOfActive(list: HTMLButtonElement[]): number {
  return list.findIndex((option) => option.id === activeId);
}

function keepFocusInPlace(event: MouseEvent) {
  event.preventDefault();
}

function onkeydown(event: KeyboardEvent) {
  const action = event.key === " " ? "choose" : listboxKeyAction(event.key);
  if (action === null) {
    return;
  }
  event.preventDefault();
  const list = options();
  if (action === "choose") {
    list[indexOfActive(list)]?.click();
    return;
  }
  const next = moveEnabledActive(
    list.map((option) => !option.disabled),
    indexOfActive(list),
    action,
  );
  const option = list[next];
  if (option !== undefined) {
    activeId = option.id;
    option.scrollIntoView({ block: "nearest" });
  }
}

onMount(() => {
  if (activeId !== undefined) {
    return;
  }
  const list = options();
  const enabled = list.map((option) => !option.disabled);
  const selected = list.findIndex((option) => option.getAttribute("aria-selected") === "true");
  const initial = selected >= 0 && enabled[selected] ? selected : moveEnabledActive(enabled, selected, 1);
  activeId = list[initial]?.id;
});
</script>

<div
  {id}
  class="list"
  role="listbox"
  aria-label={label}
  aria-activedescendant={activeId}
  tabindex={tabbable ? 0 : -1}
  data-autofocus={tabbable ? "" : undefined}
  bind:this={element}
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
