<script lang="ts">
interface Props {
  checked: boolean;
  label: string;
  disabled?: boolean;
  blocked?: string | undefined;
  onchange?: (checked: boolean) => void;
}

let { checked = $bindable(false), label, disabled = false, blocked = undefined, onchange }: Props = $props();

function toggle() {
  checked = !checked;
  onchange?.(checked);
}
</script>

<button
  type="button"
  class="switch"
  role="switch"
  aria-label={label}
  aria-checked={checked}
  disabled={disabled || blocked !== undefined}
  title={blocked}
  onclick={toggle}
></button>

<style>
  .switch {
    position: relative;
    width: 28px;
    height: 16px;
    padding: 0;
    border: 0;
    border-radius: 8px;
    flex: none;
    background: var(--switch-off);
    cursor: pointer;
    transition: background-color var(--motion) ease-out;
  }

  .switch::after {
    content: "";
    position: absolute;
    top: 2px;
    left: 2px;
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: var(--switch-knob);
    transition: transform var(--motion) ease-out;
  }

  .switch[aria-checked="true"] {
    background: var(--pri);
  }

  .switch[aria-checked="true"]::after {
    background: var(--on-pri);
    transform: translateX(12px);
  }

  .switch:disabled {
    opacity: 0.4;
    cursor: default;
  }

  .switch:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }

  .switch:not(:disabled):hover {
    background: var(--switch-off-hover);
  }

  .switch[aria-checked="true"]:not(:disabled):hover {
    background: var(--pri-hover);
  }
</style>
