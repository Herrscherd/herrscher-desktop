<script lang="ts">
interface Props {
  label: string;
  color: string;
  initial?: string;
  on?: boolean;
  taken?: boolean;
  portrait?: boolean;
  disabled?: boolean;
  onpick?: () => void;
}

let { label, color, initial = "", on = false, taken = false, portrait = false, disabled = false, onpick }: Props = $props();
</script>

<button
  type="button"
  class="swatch"
  class:on
  class:taken
  class:portrait
  style:background={color}
  title={label}
  aria-label={label}
  aria-pressed={taken ? undefined : on}
  disabled={taken || disabled}
  onclick={() => onpick?.()}
>{initial}</button>

<style>
  .swatch {
    width: var(--swatch-size);
    height: var(--swatch-size);
    border: 0;
    border-radius: 50%;
    flex: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    color: var(--swatch-ink);
    font: var(--swatch-font);
    cursor: pointer;
  }

  .swatch:disabled {
    cursor: default;
  }

  .swatch.taken {
    opacity: var(--swatch-taken-opacity);
  }

  .swatch.on {
    box-shadow: 0 0 0 2px var(--card), 0 0 0 4px var(--fg);
  }

  .swatch.portrait {
    font-size: var(--fs-9-5);
  }

  .swatch.portrait.on {
    box-shadow: 0 0 0 2px var(--sunk), 0 0 0 3px var(--fg);
  }

  .swatch:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: 4px;
  }
</style>
