<script lang="ts">
interface Props {
  value?: string;
  label: string;
  shortLabel: string;
  prefix: string;
  placeholder: string;
}

let { value = $bindable(""), label, shortLabel, prefix, placeholder }: Props = $props();

const shown = $derived(value === "" ? placeholder : value);
</script>

<label class="field">
  <span aria-hidden="true">{shortLabel}</span>
  <span class="amount">
    {#if value !== ""}<span aria-hidden="true">{prefix}</span>{/if}<span class="fitted">
      <span class="measure" aria-hidden="true">{shown}</span>
      <input
        class="input"
        type="text"
        inputmode="decimal"
        autocomplete="off"
        aria-label={label}
        {placeholder}
        bind:value
      />
    </span>
  </span>
</label>

<style>
  .field {
    padding-right: var(--space-8);
    display: inline-flex;
    align-items: center;
    gap: var(--space-3);
    flex: none;
    font-size: var(--fs-11);
    line-height: 1.45;
    color: var(--di);
    white-space: nowrap;
    cursor: text;
  }

  .amount {
    display: inline-flex;
    align-items: center;
    border-radius: var(--r-xs);
  }

  .amount:focus-within {
    box-shadow: 0 0 0 2px var(--focus);
  }

  .fitted {
    position: relative;
  }

  .measure {
    visibility: hidden;
    white-space: pre;
  }

  .input {
    position: absolute;
    inset: 0;
    width: 100%;
    padding: 0;
    border: 0;
    outline: none;
    background: none;
    color: inherit;
    font: inherit;
  }

  .input::placeholder {
    color: var(--di);
  }
</style>
