<script lang="ts">
interface Props {
  value?: string;
  label: string;
  placeholder: string;
  expanded: boolean;
  controls: string;
  activeId?: string | undefined;
  onkeydown?: (event: KeyboardEvent) => void;
}

let {
  value = $bindable(""),
  label,
  placeholder,
  expanded,
  controls,
  activeId,
  onkeydown,
}: Props = $props();
</script>

<input
  class="field"
  type="text"
  role="combobox"
  autocomplete="off"
  spellcheck="false"
  aria-label={label}
  aria-autocomplete="list"
  aria-expanded={expanded}
  aria-controls={controls}
  aria-activedescendant={activeId}
  {placeholder}
  {onkeydown}
  bind:value
/>

<style>
  .field {
    width: 100%;
    height: 24px;
    min-width: 0;
    padding: 0 8px;
    border: 0;
    border-radius: 6px;
    font: 12.5px / 1 var(--font);
    color: var(--tx);
    background: var(--input);
    outline: none;
  }

  .field::placeholder {
    color: var(--di);
  }

  .field:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: 1px;
  }
</style>
