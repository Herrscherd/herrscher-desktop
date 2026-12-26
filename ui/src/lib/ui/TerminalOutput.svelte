<script lang="ts">
import { type TerminalInk, terminalLines } from "../../model/terminalOutput";

interface Props {
  label: string;
  output: string;
  cursor: boolean;
}

let { label, output, cursor }: Props = $props();

let element: HTMLDivElement | undefined = $state();
const lines = $derived(terminalLines(output));
const focus = { tabindex: 0 };

const inks: Record<TerminalInk, string> = {
  plain: "var(--title)",
  dim: "var(--mu)",
  quiet: "var(--di)",
  ok: "var(--ok-soft)",
  warn: "var(--warn)",
  err: "var(--err)",
  info: "var(--info)",
  agent: "var(--agent)",
};

$effect(() => {
  void output;
  if (element !== undefined) {
    element.scrollTop = element.scrollHeight;
  }
});
</script>

<div bind:this={element} class="output" role="log" aria-label={label} {...focus}>
  {#each lines as line, index (index)}
    <div class="line">{#each line as run, at (at)}<span style:color={inks[run.ink]}>{run.text}</span>{/each}{#if cursor && index === lines.length - 1}<span class="cursor"></span>{/if}</div>
  {/each}
</div>

<style>
  .output {
    flex: 1 1 auto;
    min-height: 0;
    padding: var(--space-10) var(--space-14);
    overflow: auto;
    background: var(--side);
    font-family: var(--mono);
    font-size: var(--fs-11-5);
    line-height: var(--lh-18);
  }

  .output:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: -2px;
  }

  .line {
    min-height: var(--lh-18);
    white-space: pre;
  }

  .cursor {
    width: 7px;
    height: 14px;
    display: inline-block;
    vertical-align: -3px;
    background: var(--title);
  }
</style>
