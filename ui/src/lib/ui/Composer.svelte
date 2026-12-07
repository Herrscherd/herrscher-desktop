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
  field?: HTMLTextAreaElement | undefined;
  interceptkey?: (event: KeyboardEvent) => boolean;
  oninput?: () => void;
  onblur?: () => void;
  suggestions?: Snippet;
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
  field = $bindable(undefined),
  interceptkey,
  oninput,
  onblur,
  suggestions,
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
  if (interceptkey?.(event)) {
    return;
  }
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
  {#if suggestions}
    {@render suggestions()}
  {/if}
  <textarea
    bind:this={field}
    class="field"
    rows="2"
    aria-label={label}
    {placeholder}
    {disabled}
    bind:value
    {onkeydown}
    oninput={() => oninput?.()}
    onblur={() => onblur?.()}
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
    margin: 0 24px 14px;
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
    margin: 0 0 14px;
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
    font: 13px / 1.5 var(--font);
    padding: 12px 14px 4px;
    max-height: 200px;
    field-sizing: content;
    min-height: 44px;
  }

  .field::placeholder {
    color: var(--di);
    font-size: 13.5px;
  }

  .bar {
    padding: 6px 8px 8px;
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .push {
    flex: 1 1 auto;
  }

  .hint {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 11.5px;
    color: var(--di);
    white-space: nowrap;
  }
</style>
