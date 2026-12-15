<script lang="ts">
import { onMount } from "svelte";

interface Props {
  value?: string;
  label: string;
  placeholder: string;
  inputmode?: "text" | "decimal";
  compact?: boolean;
  focusOnMount?: boolean;
  describedby?: string | undefined;
  secret?: boolean;
  width?: string | undefined;
  inset?: string | undefined;
  airy?: boolean;
  prefix?: string | undefined;
  onblur?: () => void;
}

let {
  value = $bindable(""),
  label,
  placeholder,
  inputmode = "text",
  compact = false,
  focusOnMount = false,
  describedby,
  secret = false,
  width,
  inset,
  airy = false,
  prefix,
  onblur,
}: Props = $props();

let input: HTMLInputElement | undefined = $state();

onMount(() => {
  if (focusOnMount) {
    input?.focus();
  }
});
</script>

{#snippet control()}
  <input
    bind:this={input}
    class="text-field"
    class:compact={compact && prefix === undefined}
    class:fixed={width !== undefined && prefix === undefined}
    class:airy={airy && prefix === undefined}
    class:bare={prefix !== undefined}
    style:width={prefix === undefined ? width : undefined}
    style:--field-inset={inset}
    type={secret ? "password" : "text"}
    autocomplete={secret ? "new-password" : "off"}
    spellcheck="false"
    aria-label={label}
    aria-describedby={describedby}
    {placeholder}
    {inputmode}
    bind:value
    onblur={() => onblur?.()}
  />
{/snippet}

{#if prefix === undefined}
  {@render control()}
{:else}
  <span
    class="text-field-group"
    class:compact
    class:fixed={width !== undefined}
    class:airy
    style:width
    style:--field-inset={inset}
  >
    <span class="text-field-prefix" aria-hidden="true">{prefix}</span>
    {@render control()}
  </span>
{/if}

<style>
  .text-field {
    flex: 1 1 auto;
  }

  .text-field.compact {
    flex: 0 0 96px;
  }

  .text-field.fixed {
    flex: 0 0 auto;
  }

  .text-field.airy {
    height: 28px;
    border-radius: 7px;
    background: rgba(255, 255, 255, 0.02);
    font-size: 12.5px;
    line-height: 18.125px;
  }

  .text-field.bare {
    flex: 1 1 auto;
    height: auto;
    padding: 0;
    border: 0;
    border-radius: 0;
    background: none;
    box-shadow: none;
    font-variant-numeric: tabular-nums;
  }

  .text-field-group {
    display: inline-flex;
    flex: 1 1 auto;
    align-items: center;
    gap: 4px;
    box-sizing: border-box;
    height: 28px;
    min-width: 0;
    padding: 0 var(--field-inset, 8px);
    border-radius: 7px;
    background: rgba(255, 255, 255, 0.02);
    box-shadow: inset 0 0 0 1px var(--input);
    font: 12.5px / 1 var(--font);
    color: var(--tx);
    transition:
      background-color 150ms ease-out,
      box-shadow 150ms ease-out;
  }

  .text-field-group.compact {
    flex: 0 0 96px;
  }

  .text-field-group.fixed {
    flex: 0 0 auto;
  }

  .text-field-group:focus-within {
    box-shadow: inset 0 0 0 1px var(--input), 0 0 0 2px var(--focus);
  }

  .text-field-prefix {
    flex: 0 0 auto;
    color: var(--mu);
    font-variant-numeric: tabular-nums;
  }
</style>
