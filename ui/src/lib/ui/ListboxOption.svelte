<script lang="ts">
import type { Snippet } from "svelte";
import { getContext } from "svelte";
import type { Fidable } from "./fid";
import Icon from "./Icon.svelte";
import { Check } from "./icons";
import { type ListboxContext, listboxKey } from "./listboxContext";

interface Props extends Fidable {
  id: string;
  index: number;
  selected: boolean;
  roomy?: boolean;
  compact?: boolean;
  row?: boolean;
  checkFirst?: boolean;
  detailed?: boolean;
  slim?: boolean;
  tall?: boolean;
  inset?: 5 | 7 | undefined;
  disabled?: boolean;
  onchoose: () => void;
  children: Snippet;
}

let {
  id,
  index,
  selected,
  roomy = false,
  compact = false,
  row = false,
  checkFirst = false,
  detailed = false,
  slim = false,
  tall = false,
  fid = undefined,
  inset = undefined,
  disabled = false,
  onchoose,
  children,
}: Props = $props();

const listbox = getContext<ListboxContext | undefined>(listboxKey);
const isActive = $derived(listbox?.current.activeId === id);

let element: HTMLButtonElement | undefined = $state();

function choose() {
  if (!disabled) {
    onchoose();
  }
}

$effect(() => {
  if (isActive) {
    element?.scrollIntoView({ block: "nearest" });
  }
});

$effect(() =>
  listbox?.current.register({
    get id() {
      return id;
    },
    get index() {
      return index;
    },
    get disabled() {
      return disabled;
    },
    get selected() {
      return selected;
    },
    choose,
  }),
);
</script>

<button
  {id}
  bind:this={element}
  type="button"
  class="option"
  class:active={isActive}
  class:roomy
  class:compact
  class:row
  class:checkFirst
  class:detailed
  class:slim
  class:tall
  data-fid={fid}
  data-inset={inset}
  role="option"
  tabindex="-1"
  {disabled}
  aria-selected={slim ? isActive : selected}
  onclick={choose}
  onpointermove={row ? undefined : () => listbox?.current.activate(id)}
>
  {#if checkFirst}
    <span class="check">
      {#if selected}
        <Icon glyph={Check} size={13} strokeWidth={2} tone="fg" />
      {/if}
    </span>
  {/if}
  <span class="body">{@render children()}</span>
  {#if selected && !row && !slim && !checkFirst}
    <Icon glyph={Check} size={detailed ? 13 : 14} strokeWidth={detailed ? 2 : 1.75} tone={detailed ? "fg" : "tx"} />
  {/if}
</button>

<style>
  .option {
    width: 100%;
    margin: 0;
    padding: var(--space-6) var(--space-8);
    border: 0;
    border-radius: 6px;
    display: flex;
    align-items: center;
    gap: var(--space-10);
    background: none;
    font: inherit;
    text-align: left;
    cursor: pointer;
    color: var(--tx);
  }

  .option.roomy {
    min-height: 44px;
    padding: var(--space-6) var(--space-10);
    gap: var(--space-10);
  }

  .option.checkFirst {
    align-items: flex-start;
    gap: var(--space-8);
  }

  .option.detailed {
    min-height: var(--size-40);
    font-size: var(--fs-12-5);
    padding: var(--space-5) var(--space-8);
    gap: var(--space-8);
  }

  .check {
    width: 14px;
    flex: none;
    padding-top: var(--space-1);
  }

  .option.compact {
    height: 34px;
    padding: 0 var(--space-8);
    gap: var(--space-8);
  }

  .option.slim {
    height: 32px;
    padding: 0 var(--space-8);
    gap: var(--space-8);
    font-size: var(--fs-12-5);
  }

  .option.slim.tall {
    height: var(--size-36);
    padding: 0 var(--space-10);
  }

  .option[data-inset="5"] {
    min-height: var(--size-34);
    padding: var(--space-5) var(--space-8);
    gap: var(--space-8);
  }

  .option[data-inset="7"] {
    padding: var(--space-7) var(--space-8);
  }

  .option:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .option.row {
    height: 28px;
    padding: 0 var(--space-8);
    gap: var(--space-8);
    border-radius: 6px;
    transition: background-color var(--motion) ease-out;
  }

  .option.row:hover {
    background: var(--hover);
  }

  .option.active {
    background: var(--active);
  }

  .option.row.active:hover {
    background: var(--active-hover);
  }

  :global(.picker[data-keyboard]) .option.active {
    box-shadow: inset 0 0 0 1px var(--focus);
  }

  .body {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: var(--space-8);
  }

  .roomy > .body {
    gap: var(--space-10);
  }
</style>
