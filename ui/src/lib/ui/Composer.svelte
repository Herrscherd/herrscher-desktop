<script lang="ts">
import type { Snippet } from "svelte";
import { composerKeyAction } from "./composerKeys";
import IconButton from "./IconButton.svelte";
import { ArrowUp, Paperclip, Square } from "./icons";

interface Props {
  value: string;
  label: string;
  placeholder: string;
  sendLabel: string;
  attachLabel: string;
  onattach: () => void;
  disabled?: boolean;
  busy?: boolean;
  running?: boolean;
  stopLabel?: string;
  onstop?: () => void;
  onsubmit: (text: string) => void;
  toolbar?: Snippet;
  status?: Snippet;
  hint?: Snippet;
}

let {
  value = $bindable(""),
  label,
  placeholder,
  sendLabel,
  attachLabel,
  onattach,
  disabled = false,
  busy = false,
  running = false,
  stopLabel = "",
  onstop,
  onsubmit,
  toolbar,
  status,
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
  onsubmit={(event) => {
    event.preventDefault();
    submit();
  }}
>
  <textarea
    class="field"
    rows="1"
    aria-label={label}
    {placeholder}
    {disabled}
    bind:value
    {onkeydown}
  ></textarea>
  <div class="bar">
    <IconButton glyph={Paperclip} label={attachLabel} disabled={disabled || busy} onclick={onattach} />
    {#if toolbar}
      {@render toolbar()}
    {/if}
    <span class="push"></span>
    {#if status}
      {@render status()}
    {/if}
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

  .disabled {
    opacity: 0.6;
  }

  .field {
    resize: none;
    border: 0;
    outline: none;
    background: none;
    color: var(--fg);
    font: var(--fs-13-5) / 1.45 var(--font);
    padding: var(--space-11) var(--space-14) var(--space-4);
    max-height: 200px;
    field-sizing: content;
  }

  .field::placeholder {
    color: var(--di);
  }

  .bar {
    padding: var(--space-6) var(--space-8) var(--space-8);
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }

  .push {
    flex: 1 1 auto;
  }

  .hint {
    margin-right: var(--space-6);
    display: inline-flex;
    align-items: center;
    gap: var(--space-6);
    font-size: var(--fs-11-5);
    color: var(--di);
    white-space: nowrap;
  }
</style>
