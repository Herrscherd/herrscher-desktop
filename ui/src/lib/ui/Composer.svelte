<script lang="ts">
import type { Snippet } from "svelte";
import { composerKeyAction } from "./composerKeys";
import IconButton from "./IconButton.svelte";
import { ArrowUp, Square } from "./icons";

interface Props {
  value: string;
  label: string;
  placeholder: string;
  sendLabel: string;
  disabled?: boolean;
  busy?: boolean;
  running?: boolean;
  stopLabel?: string;
  onstop?: () => void;
  onsubmit: (text: string) => void;
  flush?: boolean;
  toolbar?: Snippet;
  hint?: Snippet;
}

let {
  value = $bindable(""),
  label,
  placeholder,
  sendLabel,
  disabled = false,
  busy = false,
  running = false,
  stopLabel = "",
  onstop,
  onsubmit,
  flush = false,
  toolbar,
  hint,
}: Props = $props();

const ready = $derived(!disabled && !busy && value.trim().length > 0);
const stoppable = $derived(running && onstop !== undefined);

function submit() {
  if (ready) {
    onsubmit(value.trim());
  }
}

function onkeydown(event: KeyboardEvent) {
  const action = composerKeyAction(event, stoppable);
  if (action === null) {
    return;
  }
  event.preventDefault();
  if (action === "stop") {
    onstop?.();
  } else {
    submit();
  }
}
</script>

<form
  class="composer"
  class:disabled
  class:flush
  onsubmit={(event) => {
    event.preventDefault();
    submit();
  }}
>
  <textarea
    class="field"
    rows="2"
    aria-label={label}
    {placeholder}
    {disabled}
    bind:value
    {onkeydown}
  ></textarea>
  <div class="bar">
    {#if toolbar}
      {@render toolbar()}
    {/if}
    <span class="push"></span>
    {#if stoppable}
      {#if hint}
        <span class="hint">{@render hint()}</span>
      {/if}
      <IconButton glyph={Square} label={stopLabel} variant="stop" onclick={() => onstop?.()} />
    {:else}
      <IconButton glyph={ArrowUp} label={sendLabel} variant="send" type="submit" disabled={!ready} />
    {/if}
  </div>
</form>

<style>
  .composer {
    margin: 0 var(--space-24) var(--space-14);
    border-radius: 14px;
    background: var(--card);
    box-shadow:
      inset 0 0 0 1px var(--line2),
      var(--shadow);
    display: flex;
    flex-direction: column;
    transition: box-shadow var(--motion) ease-out;
  }

  .composer:focus-within {
    box-shadow: inset 0 0 0 1px var(--line3);
  }

  .flush {
    margin: 0 0 var(--space-14);
  }

  .disabled {
    opacity: 0.6;
  }

  .field {
    resize: none;
    border: 0;
    outline: none;
    background: none;
    color: var(--fg);
    font: var(--fs-13) / 1.5 var(--font);
    padding: var(--space-12) var(--space-14) var(--space-4);
    max-height: 200px;
    field-sizing: content;
    min-height: 44px;
  }

  .field::placeholder {
    color: var(--di);
    font-size: var(--fs-13-5);
  }

  .bar {
    padding: var(--space-6) var(--space-8) var(--space-8);
    display: flex;
    align-items: center;
    gap: var(--space-6);
  }

  .push {
    flex: 1 1 auto;
  }

  .hint {
    display: inline-flex;
    align-items: center;
    gap: var(--space-6);
    font-size: var(--fs-11-5);
    color: var(--di);
    white-space: nowrap;
  }
</style>
