<script lang="ts">
import type { Fidable } from "./fid";
import Icon from "./Icon.svelte";
import { ChevronsUpDown } from "./icons";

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
  chevron?: boolean;
  tooltip?: boolean;
}

let {
  value = $bindable(""),
  label,
  groups,
  disabled = false,
  framed = false,
  width,
  leading = "default",
  chevron = false,
  tooltip = false,
  fid = undefined,
}: Props = $props();

const selectedLabel = $derived(
  groups.flatMap((group) => group.options).find((option) => option.value === value)?.label,
);
</script>

{#snippet control()}
  <select
    class="select"
    class:framed
    class:chevron
    style:width={chevron ? undefined : width}
    {disabled}
    aria-label={label}
    title={tooltip ? selectedLabel : undefined}
    data-fid={fid}
    data-leading={leading === "body" ? leading : undefined}
    bind:value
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
{/snippet}

{#if chevron}
  <span class="shell" style:width>
    {@render control()}
    <span class="chevron-icon" aria-hidden="true"><Icon glyph={ChevronsUpDown} size={13} tone="mu" /></span>
  </span>
{:else}
  {@render control()}
{/if}

<style>
  .select {
    height: 24px;
    max-width: 180px;
    padding: 0 var(--space-6);
    border: 0;
    border-radius: 6px;
    font: 500 var(--fs-12) / 1 var(--font);
    color: var(--tx);
    background: var(--secondary);
    color-scheme: dark;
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
    max-width: none;
    flex: none;
    padding: 0 var(--space-9);
    border-radius: 7px;
    font: 400 var(--fs-12-5) / 1 var(--font);
    background: var(--field-fill);
    box-shadow: inset 0 0 0 1px var(--input);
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
  }

  .select.chevron {
    width: 100%;
    max-width: none;
    appearance: none;
    padding-right: var(--space-30);
    text-overflow: ellipsis;
  }

  .chevron-icon {
    position: absolute;
    top: 50%;
    right: 9px;
    transform: translateY(-50%);
    display: inline-flex;
    pointer-events: none;
  }
</style>
