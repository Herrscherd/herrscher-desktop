<script lang="ts">
import type { Snippet } from "svelte";
import SourceLines from "./SourceLines.svelte";
import type { SourceLine } from "./sourceLine";

interface Props {
  label: string;
  value: string;
  lines: readonly SourceLine[];
  changed: readonly number[];
  onchange: (value: string) => void;
  children?: Snippet | undefined;
}

let { label, value, lines, changed, onchange, children = undefined }: Props = $props();
</script>

<div class="source">
  <div class="sheet">
    <SourceLines {lines} {changed} decorative />
    <textarea
      class="code"
      spellcheck="false"
      wrap="off"
      aria-label={label}
      {value}
      oninput={(event) => onchange(event.currentTarget.value)}
    ></textarea>
  </div>
  {@render children?.()}
</div>

<style>
  .source {
    flex: 1;
    min-height: 0;
    padding: var(--space-10) 0;
    background: var(--source-bg);
    overflow: auto;
  }

  .sheet {
    position: relative;
    box-sizing: border-box;
    width: max-content;
    min-width: 100%;
  }

  .code {
    position: absolute;
    inset: 0 0 0 43px;
    box-sizing: border-box;
    width: calc(100% - 43px);
    height: 100%;
    margin: 0;
    padding: 0;
    border: 0;
    outline: none;
    resize: none;
    background: transparent;
    color: transparent;
    caret-color: var(--fg);
    font-family: var(--mono, ui-monospace, monospace);
    font-size: var(--fs-12-5);
    line-height: var(--lh-21);
    white-space: pre;
    overflow: hidden;
    tab-size: 2;
  }

  .code::selection {
    background: var(--source-selection);
    color: transparent;
  }
</style>
