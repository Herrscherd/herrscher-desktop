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
  semantics?: "radio" | "tabs";
  id?: string;
}

let { label, options, value, onselect, selectOnEnter, semantics = "radio", id }: Props = $props();

let controls: (HTMLElement | undefined)[] = $state([]);
const selectedIndex = $derived(options.findIndex((option) => option.value === value));
const groupName = `seg-${Math.random().toString(36).slice(2)}`;
const baseId = $derived(id ?? groupName);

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
  controls[next]?.focus();
}
</script>

{#if semantics === "tabs"}
  <div class="seg" role="tablist" aria-label={label}>
    {#each options as option, index (option.value)}
      <button
        bind:this={controls[index]}
        id="{baseId}-tab-{option.value}"
        class="option"
        class:on={index === selectedIndex}
        type="button"
        role="tab"
        aria-selected={index === selectedIndex}
        aria-controls="{baseId}-panel"
        tabindex={index === tabStopIndex(options.length, selectedIndex) ? 0 : -1}
        onclick={() => onselect(option.value)}
        onkeydown={(event) => handleKey(event, index)}
      >
        <span>{option.label}</span>
      </button>
    {/each}
  </div>
{:else}
  <fieldset class="seg" aria-label={label}>
    {#each options as option, index (option.value)}
      <label class="option" class:on={index === selectedIndex}>
        <input
          bind:this={controls[index]}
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
{/if}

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
    margin: 0;
    padding: 0 8px;
    border: 0;
    border-radius: var(--r-xs);
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-family: var(--font);
    font-size: 12px;
    color: var(--mu);
    background: none;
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

  .option:focus-visible,
  .option:has(.native:focus-visible) {
    outline: 2px solid var(--focus);
    outline-offset: 2px;
  }
</style>
