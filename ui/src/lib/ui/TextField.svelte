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
  invalid?: boolean;
  secret?: boolean;
  width?: string | undefined;
  inset?: string | undefined;
  airy?: boolean;
  prefix?: string | undefined;
  suffix?: string | undefined;
  mono?: boolean;
  readonly?: boolean;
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
  invalid = false,
  secret = false,
  width,
  inset,
  airy = false,
  prefix,
  suffix,
  mono = false,
  readonly = false,
  onblur,
}: Props = $props();

let input: HTMLInputElement | undefined = $state();

onMount(() => {
  if (focusOnMount) {
    input?.focus();
  }
});
</script>

{#if prefix === undefined && suffix === undefined}
  <input
    bind:this={input}
    class="text-field"
    class:compact
    class:invalid
    class:fixed={width !== undefined}
    class:airy
    class:mono
    {readonly}
    style:width
    style:--field-inset={inset}
    type={secret ? "password" : "text"}
    autocomplete={secret ? "new-password" : "off"}
    spellcheck="false"
    aria-label={label}
    aria-describedby={describedby}
    aria-invalid={invalid || undefined}
    {placeholder}
    {inputmode}
    bind:value
    onblur={() => onblur?.()}
  />
{:else}
  <span class="text-field-group" class:mono class:invalid class:fixed={width !== undefined} style:width style:--field-inset={inset}>
    {#if prefix !== undefined}
      <span class="text-field-affix" aria-hidden="true">{prefix}</span>
    {/if}
    <input
      bind:this={input}
      class="text-field-bare"
      {readonly}
      type={secret ? "password" : "text"}
      autocomplete={secret ? "new-password" : "off"}
      spellcheck="false"
      aria-label={label}
      aria-describedby={describedby}
    aria-invalid={invalid || undefined}
      {placeholder}
      {inputmode}
      bind:value
      onblur={() => onblur?.()}
    />
    {#if suffix !== undefined}
      <span class="text-field-affix" aria-hidden="true">{suffix}</span>
    {/if}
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
    padding-bottom: var(--space-1);
    border-radius: 7px;
    background: var(--field-tint, var(--field-fill));
    font-size: var(--fs-12-5);
    line-height: var(--lh-18-125);
  }

  .text-field-group {
    display: inline-flex;
    flex: 1 1 auto;
    align-items: center;
    gap: var(--space-4);
    box-sizing: border-box;
    height: 28px;
    min-width: 0;
    padding: 0 var(--field-inset, var(--space-8));
    border-radius: 7px;
    background: var(--field-tint, var(--field-fill));
    box-shadow: inset 0 0 0 1px var(--input);
    font: var(--fs-12-5) / 1 var(--font);
    color: var(--tx);
  }

  .text-field.mono,
  .text-field-group.mono {
    font-family: var(--mono);
    font-size: var(--fs-12);
  }

  .text-field-group.mono {
    gap: var(--space-8);
    line-height: 1.45;
  }

  .text-field-group.fixed {
    flex: 0 0 auto;
  }

  .text-field-group:focus-within {
    box-shadow:
      inset 0 0 0 1px var(--input),
      0 0 0 2px var(--focus);
  }

  .text-field.invalid,
  .text-field-group.invalid {
    box-shadow: inset 0 0 0 1px var(--err);
  }

  .text-field-group.invalid:focus-within {
    box-shadow:
      inset 0 0 0 1px var(--err),
      0 0 0 2px var(--focus);
  }

  .text-field-affix {
    flex: 0 0 auto;
    color: var(--mu);
    font-variant-numeric: tabular-nums;
  }

  .text-field-group.mono .text-field-affix {
    color: var(--di);
    font-variant-numeric: inherit;
  }

  .text-field-bare {
    flex: 1 1 auto;
    min-width: 0;
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    color: inherit;
    font-variant-numeric: tabular-nums;
    outline: none;
  }
</style>
