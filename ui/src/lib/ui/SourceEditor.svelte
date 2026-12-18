<script lang="ts">
interface Props {
  label: string;
  value: string;
  changed: readonly number[];
  onchange: (value: string) => void;
  mockupGutter?: boolean;
}

let { label, value, changed, onchange, mockupGutter = false }: Props = $props();

const lines = $derived(value.split("\n"));
const changedSet = $derived(new Set(changed));
</script>

<div class="source">
  <div class="gutter" class:mockup={mockupGutter} aria-hidden="true">
    {#each lines as _, index (index)}
      <span class="num" class:changed={changedSet.has(index + 1)} class:mockup={mockupGutter}>{index + 1}</span>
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
    padding: var(--space-10) 0;
    background: var(--source-bg);
    overflow: hidden;
  }

  .gutter {
    display: flex;
    flex-direction: column;
    flex: 0 0 auto;
    width: 40px;
    padding-right: var(--space-14);
    text-align: right;
    font-family: var(--mono, ui-monospace, monospace);
    font-size: var(--fs-12-5);
    font-variant-numeric: tabular-nums;
    color: var(--diff-gutter);
  }

  .gutter.mockup {
    width: auto;
    padding-right: 0;
  }

  .num {
    height: 21px;
    line-height: var(--lh-21);
  }

  .num.mockup {
    box-sizing: border-box;
    width: 40px;
    padding: 0 var(--space-14) 0 0;
    line-height: var(--lh-18-125);
  }

  .num.changed {
    color: var(--fg);
  }

  .code {
    flex: 1;
    min-width: 0;
    margin: 0;
    padding: 0 var(--space-14) 0 0;
    border: 0;
    outline: none;
    resize: none;
    background: transparent;
    color: var(--diff-tx);
    font-family: var(--mono, ui-monospace, monospace);
    font-size: var(--fs-12-5);
    line-height: var(--lh-21);
    white-space: pre;
    overflow: auto;
    tab-size: 2;
  }
</style>
