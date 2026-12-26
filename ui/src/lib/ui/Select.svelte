<script lang="ts">
import { type Snippet, tick } from "svelte";
import type { Fidable } from "./fid";
import Icon from "./Icon.svelte";
import { ChevronDown, ChevronsUpDown } from "./icons";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectGroup {
  label: string | null;
  options: SelectOption[];
}

interface Props extends Fidable {
  value?: string;
  label: string;
  groups: SelectGroup[];
  disabled?: boolean;
  framed?: boolean;
  width?: string | undefined;
  leading?: "default" | "body";
  tooltip?: boolean;
  unfolds?: boolean;
  shrinks?: boolean;
  mono?: boolean;
  dotted?: boolean;
  icon?: Snippet | undefined;
  face?: Snippet | undefined;
}

let {
  value = $bindable(""),
  label,
  groups,
  disabled = false,
  framed = false,
  width,
  leading = "default",
  tooltip = false,
  unfolds = false,
  shrinks = false,
  mono = false,
  dotted = false,
  icon = undefined,
  face = undefined,
  fid = undefined,
}: Props = $props();

let element: HTMLSelectElement | undefined = $state();

async function choose(next: string) {
  value = next;
  await tick();
  if (element !== undefined) {
    element.value = value;
  }
}

const selectedLabel = $derived(
  groups.flatMap((group) => group.options).find((option) => option.value === value)?.label,
);
</script>

<span class="shell" class:framed class:shrinks style:width>
  <select
    class="select"
    class:framed
    class:mono
    class:marked={icon !== undefined}
    class:dotted
    class:faced={face !== undefined}
    {disabled}
    aria-label={label}
    title={tooltip ? selectedLabel : undefined}
    data-fid={fid}
    data-leading={leading === "body" ? leading : undefined}
    bind:this={element}
    bind:value={() => value, (next) => void choose(next)}
  >
    {#each groups as group, index (index)}
      {#if group.label === null}
        {#each group.options as option (option.value)}
          <option value={option.value} disabled={option.disabled}>{option.label}</option>
        {/each}
      {:else}
        <optgroup label={group.label}>
          {#each group.options as option (option.value)}
            <option value={option.value} disabled={option.disabled}>{option.label}</option>
          {/each}
        </optgroup>
      {/if}
    {/each}
  </select>
  {#if icon}
    <span class="mark" aria-hidden="true">{@render icon()}</span>
  {/if}
  {#if face}
    <span class="face" aria-hidden="true">{@render face()}</span>
  {/if}
  <span class="chevron" aria-hidden="true"><Icon glyph={unfolds ? ChevronDown : ChevronsUpDown} size={13} tone={unfolds || framed ? "di" : "mu"} /></span>
</span>

<style>
  .select {
    width: 100%;
    height: 24px;
    padding: 0 var(--space-30) 0 var(--space-6);
    appearance: none;
    border: 0;
    border-radius: 6px;
    font: 500 var(--fs-12) / 1 var(--font);
    color: var(--tx);
    background: var(--secondary);
    cursor: pointer;
    text-overflow: ellipsis;
  }

  .select:disabled {
    opacity: 0.45;
    cursor: default;
  }

  .select:hover:enabled {
    background: var(--secondary-hover);
  }

  .select.framed {
    height: 28px;
    padding-left: var(--space-9);
    border-radius: 7px;
    font: 400 var(--fs-12-5) / 1 var(--font);
    background: var(--field-fill);
    box-shadow: inset 0 0 0 1px var(--input);
  }

  .select.framed.marked {
    padding-left: var(--space-30);
  }

  .select.framed.dotted {
    padding-left: calc(var(--space-9) + var(--space-14));
  }

  .select.faced {
    color: transparent;
  }

  .select.faced :is(option, optgroup) {
    color: var(--tx);
  }

  .select.framed.mono {
    font-family: var(--mono);
    font-size: var(--fs-11-5);
  }

  .select.framed:hover:enabled {
    background: var(--field-fill);
  }

  .select.framed[data-leading="body"] {
    line-height: 1.45;
  }

  .shell {
    position: relative;
    display: inline-flex;
    flex: none;
    max-width: 180px;
  }

  .shell.framed {
    max-width: none;
  }

  .shell.shrinks {
    flex: 0 1 auto;
  }

  .shell.shrinks .select {
    flex: 1 0 auto;
    width: auto;
    field-sizing: content;
  }

  .mark {
    position: absolute;
    inset: 0 auto 0 var(--space-9);
    display: inline-flex;
    align-items: center;
    pointer-events: none;
  }

  .face {
    position: absolute;
    inset: 0 var(--space-30) 0 var(--space-9);
    display: flex;
    align-items: center;
    gap: var(--space-8);
    overflow: hidden;
    white-space: nowrap;
    font-size: var(--fs-12-5);
    pointer-events: none;
  }

  .chevron {
    position: absolute;
    inset: 0 9px 0 auto;
    display: inline-flex;
    align-items: center;
    pointer-events: none;
  }
</style>
