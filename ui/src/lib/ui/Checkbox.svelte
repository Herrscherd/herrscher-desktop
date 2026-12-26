<script lang="ts">
import Icon from "./Icon.svelte";
import { Check } from "./icons";

interface Props {
  checked: boolean;
  label: string;
  disabled?: boolean;
  onchange?: (checked: boolean) => void;
}

let { checked = $bindable(false), label, disabled = false, onchange }: Props = $props();

function toggle(event: Event) {
  checked = (event.currentTarget as HTMLInputElement).checked;
  onchange?.(checked);
}
</script>

<label class="checkbox" class:on={checked} class:disabled>
  <input class="native" type="checkbox" aria-label={label} {checked} {disabled} onchange={toggle} />
  <span class="box" aria-hidden="true">
    {#if checked}
      <Icon glyph={Check} size={11} strokeWidth={2.5} />
    {/if}
  </span>
</label>

<style>
  .checkbox {
    position: relative;
    width: 16px;
    height: 16px;
    display: inline-flex;
    flex: none;
    vertical-align: middle;
    cursor: pointer;
  }

  .checkbox.disabled {
    opacity: 0.4;
    cursor: default;
  }

  .native {
    position: absolute;
    inset: 0;
    margin: 0;
    opacity: 0;
    cursor: inherit;
  }

  .box {
    width: 16px;
    height: 16px;
    border-radius: 4px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: var(--on-pri);
    box-shadow: inset 0 0 0 1px var(--check-edge);
    transition:
      box-shadow var(--motion) ease-out,
      background-color var(--motion) ease-out;
  }

  .checkbox.on .box {
    background: var(--pri);
    box-shadow: none;
  }

  .checkbox:not(.disabled):hover .box {
    box-shadow: inset 0 0 0 1px var(--check-edge-hover);
  }

  .checkbox:has(.native:focus-visible) .box {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }

  .checkbox.on:not(.disabled):hover .box {
    background: var(--pri-hover);
  }
</style>
