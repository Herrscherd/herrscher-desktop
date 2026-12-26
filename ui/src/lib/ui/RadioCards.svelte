<script lang="ts">
import Icon from "./Icon.svelte";
import { CircleCheck, type IconGlyph } from "./icons";
import type { Tone } from "./tone";

export interface RadioCard {
  value: string;
  title: string;
  description: string;
  glyph: IconGlyph;
  tone: Tone;
}

interface Props {
  label: string;
  cards: readonly RadioCard[];
  value: string | null;
  disabled?: boolean;
  onpick: (value: string) => void;
}

let { label, cards, value, disabled = false, onpick }: Props = $props();

const group = $props.id();
</script>

<div class="cards" role="radiogroup" aria-label={label}>
  {#each cards as card, index (card.value)}
    <label class="card" class:on={card.value === value} class:disabled>
      <input
        class="native"
        type="radio"
        name={group}
        value={card.value}
        checked={card.value === value}
        {disabled}
        aria-labelledby="{group}-{index}-title"
        aria-describedby="{group}-{index}-description"
        onchange={() => onpick(card.value)}
      />
      <span class="head">
        <Icon glyph={card.glyph} size={14} tone={card.tone} />
        <span class="title" id="{group}-{index}-title">{card.title}</span>
        {#if card.value === value}
          <Icon glyph={CircleCheck} size={14} tone="fg" />
        {/if}
      </span>
      <span class="description" id="{group}-{index}-description">{card.description}</span>
    </label>
  {/each}
</div>

<style>
  .cards {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
    gap: var(--space-8);
  }

  .card {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    min-width: 0;
    padding: var(--space-10) var(--space-12);
    border: 1px solid var(--line);
    border-radius: 10px;
    background: var(--card);
    cursor: pointer;
  }

  .card:hover:not(.disabled) {
    border-color: var(--line2);
  }

  .card.on {
    border-color: transparent;
    background: var(--choice-fill);
    box-shadow: 0 0 0 1px var(--choice-edge);
  }

  .card.disabled {
    opacity: 0.45;
    cursor: default;
  }

  .card:has(.native:focus-visible) {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }

  .native {
    position: absolute;
    inset: 0;
    margin: 0;
    opacity: 0;
    cursor: inherit;
  }

  .head {
    display: flex;
    align-items: center;
    gap: var(--space-8);
  }

  .title {
    flex: 1 1 auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: var(--fs-12-5);
    font-weight: 500;
    color: var(--fg);
  }

  .description {
    font-size: var(--fs-11-5);
    line-height: 1.4;
    color: var(--di);
  }
</style>
