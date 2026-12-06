<script lang="ts">
interface Props {
  value?: string;
  label: string;
  placeholder: string;
  inputmode?: "text" | "decimal";
  compact?: boolean;
}

let { value = $bindable(""), label, placeholder, inputmode = "text", compact = false }: Props = $props();
</script>

<input
  class="field"
  class:compact
  type="text"
  autocomplete="off"
  spellcheck="false"
  aria-label={label}
  {placeholder}
  {inputmode}
  bind:value
/>

<style>
  .field {
    height: 26px;
    min-width: 0;
    flex: 1 1 auto;
    padding: 0 8px;
    border: 0;
    border-radius: 6px;
    font: 12.5px / 1 var(--font);
    color: var(--tx);
    background: var(--input);
    outline: none;
  }

  .field.compact {
    flex: 0 0 96px;
    height: 24px;
  }

  .field::placeholder {
    color: var(--di);
  }

  .field:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: 1px;
  }
</style>
