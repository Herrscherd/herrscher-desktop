<script lang="ts" generics="Value extends string">
import { keyedSelection, nextTabIndex, selectsOnKey, tabStopIndex } from "./tabsKeys";

interface Option {
  value: Value;
  label: string;
}

interface Props {
  label: string;
  options: readonly Option[];
  value: Value | undefined;
  onselect: (value: Value) => void;
  selectOnEnter?: boolean;
  loose?: boolean;
  compact?: boolean;
}

let { label, options, value, onselect, selectOnEnter, loose = false, compact = false }: Props = $props();

let inputs: (HTMLInputElement | undefined)[] = $state([]);
const selectedIndex = $derived(options.findIndex((option) => option.value === value));
const groupName = `seg-${Math.random().toString(36).slice(2)}`;

function selectByKey(option: Option | undefined) {
  if (option === undefined) {
    return;
  }
  const chosen = keyedSelection(value, option.value);
  if (chosen !== undefined) {
    onselect(chosen);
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

<fieldset class="seg" class:loose class:compact aria-label={label}>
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
        onclick={() => onselect(option.value)}
        onkeydown={(event) => handleKey(event, index)}
      />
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
    padding: 2px;
    border-radius: var(--r-sm);
    display: inline-flex;
    gap: 2px;
    flex: none;
    background: var(--seg);
  }

  .option {
    position: relative;
    height: 22px;
    padding: 0 8px;
    border-radius: var(--r-xs);
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 12px;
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
    background: var(--seg-on);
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
    line-height: 17.4px;
  }

  .seg.compact {
    height: 26px;
    padding: 2px;
    border-radius: 7px;
    background: rgba(255, 255, 255, 0.05);
  }

  .seg.compact .option {
    height: 22px;
    padding: 0;
    border-radius: 5px;
    background: transparent;
  }

  .seg.compact .option > span {
    height: 22px;
    padding: 0 8px;
    border-radius: 5px;
    display: inline-flex;
    align-items: center;
    font-size: 12px;
    gap: 5px;
    line-height: 17.4px;
    box-sizing: border-box;
  }

  .seg.compact .option.on {
    background: transparent;
    color: var(--fg);
  }

  .seg.compact .option.on > span {
    background: rgba(255, 255, 255, 0.11);
  }
</style>
