<script lang="ts">
interface Props {
  label: string;
  value: string;
  changed: readonly number[];
  onchange: (value: string) => void;
}

let { label, value, changed, onchange }: Props = $props();

const lines = $derived(value.split("\n"));
const changedSet = $derived(new Set(changed));
</script>

<div class="source">
  <div class="gutter" aria-hidden="true">
    {#each lines as _, index (index)}
      <span class="num" class:changed={changedSet.has(index + 1)}>{index + 1}</span>
    {/each}
  </div>
  <textarea
    class="code"
    spellcheck="false"
    wrap="off"
    aria-label={label}
    {value}
    oninput={(event) => onchange(event.currentTarget.value)}
  ></textarea>
</div>

<style>
  .source {
    display: flex;
    flex: 1;
    min-height: 0;
    padding: 10px 0;
    background: var(--source-bg);
    overflow: hidden;
  }

  .gutter {
    display: flex;
    flex-direction: column;
    flex: 0 0 auto;
    text-align: right;
    font-family: var(--mono, ui-monospace, monospace);
    font-size: 12.5px;
    font-variant-numeric: tabular-nums;
    color: var(--diff-gutter);
  }

  .num {
    box-sizing: border-box;
    width: 40px;
    height: 21px;
    padding: 0 14px 0 0;
    line-height: 18.125px;
  }

  .num.changed {
    color: var(--fg);
  }

  .code {
    flex: 1;
    min-width: 0;
    margin: 0;
    padding: 0 14px 0 0;
    border: 0;
    outline: none;
    resize: none;
    background: transparent;
    color: var(--diff-tx);
    font-family: var(--mono, ui-monospace, monospace);
    font-size: 12.5px;
    line-height: 21px;
    white-space: pre;
    overflow: auto;
    tab-size: 2;
  }
</style>
