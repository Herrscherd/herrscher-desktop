<script lang="ts">
import type { Snippet } from "svelte";
import { composerKeyAction } from "./composerKeys";
import IconButton from "./IconButton.svelte";
import { ArrowUp, Paperclip, Square } from "./icons";

interface Props {
  value: string;
  label: string;
  placeholder: string;
  guide?: Snippet | undefined;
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
  dictation?: Snippet;
  hint?: Snippet;
}

let {
  value = $bindable(""),
  label,
  placeholder,
  guide = undefined,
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
  dictation,
  hint,
}: Props = $props();

const ready = $derived(!disabled && !busy && value.trim().length > 0);
const stoppable = $derived(running && onstop !== undefined);

let field: HTMLTextAreaElement | undefined = $state();

function submit() {
  if (ready) {
    onsubmit(value.trim());
  } else {
    field?.focus();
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
  <div class="entry">
    <textarea
      bind:this={field}
      class="field"
      rows="1"
      aria-label={label}
      aria-placeholder={placeholder}
      placeholder={guide === undefined ? placeholder : undefined}
      {disabled}
      bind:value
      {onkeydown}
    ></textarea>
    {#if guide !== undefined && value === ""}
      <span class="guide" aria-hidden="true">{@render guide()}</span>
    {/if}
  </div>
  <div class="bar">
    <IconButton glyph={Paperclip} label={attachLabel} disabled={disabled || busy} onclick={onattach} />
    {#if toolbar}
      {@render toolbar()}
    {/if}
    <span class="push"></span>
    {#if status}
      {@render status()}
    {/if}
    {#if dictation}
      {@render dictation()}
    {/if}
    {#if stoppable}
      {#if hint}
        <span class="hint">{@render hint()}</span>
      {/if}
      <IconButton glyph={Square} label={stopLabel} variant="stop" onclick={() => onstop?.()} />
    {:else}
      <IconButton glyph={ArrowUp} label={sendLabel} variant="send" type="submit" strokeWidth={2.25} disabled={disabled || busy} />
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

  .entry {
    position: relative;
    display: flex;
    flex-direction: column;
  }

  .guide {
    position: absolute;
    inset: 0;
    padding: var(--space-11) var(--space-14) var(--space-4);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font: var(--fs-13-5) / 1.45 var(--font);
    color: var(--di);
    pointer-events: none;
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
