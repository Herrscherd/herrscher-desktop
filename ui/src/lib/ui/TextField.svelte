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
  onblur,
}: Props = $props();

let input: HTMLInputElement | undefined = $state();

onMount(() => {
  if (focusOnMount) {
    input?.focus();
  }
});
</script>

<input
  bind:this={input}
  class="text-field"
  class:compact
  class:fixed={width !== undefined}
  class:airy
  style:width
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
</style>
