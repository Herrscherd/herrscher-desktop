<script lang="ts" generics="Value extends string">
import { tick } from "svelte";
import Icon from "./Icon.svelte";
import type { IconGlyph } from "./icons";
import { keyedSelection, nextTabIndex, selectsOnKey, tabStopIndex } from "./tabsKeys";
import type { VerdictTone } from "./tone";
import VerdictDot from "./VerdictDot.svelte";

interface Option {
  value: Value;
  label: string;
  verdict?: VerdictTone;
  glyph?: IconGlyph;
}

interface Props {
  label: string;
  options: readonly Option[];
  value: Value | undefined;
  onselect: (value: Value) => void;
  selectOnEnter?: boolean;
  loose?: boolean;
  boxedLabels?: boolean;
  wrap?: boolean;
  disabled?: boolean;
}

let {
  label,
  options,
  value,
  onselect,
  selectOnEnter,
  loose = false,
  boxedLabels = false,
  wrap = false,
  disabled = false,
}: Props = $props();

let inputs: (HTMLInputElement | undefined)[] = $state([]);
const selectedIndex = $derived(options.findIndex((option) => option.value === value));
const groupName = `seg-${Math.random().toString(36).slice(2)}`;

async function choose(chosen: Value) {
  onselect(chosen);
  await tick();
  for (const [index, input] of inputs.entries()) {
    if (input) {
      input.checked = options[index]?.value === value;
    }
  }
}

function selectByKey(option: Option | undefined) {
  if (option === undefined) {
    return;
  }
  const chosen = keyedSelection(value, option.value);
  if (chosen !== undefined) {
    void choose(chosen);
  }
}

function handleKey(event: KeyboardEvent, index: number) {
  if (selectsOnKey(event.key, selectOnEnter)) {
    event.preventDefault();
    selectByKey(options[index]);
    return;
  }
  const next = nextTabIndex(index, options.length, event.key);
  const target = next === null ? undefined : options[next];
  if (next === null || target === undefined) {
    return;
  }
  event.preventDefault();
  selectByKey(target);
  inputs[next]?.focus();
}
</script>

<fieldset class="seg" class:loose class:boxed={boxedLabels} class:wrap {disabled} aria-label={label}>
  {#each options as option, index (option.value)}
    <label class="option" class:on={index === selectedIndex}>
      <input
        bind:this={inputs[index]}
        class="native"
        type="radio"
        name={groupName}
        value={option.value}
        checked={value === option.value}
        tabindex={index === tabStopIndex(options.length, selectedIndex) ? 0 : -1}
        onclick={() => void choose(option.value)}
        onkeydown={(event) => handleKey(event, index)}
      />
      {#if option.verdict !== undefined}
        <VerdictDot verdict={option.verdict} />
      {/if}
      {#if option.glyph !== undefined}
        <Icon glyph={option.glyph} size={12} />
      {/if}
      <span>{option.label}</span>
    </label>
  {/each}
</fieldset>

<style>
  .seg {
    min-width: 0;
    margin: 0;
    border: 0;
    height: 26px;
    padding: var(--space-2);
    border-radius: var(--r-sm);
    display: inline-flex;
    gap: var(--space-2);
    flex: none;
    background: var(--seg);
  }

  .option {
    position: relative;
    height: 22px;
    padding: 0 var(--space-8);
    border-radius: var(--r-xs);
    display: inline-flex;
    align-items: center;
    gap: var(--space-5);
    font-size: var(--fs-12);
    color: var(--mu);
    cursor: pointer;
    transition:
      background-color var(--motion) ease-out,
      color var(--motion) ease-out;
  }

  .option:hover {
    color: var(--tx);
  }

  .option.on {
    color: var(--fg);
  }

  .seg:not(.boxed) .option.on {
    background: var(--seg-on);
  }

  .seg.boxed .option {
    padding: 0;
  }

  .seg.boxed .option > span {
    height: 22px;
    padding: 0 var(--space-8);
    border-radius: var(--r-xs);
    display: inline-flex;
    align-items: center;
    gap: var(--space-5);
  }

  .seg.boxed .option.on > span {
    background: var(--seg-on);
  }

  .seg:disabled {
    opacity: 0.45;
  }

  .seg:disabled .option {
    cursor: default;
  }

  .native {
    position: absolute;
    inset: 0;
    margin: 0;
    opacity: 0;
    cursor: inherit;
  }

  .option:has(.native:focus-visible) {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }

  .seg.loose .option {
    line-height: var(--lh-17-4);
  }

  .seg.wrap {
    height: auto;
    max-width: 100%;
    flex-wrap: wrap;
  }

  .seg.wrap .option {
    white-space: nowrap;
  }
</style>
