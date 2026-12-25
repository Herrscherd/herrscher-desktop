<script lang="ts">
import type { Snippet } from "svelte";
import AttachGlyph from "./AttachGlyph.svelte";
import IconButton from "./IconButton.svelte";
import { ArrowUp } from "./icons";

interface Props {
  value: string;
  label: string;
  hint: Snippet;
  sendLabel: string;
  attachLabel: string;
  onattach: () => void;
  disabled?: boolean;
  busy?: boolean;
  onsubmit: (text: string) => void;
  onempty: () => void;
}

let { value = $bindable(""), label, hint, sendLabel, attachLabel, onattach, disabled = false, busy = false, onsubmit, onempty }: Props = $props();

let field = $state<HTMLInputElement | undefined>(undefined);
const blocked = $derived(disabled || busy);

function submit(event: SubmitEvent) {
  event.preventDefault();
  const text = value.trim();
  if (text === "") {
    field?.focus();
    onempty();
  } else if (!blocked) {
    onsubmit(text);
  }
}
</script>

<form class="wrap" onsubmit={submit}>
  <div class="box" class:disabled>
    <div class="entry">
      {#if value === ""}
        <span class="hint" aria-hidden="true">{@render hint()}</span>
      {/if}
      <input class="field" type="text" autocomplete="off" aria-label={label} {disabled} bind:value bind:this={field} />
    </div>
    <IconButton size="sm" glyph={AttachGlyph} glyphSize={14} label={attachLabel} disabled={blocked} onclick={onattach} />
    <IconButton type="submit" variant="send" glyph={ArrowUp} glyphSize={14} label={sendLabel} disabled={blocked} />
  </div>
</form>

<style>
  .wrap {
    flex: none;
    padding: var(--space-8) var(--space-14) var(--space-14);
  }

  .box {
    display: flex;
    align-items: center;
    gap: var(--space-8);
    height: 42px;
    padding: 0 var(--space-6) 0 var(--space-12);
    border-radius: 10px;
    background: var(--pop);
    box-shadow: inset 0 0 0 1px var(--line2);
  }

  .box:focus-within {
    box-shadow: inset 0 0 0 1px var(--focus);
  }

  .box.disabled {
    opacity: 0.6;
  }

  .entry {
    position: relative;
    flex: 1 1 auto;
    min-width: 0;
  }

  .hint {
    position: absolute;
    inset: 0;
    overflow: hidden;
    color: var(--di);
    font-size: var(--fs-13);
    text-overflow: ellipsis;
    white-space: nowrap;
    pointer-events: none;
  }

  .field {
    display: block;
    width: 100%;
    padding: 0;
    border: 0;
    background: none;
    color: var(--fg);
    font: inherit;
    font-size: var(--fs-13);
    outline: none;
  }
</style>
