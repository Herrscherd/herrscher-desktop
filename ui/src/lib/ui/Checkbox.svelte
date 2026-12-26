<script lang="ts">
import { tick } from "svelte";
import Icon from "./Icon.svelte";
import { Check, Minus } from "./icons";

interface Props {
  checked: boolean;
  label: string;
  mixed?: boolean;
  disabled?: boolean;
  onchange?: (checked: boolean) => void;
}

let { checked = $bindable(false), label, mixed = false, disabled = false, onchange }: Props = $props();

async function toggle(event: Event) {
  const input = event.currentTarget as HTMLInputElement;
  const asked = input.checked;
  checked = asked;
  onchange?.(asked);
  await tick();
  input.checked = checked;
  input.indeterminate = mixed;
}
</script>

<label class="checkbox" class:on={checked} class:disabled>
  <input class="native" type="checkbox" aria-label={label} {checked} indeterminate={mixed} {disabled} onchange={toggle} />
  <span class="box" aria-hidden="true">
    {#if checked}
      <Icon glyph={Check} size={11} strokeWidth={2.5} />
    {:else if mixed}
      <Icon glyph={Minus} size={11} strokeWidth={2.5} tone="di" />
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
