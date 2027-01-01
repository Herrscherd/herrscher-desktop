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
  tabular?: boolean;
  raised?: boolean;
  strong?: boolean;
  elided?: boolean;
  bleeding?: boolean;
  prefix?: string | undefined;
  mono?: boolean | "fine";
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
  tabular = false,
  raised = false,
  strong = false,
  elided = false,
  bleeding = false,
  prefix,
  mono = false,
  readonly = false,
  onblur,
}: Props = $props();

let input: HTMLInputElement | undefined = $state();

onMount(() => {
  if (focusOnMount) {
    input?.focus({ focusVisible: false });
  }
});
</script>

{#if prefix === undefined}
  <input
    bind:this={input}
    class="text-field"
    class:compact
    class:invalid
    class:fixed={width !== undefined}
    class:airy
    class:tabular
    class:raised
    class:strong
    class:elided
    class:bleeding
    class:mono={mono !== false}
    class:fine={mono === "fine"}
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
  <span class="text-field-group" class:mono={mono !== false} class:invalid class:fixed={width !== undefined} style:width style:--field-inset={inset}>
    <span class="text-field-affix" aria-hidden="true">{mono ? prefix : `${prefix} `}</span>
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
    font-feature-settings: inherit;
    background: var(--field-tint, var(--field-fill));
    font-size: var(--fs-12-5);
    line-height: var(--lh-18-125);
  }

  .text-field.raised {
    padding-bottom: var(--space-2);
  }

  .text-field.tabular,
  .text-field[inputmode="decimal"] {
    font-variant-numeric: tabular-nums;
  }

  .text-field.bleeding {
    padding-inline-end: 0;
  }

  .text-field.elided {
    text-overflow: ellipsis;
  }

  .text-field.strong {
    color: var(--fg);
  }

  .text-field-group {
    display: inline-flex;
    flex: 1 1 auto;
    align-items: center;
    box-sizing: border-box;
    height: 28px;
    min-width: 0;
    padding: 0 var(--field-inset);
    border-radius: 7px;
    background: var(--field-tint, var(--field-fill));
    box-shadow: inset 0 0 0 1px var(--input);
    font-size: var(--fs-12-5);
    line-height: var(--lh-18-125);
    color: var(--tx);
  }

  .text-field.mono,
  .text-field-group.mono {
    font-family: var(--mono);
    font-size: var(--fs-12);
  }

  .text-field.fine {
    font-size: var(--fs-11-5);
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
    white-space: pre;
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
    font-feature-settings: inherit;
    color: inherit;
    font-variant-numeric: tabular-nums;
    outline: none;
  }
</style>
