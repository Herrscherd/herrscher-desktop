<script lang="ts">
import Icon from "./Icon.svelte";
import { Star } from "./icons";

interface Props {
  label: string;
  starLabel: (stars: number) => string;
  value: number;
  disabled?: boolean;
  onrate: (value: number) => void;
}

let { label, starLabel, value, disabled = false, onrate }: Props = $props();

const steps = [1, 2, 3, 4, 5];
</script>

<fieldset class="rating" aria-label={label}>
  {#each steps as step (step)}
    <button
      type="button"
      class:unset={step > value}
      aria-label={starLabel(step)}
      aria-pressed={step === value}
      {disabled}
      onclick={() => onrate(step === value ? 0 : step)}
    >
      <Icon glyph={Star} size={13} />
    </button>
  {/each}
</fieldset>

<style>
  .rating {
    margin: 0;
    padding: 0;
    border: 0;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: var(--space-1);
    flex: none;
  }

  button {
    position: relative;
    padding: 0;
    border: 0;
    display: flex;
    background: none;
    color: var(--bank-star);
    cursor: pointer;
  }

  button::before {
    content: "";
    position: absolute;
    inset: -6px 0;
  }

  button.unset {
    color: var(--share-3);
  }

  button:disabled {
    cursor: default;
  }
</style>
