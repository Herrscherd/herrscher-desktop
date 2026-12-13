<script lang="ts">
interface Props {
  value?: string;
  label: string;
  placeholder: string;
  expanded: boolean;
  controls: string | undefined;
  activeId?: string | undefined;
  onkeydown?: (event: KeyboardEvent) => void;
  onfocus?: () => void;
}

let {
  value = $bindable(""),
  label,
  placeholder,
  expanded,
  controls,
  activeId,
  onkeydown,
  onfocus,
}: Props = $props();
</script>

<input
  class="text-field"
  type="text"
  role="combobox"
  autocomplete="off"
  spellcheck="false"
  aria-label={label}
  {onfocus}
  aria-autocomplete="list"
  aria-expanded={expanded}
  aria-controls={controls}
  aria-activedescendant={activeId}
  {placeholder}
  {onkeydown}
  bind:value
/>

<style>
  .text-field {
    width: 100%;
  }
</style>
